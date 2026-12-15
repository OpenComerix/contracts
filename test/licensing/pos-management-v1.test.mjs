import {beforeTaxProfile} from '../../tools/architecture/tax-profile-history.mjs';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {beforeManagement,managementScope} from '../../tools/architecture/pos-management-history.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';

const read=p=>beforeTaxProfile(p,readFileSync(new URL('../../'+p,import.meta.url)),{local:true});
const json=p=>JSON.parse(read(p));
const digest=o=>createHash('sha256').update(jcs(o)).digest('hex');
const registry='registry/contracts.json';
const files=[
  "identity/http/public/v1/identity-pos-management-v1.yaml",
  "identity/http/private/v1/identity-pos-management-v1.yaml",
  "identity/http/shared/v1/identity-pos-management-v1.schema.json",
  "identity/http/private/v10/identity-internal-auth-v10.yaml",
  "licensing/http/private/v1/licensing-pos-management-v1.yaml",
  "licensing/http/shared/v1/licensing-pos-management-v1.schema.json",
  "licensing/http/shared/v1/licensing-pos-management-policy-v1.json",
  "licensing/fixtures/pos-management/v1/cases.json"
];
const [pub,priv,types,oauth,licensing,wire,policy,cases]=files.map(json);
const example=name=>cases[name][0].data;
const permission='licensing.pos.manage';

