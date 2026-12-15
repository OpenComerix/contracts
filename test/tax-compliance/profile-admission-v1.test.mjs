import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {beforeTaxAuthorityV2,taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';
import {files,envelope} from '../../scripts/tax-compliance/profile-v1.mjs';
import {
  sourceCommit,expectedMetadata,checkMetadata,checkInitial,checkReadme,verifyAdmission,
} from '../../scripts/tax-compliance/profile-admission-v1.mjs';

const live = worktreeReader(process.cwd());
const current = path=>beforeTaxAuthorityV2(path,live(path));
const source = createGitReader()(process.cwd(),sourceCommit);
const registry = 'registry/contracts.json';
const readme = 'tax-compliance/README.md';
const workflow = '.github/workflows/ci.yml';
const commands = [
  'node --test test/tax-compliance/*.test.mjs',
  'node scripts/tax-compliance/profile-admission-v1.mjs --revision "$GITHUB_SHA"',
  'node scripts/tax-compliance/lint-profile-v1.mjs',
  'node scripts/tax-compliance/prepare-profile-v1.mjs .ci-artifacts/tax-profile-ci',
];
const runNative = 'sh scripts/tax-compliance/validate-profile-v1.sh .ci-artifacts/tax-profile-ci';
const artifact = ' .ci-artifacts/tax-profile-ci/ ';
const buildName = 'validate_identity_catalog_contracts';
const nativeName = 'validate_identity_catalog_schema';
const full = "needs.validation_scope.outputs.mode == 'full'";

function step(job,name) {
  const selected = job.steps.filter(s=>s.name===name);
  assert.equal(selected.length,1,name);
  const [item] = selected;
  assert(item.if===undefined || item.if==='success()',name);
  assert.equal(item['continue-on-error'],undefined,name);
  return item;
}

function checkWorkflow(jobs) {
  const build = jobs[buildName], native = jobs[nativeName];
  for(const job of [build,native]){
    assert.equal(job.if,full);
    assert.equal(job['continue-on-error'],undefined);
    assert.equal(step(job,'Checkout exact source').with['fetch-depth'],0);
  }
  assert(native.needs.includes(buildName));
  const lines = step(build,'Run original validation commands').run.split('\n');
  const position = lines.indexOf(commands[0]);
  assert(position>=0);
  assert.deepEqual(lines.slice(position,position+commands.length),commands);
  const shell = step(native,'Run original validation commands').run.split('\n');
  assert.match(shell[0],/ghcr\.io\/sourcemeta\/jsonschema:v16\.10\.0 -ec '/);
  assert.equal(shell.filter(line=>line===runNative).length,1);
  const pack = step(build,'Package original artifact paths').run;
  assert.equal(pack.split(artifact).length,2);
  assert(pack.includes('tar -czf "$RUNNER_TEMP/artifacts.tgz"'));
  const upload = step(build,'Upload validation artifacts');
  assert.equal(upload.with.name,buildName);
  assert.equal(upload.with['if-no-files-found'],'error');
  assert.equal(step(native,'Download artifacts from validate:identity-catalog-contracts').with.name,buildName);
  assert.equal(step(native,'Restore artifact paths from validate:identity-catalog-contracts').run,
    'tar -xzf "$RUNNER_TEMP/validate_identity_catalog_contracts/artifacts.tgz"');
  for(const command of [...commands,runNative]){
    const occurrences = Object.values(jobs).flatMap(job=>job.steps??[])
      .flatMap(s=>s.run?.split('\n')??[]).filter(line=>line.trim()===command);
    assert.equal(occurrences.length,1,command);
  }
}

test('full workflow executes the technical gates, transfers native inputs and checks the actual SHA once',()=>{
  const {jobs} = parse(live(workflow).toString());
  checkWorkflow(jobs);
  for(const line of [...commands,runNative,artifact]){
    const changed = structuredClone(jobs);
    for(const key of [buildName,nativeName])
      for(const item of changed[key].steps)if(item.run)item.run = item.run.replace(line,'');
    assert.throws(()=>checkWorkflow(changed));
  }
  const changed = structuredClone(jobs);
  step(changed[buildName],'Run original validation commands')['continue-on-error'] = true;
  assert.throws(()=>checkWorkflow(changed));
  const partial = structuredClone(jobs);
  partial[nativeName].if = 'always()';
  assert.throws(()=>checkWorkflow(partial));
});

test('technical entry points cover all four HTTP inputs, fixture families and the notice',()=>{
  const lint = current('scripts/tax-compliance/lint-profile-v1.mjs').toString();
  const prepare = current('scripts/tax-compliance/prepare-profile-v1.mjs').toString();
  const script = current('scripts/tax-compliance/validate-profile-v1.sh').toString();
  const tests = current('test/tax-compliance/profile-v1.test.mjs').toString();
  const inputs = [
    [lint,['[files.publicApi,files.privateApi,files.authority,files.auth]',"'@redocly/cli@2.53.3'",
      "'lint',...surfaces",'totals.errors,totals.warnings,totals.ignored']],
    [prepare,['read(files.fixtures)','read(files.proofs)','read(files.types)','read(files.authorityTypes)',
      'noticeSchema()', 'read(files.errors)',"prepare('profile',","prepare('authority',","prepare('event',","prepare('errors',"]],
    [script,['set -eu',... [files.types,files.authorityTypes,files.event,files.errorSchema].map(p=>'jsonschema metaschema '+p),
      'jsonschema validate '+files.errorSchema+' '+files.errors,'for suite in profile authority event errors; do',
      'jsonschema metaschema "$1/$suite.schema.json"',
      'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"']],
    [tests,['read(files.asyncApi)','await new Parser().parse(doc)','diagnostics.every(x=>x.severity>1)']],
  ];
  for(const [text,required] of inputs){
    const check = input=>{for(const token of required)assert(input.includes(token),token);};
    check(text);
    for(const token of required)assert.throws(()=>check(text.replaceAll(token,'')));
  }
});

test('B admits precisely A with its actual owners, paths, operations, mappings and unchanged predecessor',()=>{
  const before = JSON.parse(source(registry));
  const after = JSON.parse(current(registry));
  const plans = before.planned.filter(row=>row.materializeIn==='F2-01B');
  assert.equal(plans.length,13);
  const additions = after.contracts.slice(before.contracts.length);
  assert.deepEqual(additions.map(r=>r.path),Object.values(files));
  assert.deepEqual({...after,contracts:after.contracts.slice(0,before.contracts.length)},
    {...before,planned:before.planned.filter(row=>!plans.includes(row))});
  const previous = before.contracts.find(row=>row.id==='identity.internal-auth.v10');
  for(const [i,row] of additions.entries()){
    for(const key of ['id','domain','owner','path','operations','version'])assert.deepEqual(row[key],plans[i][key]);
    assert.equal(row.commit,sourceCommit);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert.equal(row.status,'active');
    assert.equal(row.tag,null);
    assert.equal(row.tagObject,null);
    const mapping = {uri:JSON.parse(source(envelope)).$id,path:envelope};
    assert.deepEqual(row.uriMappings,row.path===files.auth ? previous.uriMappings :
      [files.event,files.asyncApi].includes(row.path) ? [mapping] : []);
  }
  for(const domain of ['identity','common','tax-compliance'])
    assert.deepEqual(JSON.parse(current(domain+'/index.json')),domainIndex(after,domain));
});

test('only the reviewed admission map belongs to B and the candidate map stays bound to A',()=>{
  checkReadme(current);
  assert.throws(()=>checkReadme(source),/TAX_METADATA:tax-compliance\/README/);
  const map = current(readme);
  assert.match(map.toString(),/\]\(index\.json\)/);
  assert.match(map.toString(),/\]\(\.\.\/scripts\/tax-compliance\/profile-admission-v1\.mjs\)/);
  const drift = Buffer.concat([map,Buffer.from(' ')]);
  assert.throws(()=>checkReadme(()=>drift),/TAX_METADATA:tax-compliance\/README/);
  for(const [read,other] of [[source,map],[current,source(readme)],[current,drift]]){
    const allowed = new Set();
    assert.throws(()=>taxProfileScope(allowed,read(registry),p=>p===readme?other:read(p)),
      /TAX_PROFILE_SOURCE_DRIFT:tax-compliance\/README/);
    assert.equal(allowed.size,0);
  }
});

