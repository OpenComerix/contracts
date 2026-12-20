import assert from 'node:assert/strict';
import {beforeDelivery} from '../../tools/architecture/delivery-history.mjs';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {caeScope,caePaths,checkCaeMetadata,admittedHash} from '../../tools/architecture/cae-history.mjs';
import {files,domains,roots,ids,base,registryFile,surfaces,dependencies} from '../../scripts/fiscal/cae-source-v1.mjs';
import {sourceCommit,expectedMetadata,checkInitial,revisionArgument,verifyAdmission,semanticPaths}
  from '../../scripts/fiscal/cae-admission-v1.mjs';

const git=createGitReader(),previous=git(process.cwd(),base),immutable=git(process.cwd(),sourceCommit);
const live=worktreeReader(process.cwd());
const raw=path=>beforeDelivery(path,live(path));
const wf='.github/workflows/ci.yml',map='fiscal/README.md';
const verifier='scripts/fiscal/cae-admission-v1.mjs',sourceTest='test/sales/cae-v1.test.mjs';
const command='node '+verifier+' --revision "$GITHUB_SHA"';
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json'),wf,map];
const fail=fn=>assert.throws(fn,assert.AssertionError);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const cache=new Map();
const source=path=>{
  if(!cache.has(path))cache.set(path,immutable(path));
  return cache.get(path);
};
const before=JSON.parse(source(registryFile)),after=JSON.parse(raw(registryFile));
const rows=after.contracts.slice(before.contracts.length);

test('B admits only the 21 exact reviewed plans and leaves descriptors, drafts and exports intact',()=>{
  assert.equal(sourceCommit,'9446c1c3c184efec3f81a401775b00cf56d79057');
  const expected=expectedMetadata(source);
  assert.equal(sha256(expected.get(registryFile)),admittedHash);
  for(const [path,bytes] of expected)assert(raw(path).equals(bytes),path);
  assert.deepEqual([after.contracts.length,after.planned.length,after.preservedFiles.length,
    after.requiredConsumers.length],[441,2,236,10]);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-21)},JSON.parse(previous(registryFile)));
  assert.deepEqual(rows.map(r=>r.id),Object.values(ids));
  assert.deepEqual(rows.map(r=>r.path),roots);
  assert.deepEqual(rows.map(r=>r.surface),['schema','http-private','schema','http-private',
    'schema','http-private','http-private','commands','commands','events','events','schema',
    'documentation','schema','http-private','schema','http-public','http-private','errors','policy','validation']);
  const plans=before.planned.filter(r=>r.materializeIn==='F2-04A');
  for(const [i,row] of rows.entries()){
    for(const field of ['id','owner','path','operations','version','domain'])
      assert.deepEqual(row[field],plans[i][field],field);
    assert.deepEqual([row.commit,row.status,row.tag,row.tagObject,row.capability],
      [sourceCommit,'active',null,null,'fiscal.cae']);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert(raw(row.path).equals(source(row.path)),row.path);
    for(const {path,uri} of row.uriMappings)assert.equal(JSON.parse(source(path)).$id,uri);
  }
  assert.equal(rows.flatMap(r=>r.operations).length,30);
  for(const name of ['index',...after.requiredConsumers]){
    const path='registry/consumers/'+name+'.json';
    assert(raw(path).equals(source(path)),path);
  }
  for(const row of before.contracts.filter(r=>r.domain==='fiscal')){
    assert.equal(row.status,'draft');
    assert(raw(row.path).equals(source(row.path)),row.path);
  }
});

test('missing, duplicate, retargeted, remapped or stale admissions fail closed',()=>{
  for(const edit of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=files.binding,
    r=>r.planned.at(-1).owner='sales-pos',r=>r.planned.at(-4).operations.pop(),
    r=>r.planned.at(-1).materializeIn='elsewhere']){
    const other=structuredClone(before);
    edit(other);
    assert.throws(()=>expectedMetadata(path=>path===registryFile?encode(other):source(path)),/CAE_INTENTIONS/u);
  }
  for(const edit of [r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-1).sha256='0'.repeat(64),r=>r.contracts.at(-1).commit=base,r=>r.contracts.at(-4).operations.pop(),
    r=>r.contracts.at(-1).tag='unreviewed',r=>r.contracts.at(-5).owner='fiscal-arca',
    r=>r.contracts.at(-21).uriMappings.pop(),r=>r.contracts.at(-21).version='v7',r=>r.planned.pop(),
    r=>r.requiredConsumers.pop(),r=>r.preservedFiles.pop()]){
    const other=structuredClone(after);
    edit(other);
    assert.throws(()=>checkCaeMetadata(registryFile,encode(other)),/CAE_METADATA/u);
  }
  for(const path of metadata){
    checkCaeMetadata(path,raw(path));
    assert.throws(()=>checkCaeMetadata(path,source(path)),/CAE_METADATA/u);
  }
});

