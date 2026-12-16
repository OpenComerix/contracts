import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {files,problem,read,resolve} from '../../scripts/tax-compliance/profile-v1.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {operationPointers,resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {authorityRoots,beforeTaxAuthorityV2,taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';
import {beforeTaxConsumers} from '../../tools/architecture/tax-profile-consumers.mjs';
import {sourceCommit} from '../../scripts/tax-compliance/authority-admission-v2.mjs';

const root = process.cwd();
const source = createGitReader()(root,sourceCommit);
const base = createGitReader()(root,'4300148212f869370d5262820283e9e5aefae270');
const current = worktreeReader(root);
const registry = 'registry/contracts.json', workflow = '.github/workflows/ci.yml';
const http = 'identity/http/private/v2/identity-tax-profile-authority-v2.yaml';
const schema = 'identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json';
const policy = 'tax-compliance/http/shared/v2/tax-profile-policy-v2.json';
const cases = 'identity/fixtures/tax-profile/v2/cases.json';
const route = '/internal/identity/tax-profile-authorizations';
const confirmation = 'checkTaxProfileAuthorization';
const operations = ['scheduleTaxProfile','correctScheduledTaxProfile'];
const doc = read(http), types = read(schema), rules = read(policy), vectors = read(cases);

test('source extends only the four intended roots and resolves the private reference graph',()=>{
  const prior = JSON.parse(base(registry)), candidate = JSON.parse(source(registry));
  const add = candidate.planned.slice(prior.planned.length);
  assert.deepEqual({...candidate,planned:candidate.planned.slice(0,prior.planned.length)},prior);
  assert.deepEqual(add.map(r=>[r.id,r.path,r.version,r.owner]),[
    ['identity.tax-profile.authority.v2',http,'2.0.0','identity-tenancy'],
    ['identity.tax-profile.authority.schema.v2',schema,'v2','identity-tenancy'],
    ['tax-compliance.profile.policy.v2',policy,'v2','tax-compliance'],
    ['identity.tax-profile.fixtures.v2',cases,'v2','identity-tenancy'],
  ]);
  assert.deepEqual(authorityRoots,add.map(row=>row.path));
  for(const domain of ['identity','tax-compliance'])
    assert.deepEqual(JSON.parse(source(domain+'/index.json')),domainIndex(candidate,domain));
  for(const row of add){
    assert.equal(row.status,'planned');
    assert.equal(row.materializeIn,'F2-01C');
    assert.equal(row.domain,row.path.split('/')[0]);
    assert.deepEqual(row.operations,[...operationPointers(read(row.path)).keys()]);
    const closure = resolveSelection(source,{...row,uriMappings:[]},
      {version:row.version,operations:[],pointers:['']},candidate);
    if(row.path===http)assert.deepEqual(new Set(closure.files.map(f=>f.path)),new Set([http,schema,problem]));
  }
  const registryIndex = 'registry/consumers/index.json';
  for(const path of [registryIndex,...JSON.parse(base(registryIndex)).consumers.map(row=>'registry/consumers/'+row.file),
    ...Object.values(files),problem])assert(beforeTaxConsumers(path,current(path)).equals(base(path)),path);
});

test('historical delta is exact, including maps and workflow, with no partial approval after drift',()=>{
  const snapshot = new Map([[registry,current(registry)]]);
  const allowed = new Set();
  taxProfileScope(allowed,snapshot.get(registry),path=>{
    assert(!snapshot.has(path));
    snapshot.set(path,current(path));
    return snapshot.get(path);
  });
  assert.deepEqual(allowed,new Set(snapshot.keys()));
  for(const path of [registry,'identity/index.json','tax-compliance/index.json','tax-compliance/README.md',workflow]){
    const bytes = snapshot.get(path);
    assert(beforeTaxAuthorityV2(path,bytes).equals(base(path)),path);
    const changed = Buffer.concat([bytes,Buffer.from(' ')]);
    assert.strictEqual(beforeTaxAuthorityV2(path,changed),changed);
  }
  for(const [path,replacement] of [[http,undefined],[policy,Buffer.from('{}')],[files.policy,undefined],
    [schema,Buffer.from('{}')],[cases,undefined],[workflow,base(workflow)],['identity/index.json',base('identity/index.json')]]){
    const pending = new Set();
    assert.throws(()=>taxProfileScope(pending,snapshot.get(registry),file=>{
      if(file!==path)return snapshot.get(file);
      if(replacement===undefined)throw Error('missing input');
      return replacement;
    }),/missing input|TAX_PROFILE_SOURCE_DRIFT/);
    assert.equal(pending.size,0);
  }
});

