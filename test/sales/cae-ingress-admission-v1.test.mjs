import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {beforeIngress,ingressPaths,electronicScope,authorityPaths,electronicPaths,followUpPaths,ingressHash,
  checkIngressMetadata} from '../../tools/architecture/electronic-history.mjs';
import {base,dependencies,domains,files,helpers,map,native,prepare,registry,roots,semanticPaths,
  sourceTest,types,workflow} from '../../scripts/fiscal/cae-ingress-source-v1.mjs';
import {sourceCommit,expectedMetadata,checkInitial,revisionArgument,verifyAdmission}
  from '../../scripts/fiscal/cae-ingress-admission-v1.mjs';

const git=createGitReader(),prior=git(process.cwd(),base),source=git(process.cwd(),sourceCommit);
const raw=worktreeReader(process.cwd());
const metadata=[registry,...domains.map(d=>d+'/index.json'),workflow,map];
const verifier='scripts/fiscal/cae-ingress-admission-v1.mjs';
const encode=v=>Buffer.from(JSON.stringify(v,null,2)+'\n');
const before=JSON.parse(source(registry)),after=JSON.parse(raw(registry));
const rows=after.contracts.slice(before.contracts.length);
const altered=bytes=>Buffer.concat([bytes,Buffer.from(' ')]);

test('B admits all and only the seven reviewed CAE ingress roots of A, with the original operations and URI mappings',()=>{
  assert.equal(sourceCommit,'055a3a883e8ac7d69de5315b70d3601b40558c8e');
  assert.equal(base,'f65ba74f0b765e10727fe8bfc15101fc4642ac16');
  const expected=expectedMetadata(source);
  assert.equal(sha256(expected.get(registry)),ingressHash);
  for(const [path,bytes]of expected)assert(raw(path).equals(bytes),path);
  assert.deepEqual([before.contracts.length,before.planned.length,after.contracts.length,after.planned.length,
    after.preservedFiles.length,after.requiredConsumers.length],[563,9,570,2,236,10]);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-7)},JSON.parse(prior(registry)));
  assert.deepEqual(['active','draft','historical'].map(s=>after.contracts.filter(c=>c.status===s).length),[547,12,11]);
  assert.deepEqual(rows.map(r=>r.path),roots);
  assert.deepEqual(rows.map(r=>r.uriMappings.length),[3,0,0,2,2,0,5]);
  assert.equal(rows.flatMap(r=>r.operations).length,4);
  assert.deepEqual(rows.map(r=>r.surface),['documentation','policy','schema','http-private','http-private','schema','http-private']);
  const plans=before.planned.slice(-7);
  for(const [i,row]of rows.entries()){
    for(const key of ['id','owner','path','operations','version','domain'])assert.deepEqual(row[key],plans[i][key]);
    assert.deepEqual([row.commit,row.status,row.tag,row.tagObject,row.capability],
      [sourceCommit,'active',null,null,'fiscal.cae']);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert(raw(row.path).equals(source(row.path)));
    assert.equal(new Set(row.uriMappings.map(m=>m.uri)).size,row.uriMappings.length);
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
  for(const edit of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=files.command,
    r=>r.planned.at(-1).owner='fiscal-arca',r=>r.planned.at(-1).operations.pop(),
    r=>r.planned.at(-2).materializeIn='other',r=>r.planned.at(-2).version='v3']){
    const other=structuredClone(before);
    edit(other);
    assert.throws(()=>expectedMetadata(path=>path===registry?encode(other):source(path)),/CAE_INGRESS_INTENTIONS/u);
  }
  for(const edit of [r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-1).sha256='0'.repeat(64),r=>r.contracts.at(-1).commit=base,r=>r.contracts.at(-1).operations.pop(),
    r=>r.contracts.at(-1).tag='unreviewed',r=>r.contracts.at(-2).capability='fiscal.delivery',
    r=>r.contracts.at(-1).owner='gateway-bff',r=>r.contracts.at(-1).status='draft',
    r=>r.contracts.at(-1).uriMappings.pop(),r=>r.contracts.at(-1).version='v3',r=>r.planned.pop(),
    r=>r.requiredConsumers.pop(),r=>r.preservedFiles.pop()]){
    const other=structuredClone(after);
    edit(other);
    assert.notDeepEqual(other,after);
    assert.throws(()=>checkIngressMetadata(registry,encode(other)),/CAE_INGRESS_METADATA/u);
  }
  for(const path of metadata){
    checkIngressMetadata(path,raw(path));
    assert(beforeIngress(path,raw(path)).equals(prior(path)));
    for(const bytes of [source(path),prior(path),undefined,altered(raw(path))])
      assert.throws(()=>checkIngressMetadata(path,bytes),/CAE_INGRESS_METADATA/u);
  }
});

