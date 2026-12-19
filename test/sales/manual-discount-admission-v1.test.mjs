import assert from 'node:assert/strict';
import {beforeCae} from '../../tools/architecture/cae-history.mjs';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader,resolveSelection} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {discountScope,discountPaths,checkDiscountMetadata,admittedHash}
  from '../../tools/architecture/manual-discount-history.mjs';
import {base,context,registry,files,domains,roots,surfaces} from '../../scripts/sales/manual-discount-source-v1.mjs';
import {sourceCommit,expectedMetadata,semanticPaths,checkInitial,revisionArgument,verifyAdmission}
  from '../../scripts/sales/manual-discount-admission-v1.mjs';

const git=createGitReader();
const source=context(git(process.cwd(),sourceCommit)).read;
const previous=git(process.cwd(),base),raw=worktreeReader(process.cwd());
const current=path=>beforeCae(path,raw(path));
const wf='.github/workflows/ci.yml',map='sales/README.md';
const verifier='scripts/sales/manual-discount-admission-v1.mjs';
const sourceTest='test/sales/manual-discount-v1.test.mjs';
const expectations=expectedMetadata(source);
const before=JSON.parse(source(registry)),after=JSON.parse(current(registry));
const rows=after.contracts.slice(before.contracts.length);
const metadata=[...expectations.keys(),wf,map];
const command='node '+verifier+' --revision "$GITHUB_SHA"';

test('B admits exactly the 16 reviewed intentions from A without changing earlier descriptors or exports',()=>{
  assert.equal(sourceCommit,'c3f8745d9f587a94e5ea28651fb7de2ddea036ae');
  assert.equal(sha256(expectations.get(registry)),admittedHash);
  for(const [path,bytes] of expectations)assert(bytes.equals(current(path)),path);
  assert.equal(rows.length,16);
  assert.equal(after.contracts.length,420);
  assert.equal(after.planned.length,2);
  assert.equal(after.requiredConsumers.length,10);
  assert.equal(after.preservedFiles.length,236);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-16)},JSON.parse(previous(registry)));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-03C');
  assert.deepEqual(rows.map(row=>row.path),roots);
  assert.deepEqual(rows.map(row=>row.surface),['schema','schema','http-public','http-private',
    'events','schema','documentation','validation','schema','http-private','http-private',
    'schema','http-public','http-private','policy','validation']);
  for(const [i,row] of rows.entries()){
    const {path,version}=row;
    for(const key of ['id','path','version','owner','domain','operations'])assert.deepEqual(row[key],plans[i][key]);
    assert.deepEqual([row.capability,row.status,row.commit,row.tag,row.tagObject],
      ['sales.manual-discount','active',sourceCommit,null,null]);
    assert.equal(row.sha256,sha256(source(path)));
    const closure=resolveSelection(source,row,{version,operations:[],pointers:['']},after);
    for(const {uri,path} of row.uriMappings){
      assert(closure.files.some(f=>f.path===path));
      assert.equal(JSON.parse(source(path)).$id,uri);
    }
  }
  for(const domain of domains)assert.deepEqual(JSON.parse(current(domain+'/index.json')),domainIndex(after,domain));
  for(const owner of ['index',...before.requiredConsumers]){
    const path='registry/consumers/'+owner+'.json';
    assert(current(path).equals(source(path)),path);
  }
});

test('B rejects omission, substitution, expansion and stale provenance',()=>{
  for(const change of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=files.rules]){
    const changed=structuredClone(before); change(changed);
    assert.throws(()=>expectedMetadata(path=>path===registry?Buffer.from(JSON.stringify(changed)):source(path)),/DISCOUNT_INTENTIONS/);
  }
  for(const change of [
    r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-16).sha256='f'.repeat(64),r=>r.contracts.at(-1).commit=base,
    r=>r.contracts.at(-3).operations.pop(),r=>r.contracts.at(-2).tag='unverified',
    r=>r.contracts.at(-1).owner='gateway-bff',r=>r.contracts.at(-1).uriMappings.push({uri:'x',path:files.rules}),
    r=>r.planned.pop(),r=>r.requiredConsumers.pop(),r=>r.preservedFiles.pop()
  ]){
    const changed=structuredClone(after);change(changed);
    assert.throws(()=>checkDiscountMetadata(registry,Buffer.from(JSON.stringify(changed,null,2)+'\n')),/DISCOUNT_METADATA/);
  }
  for(const path of metadata){
    checkDiscountMetadata(path,current(path));
    assert.throws(()=>checkDiscountMetadata(path,source(path)),/DISCOUNT_METADATA/);
  }
});