test('v2 only confirms future writes and preserves auth v11, delegation v1 and the full error catalog binding',()=>{
  assert.equal(doc.info.version,'2.0.0');
  assert.equal(doc.servers.length,1);
  assert.deepEqual(Object.keys(doc.paths),[route]);
  assert.deepEqual(Object.keys(doc.paths[route]),['post']);
  assert.deepEqual([...operationPointers(doc).keys()],[confirmation]);
  assert.equal(resolve(http,doc['x-policy-file']),policy);
  assert.equal(resolve(http,doc['x-error-catalog']),files.errors);
  assert.equal(resolve(policy,rules.extends),files.policy);
  assert.deepEqual(rules.operations,operations);
  assert.deepEqual(rules.confirmation,{method:'POST',path:'/api/v2'+route,operation_id:confirmation,
    workload:'tax-compliance.tax-authority',fallback:false,decision_ms_max:2000,reuse:false,automatic_retries:0});
  assert.equal(new URL(doc.servers[0].url+route).pathname,rules.confirmation.path);
  assert.equal(rules.production_enabled,false);
  const op = doc.paths[route].post, old = read(files.authority), previous = old.paths[route].post;
  const token = read(files.auth).paths['/internal/identity/oauth/token'].post;
  const profile = token['x-tax-profile-workloads'].find(p=>p.clientId===op['x-workload']);
  assert.equal(profile.operationId,confirmation);
  assert.equal(profile.claims.$ref.split('#').pop(),'/$defs/TaxAuthority');
  assert.equal(read(files.authorityTypes).$defs.TaxAuthority.properties.purpose.const,confirmation);
  assert.deepEqual(doc.components.securitySchemes,{workload:old.components.securitySchemes.workload});
  for(const key of ['security','parameters','x-workload'])assert.deepEqual(op[key],previous[key]);
  const {200:success,...errors} = op.responses;
  assert.deepEqual({...errors,200:previous.responses[200]},previous.responses);
  assert.deepEqual(success.headers,previous.responses[200].headers);
  assert.deepEqual(Object.keys(doc.components.responses).sort(),Object.values(errors).map(r=>r.$ref.split('/').pop()).sort());
  for(const key of Object.keys(doc.components.responses))assert.deepEqual(doc.components.responses[key],old.components.responses[key]);
  assert(op.requestBody.required);
  assert.equal(types.$id,'https://contracts.opencomerix.example/'+schema);
  for(const [kind,body] of [['AuthorizationRequest',op.requestBody],['Decision',success]]){
    const media = body.content['application/json'];
    const [path,fragment] = media.schema.$ref.split('#');
    assert.equal(resolve(http,path),schema);
    assert.equal(fragment,'/$defs/'+kind);
    for(const [valid,value] of [[true,media.example],[false,media['x-invalid-example']]])
      assert(vectors[kind].some(v=>v.valid===valid&&jcs(v.data)===jcs(value)));
    const def=types.$defs[kind], v1=read(files.authorityTypes).$defs[kind];
    assert.deepEqual(def.required,kind==='Decision'?[...v1.required,'protected_through']:v1.required);
    assert.deepEqual(new Set(def.required),new Set(Object.keys(def.properties)));
    assert.equal(def.additionalProperties,false);
    assert.deepEqual(def.properties.operation.enum,operations);
    for(const key of v1.required){
      if(['operation','branch_id','permission','step_up_at','step_up_expires_at','zone',
          'recipient','establishment_branch_ids','establishment_branches_sha256','first_received_at'].includes(key))continue;
      assert.deepEqual(def.properties[key],v1.properties[key]);
    }
  }
  const {Decision,AuthorizationRequest}=types.$defs;
  assert.deepEqual(Decision.properties.zone,read(files.authorityTypes).$defs.Decision.properties.zone.oneOf[0]);
  assert.equal(Decision.properties.permission.const,'tax.profile.manage');
  assert.equal(AuthorizationRequest.properties.recipient.const,'tax-compliance.user-api');
  assert.equal(Decision.properties.protected_through.format,'date');
  assert.equal(rules.privacy.protected_through,'RESTRICTED');
});

test('positive bindings use the exact v1 bodies, establishment set and attempt, without changing canonicalization',()=>{
  for(const [i,operation] of operations.entries()){
    const sample = name=>vectors[name].find(v=>v.valid&&v.data.operation===operation).data;
    const request=sample('AuthorizationRequest'),decision=sample('Decision');
    const body=read(files.fixtures)[i?'Correct':'Schedule'].find(v=>v.valid).data;
    const {organization_id}=request, {path}=read(files.policy).operations.find(o=>o.operation===operation);
    const expected=hash(jcs({canonicalization_version:'tax-profile-v1',organization_id,operation,
      method:'POST',path,query:{organization_id},body,idempotency_key:body.operation_id,original_request_sha256:null}));
    const ids=body.declaration.establishments.map(e=>e.branch_id).sort();
    assert.equal(request.request_sha256,expected);
    assert.deepEqual(request.establishment_branch_ids,ids);
    assert.equal(decision.establishment_branches_sha256,hash(jcs(ids)));
    for(const field of ['organization_id','operation','attempt_id','canonicalization_version',
      'branch_id','request_sha256','first_received_at'])assert.equal(decision[field],request[field]);
    assert.equal(decision.zone.branch_id,body.branch_id);
    assert.equal(decision.zone.time_zone_version,body.expected_time_zone_version);
    assert.equal(decision.protected_through,'2026-12-16');
    assert(body.valid_from>decision.protected_through);
  }
});

