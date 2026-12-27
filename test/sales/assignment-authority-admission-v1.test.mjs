import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {beforeFollowUp,electronicScope,authorityPaths,electronicPaths,beforeAssignmentAuthority,assignmentHash,
  checkAssignmentMetadata} from '../../tools/architecture/electronic-history.mjs';
import {api,auth,base,native,policy,prepare,priorApi,priorSchema,registry,schema,semanticPaths,types}
  from '../../scripts/fiscal/assignment-authority-v1.mjs';
import {sourceCommit,expectedMetadata,checkInitial,revisionArgument,verifyAdmission}
  from '../../scripts/fiscal/assignment-authority-admission-v1.mjs';

const git=createGitReader(),prior=git(process.cwd(),base),source=git(process.cwd(),sourceCommit);
const live=worktreeReader(process.cwd());
const raw=path=>beforeFollowUp(path,live(path));
const wf='.github/workflows/ci.yml',map='fiscal/README.md',index='identity/index.json';
const metadata=[registry,index,wf,map];
const verifier='scripts/fiscal/assignment-authority-admission-v1.mjs';
const sourceTest='test/sales/assignment-authority-v1.test.mjs';
const encode=v=>Buffer.from(JSON.stringify(v,null,2)+'\n');
const before=JSON.parse(source(registry)),after=JSON.parse(raw(registry));
const rows=after.contracts.slice(before.contracts.length);
const altered=bytes=>Buffer.concat([bytes,Buffer.from(' ')]);

test('B admits only the two assignment authority roots from exact A with their six URI mappings',()=>{
  assert.equal(sourceCommit,'84ab30653e9ae7ca1883380e56707461cb523577');
  const expected=expectedMetadata(source);
  assert.equal(sha256(expected.get(registry)),assignmentHash);
  for(const [path,bytes]of expected)assert(raw(path).equals(bytes),path);
  assert.deepEqual([before.contracts.length,before.planned.length,after.contracts.length,after.planned.length,
    after.preservedFiles.length,after.requiredConsumers.length],[545,4,547,2,236,10]);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-2)},JSON.parse(prior(registry)));
  assert.deepEqual(['active','draft','historical'].map(s=>after.contracts.filter(c=>c.status===s).length),[524,12,11]);
  assert.deepEqual(rows.map(r=>[r.id,r.path,r.surface,r.operations]),[
    ['identity.cae-authority.schema.v4',schema,'schema',[]],
    ['identity.cae-authority.v4',api,'http-private',['checkFiscalAuthorization']]]);
  const plans=before.planned.slice(-2);
  for(const [i,row]of rows.entries()){
    for(const key of ['id','owner','path','operations','version','domain'])assert.deepEqual(row[key],plans[i][key]);
    assert.deepEqual([row.commit,row.status,row.tag,row.tagObject,row.capability],
      [sourceCommit,'active',null,null,'fiscal.cae']);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert(raw(row.path).equals(source(row.path)));
    assert.equal(new Set(row.uriMappings.map(m=>m.uri)).size,3);
    for(const {path,uri}of row.uriMappings)assert.equal(JSON.parse(source(path)).$id,uri);
  }
  for(const name of ['index',...after.requiredConsumers]){
    const path='registry/consumers/'+name+'.json';
    assert(raw(path).equals(source(path)),path);
  }
  assert.equal(raw(sourceTest).toString(),source(sourceTest).toString().replace('const source=raw;',
    "const source=createGitReader()(process.cwd(),'"+sourceCommit+"');"));
});

test('missing, duplicate, altered or retargeted intentions, admissions and indices fail closed',()=>{
  for(const edit of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=priorApi,
    r=>r.planned.at(-1).owner='fiscal-arca',r=>r.planned.at(-1).operations.pop(),
    r=>r.planned.at(-2).materializeIn='other',r=>r.planned.at(-2).version='v3']){
    const other=structuredClone(before);
    edit(other);
    assert.throws(()=>expectedMetadata(path=>path===registry?encode(other):source(path)),/ASSIGNMENT_INTENTIONS/u);
  }
  for(const edit of [r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-1).sha256='0'.repeat(64),r=>r.contracts.at(-1).commit=base,r=>r.contracts.at(-1).operations.pop(),
    r=>r.contracts.at(-1).tag='unreviewed',r=>r.contracts.at(-2).capability='fiscal.delivery',
    r=>r.contracts.at(-1).owner='gateway-bff',r=>r.contracts.at(-1).status='draft',
    r=>r.contracts.at(-2).uriMappings.pop(),r=>r.contracts.at(-1).version='v3',r=>r.planned.pop(),
    r=>r.requiredConsumers.pop(),r=>r.preservedFiles.pop()]){
    const other=structuredClone(after);
    edit(other);
    assert.notDeepEqual(other,after);
    assert.throws(()=>checkAssignmentMetadata(registry,encode(other)),/ASSIGNMENT_METADATA/u);
  }
  for(const path of metadata){
    checkAssignmentMetadata(path,raw(path));
    assert(beforeAssignmentAuthority(path,raw(path)).equals(prior(path)));
    for(const bytes of [source(path),prior(path),undefined,altered(raw(path))])
      assert.throws(()=>checkAssignmentMetadata(path,bytes),/ASSIGNMENT_METADATA/u);
  }
});

