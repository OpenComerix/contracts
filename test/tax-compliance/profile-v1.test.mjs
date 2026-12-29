import {ingressPaths,followUpPaths,authorityPaths,electronicPaths} from '../../tools/architecture/electronic-history.mjs';
import {homologationPaths} from '../../tools/architecture/homologation-history.mjs';
import {discountPaths} from '../../tools/architecture/manual-discount-history.mjs';
import {caePaths} from '../../tools/architecture/cae-history.mjs';
import {partiesPaths} from '../../tools/architecture/parties-history.mjs';
import {resolvedPaths} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {deliveryPaths} from '../../tools/architecture/delivery-history.mjs';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {Parser} from '@asyncapi/parser';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {files,read,resolve,noticeSchema,envelope,problem} from '../../scripts/tax-compliance/profile-v1.mjs';
import {operationPointers,resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {sourceCommit} from '../../scripts/tax-compliance/profile-admission-v1.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {authorityRoots,beforeTaxProfile,taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';
import {taxConsumerPaths} from '../../tools/architecture/tax-profile-consumers.mjs';

const registryFile = 'registry/contracts.json';
const source = createGitReader()(process.cwd(),sourceCommit);
const registry = JSON.parse(source(registryFile));
const policy = read(files.policy);
const fixtures = read(files.fixtures);
const proofs = read(files.proofs);
const authority = read(files.authorityTypes).$defs;
const sample = (name,source=fixtures) => source[name].find(item=>item.valid).data;
const proof = name => sample(name,proofs);
const operations = ['getTaxProfile','listTaxProfileHistory','getTaxProfileRevision','createTaxProfile',
  'scheduleTaxProfile','correctScheduledTaxProfile','getTaxProfileOperation','captureTaxProfile'];
const privateOps = read(files.privateApi);
const local = {local:true};

test('source has exact intentions and resolvable graphs, without admission or consumer changes',()=>{
  const rows = registry.planned.filter(row=>row.materializeIn==='F2-01B');
  assert.deepEqual(rows.map(row=>row.path),Object.values(files));
  const prior = JSON.parse(beforeTaxProfile(registryFile,source(registryFile)));
  assert.deepEqual({...registry,planned:registry.planned.filter(row=>!rows.includes(row))},prior);
  for(const domain of ['identity','tax-compliance','common'])
    assert.deepEqual(JSON.parse(source(domain+'/index.json')),domainIndex(registry,domain));
  const parentAuth = registry.contracts.find(r=>r.id==='identity.internal-auth.v10');
  const mapping = {uri:read(envelope).$id,path:envelope};
  for(const row of rows){
    assert.equal(row.status,'planned');
    assert(!registry.contracts.some(old=>old.id===row.id||old.path===row.path));
    assert.deepEqual(row.operations,[...operationPointers(read(row.path)).keys()]);
    const uriMappings = row.path===files.auth ? parentAuth.uriMappings :
      [files.event,files.asyncApi].includes(row.path) ? [mapping] : [];
    const {files:closure} = resolveSelection(worktreeReader(process.cwd()),{...row,uriMappings},
      {version:row.version,operations:[],pointers:['']},registry);
    const paths = closure.map(file=>file.path);
    if(row.path===files.asyncApi)assert(paths.includes(files.event)&&paths.includes(envelope));
    if(row.path===files.auth)assert(paths.includes(files.authorityTypes));
    if([files.privateApi,files.publicApi,files.authority].includes(row.path))assert(paths.includes(problem));
  }
});

test('only exact metadata projects and the source scope rejects drift on a fresh read',()=>{
  const bytes = readFileSync(registryFile);
  const allowed = new Set(), visits = new Set([registryFile]);
  taxProfileScope(allowed,bytes,file=>{
    assert(!visits.has(file));
    visits.add(file);
    return readFileSync(file);
  },local);
  assert.deepEqual(allowed,new Set([...ingressPaths,...followUpPaths,...authorityPaths,...electronicPaths,...homologationPaths,...deliveryPaths,...caePaths,...discountPaths,...resolvedPaths,...partiesPaths,...taxConsumerPaths,registryFile,'common/index.json','identity/index.json',
    'tax-compliance/index.json','tax-compliance/README.md','.github/workflows/ci.yml',...Object.values(files),...authorityRoots]));
  assert.deepEqual(allowed,visits);
  for(const path of [registryFile,'common/index.json','identity/index.json','.github/workflows/ci.yml']){
    const raw = readFileSync(path);
    assert.notStrictEqual(beforeTaxProfile(path,raw,local),raw);
    const altered = Buffer.concat([raw,Buffer.from(' ')]);
    assert.strictEqual(beforeTaxProfile(path,altered,local),altered);
    const crlf = Buffer.from(raw.toString().replaceAll('\r\n','\n').replaceAll('\n','\r\n'));
    assert.strictEqual(beforeTaxProfile(path,crlf),crlf);
  }
  const rejected = new Set();
  assert.throws(()=>taxProfileScope(rejected,bytes,p=>p===files.policy?Buffer.from('{}'):readFileSync(p),local),
    /TAX_PROFILE_SOURCE_DRIFT/);
  assert.equal(rejected.size,0);
});

test('OAuth and the error catalog preserve earlier readers and isolate all four workload audiences',()=>{
  const auth = read(files.auth), previous = read('identity/http/private/v10/identity-internal-auth-v10.yaml');
  const route = '/internal/identity/oauth/token';
  const token = auth.paths[route].post, old = previous.paths[route].post;
  assert.equal(auth.info.version,'11.0.0');
  const profiles = token['x-tax-profile-workloads'];
  assert.equal(profiles.length,4);
  for(const key of ['clientId','audience','operationId'])assert.equal(new Set(profiles.map(p=>p[key])).size,4);
  for(const p of profiles){
    const [path,name] = p.claims.$ref.split('#/$defs/');
    assert.equal(resolve(files.auth,path),files.authorityTypes);
    const claims = authority[name].properties;
    assert.deepEqual([claims.aud.const,claims.caller.const,claims.purpose.const],[p.audience,p.caller,p.operationId]);
    assert.equal(proof(name).type,'service');
  }
  assert.equal(token['x-tax-profile-security'].reuse,false);
  assert(token.description.startsWith(old.description));
  delete token['x-tax-profile-workloads'];
  delete token['x-tax-profile-security'];
  token.description = old.description;
  auth.info.version = previous.info.version;
  auth.info.description = previous.info.description;
  assert.deepEqual(auth,previous);
  const catalog = read(files.errors), prior = read('common/errors/v11/error-catalog-v11.json');
  assert.equal(catalog.version,12);
  assert.deepEqual(catalog.errors.slice(0,prior.errors.length),prior.errors);
  assert.equal(new Set(catalog.errors.map(x=>x.code)).size,catalog.errors.length);
});

test('public and private routes have exact credentials, methods, permissions, bindings and examples',()=>{
  assert.deepEqual(policy.operations.map(o=>o.operation),operations);
  assert.equal(policy.production_enabled,false);
  assert.equal(policy.security.budgets.reuse,false);
  assert.equal(policy.security.budgets.automatic_retries,0);
  for(const file of [files.publicApi,files.privateApi,files.authority]){
    const doc = read(file), identity = file===files.authority, pub = file===files.publicApi;
    const names = identity?['createTaxProfileDelegation','checkTaxProfileAuthorization']:operations.slice(0,pub?7:8);
    assert.deepEqual([...operationPointers(doc).keys()],names);
    assert.equal(resolve(file,doc['x-policy-file']),files.policy);
    assert.equal(resolve(file,doc['x-error-catalog']),files.errors);
    const source = identity?proofs:fixtures;
    const checkMedia = content=>{
      const media = content['application/json'];
      const [path,name] = media.schema.$ref.split('#/$defs/');
      assert.equal(resolve(file,path),identity?files.authorityTypes:files.types);
      for(const [valid,data] of [[true,media.example],[false,media['x-invalid-example']]])
        assert(source[name].some(v=>v.valid===valid&&jcs(v.data)===jcs(data)),name);
    };
    for(const [i,[path,item]] of Object.entries(doc.paths).entries()){
      const [[method,op]] = Object.entries(item);
      assert.equal(Object.keys(item).length,1);
      const headers = op.parameters.map(p=>p.name);
      const write = !identity && i>=3 && i<=5;
      assert.deepEqual(op.security,[pub?{session:[]}:identity?
        i===0?{workload:[],session:[]}:{workload:[]}:{workload:[],delegation:[]}]);
      assert.equal(headers.includes('X-OC-Client-Signal'),!identity&&!pub);
      assert.equal(headers.includes('Idempotency-Key'),write);
      for(const h of ['Origin','X-CSRF-Token'])assert.equal(headers.includes(h),pub&&write);
      if(!identity){
        const rule = policy.operations[i];
        assert.equal(rule.method,method.toUpperCase());
        assert.equal(rule.path,'/api/v1'+path);
        assert.equal(rule.mutation,write);
        assert.equal(rule.temporal,[0,3,4,5,7].includes(i));
        assert.equal(rule.step_up,write||i===6);
        assert.equal(rule.permission,rule.step_up?'tax.profile.manage':'tax.profile.read');
        assert.equal(op['x-permission'],rule.permission);
        assert.equal(op['x-step-up'],rule.step_up);
        assert.equal(op['x-workload'],pub?undefined:i===7?'gateway-bff.tax-capture':'gateway-bff.tax-profile');
        assert(op.parameters.some(p=>p.name==='organization_id'&&p.required&&p.in==='query'));
        if(i===6)for(const h of ['X-OC-Original-Request-SHA256','X-OC-Operation-Id','original_action'])
          assert(op.parameters.some(p=>p.name===h&&p.required));
        if(pub)assert.deepEqual(op.requestBody,privateOps.paths[path][method].requestBody);
      }
      assert.equal(Boolean(op.requestBody),method==='post');
      if(op.requestBody)checkMedia(op.requestBody.content);
      const ok = op.responses[write?201:200];
      checkMedia(ok.content);
      if(write){
        assert(ok.headers.Location.required && ok.headers['Idempotency-Replayed'].required);
        assert.equal(ok.content['application/json'].example.change,op.operationId);
      }
      for(const [status,value] of Object.entries(op.responses)){
        const res = value.$ref?doc.components.responses[value.$ref.split('/').pop()]:value;
        assert.equal(res.headers['Cache-Control'].schema.const,'no-store');
        if(status==='429')assert(res.headers['Retry-After'].required);
        if(Number(status)<400)continue;
        const media = res.content['application/problem+json'];
        assert.equal(media.example.status,Number(status));
        if(pub)assert.doesNotMatch(JSON.stringify(media),/platform_workload|tax_delegation/);
      }
    }
  }
});

test('canonical request and synthetic signed delegation bind tenant, authority, attempt and original bytes',()=>{
  const request = proof('DelegationRequest'), claims = proof('DelegationClaims'), decision = proof('Decision');
  const body = sample('Create'), organization_id = request.organization_id;
  const canonical = {canonicalization_version:'tax-profile-v1',organization_id,operation:'createTaxProfile',
    method:'POST',path:'/api/v1/tax-profiles',query:{organization_id},body,
    idempotency_key:body.operation_id,original_request_sha256:null};
  assert.deepEqual(Object.keys(canonical),policy.canonicalization.keys);
  const fingerprint = input=>hash(jcs(input));
  assert.equal(fingerprint(canonical),request.request_sha256);
  assert.equal(fingerprint({...canonical,body:Object.fromEntries(Object.entries(body).reverse())}),request.request_sha256);
  for(const delta of [{organization_id:body.branch_id},{operation:'scheduleTaxProfile'},{method:'GET'},
    {path:canonical.path+'/'},{query:{}},{body:{...body,reason:'otra'}},{idempotency_key:organization_id},
    {canonicalization_version:'v2'},{original_request_sha256:'0'.repeat(64)}])
    assert.notEqual(fingerprint({...canonical,...delta}),request.request_sha256);
  assert.equal(hash(request.client_signal),claims.signal_sha256);
  assert.equal(claims.exp-claims.iat,policy.security.budgets.delegation_seconds);
  assert.equal(Date.parse(decision.step_up_expires_at)-Date.parse(decision.step_up_at),900000);
  const {privateKey,publicKey} = generateKeyPairSync('ec',{namedCurve:'P-256'});
  const encode = obj=>Buffer.from(jcs(obj)).toString('base64url');
  const message = data=>Buffer.from(encode({alg:'ES256',typ:'tax-profile-delegation+jwt',kid:'test'})+'.'+encode(data));
  const signature = sign('sha256',message(claims),{key:privateKey,dsaEncoding:'ieee-p1363'});
  const valid = data=>verify('sha256',message(data),{key:publicKey,dsaEncoding:'ieee-p1363'},signature);
  assert(valid(claims));
  for(const delta of [{aud:'sales-pos'},{request_sha256:'0'.repeat(64)},{organization_id:body.branch_id},
    {attempt_id:organization_id},{signal_sha256:hash('x')},{permission:'tax.profile.read'}])assert(!valid({...claims,...delta}));

  // Contract oracle only. Identity owns single use and the live version check.
  const accepts = (d,elapsed=0,consumed=false)=>{
    const at = Date.parse(d.checked_at)+elapsed;
    return !consumed && d.authorized && elapsed<d.valid_for_ms && at<claims.exp*1000 &&
      at<Date.parse(d.step_up_expires_at) && d.zone.branch_id===body.branch_id &&
      d.zone.time_zone_version===body.expected_time_zone_version &&
      Object.keys(claims).filter(k=>Object.hasOwn(decision,k)).every(k=>jcs(claims[k])===jcs(d[k]));
  };
  assert(accepts(decision));
  assert(!accepts(decision,decision.valid_for_ms));
  assert(!accepts(decision,0,true));
  for(const k of Object.keys(decision.versions))
    assert(!accepts({...decision,versions:{...decision.versions,[k]:'2'}}));
  for(const delta of [{organization_id:body.branch_id},{permission:'tax.profile.read'},{mfa:false},
    {zone:{...decision.zone,time_zone_version:'2'}},{request_sha256:hash('tampered')},{attempt_id:organization_id}])
    assert(!accepts({...decision,...delta}));
});

test('append-only examples distinguish correction, stable receipts, absence and unavailable capture',()=>{
  const receipts = fixtures.Receipt.filter(v=>v.valid).map(v=>v.data);
  const writes = ['Create','Schedule','Correct'].map(name=>sample(name));
  assert.equal(new Set(writes.map(w=>w.operation_id)).size,3);
  for(const [i,w] of writes.entries()){
    assert.equal(w.expected_version,i);
    assert.equal(receipts[i].version,i+1);
    assert.equal(receipts[i].valid_from,w.valid_from);
    assert.equal(receipts[i].operation_id,w.operation_id);
  }
  assert.equal(writes[2].replaces_revision_id,receipts[1].revision_id);
  assert.deepEqual(sample('Outcome').receipt,receipts[0]);
  assert.deepEqual(new Set(fixtures.Outcome.filter(v=>v.valid).map(v=>v.data.state)),
    new Set(['committed','pending','absent','expired','rejected']));
  assert.equal(sample('Effective').current.revision.verification.state,'declared');
  assert.equal(sample('CaptureResult').result.state,'unavailable');
  const capture = fixtures.CaptureResult.find(v=>v.valid&&v.data.result.state==='resolved').data;
  assert.equal(capture.result.verification,'verified');
  assert.equal(capture.operation_id,vector(fixtures.CaptureRequest,'captura con cobertura completa sintética').operation_id);
  assert.equal(capture.day_policy,'sales-branch-local-day-v1');
  assert.notEqual(capture.result.revision_id,receipts[0].revision_id);
  for(const key of ['reason','actor_ref','establishments','evidence','account_ref'])assert(!(key in capture.result));
});

test('every field has a retention rule and the asynchronous notice contains no declaration',async()=>{
  for(const [scope,docs] of Object.entries({profile:[files.types],identity:[files.authorityTypes],event:[files.event,envelope]})){
    const names = new Set();
    function collect(node){
      if(!node||typeof node!=='object')return;
      for(const name of Object.keys(node.properties??{}))names.add(name);
      Object.values(node).forEach(collect);
    }
    for(const path of docs)collect(read(path));
    const map = policy.privacy.fields[scope];
    assert.deepEqual(new Set(Object.keys(map)),names);
    for(const classification of Object.values(map)){
      const rule = policy.privacy.classes[classification];
      assert(rule.classification && rule.retention && rule.purpose);
    }
  }
  for(const name of ['delegation_jwt','client_signal','signal_sha256','jti'])
    assert.equal(policy.privacy.fields.identity[name],'secret');
  const doc = read(files.asyncApi), event = sample('Notice');
  assert.equal(doc.asyncapi,'3.0.0');
  assert.deepEqual(doc['x-delivery'].consumers,[]);
  assert.deepEqual(doc['x-delivery'].queues,[]);
  const payload = doc.components.messages[event.event_type].payload;
  assert.equal(resolve(files.asyncApi,payload.schema.$ref),files.event);
  payload.schema = noticeSchema();
  assert.deepEqual(Object.keys(payload.schema.allOf[1].properties.payload.properties),['revision_id','valid_from','change']);
  assert.equal(event.causation_id,sample('Create').operation_id);
  assert.equal(event.aggregate_version,sample('Receipt').version);
  const {document,diagnostics} = await new Parser().parse(doc);
  assert(document&&diagnostics.every(x=>x.severity>1),JSON.stringify(diagnostics.map(x=>[x.code,x.severity,x.path])));
});

const vector = (vectors,description) => {
  const entry = vectors.find(v=>v.valid && v.description===description);
  assert(entry,description);
  return entry.data;
};

test('one authorization binds the exact establishment set and checks every branch in the active tenant',()=>{
  const name = 'dos establecimientos propios';
  const write = vector(fixtures.Create,name);
  const requests = ['DelegationRequest','AuthorizationRequest'].map(key=>vector(proofs[key],name));
  const signed = ['Delegation','DelegationClaims','Decision'].map(key=>vector(proofs[key],name));
  const {organization_id,operation} = requests[0];
  const ids = write.declaration.establishments.map(e=>e.branch_id).sort();
  assert.equal(ids.length,2);
  const foreign = proof('Decision').account_ref;
  const otherTenant = proof('Decision').device_ref;
  // Synthetic ownership and scope, not a substitute for Identity's database checks.
  const owners = new Map([...ids.map(id=>[id,organization_id]),[foreign,otherTenant]]);
  const allowed = new Set(ids);
  const canonical = body=>hash(jcs({canonicalization_version:'tax-profile-v1',organization_id,operation,
    method:'POST',path:'/api/v1/tax-profiles',query:{organization_id},body,
    idempotency_key:body.operation_id,original_request_sha256:null}));
  const check = (body,request,grant)=>{
    const all = body.declaration.establishments.map(e=>e.branch_id).sort();
    assert.equal(new Set(all).size,all.length,'duplicate establishment');
    assert.deepEqual(request.establishment_branch_ids,all,'incomplete set');
    assert.equal(grant.establishment_branches_sha256,hash(jcs(all)),'set digest');
    assert.equal(request.branch_id,body.branch_id);
    assert.equal(grant.branch_id,request.branch_id);
    assert.equal(request.organization_id,organization_id);
    assert.equal(grant.organization_id,organization_id);
    assert.equal(request.request_sha256,canonical(body));
    assert.equal(grant.request_sha256,request.request_sha256);
    assert.equal(grant.attempt_id,request.attempt_id);
    for(const id of new Set([body.branch_id,...all])) {
      assert.equal(owners.get(id),organization_id,'tenant');
      assert(allowed.has(id),'scope');
    }
  };
  const [delegate,confirm] = requests;
  const [grant,claims,decision] = signed;
  check(write,delegate,grant);
  check(write,confirm,claims);
  check(write,confirm,decision);
  assert.throws(()=>check(write,{...confirm,establishment_branch_ids:[ids[0]]},claims),/incomplete set/);
  assert.throws(()=>check(write,confirm,{...decision,establishment_branches_sha256:hash(jcs([ids[0]]))}),/set digest/);
  const altered = structuredClone(write);
  altered.declaration.establishments[1].branch_id = foreign;
  const mixed = [ids[0],foreign].sort();
  const request_sha256 = canonical(altered);
  for(const [request,response] of [[delegate,grant],[confirm,decision]]) {
    assert.throws(()=>check(altered,{...request,request_sha256,establishment_branch_ids:mixed},
      {...response,request_sha256,establishment_branches_sha256:hash(jcs(mixed))}),/tenant/);
  }
  altered.declaration.establishments[1].branch_id = ids[0];
  assert.throws(()=>check(altered,confirm,decision),/duplicate establishment/);
  allowed.delete(ids[1]);
  assert.throws(()=>check(write,confirm,decision),/scope/);
  owners.set(ids[1],otherTenant);
  assert.throws(()=>check(write,confirm,decision),/tenant/);
});

test('effective GET observes the zone; capture needs the zone at first receipt or explicit unavailability',()=>{
  const effective = sample('Effective');
  const observed = vector(proofs.Decision,'lectura sin administración');
  assert.deepEqual(observed.zone,effective.branch);
  for(const file of [files.publicApi,files.privateApi]){
    const get = read(file).paths['/tax-profiles/effective'].get;
    assert.deepEqual(get.parameters.filter(p=>p.in==='query').map(p=>p.name),['organization_id','branch_id','as_of']);
    assert.equal(get.requestBody,undefined);
  }
  const body = sample('CaptureRequest');
  const decision = vector(proofs.Decision,'captura histórica');
  const request_sha256 = hash(jcs({canonicalization_version:'tax-profile-v1',organization_id:decision.organization_id,
    operation:'captureTaxProfile',method:'POST',path:'/api/v1/internal/tax-profiles/captures',
    query:{organization_id:decision.organization_id},body,idempotency_key:null,original_request_sha256:null}));
  for(const key of ['DelegationRequest','Delegation','DelegationClaims','AuthorizationRequest','Decision']) {
    const binding = vector(proofs[key],'captura histórica');
    assert.equal(binding.first_received_at,body.first_received_at);
    assert.equal(binding.request_sha256,request_sha256);
    assert.equal(binding.branch_id,body.branch_id);
  }
  const resolveZone = d=>{
    assert.equal(d.first_received_at,body.first_received_at,'historical instant');
    assert.equal(d.zone.branch_id,body.branch_id);
    if(d.zone.reason==='zone_history_unavailable')return {branch:{branch_id:d.branch_id},business_date:null,
      result:{state:'unavailable',reason:d.zone.reason}};
    assert.equal(d.zone.time_zone_version,body.expected_time_zone_version,'zone version');
    return d.zone;
  };
  assert.deepEqual(resolveZone(decision),sample('CaptureResult').branch);
  assert.throws(()=>resolveZone({...decision,first_received_at:null}),/historical instant/);
  assert.throws(()=>resolveZone({...decision,zone:{...decision.zone,time_zone_version:'2'}}),/zone version/);
  const {branch,business_date,result} = vector(fixtures.CaptureResult,'sin historia de zona');
  assert.deepEqual(resolveZone(vector(proofs.Decision,'sin historia de zona')),{branch,business_date,result});
});

test('field rejections preserve a safe, closed problem across both surfaces and all writes',()=>{
  let shared;
  for(const doc of [read(files.publicApi),privateOps]){
    for(const rule of policy.operations.filter(item=>item.mutation)){
      const ref = doc.paths[rule.path.slice('/api/v1'.length)].post.responses[422].$ref;
      const media = doc.components.responses[ref.split('/').pop()].content['application/problem+json'];
      shared ??= media;
      assert.deepEqual(media,shared);
      assert.equal(media.example.code,'tax_validation_failed');
      const restriction = media.schema.allOf[1];
      assert(restriction.required.includes('errors'));
      const list = restriction.properties.errors;
      assert.equal(list.minItems,1);
      assert.equal(list.maxItems,32);
      assert.equal(list.items.additionalProperties,false);
      assert.equal(list.items.properties.message.const,'Revisá este campo.');
    }
  }
});

test('only evidence for the same revision, subjects and applicable jurisdictions resolves a capture',()=>{
  const partial = vector(fixtures.Revision,'revisión con verificación parcial');
  const full = vector(fixtures.Revision,'cobertura completa sintética');
  const snapshot = vector(fixtures.CaptureResult,'captura verificada sintética');
  const {business_date:day,captured_at} = snapshot;
  // Synthetic pilot requirements are independent of the submitted declaration.
  const jurisdictions = new Map([['AR','national'],['AR-X','province'],['TEST-M','municipality']]);
  const active = row=>row.valid_from<=day && (row.valid_to===null||day<row.valid_to);
  function covered(revision){
    const d = revision.declaration;
    const checks = revision.verification.evidence;
    const proves = (scope,subject)=>checks.some(e=>e.revision_id===revision.revision_id &&
      e.scope===scope && e.subject_ref===subject && active(e) && e.verified_at<=captured_at &&
      e.source.kind===(scope==='professional_rule'?'professional_review':'official_record'));
    if(!proves('tax_identity',d.source_ref)||!proves('professional_rule',d.source_ref))return false;
    for(const [code,level] of jurisdictions){
      if(!d.jurisdictions.some(j=>j.level===level&&j.code===code&&active(j)))return false;
      if(!d.registrations.some(r=>r.jurisdiction_code===code&&active(r)))return false;
      if(!d.activities.some(a=>a.jurisdiction_code===code&&active(a)))return false;
    }
    const subjects = new Set();
    for(const [scope,key] of [['jurisdiction','jurisdictions'],['registration','registrations'],['activity','activities']]){
      for(const entry of d[key].filter(active)){
        if(subjects.has(entry.source_ref)||!proves(scope,entry.source_ref))return false;
        subjects.add(entry.source_ref);
      }
    }
    return revision.verification.state==='verified';
  }
  assert(!covered(partial));
  assert.equal(partial.verification.state,'declared');
  assert.equal(sample('CaptureResult').result.reason,'verification_required');
  assert(covered(full));
  for(const field of ['profile_id','revision_id','version','valid_from'])assert.equal(snapshot.result[field],full[field]);
  for(const field of ['cuit','legal_name','fiscal_address','vat_condition','jurisdictions','registrations','activities'])
    assert.deepEqual(snapshot.result[field],full.declaration[field]);
  const checks = full.verification.evidence;
  for(const entry of checks){
    assert(!covered({...full,verification:{state:'verified',evidence:checks.filter(e=>e!==entry)}}));
  }
  for(const patch of [{valid_to:day},{revision_id:partial.revision_id},{verified_at:'2027-01-01T00:00:00Z'}]){
    const incomplete = structuredClone(full);
    Object.assign(incomplete.verification.evidence.at(-1),patch);
    assert(!covered(incomplete));
  }
  const missingLocal = structuredClone(full);
  missingLocal.declaration.jurisdictions.pop();
  assert(!covered(missingLocal));
});
