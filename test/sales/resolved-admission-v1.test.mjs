import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {posix} from 'node:path';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader,resolveSelection} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {resolvedScope,checkResolvedCommunication} from '../../tools/architecture/resolved-sale-history.mjs';
import {files,roots,domains,surfaces,registryFile,base,declaration} from '../../scripts/sales/resolved-source-v1.mjs';
import {sourceCommit,expectedMetadata,semanticPaths,checkInitial,checkMetadata,revisionArgument,verifyAdmission}
  from '../../scripts/sales/resolved-admission-v1.mjs';

const git=createGitReader();
const source=git(process.cwd(),sourceCommit);
const previous=git(process.cwd(),base);
const raw=worktreeReader(process.cwd());
const current=path=>beforeDiscount(path,raw(path));
const workflow='.github/workflows/ci.yml',readme='sales/README.md';
const sourceTest='test/sales/resolved-sale-v1.test.mjs';
const metadata=expectedMetadata(source);
const before=JSON.parse(source(registryFile)),after=JSON.parse(current(registryFile));
const plans=before.planned.filter(row=>row.materializeIn==='F2-03A');
const rows=after.contracts.slice(before.contracts.length);
const verifyCommand='node scripts/sales/resolved-admission-v1.mjs --revision "$GITHUB_SHA"';

test('exact 25 root admission and minimum URI mappings preserve every prior descriptor and export',()=>{
  assert.equal(sourceCommit,'5fc642acc40d10ce4284065e4f66337776c7a71b');
  assert.equal(plans.length,25);
  assert.deepEqual(rows.map(row=>row.path),roots);
  assert.deepEqual(rows.map(row=>row.id),plans.map(row=>row.id));
  assert.deepEqual(rows.map(row=>row.surface),[
    'schema','schema','schema','policy','http-public','http-private','http-public','http-private',
    'events','schema','documentation','schema','http-private','http-private','schema','http-private',
    'schema','http-private','schema','http-private','validation','validation','schema','http-public','http-private']);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,-25)},JSON.parse(previous(registryFile)));
  assert.equal(after.contracts.length,404);
  assert.equal(after.planned.length,2);
  assert.equal(after.preservedFiles.length,236);
  assert.equal(after.requiredConsumers.length,10);
  for(const [index,row] of rows.entries()) {
    for(const key of ['domain','owner','path','version','operations','id'])assert.deepEqual(row[key],plans[index][key]);
    assert.equal(row.capability,'sales.resolved-sale');
    assert.equal(row.status,'active');
    assert.equal(row.commit,sourceCommit);
    assert.deepEqual([row.tag,row.tagObject],[null,null]);
    assert.equal(row.sha256,sha256(source(row.path)));
    const graph=resolveSelection(source,row,{version:row.version,operations:[],pointers:['']},after);
    for(const {uri,path} of row.uriMappings) {
      assert(graph.files.some(f=>f.path===path));
      assert.equal(JSON.parse(source(path)).$id,uri);
    }
  }
  for(const domain of domains)assert.deepEqual(JSON.parse(current(domain+'/index.json')),domainIndex(after,domain));
  for(const owner of ['index',...before.requiredConsumers]) {
    const file='registry/consumers/'+owner+'.json';
    assert(current(file).equals(source(file)),file);
  }
});

test('candidate rejects missing intentions, changed metadata, prior or additional roots and stale pins',()=>{
  for(const path of metadata.keys()) {
    checkMetadata(metadata,path,current(path));
    assert.throws(()=>checkMetadata(metadata,path,source(path)),/RESOLVED_METADATA/);
  }
  for(const mutate of [r=>r.planned.pop(),r=>r.planned.push(r.planned.at(-1)),r=>r.planned.at(-1).path=files.event]) {
    const changed=structuredClone(before);mutate(changed);
    const raw=Buffer.from(JSON.stringify(changed));
    assert.throws(()=>expectedMetadata(p=>p===registryFile?raw:source(p)),/RESOLVED_INTENTIONS/);
  }
  for(const mutate of [
    r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),r=>r.contracts[0].purpose+=' drift',
    r=>r.contracts.at(-1).commit=base,r=>r.contracts.at(-1).operations=[],r=>r.contracts.at(-1).uriMappings.pop(),
    r=>r.contracts.at(-25).sha256='0'.repeat(64),r=>r.contracts.at(-25).owner='gateway-bff',
    r=>r.contracts.at(-1).tag='untested',r=>r.requiredConsumers.push('business-partners'),r=>r.planned.pop(),
  ]) {
    const changed=structuredClone(after);mutate(changed);
    const bytes=Buffer.from(JSON.stringify(changed,null,2)+'\n');
    assert.throws(()=>checkMetadata(metadata,registryFile,bytes),/RESOLVED_METADATA/);
  }
});

