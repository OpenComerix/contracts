import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {beforeAssignmentAuthority,electronicScope,electronicPaths,checkElectronicMetadata,admittedHash}
  from '../../tools/architecture/electronic-history.mjs';
import {files,domains,roots,base,registryFile,surfaces,schemas,dependencies}
  from '../../scripts/fiscal/electronic-source-v1.mjs';
import {verificationInputs,declaration} from '../../scripts/fiscal/homologation-source-v1.mjs';
import {sourceCommit,expectedMetadata,checkInitial,revisionArgument,verifyAdmission,semanticPaths}
  from '../../scripts/fiscal/electronic-admission-v1.mjs';

const git=createGitReader(),previous=git(process.cwd(),base),immutable=git(process.cwd(),sourceCommit);
const live=worktreeReader(process.cwd());
const raw=path=>beforeAssignmentAuthority(path,live(path));
const wf='.github/workflows/ci.yml',map='fiscal/README.md';
const verifier='scripts/fiscal/electronic-admission-v1.mjs',sourceTest='test/sales/electronic-v1.test.mjs';
const command='node '+verifier+' --revision "$GITHUB_SHA"';
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json'),wf,map];
const fail=fn=>assert.throws(fn,assert.AssertionError);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const cache=new Map();
const source=path=>{
  if(!cache.has(path))cache.set(path,immutable(path));
  return Buffer.from(cache.get(path));
};
const before=JSON.parse(source(registryFile)),after=JSON.parse(raw(registryFile));
const rows=after.contracts.slice(before.contracts.length);

test('B admits the 50 reviewed UA roots with 94 operations and the exact source hashes and mappings',()=>{
  assert.equal(sourceCommit,'f03038622ec1827871927d56ff8b3f5039c25dc0');
  const expected=expectedMetadata(source);
  assert.equal(sha256(expected.get(registryFile)),admittedHash);
  for(const [path,bytes]of expected)assert(raw(path).equals(bytes),path);
  assert.deepEqual([before.contracts.length,before.planned.length,after.contracts.length,after.planned.length,
    after.preservedFiles.length,after.requiredConsumers.length],[495,52,545,2,236,10]);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-50)},JSON.parse(previous(registryFile)));
  assert.deepEqual(['active','draft','historical'].map(s=>after.contracts.filter(c=>c.status===s).length),[522,12,11]);
  const plans=before.planned.filter(r=>r.materializeIn==='F2-04UA');
  assert.deepEqual(rows.map(r=>r.id),plans.map(p=>p.id));
  assert.deepEqual(rows.map(r=>r.path),roots);
  assert.equal(new Set(rows.map(r=>r.id)).size,50);
  assert.equal(rows.flatMap(r=>r.operations).length,94);
  assert.equal(rows.flatMap(r=>r.uriMappings).length,221);
  assert.deepEqual(domains.map(d=>rows.filter(r=>r.domain===d).length),[13,7,4,2,20,2,2]);
  for(const [i,row]of rows.entries()){
    for(const key of ['id','owner','path','operations','version','domain'])
      assert.deepEqual(row[key],plans[i][key],key);
    const capability=i<17||i>=48?'sales.resolved-sale':i>=35&&i<43?'fiscal.delivery':
      i===44||i===45?'finance.fiscal-interlock':'fiscal.cae';
    assert.deepEqual([row.commit,row.status,row.tag,row.tagObject,row.capability],
      [sourceCommit,'active',null,null,capability]);
    const path=row.path;
    const surface=path.includes('/public/')?'http-public':path.includes('/private/')?'http-private':
      path.includes('/fixtures/')?'validation':path.endsWith('.asyncapi.yaml')?'documentation':
      path.includes('/commands/')?'commands':path.includes('/events/')&&!path.includes('.consumer.')?'events':
      path.includes('policy-')?'policy':'schema';
    assert.equal(row.surface,surface,path);
    assert.equal(row.sha256,sha256(source(path)));
    assert(raw(path).equals(source(path)),path);
    for(const {path,uri}of row.uriMappings)assert.equal(JSON.parse(source(path)).$id,uri);
  }
  for(const name of ['index',...after.requiredConsumers]){
    const path='registry/consumers/'+name+'.json';
    assert(raw(path).equals(source(path)),path);
  }
  for(const path of ['tools/architecture/layout.mjs',...before.contracts.map(c=>c.path),
    ...before.preservedFiles.map(c=>c.path)])assert(raw(path).equals(source(path)),path);
});