test('A and B independently project the exact preceding state. Mixed revisions and stale inputs fail closed',()=>{
  for(const [read,other] of [[source,current],[current,source]]){
    const raw=read(registry);
    const seen=new Set([registry]);
    const projection=discountScope(raw,path=>{
      assert(!seen.has(path),path);seen.add(path);return read(path);
    });
    assert.deepEqual([...seen],discountPaths);
    for(const path of metadata){
      assert(projection.read(path).equals(previous(path)),path);
      if(path===registry)continue;
      assert.throws(()=>discountScope(raw,p=>p===path?other(p):read(p)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'+path});
    }
    const mutable=new Map([[files.actions,read(files.actions)]]);
    const reader=path=>mutable.has(path)?mutable.get(path):read(path);
    for(const invalid of [undefined,Buffer.from('{}')]){
      mutable.set(files.actions,invalid);
      const prepare=()=>discountScope(raw,reader);
      const error={message:'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'+files.actions};
      assert.throws(prepare,error);
      mutable.set(files.actions,read(files.actions));
      const ok=prepare();
      mutable.set(files.actions,invalid);
      assert(ok.read(files.actions).equals(read(files.actions)));
      assert.throws(prepare,error);
    }
  }
  const adapted=source(sourceTest).toString()
    .replace("import assert from 'node:assert/strict';","import assert from 'node:assert/strict';\nimport {beforeCae} from '../../tools/architecture/cae-history.mjs';")
    .replace('const live=worktreeReader(process.cwd());','const rawCae=worktreeReader(process.cwd());\nconst live=path=>beforeCae(path,rawCae(path));')
    .replace('const ctx=context(live),json=ctx.document;',
      "const ctx=context(live),json=ctx.document;\nconst sourceA=createGitReader()(process.cwd(),'"+sourceCommit+"');")
    .replace('metadata)assert.deepEqual(json(path),value,path);','metadata)assert.deepEqual(JSON.parse(sourceA(path)),value,path);')
    .replace('const closure=inspect(ctx,json(registry));','const closure=inspect(ctx,JSON.parse(sourceA(registry)));');
  assert.equal(current(sourceTest).toString(),adapted);
});

test('one union covers predecessor graphs, callbacks, workload profiles, policies, examples and validation tools',()=>{
  const visits=new Map();
  const snapshot=context(path=>{
    visits.set(path,1+(visits.get(path)??0));
    return source(path);
  });
  const paths=semanticPaths(snapshot.read);
  assert.equal(paths.length,new Set(paths).size);
  for(const path of [
    'events/event-envelope-v1.schema.json','common/errors/v13/error-catalog-v13.json',
    'identity/http/private/v13/identity-internal-auth-v13.yaml',
    'identity/http/private/v6/identity-resolved-sales-v6.yaml',
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'identity/http/private/v3/identity-sales-temporal-authority-v3.yaml',
    'identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
    'sales/http/private/v3/sales-catalog-capture-authority-v3.yaml',
    'catalog/http/private/v3/catalog-sale-capture-v3.yaml','catalog/http/shared/v2/catalog-sale-offer-policy-v2.json',
    'sales/http/public/v6/pos-sale-finalization-v6.yaml','sales/http/private/v7/pos-sale-finalization-entry-v7.yaml',
    'sales/http/shared/v6/sales-resolved-policy-v6.json','sales/events/v4/sales.sale.completed.v4.schema.json',
    'tax-compliance/http/private/v2/sale-issuer-v2.yaml','business-partners/http/private/v2/sale-recipient-v2.yaml',
    'sales/fixtures/resolved-sale/v1/cases.json','sales/events/v4/generated/sales.sale.completed.v4.d.ts',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/decimal-v2.mjs','scripts/sales/schema-v2.mjs',
    'scripts/sales/manual-discount-vectors-v1.mjs','scripts/sales/manual-discount-source-v1.mjs',
    'package.json','pnpm-lock.yaml'
  ])assert(paths.includes(path),path);
  const union=new Set(paths);
  for(const row of rows){
    const closure=resolveSelection(snapshot.read,row,{version:row.version,operations:[],pointers:['']},after);
    for(const file of closure.files)union.add(file.path);
  }
  for(const path of union)assert(snapshot.read(path).equals(current(path)),path);
  assert.equal(visits.size,union.size+1);
  assert([...visits.values()].every(n=>n===1));
  const script=current(verifier).toString();
  assert.equal(script.split('verifyJointDelivery(').length,2);
  assert(!script.includes('resolved-admission'));
  console.log('discount union',JSON.stringify({roots:rows.length,semantic:paths.length,union:union.size,source:visits.size}));
});

test('direct child, scope, exact CI checkout and local candidate evidence remain distinct',()=>{
  const delta=[...metadata,sourceTest,verifier,'test/sales/manual-discount-admission-v1.test.mjs',
    'tools/architecture/manual-discount-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json','tools/architecture/joint-delivery.mjs',
    'test/architecture/joint-delivery.test.mjs'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])
    assert.throws(()=>checkInitial(parents,delta),/DISCOUNT_INITIAL_PARENT/);
  for(const change of [delta.slice(1),[...delta,files.rules],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],change),/DISCOUNT_INITIAL_SCOPE/);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/DISCOUNT_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/DISCOUNT_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/DISCOUNT_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument([],head,undefined,true),/DISCOUNT_CHECKOUT_SHA/);
  assert.throws(()=>verifyAdmission('HEAD'),/DISCOUNT_REVISION/);
  assert.throws(()=>verifyAdmission(sourceCommit),/DISCOUNT_INITIAL_REVISION/);
});