test('A and B project the same preceding metadata only after checking every co-input in its own revision',()=>{
  checkResolvedCommunication(current);
  assert(current(readme).toString().includes(sourceCommit));
  for(const path of [workflow,readme])
    assert.throws(()=>checkResolvedCommunication(p=>p===path?source(p):current(p)),/RESOLVED_COMMUNICATION/);
  for(const [read,other] of [[source,current],[current,source]]) {
    const registry=read(registryFile),seen=new Set([registryFile]);
    const view=resolvedScope(registry,path=>{
      assert(!seen.has(path),path);seen.add(path);return read(path);
    });
    assert.deepEqual([...seen],view.paths);
    assert(view.registry.equals(previous(registryFile)));
    for(const path of [...metadata.keys(),workflow,readme]) {
      assert(view.read(path).equals(previous(path)));
      if(path===registryFile)continue;
      assert.throws(()=>resolvedScope(registry,p=>p===path?other(p):read(p)),
        e=>e.message==='TAX_PROFILE_SOURCE_DRIFT:RESOLVED:'+path);
    }
  }
  // The planned-metadata test now reads immutable A. Its assertions and all functional vectors remain unchanged.
  const adapted=source(sourceTest).toString().replace('const json = path => JSON.parse(live(path));',
    "const sourceA = createGitReader()(process.cwd(),'"+sourceCommit+"');\nconst json = path => JSON.parse(sourceA(path));");
  assert.equal(current(sourceTest).toString(),"import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';\n"+
    adapted.replace("const live = worktreeReader(process.cwd());",
      "const raw = worktreeReader(process.cwd());\nconst live = path => beforeDiscount(path,raw(path));"));
});

test('direct initial child and exact SHA are mandatory, local checks cannot claim revision evidence',()=>{
  const delta=[...metadata.keys(),workflow,readme,sourceTest,
    'scripts/sales/resolved-admission-v1.mjs','test/sales/resolved-admission-v1.test.mjs',
    'tools/architecture/resolved-sale-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],delta);
  for(const parents of [[],[base],[sourceCommit,base]])
    assert.throws(()=>checkInitial(parents,delta),/RESOLVED_INITIAL_PARENT/);
  for(const extra of [delta.slice(1),[...delta,files.fixtures],[...delta,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],extra),/RESOLVED_INITIAL_SCOPE/);
  const head='1'.repeat(40);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head,true),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head,true),/RESOLVED_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit,true),/RESOLVED_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',head],head,undefined,true),/RESOLVED_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument([],head,undefined,true),/RESOLVED_CHECKOUT_SHA/);
  assert.throws(()=>verifyAdmission('HEAD'),/RESOLVED_REVISION/);
  assert.throws(()=>verifyAdmission(sourceCommit),/RESOLVED_INITIAL_REVISION/);
});

