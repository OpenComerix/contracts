import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';
import {beforeTaxConsumers} from '../../tools/architecture/tax-profile-consumers.mjs';
import {files} from '../../scripts/tax-compliance/profile-v1.mjs';
import {
  sourceCommit,expectedMetadata,semanticPaths,checkInitial,checkMetadata,
  checkCommunication,revisionArgument,verifyAdmission,
} from '../../scripts/tax-compliance/authority-admission-v2.mjs';

const live = worktreeReader(process.cwd());
const current = path=>beforeTaxConsumers(path,live(path));
const source = createGitReader()(process.cwd(),sourceCommit);
const registry = 'registry/contracts.json', workflow = '.github/workflows/ci.yml';
const map = 'tax-compliance/README.md';
const metadata = expectedMetadata(source);
const before = JSON.parse(source(registry));
const after = JSON.parse(current(registry));
const intentions = before.planned.filter(row=>row.materializeIn==='F2-01C');

test('admission fixes the four approved roots, owners, operations, exact hashes and no URI aliases',()=>{
  assert.equal(sourceCommit,'ca8bde7f87e675cef88199c9139340c4c6f0b71c');
  const additions = after.contracts.slice(before.contracts.length);
  assert.deepEqual(additions.map(row=>row.id),[
    'identity.tax-profile.authority.v2','identity.tax-profile.authority.schema.v2',
    'tax-compliance.profile.policy.v2','identity.tax-profile.fixtures.v2',
  ]);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,before.contracts.length)},
    {...before,planned:before.planned.filter(row=>!intentions.includes(row))});
  for(const [i,row] of additions.entries()){
    for(const field of ['id','domain','owner','path','version','operations'])
      assert.deepEqual(row[field],intentions[i][field]);
    assert.equal(row.status,'active');
    assert.equal(row.commit,sourceCommit);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert(current(row.path).equals(source(row.path)));
    assert.deepEqual([row.tag,row.tagObject,row.uriMappings],[null,null,[]]);
  }
  assert.deepEqual(additions.map(row=>row.operations),[['checkTaxProfileAuthorization'],[],[],[]]);
  assert.deepEqual(additions.map(row=>row.surface),['http-private','schema','policy','validation']);
  for(const domain of ['identity','tax-compliance'])
    assert.deepEqual(JSON.parse(current(domain+'/index.json')),domainIndex(after,domain));
  const dependencies = semanticPaths(source);
  assert.equal(dependencies.length,new Set(dependencies).size);
  for(const file of [files.policy,files.errors,files.errorSchema,files.fixtures,files.proofs,files.types,
    files.privateApi,files.authority,files.authorityTypes,files.auth,
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
    'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
    'scripts/tax-compliance/prepare-authority-v2.mjs','scripts/tax-compliance/validate-authority-v2.sh'])
    assert(dependencies.includes(file),file);
});

test('stale metadata, missing intentions, extra rows and retargeted commits are rejected locally',()=>{
  for(const path of metadata.keys()){
    checkMetadata(metadata,path,current(path));
    assert.throws(()=>checkMetadata(metadata,path,source(path)),/AUTHORITY_V2_METADATA/);
  }
  const missing = {...before,planned:before.planned.filter(row=>row.id!==intentions[1].id)};
  assert.throws(()=>expectedMetadata(path=>path===registry?Buffer.from(JSON.stringify(missing)):source(path)),
    /AUTHORITY_V2_INTENTIONS/);
  for(const change of [rows=>rows.pop(),rows=>rows.push(rows.at(-1)),rows=>{rows.at(-1).commit='0'.repeat(40);},
    rows=>{rows[0].purpose+=' drift';},rows=>{rows.at(-4).operations=[];}]){
    const invalid = structuredClone(after);
    change(invalid.contracts);
    const bytes = Buffer.from(JSON.stringify(invalid,null,2)+'\n');
    assert.throws(()=>checkMetadata(metadata,registry,bytes),/AUTHORITY_V2_METADATA/);
  }
});

test('A and B each have a coherent historical view, never a mix of maps, indices or workflow',()=>{
  checkCommunication(current);
  for(const [read,other] of [[source,current],[current,source]]){
    const snapshot = new Map([[registry,read(registry)]]);
    const allowed = new Set();
    taxProfileScope(allowed,snapshot.get(registry),path=>{
      assert(!snapshot.has(path));
      snapshot.set(path,read(path));
      return snapshot.get(path);
    });
    assert.deepEqual(allowed,new Set(snapshot.keys()));
    for(const path of [workflow,map,'identity/index.json','tax-compliance/index.json']){
      const pending = new Set();
      const stale = other(path);
      assert.throws(()=>taxProfileScope(pending,snapshot.get(registry),p=>p===path?stale:snapshot.get(p)),
        /TAX_PROFILE_SOURCE_DRIFT/);
      assert.equal(pending.size,0);
    }
  }
  for(const path of [map,workflow])
    assert.throws(()=>checkCommunication(p=>p===path?source(p):current(p)),/AUTHORITY_V2_(MAP|WORKFLOW)/);
  assert(current(map).toString().includes(sourceCommit));
  assert(current(map).toString().includes('../scripts/tax-compliance/authority-admission-v2.mjs'));
});

test('one exact SHA invocation in full CI and no unbound CLI or extra initial paths',()=>{
  const command = 'node scripts/tax-compliance/authority-admission-v2.mjs --revision "$GITHUB_SHA"';
  const check = jobs=>{
    const matches = Object.entries(jobs).flatMap(([name,job])=>
      job.steps.flatMap(step=>(step.run??'').split('\n').filter(line=>line.includes('authority-admission-v2.mjs'))
        .map(line=>[name,job.if,step.name,line])));
    assert.deepEqual(matches,[['validate_identity_catalog_contracts',"needs.validation_scope.outputs.mode == 'full'",
      'Run original validation commands',command]]);
  };
  const {jobs}=parse(current(workflow).toString());
  check(jobs);
  for(const replacement of ['',command.replace('$GITHUB_SHA','HEAD'),command+'\n'+command]){
    const changed=structuredClone(jobs);
    const step=changed.validate_identity_catalog_contracts.steps.find(s=>s.run?.includes(command));
    step.run=step.run.replace(command,replacement);
    assert.throws(()=>check(changed));
  }
  const sha = '1'.repeat(40);
  assert.equal(revisionArgument([],sha),null);
  assert.equal(revisionArgument(['--revision',sha],sha,sha),sha);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',sha,'extra']])
    assert.throws(()=>revisionArgument(args,sha,sha),/AUTHORITY_V2_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',sha],sha,sourceCommit),/AUTHORITY_V2_CHECKOUT_SHA/);
  assert.throws(()=>verifyAdmission('HEAD'),/AUTHORITY_V2_REVISION/);
  assert.throws(()=>verifyAdmission(sourceCommit),/AUTHORITY_V2_INITIAL_REVISION/);
  const paths = [...metadata.keys(),map,workflow,'scripts/tax-compliance/authority-admission-v2.mjs',
    'test/tax-compliance/authority-admission-v2.test.mjs','test/tax-compliance/authority-v2.test.mjs',
    'tools/architecture/tax-profile-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],paths);
  for(const parents of [[],[sha],[sourceCommit,sha]])
    assert.throws(()=>checkInitial(parents,paths),/AUTHORITY_V2_INITIAL_PARENT/);
  for(const delta of [paths.slice(1),[...paths,intentions[0].path],[...paths,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],delta),/AUTHORITY_V2_INITIAL_SCOPE/);
});
