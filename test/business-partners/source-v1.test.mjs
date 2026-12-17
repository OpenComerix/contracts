import {beforeResolved} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {parse} from 'yaml';
import {files,read,envelope,problem,resolve,surfaces} from '../../scripts/business-partners/parties-v1.mjs';
import {operationPointers,resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {beforeParties,partiesScope,partiesBase,partiesPaths} from '../../tools/architecture/parties-history.mjs';

import {sourceCommit} from '../../scripts/business-partners/admission-v1.mjs';

const sourceA = createGitReader()(process.cwd(),sourceCommit);
const base = createGitReader()(process.cwd(),partiesBase);
const registryFile = 'registry/contracts.json';
const workflow = '.github/workflows/ci.yml';
const local = {local:true};
const roots = Object.values(files);

test('exact intentions, indexes and transitive graphs preserve all prior admissions',()=>{
  const registry = JSON.parse(sourceA(registryFile)), prior = JSON.parse(base(registryFile));
  const rows = registry.planned.filter(row=>row.materializeIn==='F2-02A');
  assert.deepEqual(rows.map(row=>row.path),roots);
  assert.deepEqual(registry,{...prior,planned:[...prior.planned,...rows]});
  for(const domain of ['identity','business-partners','common'])
    assert.deepEqual(JSON.parse(sourceA(domain+'/index.json')),domainIndex(registry,domain));
  const parent = prior.contracts.find(r=>r.id==='identity.internal-auth.v11');
  const mapping = {uri:read(envelope).$id,path:envelope};
  const worktree = worktreeReader(process.cwd());
  for(const row of rows) {
    assert.equal(row.status,'planned');
    assert(!prior.contracts.some(old=>old.id===row.id || old.path===row.path));
    assert.deepEqual(row.operations,[...operationPointers(read(row.path)).keys()]);
    const uriMappings = row.path===files.auth ? parent.uriMappings :
      [files.event,files.asyncApi].includes(row.path) ? [mapping] : [];
    const selection = {version:row.version,operations:[],pointers:['']};
    const graph = resolveSelection(worktree,{...row,uriMappings},selection,registry);
    const paths = new Set(graph.files.map(file=>file.path));
    if(row.path===files.asyncApi)assert(paths.has(files.event) && paths.has(envelope));
    if(row.path===files.auth)assert(paths.has(files.authorityTypes));
    if(surfaces.slice(0,3).includes(row.path)) {
      assert(paths.has(problem));
      assert(paths.has(row.path===files.authority?files.authorityTypes:files.types));
      assert.equal(resolve(row.path,read(row.path)['x-policy-file']),files.policy);
      assert.equal(resolve(row.path,read(row.path)['x-error-catalog']),files.errors);
    }
  }
});

test('the earlier snapshot requires fresh exact inputs and projects only existing metadata',()=>{
  const metadata = [registryFile,'identity/index.json','common/index.json',workflow];
  assert.deepEqual(partiesPaths,[...metadata,'business-partners/index.json','business-partners/README.md',...roots]);
  const live = new Map(partiesPaths.map(path=>[path,beforeResolved(path,readFileSync(path),local)]));
  const seen = new Set([registryFile]);
  const view = partiesScope(live.get(registryFile),path=>{
    assert(!seen.has(path),path);
    seen.add(path);
    return live.get(path);
  },local);
  assert.deepEqual(seen,new Set(partiesPaths));
  assert.deepEqual(view.registry,base(registryFile));
  for(const [path,raw] of live) {
    const expected = metadata.includes(path)?base(path):raw;
    assert.deepEqual(view.read(path),expected);
    assert.deepEqual(beforeParties(path,raw,local),expected);
    const changed = Buffer.concat([raw,Buffer.from(' ')]);
    const crlf = Buffer.from(raw.toString('latin1').replaceAll('\r\n','\n').replaceAll('\n','\r\n'),'latin1');
    for(const invalid of [undefined,changed,crlf])assert.strictEqual(beforeParties(path,invalid),invalid);
    if(path===registryFile) {
      assert.deepEqual(partiesScope(changed,()=>assert.fail()).paths,[]);
    } else {
      assert.throws(()=>partiesScope(live.get(registryFile),p=>p===path?changed:live.get(p),local),
        /SOURCE_DRIFT:PARTIES/);
    }
  }
});

test('additive OAuth, exclusive combinations, predecessor error codes and problem metadata',()=>{
  const auth = read(files.auth), predecessor = read('identity/http/private/v11/identity-internal-auth-v11.yaml');
  const route = '/internal/identity/oauth/token';
  const token = auth.paths[route].post;
  const workloads = token['x-parties-workloads'];
  assert.deepEqual(workloads.map(({clientId,caller,audience,operationId})=>[clientId,caller,audience,operationId]),[
    ['gateway-bff.parties-delegation','gateway-bff','identity-tenancy.parties-delegation','createPartyDelegation'],
    ['gateway-bff.parties','gateway-bff','business-partners.user-api','forwardPartyOperation'],
    ['business-partners.parties-authority','business-partners','identity-tenancy.parties-authority','checkPartyAuthorization'],
    ['sales-pos.party-capture','sales-pos','business-partners.recipient-capture','captureSaleRecipient'],
  ]);
  for(const {claims,caller,audience,operationId} of workloads) {
    const [path,pointer] = claims.$ref.split('#/$defs/');
    assert.equal(resolve(files.auth,path),files.authorityTypes);
    const def = read(files.authorityTypes).$defs[pointer];
    assert.equal(def.additionalProperties,false);
    assert.deepEqual(['caller','aud','purpose'].map(k=>def.properties[k].const),[caller,audience,operationId]);
  }
  assert.equal(token['x-parties-security'].reuse,false);
  assert.equal(token['x-parties-security'].algorithm,'ES256');
  assert.equal(token['x-parties-security'].max_seconds,300);
  assert(token.description.startsWith(predecessor.paths[route].post.description));
  token.description = predecessor.paths[route].post.description;
  delete token['x-parties-security'];
  delete token['x-parties-workloads'];
  assert.equal(auth.info.version,'12.0.0');
  assert.deepEqual({...auth.info,version:predecessor.info.version,description:predecessor.info.description},predecessor.info);
  assert.deepEqual({...auth,info:predecessor.info},predecessor);

  const prev = read('common/errors/v12/error-catalog-v12.json'), catalog = read(files.errors);
  assert.equal(catalog.version,13);
  assert.deepEqual(catalog.errors.slice(0,prev.errors.length),prev.errors);
  const additions = catalog.errors.slice(prev.errors.length);
  assert.equal(additions.length,15);
  assert.equal(new Set(catalog.errors.map(r=>r.code)).size,catalog.errors.length);
  const referenced = new Set();
  for(const file of surfaces.slice(0,3)) {
    const contract = read(file);
    for(const operation of Object.values(contract.paths).flatMap(item=>Object.values(item))) {
      for(const [status,response] of Object.entries(operation.responses)) {
        const entry = status==='200'?response:contract.components.responses[response.$ref.split('/').at(-1)];
        assert.equal(entry.headers['Cache-Control'].schema.const,'no-store');
        if(status==='200')continue;
        const {schema,example} = entry.content['application/problem+json'];
        assert.equal(example.status,Number(status));
        const fault = schema.allOf[1];
        for(const {properties} of fault.oneOf??[fault]) {
          const code = properties.code.const;
          const row = catalog.errors.find(r=>r.code===code);
          assert(row.statuses.includes(Number(status)) && !row.deprecated,code);
          assert.equal(properties.status.const,Number(status));
          assert.equal(properties.retryable.const,row.retryable_by_default);
          assert.equal(properties.title.const,row.description);
          assert.equal(properties.detail,false);
          assert.equal(properties.errors,false);
          if(file===files.publicApi)assert.notEqual(row.exposure,'internal');
          referenced.add(code);
        }
      }
    }
  }
  for(const row of additions)assert(referenced.has(row.code),row.code);
});

const commands = [
  'node --test test/business-partners/*.test.mjs',
  'node scripts/business-partners/lint-v1.mjs',
  'node scripts/business-partners/prepare-v1.mjs .ci-artifacts/parties-ci',
  '.ci-artifacts/parties-ci/',
  'sh scripts/business-partners/validate-v1.sh .ci-artifacts/parties-ci',
  'node scripts/business-partners/admission-v1.mjs --revision "$GITHUB_SHA"',
];
function checkPipeline(jobs) {
  const source = jobs.validate_identity_catalog_contracts, schema = jobs.validate_identity_catalog_schema;
  assert(schema.needs.includes('validate_identity_catalog_contracts'));
  for(const job of [source,schema]) {
    assert.equal(job.if,"needs.validation_scope.outputs.mode == 'full'");
    assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    assert(!JSON.stringify(job).includes('continue-on-error'));
  }
  assert.equal(source.steps.find(s=>s.uses?.startsWith('actions/upload-artifact@')).with.name,
    'validate_identity_catalog_contracts');
  assert.equal(schema.steps.find(s=>s.uses?.startsWith('actions/download-artifact@')).with.name,
    'validate_identity_catalog_contracts');
  const admissions = Object.entries(jobs).flatMap(([name,job])=>job.steps.flatMap(step=>
    (step.run??'').split('\n').filter(line=>line.includes('business-partners/admission-v1.mjs'))
      .map(line=>[name,step.name,line])));
  assert.deepEqual(admissions,[['validate_identity_catalog_contracts','Run original validation commands',commands.at(-1)]]);
  for(const [i,command] of commands.entries()) {
    const lines = (i===4?schema:source).steps.flatMap(s=>(s.run??'').split('\n'));
    const matches = lines.filter(line=>i===3 ? line.startsWith('for path in ') && line.split(' ').includes(command)
      : line.trim()===command);
    assert.equal(matches.length,1,command);
  }
}
test('the same CI artifact carries every party suite to the isolated schema job',()=>{
  const {jobs} = parse(readFileSync(workflow,'utf8'));
  checkPipeline(jobs);
  for(const cmd of commands) {
    const broken = structuredClone(jobs);
    for(const job of Object.values(broken))for(const step of job.steps)
      if(step.run)step.run = step.run.replace(cmd,'omitted');
    assert.throws(()=>checkPipeline(broken),assert.AssertionError);
  }
  const command = commands.at(-1);
  for(const invalid of [command.replace('$GITHUB_SHA','HEAD'),command+'\n'+command]) {
    const broken = structuredClone(jobs);
    const step = broken.validate_identity_catalog_contracts.steps.find(s=>s.run?.includes(command));
    step.run = step.run.replace(command,()=>invalid);
    assert.throws(()=>checkPipeline(broken),assert.AssertionError);
  }
  const script = readFileSync('scripts/business-partners/validate-v1.sh','utf8');
  for(const file of [files.types,files.authorityTypes,files.event,files.errorSchema])
    assert(script.includes('jsonschema metaschema '+file));
  assert(script.includes('for suite in parties authority notice errors; do'));
  assert(script.includes('jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'));
});