test('unreviewed paths, extra parents, stale indices and mixed revisions fail without replaying the joint gate',()=>{
  const metadata = expectedMetadata(source);
  const changed = [...metadata.keys(),readme,workflow,'scripts/tax-compliance/profile-admission-v1.mjs',
    'test/tax-compliance/profile-admission-v1.test.mjs','test/tax-compliance/profile-v1.test.mjs',
    'test/sales/checkout-context-v1.test.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json','tools/architecture/tax-profile-history.mjs'];
  checkInitial([sourceCommit],changed);
  for(const parents of [[],['0'.repeat(40)],[sourceCommit,'1'.repeat(40)]])
    assert.throws(()=>checkInitial(parents,changed),/TAX_INITIAL_LINEAGE/);
  for(const paths of [changed.slice(1),changed.filter(path=>path!==readme),[...changed,files.publicApi]])
    assert.throws(()=>checkInitial([sourceCommit],paths),/TAX_INITIAL_PATHS/);
  for(const path of metadata.keys()){
    checkMetadata(metadata,path,current(path));
    assert.throws(()=>checkMetadata(metadata,path,source(path)),/TAX_METADATA/);
  }
  assert.throws(()=>verifyAdmission('HEAD'),/TAX_REVISION/);
  assert.throws(()=>verifyAdmission(sourceCommit),/TAX_INITIAL_REVISION/);
  const allowed = new Set();
  taxProfileScope(allowed,source(registry),source);
  assert(!allowed.has(workflow));
  for(const path of ['tax-compliance/index.json',workflow]){
    assert.throws(()=>taxProfileScope(new Set(),current(registry),p=>p===path?source(p):current(p)),/TAX_PROFILE_SOURCE_DRIFT/);
  }
});