test('source A and admission B each require one coherent projection without stale approval',()=>{
  for(const [read,other] of [[source,raw],[raw,source]]){
    const registry=read(registryFile);
    const seen=new Set([registryFile]);
    const snapshot=caeScope(registry,path=>{
      assert(!seen.has(path),path);
      seen.add(path);
      return read(path);
    });
    assert.deepEqual([...seen],caePaths);
    for(const path of metadata){
      if(path!==map)assert(snapshot.read(path).equals(previous(path)),path);
      if(path===registryFile)continue;
      assert.throws(()=>caeScope(registry,p=>p===path?other(p):read(p)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:CAE:'+path});
    }
    for(const path of roots){
      assert.throws(()=>caeScope(registry,p=>p===path?undefined:read(p)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:CAE:'+path});
      assert(snapshot.read(path).equals(source(path)));
    }
  }
  const adapted=source(sourceTest).toString()
    .replace("import assert from 'node:assert/strict';","import assert from 'node:assert/strict';\nimport {beforeDelivery} from '../../tools/architecture/delivery-history.mjs';")
    .replace("const raw=worktreeReader(process.cwd());","const live=worktreeReader(process.cwd());\nconst raw=path=>beforeDelivery(path,live(path));")
    .replace('const prior=JSON.parse(previous(registryFile)),current=read(registryFile);',
      "const sourceA=createGitReader()(process.cwd(),'"+sourceCommit+"');\n"+
      'const prior=JSON.parse(previous(registryFile)),current=JSON.parse(sourceA(registryFile));')
    .replace('JSON.parse(raw(path)),value,path','JSON.parse(sourceA(path)),value,path')
    .replace('const workflow=raw(wf).toString();','const workflow=sourceA(wf).toString();');
  assert.equal(raw(sourceTest).toString(),adapted);
});

test('the initial admission is a direct child with exact scope and CI must supply the checked-out SHA',()=>{
  const delta=[...metadata,verifier,sourceTest,'test/sales/cae-admission-v1.test.mjs',
    'tools/architecture/cae-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])assert.throws(()=>checkInitial(parents,delta),/CAE_INITIAL_PARENT/u);
  for(const other of [delta.slice(1),[...delta,files.binding],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],other),/CAE_INITIAL_SCOPE/u);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/CAE_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/CAE_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/CAE_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument([],head,undefined,true),/CAE_CHECKOUT_SHA/u);
  assert.throws(()=>verifyAdmission('HEAD'),/CAE_REVISION/u);
  assert.throws(()=>verifyAdmission(sourceCommit),/CAE_INITIAL_REVISION/u);
});

test('one joint verifier covers semantic owner inputs, dependencies and validation tooling',()=>{
  const paths=semanticPaths(source);
  assert.equal(paths.length,76);
  assert.equal(new Set(paths).size,paths.length);
  assert.equal(dependencies.length,16);
  for(const path of [...dependencies,'package.json','pnpm-lock.yaml','scripts/sales/schema-v2.mjs',
    'scripts/sales/resolved-source-v1.mjs','scripts/catalog/security-v1-common.mjs',
    'scripts/fiscal/cae-source-v1.mjs','scripts/fiscal/cae-vectors-v1.mjs',
    'scripts/fiscal/cae-check-v1.mjs','scripts/fiscal/validate-cae-v1.sh'])assert(paths.includes(path),path);
  for(const path of paths)assert(raw(path).equals(source(path)),path);
  const script=raw(verifier).toString();
  assert.equal(script.split('verifyJointDelivery(').length,2);
  assert(!script.includes('resolved-admission')&&!script.includes('manual-discount-admission'));
  assert(script.includes('root,sourceCommit,finalRevision,admittedIds,semanticPaths,'));
  assert(script.includes('verifyAdmission(revision)'));
});

test('the 23-job workflow preserves every original command and runs the exact final admission once',()=>{
  const prepare='node scripts/fiscal/cae-check-v1.mjs .ci-artifacts/sales-v2-cae-ci';
  const validate='sh scripts/fiscal/validate-cae-v1.sh .ci-artifacts/sales-v2-cae-ci';
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/sales/manual-discount-admission-v1.mjs --revision "$GITHUB_SHA"',prepare,command];
  const expected=source(wf).toString().replace(prepare,prepare+'\n          '+command);
  const coverage=text=>{
    assert.equal(text,expected);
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
    const run=a.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(run.if,undefined);
    for(const cmd of commands)assert.equal(run.run.split('\n').filter(line=>line===cmd).length,1,cmd);
    assert.equal(b.steps.filter(step=>step.run?.endsWith("-ec '"+validate+"'")).length,1);
  };
  const text=raw(wf).toString();
  coverage(text);
  for(const cmd of [...commands,validate,'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'])
    fail(()=>coverage(text.replace(cmd,'omitted')));
  for(const other of [command.replace('$GITHUB_SHA','HEAD'),command.replace(' --revision "$GITHUB_SHA"',''),
    command+'\n          '+command])fail(()=>coverage(text.replace(command,other)));

  assert.deepEqual(surfaces,[files.sales,files.tax,files.auth,files.authority,files.lookup,files.public,files.delegated]);
  const check='scripts/fiscal/cae-check-v1.mjs',native='scripts/fiscal/validate-cae-v1.sh';
  const inputs=[[check,'suites=corpus(expand)'],[check,'@redocly/cli@2.53.3'],[check,"'lint',...surfaces"],
    [check,'const flow=read(files.async)'],[check,'new Parser().parse(flow'],[check,"'--strict','--noEmit'"],
    [check,"['Command','Rejected','Authorized','Result']"],[check,'Object.entries(suites)'],
    [native,'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'],
    [native,'jsonschema metaschema "$1/$suite.schema.json"'],
    ...roots.filter(p=>p.endsWith('.schema.json')).map(p=>[native,'jsonschema metaschema '+p])];
  const scripts=new Map([check,native].map(path=>[path,raw(path).toString()]));
  const requireInputs=values=>{
    for(const [path,fragment] of inputs)assert(values.get(path).includes(fragment),fragment);
  };
  requireInputs(scripts);
  for(const [path,fragment] of inputs){
    const altered=new Map(scripts);
    altered.set(path,altered.get(path).replaceAll(fragment,'omitted'));
    fail(()=>requireInputs(altered));
  }
});