test('holder routes are isolated from register, shift, quota, sales and recovery paths',()=>{
  const operations=['listPosManagement','getPosManagementResult','createLogicalPos',
    'reservePos','activatePos','releasePosReservation','revokePos','transferPos'];
  for(const [i,api] of [pub,priv].entries()){
    assert.deepEqual(api.security,i?[{workload:[],session:[]}]:[{session:[]}]);
    assert.deepEqual(Object.keys(api.paths),Object.keys(pub.paths));
    assert.equal(Object.keys(api.paths).length,operations.length);
    for(const [n,[path,item]] of Object.entries(api.paths).entries()){
      assert(path.startsWith('/identity/pos-management'));
      assert.deepEqual(Object.keys(item),[n<2?'get':'post']);
      const op=Object.values(item)[0];
      assert.equal(op.operationId,operations[n]);
      assert.equal(op['x-permission'],permission);
      assert(op['x-holder-only']&&op['x-current-mfa']);
      assert(!op.security);
      const headers=op.parameters.filter(p=>p.in==='header'&&p.required).map(p=>p.name);
      assert.deepEqual(headers,i?(n<2?['X-OC-Client-Signal']:['Idempotency-Key','X-OC-Client-Signal']):
        (n<2?[]:['Idempotency-Key','Origin','X-CSRF-Token']));
      assert.equal(Boolean(op.requestBody),n>=2);
      for(const response of Object.values(op.responses))
        assert.equal(response.headers['Cache-Control'].schema.const,'no-store');
    }
  }
  assert.deepEqual(licensing.security,[{workload:[],managementProof:[]}]);
  assert.equal(Object.keys(licensing.paths).length,1);
  for(const surface of [pub,priv,licensing])assert.equal(surface['x-pos-management'].$ref,'../../../../'+files[6]);
  for(const shape of [types,wire])assert.doesNotMatch(JSON.stringify(shape),/grant_extra|revoke_extra|finalizeOnlineSale/);
  for(const k of ['Create','Activate','Transfer'])assert.equal(types.$defs[k].additionalProperties,false);
  assert.match(policy.lifecycle,/proven target device/);
  assert.match(policy.owner,/sole designated active holder/);
  assert.match(policy.recovery,/never duplicates an effect/);
});
test('OAuth delta is limited to the two fixed profiles and leaves v9 byte-defined semantics intact',()=>{
  const old=json('identity/http/private/v9/identity-internal-auth-v9.yaml');
  const next=structuredClone(oauth);
  assert.equal(next.info.version,'10.0.0');
  const token=next.paths['/internal/identity/oauth/token'].post;
  const profiles=token['x-pos-management-workloads'];
  assert.equal(profiles.length,2);
  for(const [i,kind] of ['GatewayWorkload','ManagementWorkload'].entries()){
    const p=profiles[i],data=example(kind);
    assert.equal(p.clientId,p.caller+'.pos-management');
    assert.equal(p.audience,data.aud);
    assert.equal(p.caller,data.caller);
    assert.equal(p.operationId,data.purpose);
    assert.notEqual(p.audience,'licensing.pos-check');
    for(const k of ['aud','caller','purpose'])assert.equal(wire.$defs[kind].properties[k].const,data[k]);
    assert.equal(p.claims.$ref,'../../../../'+files[5]+'#/$defs/'+kind);
  }
  assert(token.description.startsWith(old.paths['/internal/identity/oauth/token'].post.description));
  assert.match(token['x-pos-management-security'],/retired generation/);
  delete token['x-pos-management-workloads'];delete token['x-pos-management-security'];
  next.info.version=old.info.version;
  token.description=old.paths['/internal/identity/oauth/token'].post.description;
  assert.deepEqual(next,old);
});
test('normal operation has no administration edge and preserves local eligibility and read authority',()=>{
  const check=json('licensing/http/private/v2/licensing-pos-check-v2.yaml');
  assert.match(check['x-pos-security'].flow,/must not be sent by this profile/);
  assert.equal(check['x-pos-eligibility'].maximum_lifetime_ms,86400000);
  assert.equal(check['x-pos-eligibility'].renew_before_ms,3600000);
  assert.equal(policy.latency.sale_management_calls,0);
  assert.equal(policy.latency.sale_licensing_calls,0);
  assert.equal(policy.latency.wait_for_renewal,false);
  assert.equal(policy.latency.parallel_owner_checks,true);
  assert.equal(policy.latency.automatic_sale_retries,0);
  assert.equal(policy.latency.online_sale_posts,1);
  assert.equal(policy.latency.format,'application/json-seq');
  assert.match(policy.latency.rules,/authorized replay and number recovery by GET/);
  assert.match(policy.latency.rules,/IANA/);
  assert.match(policy.latency.rules,/ID-04/);
  assert.match(check['x-resumption'].confirmation,/Never wait for renewal/);
});
test('handover vector requires both independent, current, matching signed owner barriers',()=>{
  const command=example('Request'),proof=example('Proof'),move=example('Transfer');
  const fields=Object.keys(move);
  const owners=['finance','offline-sync'];
  const keys=owners.map(()=>generateKeyPairSync('ec',{namedCurve:'P-256'}));
  const claims=[example('Closure'),example('Delivery')];
  const now=claims[0].issued_at_ms+1;
  const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const issue=(body,i)=>{
    const data=encode({alg:'ES256',typ:'pos-handover+jwt',kid:owners[i]})+'.'+encode(body);
    return data+'.'+sign('sha256',Buffer.from(data),{key:keys[i].privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');
  };
  function accepts(messages,t,barriers=[true,true]){
    return messages.length===2&&messages.every((s,i)=>{
      const [h,b,sig]=s.split('.');
      if(!barriers[i]||!verify('sha256',Buffer.from(h+'.'+b),{key:keys[i].publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))return false;
      const x=JSON.parse(Buffer.from(b,'base64url'));
      return x.owner===owners[i]&&x.iss===claims[i].iss&&x.aud===proof.aud&&x.environment===proof.environment&&
        x.issued_at_ms<=t&&x.expires_at_ms>t&&fields.every(k=>x[k]===move[k])&&
        x.barrier_version===claims[i].barrier_version&&x.barrier_id===claims[i].barrier_id&&
        (i===0?x.closed&&x.drained:x.synchronized&&x.sealed);
    });
  }
  const pair=claims.map(issue);
  assert(accepts(pair,now));
  for(const bad of [[],pair.slice(0,1),[...pair].reverse(),[pair[0],pair[0]]])assert(!accepts(bad,now));
  assert(!accepts(pair,claims[0].expires_at_ms));
  assert(!accepts(pair,now,[false,true]));
  for(const i of [0,1])for(const k of [...fields,'barrier_id','barrier_version','environment','aud','iss',...(i?['synchronized','sealed']:['closed','drained'])]){
    const changed=pair.slice();
    changed[i]=issue({...claims[i],[k]:false},i);
    assert(!accepts(changed,now),k);
  }
  assert.equal(digest(command),proof.command_sha256);
  assert.equal(proof.permission,permission);
  assert.equal(proof.membership_id,proof.holder_membership_id);
  assert.equal(proof.request_sha256,digest({method:'POST',path:'/api/v1/identity/pos-management/transfers',query:{},body:move,idempotency_key:move.operation_id}));
  for(const k of Object.keys(command))assert.notEqual(digest({...command,[k]:'changed'}),proof.command_sha256);
  const result=example('Response').receipt;
  assert.equal(result.data.device_id,move.replacement_device_id);
  assert.equal(result.outcome,'reserved');
  assert(result.data.generation>move.generation);
  assert.notEqual(result.data.assignment_id,move.assignment_id);
  assert.match(policy.handover,/Block transfer/);
  assert.match(policy.withdrawal,/before all acknowledgements/);
});
test('source projection requires every pinned byte and only normalizes a Windows checkout',()=>{
  const scope=new Set(), local={local:true};
  const previous=JSON.parse(managementScope(scope,read(registry),read,local).registry);
  const current=json(registry);
  const rows=current.planned.filter(r=>r.materializeIn==='F1-OPT-15L');
  assert.deepEqual((rows.length?rows:current.contracts.slice(-files.length)).map(r=>r.path),files);
  assert.deepEqual({...current,planned:current.planned.slice(0,previous.planned.length),contracts:current.contracts.slice(0,previous.contracts.length)},previous);
  for(const d of ['identity','licensing'])assert.deepEqual(json(d+'/index.json'),domainIndex(current,d));
  for(const p of [...files,registry,'identity/index.json','licensing/index.json'])assert(scope.has(p));
  for(const path of scope){
    const lf=Buffer.from(read(path).toString('latin1').replaceAll('\r\n','\n'),'latin1');
    if(!files.includes(path)){
      const crlf=Buffer.from(lf.toString('latin1').replaceAll('\n','\r\n'),'latin1');
      assert.notStrictEqual(beforeManagement(path,lf),lf);
      assert.strictEqual(beforeManagement(path,crlf),crlf);
      assert.equal(beforeManagement(path,crlf,local)===crlf,process.platform!=='win32');
    }
    if(path!==registry)assert.throws(()=>managementScope(new Set(),read(registry),p=>p===path?Buffer.concat([lf,Buffer.from(' ')]):read(p),local),/POS_ASSIGNMENT_SOURCE_DRIFT/);
  }
});

test('absence is a bound recovery result only, never a timeout or authorization',()=>{
  const absent=example('Absent');
  for(const surface of [pub,priv]){
    const op=Object.values(surface.paths).find(x=>x.get?.operationId==='getPosManagementResult').get;
    assert.deepEqual(op.parameters.filter(p=>p.in==='query'&&p.required).map(p=>p.name),['original_action','original_sha256']);
    assert(op.responses['200'].content['application/json'].schema.$ref.endsWith('/Result'));
    for(const {post} of Object.values(surface.paths))if(post)for(const r of Object.values(post.responses))
      assert(!/(?:Absent|\/Result)$/.test(r.content?.['application/json']?.schema?.$ref??''));
  }
  assert.equal(absent.original_sha256,example('Proof').request_sha256);
  assert.match(policy.absence,/never proves absence/);
  assert.match(policy.absence,/exclusion of outstanding deliveries/);
  assert.match(policy.absence,/No new key/);
});

test('durable handover phase directions are narrow and disjoint from selling',()=>{
  const arms=wire.$defs.HandoverControl.oneOf;
  const routes=arms.map(a=>[a.properties.phase.const,a.properties.sender.const,a.properties.aud.const].join(':'));
  const expected=['abort_request:identity-tenancy:licensing'];
  for(const owner of ['finance','offline-sync']){
    expected.push('prepare:identity-tenancy:'+owner,'declined:'+owner+':identity-tenancy');
    for(const phase of ['inspect','abort','retire'])expected.push(phase+':licensing:'+owner);
    for(const phase of ['held','resolved'])expected.push(phase+':'+owner+':licensing');
  }
  assert.deepEqual(routes.sort(),expected.sort());
  for(const k of Object.keys(example('Transfer')))assert(wire.$defs.HandoverControl.required.includes(k));
  assert.match(policy.delivery.resolve,/After any withdrawal commitment reject abort/);
  assert.match(policy.delivery.ports,/withdrawalAck/);
});

test('holder designation is scoped, versioned and fenced even for Free',()=>{
  const designation=example('HolderControl');
  const accepts=(proof,retired=0)=>proof.organization_id===designation.organization_id&&
    proof.membership_id===designation.holder_membership_id&&proof.holder_membership_id===proof.membership_id&&
    proof.holder_generation===designation.holder_generation&&proof.holder_generation>retired;
  const proof=example('Proof');
  assert(accepts(proof));
  for(const k of ['organization_id','membership_id','holder_membership_id','holder_generation'])
    assert(!accepts({...proof,[k]:k==='holder_generation'?2:'other'}));
  assert(!accepts(proof,1));
  assert.match(policy.holder_retirement,/before atomically retiring/);
  assert.match(policy.designation,/No charge/);
  assert.match(policy.holder_delivery,/Never consult this projection in sales/);
});

test('workload, session, step-up and CSRF failures are distinct at their own boundaries',()=>{
  for(const api of [pub,priv])for(const item of Object.values(api.paths)){
    const op=item.get??item.post;
    for(const status of [401,403]){
      const schema=op.responses[status].content['application/problem+json'].schema.allOf[1].properties;
      assert.equal(schema.status.const,status);
      const codes=schema.code.enum;
      assert.equal(codes.includes(status===401?'platform_workload_invalid':'platform_workload_forbidden'),api===priv);
      assert.equal(codes.includes('identity_reauthentication_required'),status===403);
      assert.equal(codes.includes('gateway_csrf_invalid'),api===pub&&Boolean(item.post)&&status===403);
    }
  }
});
