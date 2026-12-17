import {beforeResolved} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {checkPartyCommunication,partiesScope,partiesPaths} from '../../tools/architecture/parties-history.mjs';
import {envelope,files,surfaces} from '../../scripts/business-partners/parties-v1.mjs';
import {sourceCommit,expectedMetadata,semanticPaths,checkInitial,checkMetadata,revisionArgument,verifyAdmission}
  from '../../scripts/business-partners/admission-v1.mjs';

const registry = 'registry/contracts.json', workflow = '.github/workflows/ci.yml';
const readme = 'business-partners/README.md';
const source = createGitReader()(process.cwd(),sourceCommit);
const raw = worktreeReader(process.cwd());
const current = path=>beforeResolved(path,raw(path));
const metadata = expectedMetadata(source);
const before = JSON.parse(source(registry)), after = JSON.parse(current(registry));
const intentions = before.planned.filter(row=>row.materializeIn==='F2-02A');
const ids = [
  'business-partners.parties.http-public.v1','business-partners.parties.http-private.v1',
  'business-partners.parties.schema.v1','business-partners.parties.policy.v1',
  'business-partners.party.changed.v1','business-partners.parties.asyncapi.v1',
  'identity.parties.authority.v1','identity.parties.authority.schema.v1','identity.internal-auth.v12',
  'common.error-catalog.v13','common.error-catalog.schema.v13',
  'business-partners.parties.fixtures.v1','identity.parties.fixtures.v1',
];

test('only the thirteen reviewed roots are admitted from the local source commit',()=>{
  assert.equal(sourceCommit,'f300eae4c80eb8df92efb3f5a2e9fa270bdae0dc');
  const rows = after.contracts.slice(before.contracts.length);
  assert.deepEqual(rows.map(r=>r.id),ids);
  assert.deepEqual(rows.map(r=>r.path),Object.values(files));
  assert.deepEqual(rows.map(r=>r.surface),['http-public','http-private','schema','policy','events',
    'documentation','http-private','schema','http-private','errors','schema','validation','validation']);
  assert.deepEqual({...after,contracts:after.contracts.slice(0,before.contracts.length)},
    {...before,planned:before.planned.filter(row=>!intentions.includes(row))});
  const auth = before.contracts.find(row=>row.id==='identity.internal-auth.v11');
  const mapping = {uri:JSON.parse(source(envelope)).$id,path:envelope};
  for(const [i,row] of rows.entries()) {
    for(const key of ['domain','owner','path','version','operations','id'])
      assert.deepEqual(row[key],intentions[i][key]);
    assert.equal(row.capability,'business-partners.parties');
    assert.equal(row.status,'active');
    assert.equal(row.commit,sourceCommit);
    assert.deepEqual([row.tag,row.tagObject],[null,null]);
    assert.equal(row.sha256,sha256(source(row.path)));
    assert(current(row.path).equals(source(row.path)),row.path);
    const expected = row.path===files.auth?auth.uriMappings:
      [files.event,files.asyncApi].includes(row.path)?[mapping]:[];
    assert.deepEqual(row.uriMappings,expected);
  }
  for(const domain of ['business-partners','identity','common'])
    assert.deepEqual(JSON.parse(current(domain+'/index.json')),domainIndex(after,domain));
});

test('invalid metadata, missing intentions, retargeting or alteration of previous entries cannot pass',()=>{
  for(const path of metadata.keys()) {
    checkMetadata(metadata,path,current(path));
    assert.throws(()=>checkMetadata(metadata,path,source(path)),/PARTIES_METADATA/);
  }
  const missing = {...before,planned:before.planned.filter(row=>row.id!==ids[0])};
  assert.throws(()=>expectedMetadata(path=>path===registry?Buffer.from(JSON.stringify(missing)):source(path)),
    /PARTIES_INTENTIONS/);
  for(const change of [
    r=>r.contracts.pop(),r=>r.contracts.push(r.contracts.at(-1)),
    r=>{r.contracts.at(-1).commit='0'.repeat(40);},r=>{r.contracts.at(-13).operations=[];},
    r=>{r.contracts[0].purpose+=' drift';},r=>{r.contracts.at(-5).uriMappings=[];},
    r=>{r.requiredConsumers.push('business-partners');},r=>r.planned.pop(),
  ]) {
    const altered = structuredClone(after);
    change(altered);
    const bytes = Buffer.from(JSON.stringify(altered,null,2)+'\n');
    assert.throws(()=>checkMetadata(metadata,registry,bytes),/PARTIES_METADATA/);
  }
});