test('real Sales workflow and exact inputs require the joint verifier with GITHUB_SHA',()=>{
  const prepare='node scripts/sales/manual-discount-prepare-v1.mjs .ci-artifacts/sales-v2-manual-discount-ci';
  const native='sh scripts/sales/validate-manual-discount-v1.sh .ci-artifacts/sales-v2-manual-discount-ci';
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/sales/manual-discount-lint-v1.mjs','node scripts/sales/manual-discount-types-v1.mjs',
    'node scripts/sales/resolved-admission-v1.mjs --revision "$GITHUB_SHA"',prepare,command];
  const expected=source(wf).toString().replace(prepare,prepare+'\n          '+command);
  function coverage(text){
    const {jobs}=parse(text);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    assert(b.needs.includes('validate_sales_contracts'));
    for(const job of [a,b]){
      assert(!JSON.stringify(job).includes('continue-on-error'));
      assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    }
    const run=a.steps.find(s=>s.name==='Run original validation commands');
    assert.equal(run.if,undefined);
    for(const cmd of commands)assert.equal(run.run.split('\n').filter(line=>line===cmd).length,1,cmd);
    assert.equal(b.steps.filter(step=>step.run?.endsWith("-ec '"+native+"'")).length,1);
    assert.equal(text,expected);
  }
  const text=current(wf).toString();
  coverage(text);
  for(const cmd of [...commands,native,'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do'])
    assert.throws(()=>coverage(text.replace(cmd,'omitted')),assert.AssertionError);
  for(const bad of [command.replace('$GITHUB_SHA','HEAD'),command.replace(' --revision "$GITHUB_SHA"',''),
    command+'\n          '+command])assert.throws(()=>coverage(text.replace(command,bad)),assert.AssertionError);
  assert.deepEqual(surfaces,[files.admin,files.owner,files.authority,files.auth,files.approvals,files.private]);
  const inputs=[
    ['manual-discount-lint-v1.mjs',"'@redocly/cli@2.53.3','lint',...surfaces"],
    ['manual-discount-types-v1.mjs','expand(files.change)'],['manual-discount-types-v1.mjs','files.consumer'],
    ['manual-discount-types-v1.mjs','ctx.document(files.async)'],['manual-discount-types-v1.mjs','ctx.document(files.examples)'],
    ['manual-discount-prepare-v1.mjs','const suites=corpus()'],
    ['manual-discount-vectors-v1.mjs','ctx.document(files.vectors)'],
    ['manual-discount-vectors-v1.mjs','ctx.document(files.examples)'],
    ['validate-manual-discount-v1.sh','jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'],
    ...roots.filter(f=>f.endsWith('.schema.json')).map(path=>['validate-manual-discount-v1.sh','jsonschema metaschema '+path])
  ];
  const scripts=new Map([...new Set(inputs.map(([name])=>name))].map(name=>[name,current('scripts/sales/'+name).toString()]));
  const requireInputs=values=>{
    for(const [name,fragment] of inputs)assert(values.get(name)?.includes(fragment),name+' '+fragment);
  };
  requireInputs(scripts);
  for(const [name,fragment] of inputs){
    const altered=new Map(scripts);
    altered.set(name,scripts.get(name).replaceAll(fragment,'omitted'));
    assert.throws(()=>requireInputs(altered),assert.AssertionError);
  }
});