test('one immutable union covers policies, examples, predecessor graphs, tools and command boundaries',()=>{
  const paths=semanticPaths(source),covered=new Set([...roots,...paths]);
  assert.equal(paths.length,new Set(paths).size);
  for(const file of roots) {
    const visit=value=>{
      if(!value || typeof value!=='object')return;
      for(const [key,child] of Object.entries(value)) {
        if(['x-policy','x-policy-file','x-error-catalog','x-canonical-request','fixture'].includes(key))
          assert(covered.has(posix.join(posix.dirname(file),child)),file+' '+key);
        else visit(child);
      }
    };
    visit(JSON.parse(source(file)));
  }
  for(const path of [declaration,'sales/events/v2/sales.sale.completed.v2.schema.json',
    'sales/events/v3/sales.sale.completed.v3.schema.json','sales/http/shared/v2/sales-lifecycle-policy-v2.json',
    'sales/http/public/v5/pos-sale-finalization-v5.yaml','sales/http/private/v6/pos-sale-finalization-entry-v6.yaml',
    'identity/http/private/v12/identity-internal-auth-v12.yaml','identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
    'tax-compliance/http/shared/v2/tax-profile-policy-v2.json','business-partners/http/shared/v1/parties-policy-v1.json',
    'inventory/commands/v1/inventory.compensate-sale-stock.result.v1.schema.json',
    'finance/commands/v1/finance.record-sale-cash.result.v1.schema.json','sales/fixtures/validation/v2/accepted.json',
    'identity/fixtures/sales-authority/v1/human.json','catalog/fixtures/sale-offers/v2/barcode.json',
    'business-partners/fixtures/parties/v1/cases.json','scripts/sales/finalization-stream-v1.mjs',
    'scripts/sales/decimal-v2.mjs','scripts/sales/fiscal-v2.mjs','scripts/sales/schema-v2.mjs'])
    assert(covered.has(path),path);
  assert.equal(current('scripts/sales/resolved-admission-v1.mjs').toString().split('verifyJointDelivery(').length,2);
});

test('real Sales jobs require the source checks and exactly one joint verifier on GITHUB_SHA',()=>{
  const prepare='node scripts/sales/resolved-prepare-v1.mjs .ci-artifacts/sales-v2-resolved-ci';
  const technical=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/sales/resolved-lint-v1.mjs','node scripts/sales/resolved-types-v1.mjs',prepare,verifyCommand];
  const native='sh scripts/sales/validate-resolved-v1.sh .ci-artifacts/sales-v2-resolved-ci';
  const expected=source(workflow).toString().replace(prepare,prepare+'\n          '+verifyCommand);
  const check=text=>{
    const {jobs}=parse(text),sales=jobs.validate_sales_contracts,schema=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(sales.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(schema.if,full);
    assert(schema.needs.includes('validate_sales_contracts'));
    for(const job of [sales,schema]) {
      assert.equal(job.steps.find(step=>step.name==='Checkout exact source').with['fetch-depth'],0);
      assert(!JSON.stringify(job).includes('continue-on-error'));
    }
    const run=sales.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(run.if,undefined);
    for(const cmd of technical)assert.equal(run.run.split('\n').filter(line=>line===cmd).length,1,cmd);
    assert.equal(schema.steps.filter(step=>step.run?.endsWith("-ec '"+native+"'")).length,1);
    assert.equal(text,expected);
  };
  const text=current(workflow).toString();
  check(text);
  for(const command of [...technical,native,'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do'])
    assert.throws(()=>check(text.replace(command,'omitted')),assert.AssertionError);
  assert.throws(()=>check(text.replace(verifyCommand,verifyCommand.replace('$GITHUB_SHA','HEAD'))),assert.AssertionError);
  const inputs=[
    ['resolved-lint-v1.mjs',"'@redocly/cli@2.53.3','lint',...surfaces"],
    ['resolved-types-v1.mjs','expand(files.event)'],['resolved-types-v1.mjs','read(files.async)'],
    ['resolved-types-v1.mjs','read(files.sample)'],['resolved-types-v1.mjs','readFileSync(declaration'],
    ['resolved-prepare-v1.mjs','const {definitions,tests} = corpus()'],
    ['resolved-vectors-v1.mjs','read(files.fixtures)'],['resolved-vectors-v1.mjs','read(files.sample)'],
    ['validate-resolved-v1.sh','jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'],
    ...roots.filter(file=>file.endsWith('.schema.json')).map(file=>['validate-resolved-v1.sh','jsonschema metaschema '+file]),
  ];
  assert.deepEqual(surfaces,[files.public,files.private,files.history,files.internal,files.auth,files.authority,
    files.catalog,files.issuer,files.recipient,files.search,files.lookup]);
  const scripts=new Map(inputs.map(([file])=>[file,current('scripts/sales/'+file).toString()]));
  const checkInputs=map=>{
    for(const [file,expr] of inputs)assert(map.get(file).includes(expr),file+' '+expr);
  };
  checkInputs(scripts);
  for(const [file,expr] of inputs) {
    const changed=new Map(scripts);
    changed.set(file,changed.get(file).replaceAll(expr,'omitted'));
    assert.throws(()=>checkInputs(changed),assert.AssertionError);
  }
});