test('the flat historical scope rejects missing, changed and mixed B bytes on every read',()=>{
  const original=raw(registry),seen=new Set([registry]);
  const snapshot=electronicScope(original,path=>{
    assert(!seen.has(path),path);
    seen.add(path);
    return raw(path);
  });
  assert.deepEqual([...seen],[...electronicPaths,...authorityPaths]);
  assert.deepEqual(snapshot.paths,[...seen]);
  for(const path of [index,wf,map,schema,api,auth]){
    assert(seen.has(path));
    const inputs=[undefined,altered(raw(path))];
    if(metadata.includes(path))inputs.push(source(path),prior(path));
    for(const bytes of inputs)assert.throws(()=>electronicScope(original,p=>p===path?bytes:raw(p)),
      {message:'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'+path});
  }
  assert.deepEqual(electronicScope(altered(original),raw).paths,[]);
});

test('only the direct B child and the full final checkout SHA can accredit UF',()=>{
  const delta=[...metadata,verifier,sourceTest,'test/sales/assignment-authority-admission-v1.test.mjs',
    'tools/architecture/electronic-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])assert.throws(()=>checkInitial(parents,delta),/ASSIGNMENT_INITIAL_PARENT/u);
  for(const other of [delta.slice(1),[...delta,api],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],other),/ASSIGNMENT_INITIAL_SCOPE/u);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/ASSIGNMENT_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/ASSIGNMENT_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/ASSIGNMENT_CHECKOUT_SHA/u);
  assert.throws(()=>verifyAdmission('HEAD'),/ASSIGNMENT_REVISION/u);
  assert.throws(()=>verifyAdmission(sourceCommit),/ASSIGNMENT_INITIAL_REVISION/u);
});

test('the verifier binds one shared semantic closure, without recursive admissions',()=>{
  const paths=semanticPaths(source);
  assert.equal(paths.length,68);
  assert.equal(new Set([...paths,api,schema]).size,70);
  for(const path of [auth,priorApi,priorSchema,policy,'licensing/http/private/v2/licensing-pos-check-v2.yaml',
    'fiscal/http/shared/v3/fiscal-operations-v3.schema.json','fiscal/http/private/v3/fiscal-delegated-v3.yaml',
    'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',types,native,prepare,
    'scripts/fiscal/assignment-authority-v1.mjs','scripts/fiscal/electronic-vectors-v1.mjs',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/schema-v2.mjs','package.json','pnpm-lock.yaml'])
    assert(paths.includes(path),path);
  for(const path of paths)assert(raw(path).equals(source(path)),path);
  const script=raw(verifier).toString();
  assert.equal(script.split('verifyJointDelivery(').length,2);
  assert(!/from .*?-admission-v1\.mjs/u.test(script));
  assert(script.includes('root,sourceCommit,finalRevision,admittedIds,semanticPaths,'));
  assert(script.includes('verifyAdmission(revision)'));
  assert(script.includes('[verified.closureFiles,verified.currentReads,verified.sourceReads],[70,95,82]'));
});

test('the reviewed UF workflow requires exact UF preparation, admission, artifacts and schema validation',()=>{
  const out='.ci-artifacts/sales-v2-assignment-authority-ci';
  const make='node '+prepare+' '+out,validate='sh '+native+' '+out;
  const command='node '+verifier+' --revision "$GITHUB_SHA"';
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/fiscal/electronic-admission-v1.mjs --revision "$GITHUB_SHA"',make,command];
  const expected=source(wf).toString().replace(make,make+'\n          '+command);
  const coverage=text=>{
    assert(text===expected);
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    assert(b.needs.includes('validate_sales_contracts'));
    for(const job of [a,b]){
      assert(!JSON.stringify(job).includes('continue-on-error'));
      assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    }
    const runner=a.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(runner.if,undefined);
    for(const cmd of commands)assert.equal(runner.run.split('\n').filter(line=>line===cmd).length,1);
    assert.equal(b.steps.filter(step=>!step.if&&step.run?.endsWith("-ec '"+validate+"'")).length,1);
  };
  const value=raw(wf).toString();
  coverage(value);
  for(const fragment of [...commands,validate,'for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"','pnpm contracts:types:check'])
    for(const replacement of ['',fragment+fragment])
      assert.throws(()=>coverage(value.replace(fragment,replacement)),assert.AssertionError);
  for(const replacement of [command.replace('$GITHUB_SHA','HEAD'),command.replace(' --revision "$GITHUB_SHA"','')])
    assert.throws(()=>coverage(value.replace(command,replacement)),assert.AssertionError);
  const inputs=[prepare,native,types,'scripts/fiscal/assignment-authority-v1.mjs',api,schema];
  function checkInputs(read){
    for(const path of inputs)assert(source(path).equals(read(path)),path);
  }
  checkInputs(raw);
  for(const target of inputs)for(const bytes of [Buffer.alloc(0),altered(raw(target))])
    assert.throws(()=>checkInputs(path=>path===target?bytes:raw(path)),{message:target});
});