test('missing, duplicate, retargeted or contradictory plans, descriptors and indices cannot become UA',()=>{
  for(const edit of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=files.c_public,
    r=>r.planned.at(-1).owner='sales-pos',r=>r.planned.at(-2).operations.pop(),
    r=>r.planned.at(-1).materializeIn='other',r=>r.planned.at(-2).version='v1']){
    const other=structuredClone(before);
    edit(other);
    assert.throws(()=>expectedMetadata(path=>path===registryFile?encode(other):source(path)),/ELECTRONIC_INTENTIONS/u);
  }
  for(const edit of [r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-1).sha256='0'.repeat(64),r=>r.contracts.at(-1).commit=base,r=>r.contracts.at(-2).operations.pop(),
    r=>r.contracts.at(-1).tag='unreviewed',r=>r.contracts.at(-2).capability='fiscal.cae',
    r=>r.contracts.at(-6).owner='gateway-bff',r=>r.contracts.at(-1).status='draft',
    r=>r.contracts.at(-50).uriMappings.pop(),r=>r.contracts.at(-10).version='v7',r=>r.planned.pop(),
    r=>r.requiredConsumers.pop(),r=>r.preservedFiles.pop()]){
    const other=structuredClone(after);
    edit(other);
    assert.notDeepEqual(other,after);
    assert.throws(()=>checkElectronicMetadata(registryFile,encode(other)),/ELECTRONIC_METADATA/u);
  }
  for(const path of metadata){
    checkElectronicMetadata(path,raw(path));
    for(const other of [source(path),undefined,Buffer.concat([raw(path),Buffer.from(' ')])])
      assert.throws(()=>checkElectronicMetadata(path,other),/ELECTRONIC_METADATA/u);
  }
});