test('the flat historical scope rejects missing, changed and mixed B bytes on every read',()=>{
  const original=raw(registry),seen=new Set([registry]);
  const snapshot=electronicScope(original,path=>{
    assert(!seen.has(path),path);
    seen.add(path);
    return raw(path);
  });
  assert.deepEqual([...seen],[...electronicPaths,...authorityPaths,...followUpPaths,...ingressPaths]);
  assert.deepEqual(snapshot.paths,[...seen]);
  for(const path of [...metadata.slice(1),...roots]){
    assert(seen.has(path));
    const inputs=[undefined,altered(raw(path))];
    if(metadata.includes(path))inputs.push(source(path),prior(path));
    for(const bytes of inputs)assert.throws(()=>electronicScope(original,p=>p===path?bytes:raw(p)),
      {message:'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'+path});
  }
  assert.deepEqual(electronicScope(altered(original),raw).paths,[]);
});

test('only the direct B child and the full final checkout SHA can accredit CAE ingress',()=>{
  const delta=[...metadata,verifier,sourceTest,'test/sales/cae-ingress-admission-v1.test.mjs',
    'tools/architecture/electronic-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])assert.throws(()=>checkInitial(parents,delta),/CAE_INGRESS_INITIAL_PARENT/u);
  for(const other of [delta.slice(1),[...delta,files.receipt],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],other),/CAE_INGRESS_INITIAL_SCOPE/u);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/CAE_INGRESS_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/CAE_INGRESS_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/CAE_INGRESS_CHECKOUT_SHA/u);
  assert.throws(()=>verifyAdmission('HEAD'),/CAE_INGRESS_REVISION/u);
  assert.throws(()=>verifyAdmission(sourceCommit),/CAE_INGRESS_INITIAL_REVISION/u);
});

test('one union covers the CAE ingress roots and semantic inputs, including historical authority and technical tools',()=>{
  const paths=semanticPaths(source);
  assert.equal(paths.length,86);
  assert.equal(new Set([...paths,...roots]).size,93);
  for(const path of [...dependencies,...helpers.filter(p=>p!==sourceTest),
    'identity/http/private/v18/identity-internal-auth-v18.yaml','identity/http/private/v19/identity-internal-auth-v19.yaml',
    'fiscal/http/private/v3/cae-result-v3.yaml','sales/http/private/v3/cae-intention-v3.yaml',
    'sales/http/shared/v8/sales-resolved-policy-v8.json','scripts/catalog/security-v1-common.mjs',
    'scripts/sales/schema-v2.mjs','package.json','pnpm-lock.yaml'])assert(paths.includes(path),path);
  for(const path of paths)assert(raw(path).equals(source(path)),path);
  const script=raw(verifier).toString();
  assert.equal(script.split('verifyJointDelivery(').length,2);
  assert(!/from .*?-admission-v1\.mjs/u.test(script));
  assert(script.includes('root,sourceCommit,finalRevision,admittedIds,semanticPaths,'));
  assert(script.includes('verifyAdmission(revision)'));
  assert(script.includes('[verified.closureFiles,verified.currentReads,verified.sourceReads],[93,118,105]'));
});

test('the reviewed CAE ingress workflow requires exact CAE ingress preparation, admission, artifacts and schema validation',()=>{
  const out='.ci-artifacts/sales-v2-cae-ingress-ci';
  const make='node '+prepare+' '+out,validate='sh '+native+' '+out;
  const command='node '+verifier+' --revision "$GITHUB_SHA"';
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/fiscal/follow-up-admission-v1.mjs --revision "$GITHUB_SHA"',make,command];
  const expected=source(workflow).toString().replace(make,make+'\n          '+command);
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
    const lines=runner.run.split('\n');
    for(const cmd of commands)assert.equal(lines.filter(line=>line===cmd).length,1);
    assert.equal(lines.indexOf(command),lines.indexOf(make)+1);
    assert.equal(b.steps.filter(step=>!step.if&&step.run?.endsWith("-ec '"+validate+"'")).length,1);
  };
  const value=raw(workflow).toString();
  coverage(value);
  for(const fragment of [...commands,validate,'for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"','pnpm contracts:types:check',
    'node scripts/validate-contract-refs.mjs --self-test','pnpm registry:check','pnpm contracts:consumers',
    'pnpm contracts:impact --output .ci-artifacts/contract-impact.json'])
    for(const replacement of ['',fragment+fragment])
      assert.throws(()=>coverage(value.replace(fragment,replacement)),assert.AssertionError);
  for(const replacement of [command.replace('$GITHUB_SHA','HEAD'),command.replace(' --revision "$GITHUB_SHA"','')])
    assert.throws(()=>coverage(value.replace(command,replacement)),assert.AssertionError);
  const inputs=[...roots,...helpers.filter(p=>p!==sourceTest)];
  assert(inputs.includes(types));
  assert.equal(inputs.length,12);
  function checkInputs(read){
    for(const path of inputs)assert(source(path).equals(read(path)),path);
  }
  checkInputs(raw);
  for(const target of inputs)for(const bytes of [Buffer.alloc(0),altered(raw(target))])
    assert.throws(()=>checkInputs(path=>path===target?bytes:raw(path)),{message:target});
});