test('the metadata projection distinguishes A and B and rejects mixed snapshots',()=>{
  checkPartyCommunication(current);
  for(const path of [workflow,readme])
    assert.throws(()=>checkPartyCommunication(p=>p===path?source(p):current(p)),/PARTIES_COMMUNICATION/);
  assert(current(readme).toString().includes(sourceCommit));
  assert(current(readme).toString().includes('../scripts/business-partners/admission-v1.mjs'));
  for(const [read,other] of [[source,current],[current,source]]) {
    const live = new Map([[registry,read(registry)]]);
    const view = partiesScope(live.get(registry),path=>{
      assert(!live.has(path),path);
      live.set(path,read(path));
      return live.get(path);
    });
    assert.deepEqual(new Set(view.paths),new Set(partiesPaths));
    assert.deepEqual(new Set(live.keys()),new Set(partiesPaths));
    for(const path of [workflow,readme,'common/index.json','business-partners/index.json','identity/index.json']) {
      const stale = other(path);
      assert.throws(()=>partiesScope(live.get(registry),p=>p===path?stale:live.get(p)),/SOURCE_DRIFT:PARTIES/);
    }
  }
});

test('B is a direct child of A with exact paths, and CI must supply the checked-out full revision',()=>{
  const paths = [...metadata.keys(),workflow,readme,'scripts/business-partners/admission-v1.mjs',
    'test/business-partners/admission-v1.test.mjs','test/business-partners/source-v1.test.mjs',
    'tools/architecture/parties-history.mjs','tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json'];
  checkInitial([sourceCommit],paths);
  const head = '1'.repeat(40);
  for(const parents of [[],[head],[sourceCommit,head]])
    assert.throws(()=>checkInitial(parents,paths),/PARTIES_INITIAL_PARENT/);
  for(const delta of [paths.slice(1),[...paths,files.policy],[...paths,'registry/consumers/index.json']])
    assert.throws(()=>checkInitial([sourceCommit],delta),/PARTIES_INITIAL_SCOPE/);
  assert.equal(revisionArgument([],sourceCommit),null);
  assert.equal(revisionArgument(['--revision',head],head,head),head);
  for(const args of [[],['--revision','HEAD'],['--revision',sourceCommit],['--revision',head,'extra']])
    assert.throws(()=>revisionArgument(args,head,head),/PARTIES_CHECKOUT_SHA/);
  assert.throws(()=>revisionArgument(['--revision',head],head,sourceCommit),/PARTIES_CHECKOUT_SHA/);
  assert.throws(()=>verifyAdmission('HEAD'),/PARTIES_REVISION/);
  assert.throws(()=>verifyAdmission(sourceCommit),/PARTIES_INITIAL_REVISION/);
});

test('the immutable union includes predecessor, Sales boundary, fixtures and the exact validator inputs',()=>{
  const dependencies = semanticPaths(source);
  assert.equal(dependencies.length,new Set(dependencies).size);
  for(const path of [
    'identity/http/private/v11/identity-internal-auth-v11.yaml',
    'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
    'common/errors/v12/error-catalog-v12.json','common/errors/v12/error-catalog-v12.schema.json',
    'sales/http/shared/v3/sales-types-v3.schema.json','sales/http/shared/v3/sales-protocol-policy-v3.json',
    'sales/http/public/v5/pos-sale-finalization-v5.yaml','sales/http/private/v6/pos-sale-finalization-entry-v6.yaml',
    'scripts/catalog/security-v1-common.mjs','scripts/business-partners/parties-v1.mjs',
    'scripts/business-partners/prepare-v1.mjs','scripts/business-partners/validate-v1.sh',
    'scripts/business-partners/lint-v1.mjs','test/business-partners/parties-v1.test.mjs',
  ])assert(dependencies.includes(path),path);
  const inputs = new Map(dependencies.filter(p=>p.startsWith('scripts/business-partners/'))
    .map(path=>[path.split('/').at(-1),current(path).toString()]));
  const required = [
    ['lint-v1.mjs',"'@redocly/cli@2.53.3','lint',...surfaces"],
    ['parties-v1.mjs','[files.publicApi,files.privateApi,files.authority,files.auth]'],
    ['prepare-v1.mjs','read(files.fixtures)'],['prepare-v1.mjs','read(files.proofs)'],
    ['prepare-v1.mjs','read(files.types).$defs'],['prepare-v1.mjs','read(files.authorityTypes).$defs'],
    ['prepare-v1.mjs','noticeSchema()'],['prepare-v1.mjs','read(problem)'],
    ['prepare-v1.mjs','read(files.errors)'],['prepare-v1.mjs','surfaces.slice(0,3)'],
    ...[files.types,files.authorityTypes,files.event,files.errorSchema].map(file=>
      ['validate-v1.sh','jsonschema metaschema '+file]),
    ['validate-v1.sh','jsonschema validate '+files.errorSchema+' '+files.errors],
    ['validate-v1.sh','for suite in parties authority notice errors; do'],
    ['validate-v1.sh','jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'],
  ];
  const check = scripts=>{
    for(const [name,command] of required)assert(scripts.get(name).includes(command),name+' '+command);
  };
  assert.deepEqual(surfaces,[files.publicApi,files.privateApi,files.authority,files.auth]);
  check(inputs);
  for(const [name,command] of required) {
    const incomplete = new Map(inputs);
    incomplete.set(name,inputs.get(name).replaceAll(command,'omitted'));
    assert.throws(()=>check(incomplete),assert.AssertionError);
  }
});