test('civil examples protect both cuts, including an unlisted active branch and an already reached day',()=>{
  assert.equal(rules.calendar.boundary,'inclusive');
  assert.deepEqual(rules.reservation.serialized_with,['create','deactivate','reactivate','change_time_zone']);
  const grant = vectors.Decision[0].data;
  const date = timeZone=>new Intl.DateTimeFormat('sv-SE',{timeZone}).format(new Date(grant.checked_at));
  const editor = date(grant.zone.iana_zone), unlisted=date('Pacific/Kiritimati');
  assert(editor<unlisted);
  const latest = (...days)=>days.sort().at(-1);
  const cutoff = latest(editor,unlisted);
  assert.equal(cutoff,grant.protected_through);
  assert.equal(latest(cutoff,editor),cutoff);
  const future = (from,old)=>from>cutoff&&(!old||old>cutoff);
  assert(!future(unlisted));
  assert(!future('2027-01-01',unlisted));
  assert(future('2027-01-02','2027-01-01'));
  const remaining = (transition,credentials,elapsed)=>Math.min(
    rules.confirmation.decision_ms_max,transition,credentials)-elapsed;
  assert.equal(remaining(5000,7000,0),2000);
  assert.equal(remaining(39,5000,39),0);
  assert.equal(remaining(5000,7,8),-1);
});

const build = 'validate_identity_catalog_contracts', native = 'validate_identity_catalog_schema';
const out = '.ci-artifacts/tax-profile-ci';
const prepare = 'scripts/tax-compliance/prepare-authority-v2.mjs', validate = 'scripts/tax-compliance/validate-authority-v2.sh';
const commands = [
  [build,'node --test test/tax-compliance/*.test.mjs'],
  [build,'node scripts/validate-redocly-no-warnings.mjs '+http],
  [build,'node '+prepare+' '+out],
  [build,'node scripts/tax-compliance/authority-admission-v2.mjs --revision "$GITHUB_SHA"'],
  [native,'sh '+validate+' '+out],
];
function coverage(jobs){
  const run = (job,name='Run original validation commands')=>{
    assert.equal(job.if,"needs.validation_scope.outputs.mode == 'full'");
    assert.equal(job['continue-on-error'],undefined);
    const steps=job.steps.filter(step=>step.name===name);
    assert.equal(steps.length,1);
    assert.equal(steps[0]['continue-on-error'],undefined);
    assert(!Object.hasOwn(steps[0],'if')||steps[0].if==='success()');
    return steps[0].run;
  };
  for(const [key,line] of commands){
    assert.equal(run(jobs[key]).split('\n').filter(item=>item===line).length,1,line);
  }
  assert(jobs[native].needs.includes(build));
  assert(run(jobs[build],'Package original artifact paths').includes(' '+out+'/ '));
  assert(run(jobs[native]).includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
}

test('full CI keeps one execution of each entry, with exact Redocly and native fixture inputs',()=>{
  const {jobs}=parse(current(workflow).toString());
  coverage(jobs);
  for(const [job,line] of [...commands,[build,' '+out+'/ ']]){
    const changed=structuredClone(jobs);
    for(const step of changed[job].steps)if(step.run)step.run=step.run.replace(line,'');
    assert.throws(()=>coverage(changed));
  }
  for(const [file,inputs] of [
    [prepare,[schema,cases,'$defs:schema.$defs','Object.entries(vectors)','authority-v2.']],
    [validate,['set -eu','jsonschema metaschema '+schema,'jsonschema metaschema "$1/authority-v2.schema.json"',
      'jsonschema test "$1/authority-v2.tests.json" --format-assertion --resolve "$1/authority-v2.schema.json"']],
    ['scripts/validate-redocly-no-warnings.mjs',['@redocly/cli@2.53.3','report.totals.errors !== 0','report.totals.warnings !== 0']],
  ]){
    const script=current(file).toString();
    const check=body=>inputs.forEach(input=>assert(body.includes(input),input));
    check(script);
    for(const item of inputs)assert.throws(()=>check(script.replaceAll(item,'')));
  }
});