test('A and B views require a coherent set of reviewed bytes, never mixed metadata or a warmed approval',()=>{
  for(const [read,other]of [[source,raw],[raw,source]]){
    const registry=read(registryFile);
    const seen=new Set([registryFile]);
    const snapshot=electronicScope(registry,path=>{
      assert(!seen.has(path),path);
      seen.add(path);
      return read(path);
    });
    assert.deepEqual([...seen],electronicPaths);
    for(const path of metadata){
      assert(snapshot.read(path).equals(previous(path)),path);
      if(path===registryFile)continue;
      assert.throws(()=>electronicScope(registry,p=>p===path?other(p):read(p)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'+path});
    }
    for(const path of roots){
      assert.throws(()=>electronicScope(registry,p=>p===path?undefined:read(p)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'+path});
      assert(snapshot.read(path).equals(source(path)));
    }
  }
  const adapted=source(sourceTest).toString().replace('const source=raw;',
    "const source=createGitReader()(process.cwd(),'"+sourceCommit+"');");
  assert.equal(raw(sourceTest).toString(),adapted);
});

test('the first admission is a direct child of A and CI must supply the exact final checkout SHA',()=>{
  const delta=[...metadata,verifier,sourceTest,'test/sales/electronic-admission-v1.test.mjs',
    'tools/architecture/electronic-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])assert.throws(()=>checkInitial(parents,delta),/ELECTRONIC_INITIAL_PARENT/u);
  for(const other of [delta.slice(1),[...delta,files.c_identity],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],other),/ELECTRONIC_INITIAL_SCOPE/u);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/ELECTRONIC_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/ELECTRONIC_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/ELECTRONIC_CHECKOUT_SHA/u);
  assert.throws(()=>revisionArgument([],head,undefined,true),/ELECTRONIC_CHECKOUT_SHA/u);
  assert.throws(()=>verifyAdmission('HEAD'),/ELECTRONIC_REVISION/u);
  assert.throws(()=>verifyAdmission(sourceCommit),/ELECTRONIC_INITIAL_REVISION/u);
});

test('one joint verifier binds the owners, semantic inputs, historical fixtures, declarations and tooling',()=>{
  const paths=semanticPaths(source);
  assert.equal(paths.length,220);
  assert.equal(new Set(paths).size,paths.length);
  assert.equal(dependencies.length,114);
  assert.equal(verificationInputs.length,12);
  for(const path of [...dependencies,...verificationInputs,'package.json','pnpm-lock.yaml',declaration,
    'tools/architecture/electronic-types.json','scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs',
    'scripts/sales/resolved-vectors-v1.mjs','scripts/catalog/security-v1-common.mjs',
    'scripts/fiscal/cae-source-v1.mjs','scripts/fiscal/cae-vectors-v1.mjs',
    'scripts/fiscal/delivery-source-v1.mjs','scripts/fiscal/delivery-vectors-v1.mjs',
    'scripts/fiscal/electronic-source-v1.mjs','scripts/fiscal/electronic-vectors-v1.mjs',
    'scripts/fiscal/electronic-check-v1.mjs','scripts/fiscal/electronic-http-v1.mjs',
    'scripts/fiscal/validate-electronic-v1.sh',...['source','vectors','check','http'].map(kind=>'scripts/fiscal/homologation-'+kind+'-v1.mjs'),
    'scripts/fiscal/validate-homologation-v1.sh','tools/architecture/homologation-types.json',
    'test/sales/homologation-evidence-v1.test.mjs'])assert(paths.includes(path),path);
  for(const path of paths)assert(raw(path).equals(source(path)),path);
  assert.equal(new Set([...paths,...roots]).size,270);
  assert.equal(rows.some(row=>row.path===declaration),false);
  const script=raw(verifier).toString();
  assert.equal(script.split('verifyJointDelivery(').length,2);
  assert(!/from .*?-admission-v1\.mjs/u.test(script));
  assert(script.includes('root,sourceCommit,finalRevision,admittedIds,semanticPaths,'));
  assert(script.includes('verifyAdmission(revision)'));
});

test('the reviewed UA 23-job workflow runs the exact admission once and retains every UA validation input',()=>{
  const prepare='node scripts/fiscal/electronic-check-v1.mjs .ci-artifacts/sales-v2-electronic-ci';
  const validate='sh scripts/fiscal/validate-electronic-v1.sh .ci-artifacts/sales-v2-electronic-ci';
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/fiscal/homologation-admission-v1.mjs --revision "$GITHUB_SHA"',prepare,command];
  const expected=source(wf).toString().replace(prepare,prepare+'\n          '+command);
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
    const run=a.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(run.if,undefined);
    for(const cmd of commands)assert.equal(run.run.split('\n').filter(line=>line===cmd).length,1,cmd);
    assert.equal(b.steps.filter(step=>!step.if&&step.run?.endsWith("-ec '"+validate+"'")).length,1);
  };
  const text=raw(wf).toString();
  coverage(text);
  for(const cmd of [...commands,validate,'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'])
    for(const replacement of ['', 'omitted'])fail(()=>coverage(text.replace(cmd,replacement)));
  for(const other of [command.replace('$GITHUB_SHA','HEAD'),command.replace(' --revision "$GITHUB_SHA"',''),
    command+'\n          '+command])fail(()=>coverage(text.replace(command,other)));
  const check='scripts/fiscal/electronic-check-v1.mjs',http='scripts/fiscal/electronic-http-v1.mjs';
  const native='scripts/fiscal/validate-electronic-v1.sh',vectors='scripts/fiscal/electronic-vectors-v1.mjs';
  const inputs=[[check,'suites=corpus(expand)'],[check,'Object.entries(suites)'],[check,'new Parser().parse(flow'],
    [check,'await compile('],[check,'--strict'],[check,'assert.deepEqual(fingerprints,'],[check,'validateHttp(out);'],
    [http,'@redocly/cli@2.53.3'],[http,"redocly('lint',...surfaces"],[http,"redocly('bundle',file,'--dereferenced'"],
    [http,'compareBundle(file,before,after);'],[vectors,'read(files.cases)'],[vectors,'accreditation(e,false)'],
    [vectors,'historyCases()'],[vectors,'ownerExchange(v.intention,kind,stage'],[vectors,'matrix.flatMap(row=>'],
    [vectors,'ownerExchange(intention,source,stage,serial)'],[vectors,'delivery(name,env,variant)'],
    [native,'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'],
    [native,'jsonschema metaschema "$1/$suite.schema.json"'],...schemas.map(p=>[native,'jsonschema metaschema '+p])];
  assert.deepEqual([surfaces.length,schemas.length],[20,24]);
  const scripts=new Map([check,http,vectors,native].map(path=>[path,raw(path).toString()]));
  const requireInputs=values=>{
    for(const [path,fragment]of inputs)assert(values.get(path).includes(fragment),fragment);
    for(const [path,value]of values)assert.equal(value,source(path).toString(),path);
  };
  requireInputs(scripts);
  for(const [path,fragment]of inputs)for(const replacement of ['', 'omitted']){
    const altered=new Map(scripts);
    altered.set(path,altered.get(path).replaceAll(fragment,replacement));
    fail(()=>requireInputs(altered));
  }
});
