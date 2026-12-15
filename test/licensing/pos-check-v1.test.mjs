import { beforeTaxProfile } from '../../tools/architecture/tax-profile-history.mjs';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hash, jcs, loadJSON } from '../../scripts/catalog/security-v1-common.mjs';
import { posCheckBase, beforePosCheck, posCheckScope } from '../../tools/architecture/pos-check-history.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = createGitReader()(root, posCheckBase);
const files = ["identity/http/private/v9/identity-internal-auth-v9.yaml","identity/http/shared/v1/identity-pos-check-v1.schema.json","licensing/http/private/v1/licensing-pos-check-v1.yaml","licensing/fixtures/pos-check/v1/cases.json"];
const read = p => beforeTaxProfile(p, readFileSync(new URL('../../' + p, import.meta.url)), { local: true });
const [oauth, claims, api, cases] = files.map(p => JSON.parse(read(p)));
const route = '/api/v1/internal/licensing/pos-assignment-checks';
const post = api.paths[route].post;
const fixtures = JSON.parse(source('licensing/fixtures/pos-assignment/v1/cases.json'));
const commands = fixtures.command.tests.filter(t => t.valid && t.data.action === 'check').map(t => t.data);
const [service, ...proofs] = cases.tests.filter(t => t.valid && ['service','pos-check'].includes(t.data.type)).map(t => t.data);
const permissions = { openCashShift: 'finance.cash.open', createPosCashRegister: 'finance.cash.configure', finalizeOnlineSale: 'sales.finalize' };

test('only the eligibility profile extends v8, proof and workload are both mandatory', () => {
  const old = JSON.parse(source('identity/http/private/v8/identity-internal-auth-v8.yaml'));
  const next = structuredClone(oauth);
  const path = '/internal/identity/oauth/token';
  const operation = next.paths[path].post;
  assert.equal(next.info.version, '9.0.0');
  assert.deepEqual(operation['x-pos-check-workload'], {
    clientId: 'identity-tenancy.pos-check', caller: 'identity-tenancy', audience: 'licensing.pos-check',
    operationId: 'checkPosAssignment', claims: { $ref: '../../shared/v1/identity-pos-check-v1.schema.json#/$defs/workload' },
  });
  delete operation['x-pos-check-workload'];
  assert(operation.description.startsWith(old.paths[path].post.description));
  assert(next.components.headers.NoStore.description.startsWith(old.components.headers.NoStore.description));
  next.info = old.info;
  operation.description = old.paths[path].post.description;
  next.components.headers.NoStore.description = old.components.headers.NoStore.description;
  assert.deepEqual(next, old);
  assert.deepEqual(Object.keys(api.paths), [route]);
  assert.deepEqual(Object.keys(api.paths[route]), ['post']);
  assert.deepEqual(post.security, [{ posWorkload: [], posProof: [] }]);
  assert.deepEqual(api.security, post.security);
  assert.equal(post.operationId, 'checkPosAssignment');
  assert.equal(cases.target, claims.$id);
  assert.equal(cases.tests.length, 143);
  assert.equal(proofs.length, 3);
  for (const res of Object.values(post.responses)) assert.equal(res.headers['Cache-Control'].schema.const, 'no-store');
});

test('closed projections preserve the exact check command, result and every rejection', () => {
  const [request, result] = ['', '.result'].map(s => JSON.parse(source('licensing/commands/v1/licensing.pos-assignment'+s+'.v1.schema.json')));
  function expand(value, schema) {
    return JSON.parse(JSON.stringify(value, (_, node) => node?.$ref?.startsWith('#/$defs/') ? schema.$defs[node.$ref.slice(8)] : node));
  }
  for (const [name, schema, payload] of [['CheckRequest', request, 'check'], ['CheckResult', result, 'assignment']]) {
    const actual = structuredClone(api.components.schemas[name]);
    const expected = { type: schema.type, additionalProperties: schema.additionalProperties, required: schema.required,
      properties: { ...expand(schema.properties, schema), action: { const: 'check' }, data: expand(schema.$defs[payload], schema) } };
    if (name === 'CheckRequest') {
      for (const row of expected.properties.data.oneOf) row.required = ['operation_id','canonicalization_version'];
    } else {
      const success = result.oneOf.find(r => r.properties.action?.const === 'check');
      expected.oneOf = [success, ...result.oneOf.slice(-2)].map(r => {
        const properties = { ...r.properties };
        delete properties.action; delete properties.data;
        properties[r.required[0]] ??= {};
        return { required:[...r.required,'outcome'], properties, not:{ ...r.not, properties:{[r.not.required[0]]:{}} } };
      });
    }
    assert.deepEqual(actual, expected);
  }
  assert.deepEqual(post.requestBody.content['application/json'].schema.oneOf.map(v=>v.$ref),
    ['#/components/schemas/CheckRequest','#/components/schemas/RenewalRequest']);
  assert.equal(post.responses[200].content['application/json'].schema.$ref, '#/components/schemas/CheckResult');
});

const keys = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });
const issuer = keys(), signer = keys();
const header = { typ: 'pos-check+jwt', alg: 'ES256', kid: 'proof' };
const bearer = { typ: 'JWT', alg: 'ES256', kid: 'service' };
const part = v => Buffer.from(jcs(v)).toString('base64url');
function issue(meta, body, key) {
  const input = part(meta)+'.'+part(body);
  return input+'.'+sign('sha256', Buffer.from(input), { key: key.privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
}
function decode(raw, meta, key) {
  const parts = raw.split('.');
  assert.equal(parts.length, 3);
  const [h,p,s] = parts.map(x => {
    const b = Buffer.from(x,'base64url');
    assert.equal(b.toString('base64url'),x);
    return b;
  });
  assert.deepEqual(loadJSON(h.toString()),meta);
  assert(verify('sha256', Buffer.from(parts.slice(0,2).join('.')), { key:key.publicKey, dsaEncoding:'ieee-p1363' }, s));
  return loadJSON(p.toString());
}

function deliveryLimit(raw, claim, now, ownerUntil, current) {
  assert(typeof raw==='string' && /^[1-9][0-9]{0,15}$/.test(raw), 'cut format');
  const end=Number(raw);
  assert(Number.isSafeInteger(end) && end <= claim.expires_at_ms && now < end,'cut expired');
  assert(now < ownerUntil && current,'authority changed');
  return Math.min(ownerUntil,end);
}

test('expiry at the response boundary and after a wait never extends authority', () => {
  const p = proofs[0];
  assert.equal(deliveryLimit('1000800', p, 1000699, 1000700, true), 1000700);
  assert.equal(deliveryLimit('1000800', p, 1000799, 1001000, true), 1000800);
  for (const invalid of [undefined,['1000800'],'','001000800','1000800,1000900','1000800.1','1001101'])
    assert.throws(()=>deliveryLimit(invalid,p,1000799,1001000,true));
  assert.throws(()=>deliveryLimit('1000800',p,1000800,1001000,true),/cut expired/);
  assert.throws(()=>deliveryLimit('1000800',p,1000799,1001000,false),/authority changed/);
  assert(post.responses[200].headers['X-POS-Valid-Until-Ms'].required);
});

test('real ES256 synthetic pairs bind each command and reject stale, reused and cross-purpose evidence', () => {
  const validVersion = service.workload_credential_version;
  const issuerName = service.iss;
  const jwt = issue(bearer, service, issuer);
  const second = issue(bearer,{...service,jti:service.jti.slice(0,-2)+'44'},issuer);
  const signature = (fields,token=jwt)=>issue(header,{...fields,workload_sha256:hash(token)},signer);
  for (const command of commands) {
    const purpose = command.data.operation_id;
    const fields = { ...proofs.find(x=>x.operation_id===purpose),command_sha256:hash(jcs(command)) };
    const proof = signature(fields);
    const seen = new Set();
    function check({ token=jwt, evidence=proof, cmd=command, now=1000500, until=1001100,
      version=validVersion, consumed=new Set() }={}) {
      const w = decode(token,bearer,issuer), p = decode(evidence,header,signer);
      for(const [value,name] of [[w,'workload'],[p,'proof']]){
        assert.deepEqual(Object.keys(value).sort(),[...claims.$defs[name].required].sort());
        assert(value.iss===issuerName && value.caller==='identity-tenancy','issuer');
        assert(value.workload_credential_version===version,'generation');
      }
      assert(w.aud==='licensing.pos-check' && w.type==='service' && w.purpose==='checkPosAssignment','profile');
      assert(p.aud==='licensing.pos-check.proof' && p.type==='pos-check' && p.membership_id,'proof scope');
      assert(w.iat*1000 <= now && now < w.exp*1000 && w.exp-w.iat <= 300,'workload time');
      assert(p.issued_at_ms <= now && now < p.expires_at_ms && p.expires_at_ms-p.issued_at_ms <= 2000,'proof time');
      assert(p.expires_at_ms <= Math.min(w.exp*1000,until),'budget');
      assert.equal(p.workload_sha256,hash(token),'token digest');
      assert.equal(p.command_sha256,hash(jcs(cmd)),'command digest');
      assert.equal(cmd.action,'check','action');
      assert.equal(p.operation_id,cmd.data.operation_id,'operation');
      assert(Object.hasOwn(permissions,p.operation_id) && p.permission===permissions[p.operation_id],'permission');
      assert(!consumed.has(p.jti),'replay');
      consumed.add(p.jti);
    }
    check({consumed:seen});
    check({token:second,evidence:signature({...fields,jti:fields.jti.slice(0,-2)+'55'},second)});
    assert.throws(()=>check({consumed:seen}),/replay/);
    assert.throws(()=>check({token:second}),/token digest/);
    assert.throws(()=>check({version:'retired'}),/generation/);
    assert.throws(()=>check({now:1001100}),/proof time/);
    assert.throws(()=>check({now:1000099}),/proof time/);
    assert.throws(()=>check({until:1000999}),/budget/);
    const expired=issue(bearer,{...service,exp:1000},issuer);
    assert.throws(()=>check({token:expired,evidence:signature(fields,expired)}),/workload time/);
    const other=proofs.find(x=>x.operation_id!==purpose);
    for(const [patch,reason] of [
      [{workload_credential_version:'another_valid_generation'},/generation/],
      [{operation_id:other.operation_id,permission:other.permission},/operation/],
      [{permission:other.permission},/permission/],[{expires_at_ms:1002101},/proof time/],
      [{caller:'other'},/issuer/],[{aud:'other'},/proof scope/],
    ]) assert.throws(()=>check({evidence:signature({...fields,...patch})}),reason);
    for(const bad of [{token:proof},{evidence:jwt},{evidence:proof+'='},{evidence:issue(header,fields,issuer)},
      {evidence:issue({...header,alg:'other'},fields,signer)}])assert.throws(()=>check(bad));
    for(const cmd of [
      ...Object.keys(command.data).map(k=>({...command,data:{...command.data,[k]:'other'}})),
      ...['organization_id','actor_id','command_id','action'].map(k=>({...command,[k]:'other'}))])
      assert.throws(()=>check({cmd}),/command digest/);
  }
});

test('current metadata and semantic inputs are pinned with local-only Windows EOL handling', () => {
  const file='registry/contracts.json', bytes=read(file), options={local:true};
  const allowed=new Set();
  const view=posCheckScope(allowed,bytes,read,options);
  assert(view.registry.equals(source(file)));
  for(const path of [file,'identity/index.json','licensing/index.json',...files]){
    assert(allowed.has(path));
    const raw=read(path), drift=Buffer.concat([raw,Buffer.from(' ')]);
    if(path!==file)assert.throws(()=>posCheckScope(new Set(),bytes,name=>name===path?drift:read(name),options),/POS_ASSIGNMENT_SOURCE_DRIFT/);
    if(files.includes(path))continue;
    const lf=Buffer.from(raw.toString('latin1').replaceAll('\r\n','\n'),'latin1');
    const crlf=Buffer.from(lf.toString('latin1').replaceAll('\n','\r\n'),'latin1');
    assert(beforePosCheck(path,lf).equals(source(path)));
    assert.strictEqual(beforePosCheck(path,crlf),crlf);
    assert.equal(beforePosCheck(path,crlf,options)===crlf,process.platform!=='win32');
    assert.strictEqual(beforePosCheck(path,drift,options),drift);
  }
});

const grantPolicy = api['x-pos-eligibility'];
const day = 86_400_000;
const example = name => cases.tests.find(t => t.valid && t.description === name).data;
const assignment = example('eligibility');
const owner = keys(), refresh = keys(), cutKey = keys(), ackKey = keys();
const kind = typ => ({ typ: typ+'+jwt', alg: 'ES256', kid: typ });
const grantHeader = kind('pos-eligibility');
const bindingKeys = ['organization_id','branch_id','pos_id','device_id','assignment_id','generation'];
const match = (candidate, expected) => {
  for (const key of bindingKeys) assert.equal(candidate[key],expected[key],'binding '+key);
};
function parseSigned(raw, name, key, type, now) {
  const value = decode(raw,kind(type),key);
  const sample = example(name);
  assert.deepEqual(Object.keys(value).sort(),[...claims.$defs[name].required].sort());
  for (const k of ['iss','aud','type']) assert.equal(value[k],sample[k],k);
  assert(Number.isSafeInteger(value.issued_at_ms) && value.issued_at_ms <= now,'issuance');
  return value;
}
function eligibility(raw, now, expected, request, key = owner) {
  const g = parseSigned(raw,'eligibility',key,'pos-eligibility',now);
  match(g,expected);
  assert(Number.isSafeInteger(g.expires_at_ms) && now < g.expires_at_ms &&
    g.expires_at_ms - g.issued_at_ms <= grantPolicy.maximum_lifetime_ms,'lifetime');
  if (request) assert.equal(g.command_sha256,hash(jcs(request)),'wrong request');
  return g;
}
const signed = (patch={}) => issue(grantHeader,{...assignment,...patch},owner);

test('daily scope is signed independently of human permissions, proof and service token', () => {
  assert.equal(grantPolicy.maximum_lifetime_ms,day);
  assert.equal(grantPolicy.renew_before_ms,3_600_000);
  assert(post.responses[200].headers['X-POS-Eligibility'].required);
  assert(post.responses[204].headers['X-POS-Eligibility'].required);
  assert.deepEqual(api.components.schemas.RenewalRequest.required,['contract','command_id','previous_grant']);
  const at = assignment.issued_at_ms;
  const grant = signed({command_sha256:hash(jcs(commands[0]))});
  eligibility(grant,at,assignment,commands[0]);
  eligibility(grant,at+day-1,assignment);
  assert.throws(()=>eligibility(grant,at+day,assignment),/lifetime/);
  assert.throws(()=>eligibility(grant,at-1,assignment),/issuance/);
  assert.throws(()=>eligibility(grant,at,assignment,commands[1]),/wrong request/);
  assert.throws(()=>eligibility(grant,at,assignment,null,signer));
  assert.throws(()=>eligibility(grant+'=',at,assignment));
  for (const k of bindingKeys) {
    const different = k==='generation' ? 4 : 'other';
    assert.throws(()=>eligibility(signed({[k]:different}),at,assignment),/binding/);
  }
  for (const patch of [{expires_at_ms:at+day+1},{expires_at_ms:at},{permission:'sales.finalize'},
    {aud:'other'},{iss:service.iss},{type:'pos-check'}])
    assert.throws(()=>eligibility(signed(patch),at,assignment));
  const scheduled = signed({expires_at_ms:at+100});
  assert.equal(eligibility(scheduled,at+99,assignment).expires_at_ms,at+100);
  assert.throws(()=>eligibility(scheduled,at+100,assignment),/lifetime/);
});

test('synthetic two-replica schedule shares only eligibility and rejects stale refreshes', () => {
  const start = assignment.issued_at_ms;
  const initial = signed({command_sha256:hash(jcs(commands[1]))});
  const db = { active:initial, refresh:null, blocked:false, outstanding:0 };
  let requests = 0;
  const due = start+day-grantPolicy.renew_before_ms;
  const authorize = (now, permission, until) => {
    assert(permission && until>now,'human decision');
    assert(!db.blocked,'fenced');
    const g = eligibility(db.active,now,assignment);
    const limit = Math.min(until,g.expires_at_ms);
    db.outstanding = Math.max(db.outstanding,limit);
    return limit;
  };
  function begin(now) {
    const g = eligibility(db.active,now,assignment);
    if (db.blocked || db.refresh || g.expires_at_ms-now>grantPolicy.renew_before_ms) return;
    requests++;
    db.refresh = {contract:'licensing.pos-renewal.v1',command_id:commands[2].command_id,previous_grant:db.active};
    return db.refresh;
  }
  const replace = (request, raw, now) => {
    assert(!db.blocked && db.active===request.previous_grant && db.refresh===request,'obsolete');
    const prior = eligibility(db.active,now,assignment);
    const next = eligibility(raw,now,assignment,request);
    assert(next.expires_at_ms>prior.expires_at_ms);
    db.active = raw;
    db.refresh = null;
  };
  assert.equal(begin(due-1),undefined);
  for (let i=0;i<100;i++) assert.equal(authorize(start+i,true,start+i+1000),start+i+1000);
  assert.equal(requests,0);
  assert.throws(()=>authorize(due,false,due+100),/human decision/);
  const request = begin(due);
  assert.equal(begin(due),undefined);
  assert.equal(requests,1);
  assert.equal(authorize(due,true,due+800),due+800);
  const raw = signed({jti:example('withdrawal').jti,command_sha256:hash(jcs(request)),
    issued_at_ms:due,expires_at_ms:due+day});
  assert.throws(()=>replace(request,raw,start+day),/lifetime/);
  replace(request,raw,due+1);
  assert.throws(()=>replace(request,raw,due+2),/obsolete/);
  assert.equal(authorize(start+day,true,start+day+2000),start+day+2000);
  const race = begin(due+day-grantPolicy.renew_before_ms);
  db.blocked = true;
  db.active = null;
  assert.throws(()=>replace(race,raw,due+day-1),/obsolete/);
  assert.throws(()=>authorize(due+day-1,true,due+day+10),/fenced/);
});

test('background renewal is a different single-use proof, never a human operation', () => {
  const sample = example('renewalProof');
  const request = {contract:'licensing.pos-renewal.v1',command_id:commands[1].command_id,previous_grant:signed()};
  const token = issue(bearer,service,issuer);
  const digest = hash(jcs(request));
  const raw = issue(kind('pos-renewal'),{...sample,workload_sha256:hash(token),command_sha256:digest},refresh);
  const seen = new Set();
  function check(evidence,body,now,access=token) {
    const w = decode(access,bearer,issuer);
    const p = parseSigned(evidence,'renewalProof',refresh,'pos-renewal',now);
    assert.equal(p.caller,w.caller);
    assert.equal(w.workload_credential_version,p.workload_credential_version);
    assert(w.iat*1000<=now && p.expires_at_ms<=w.exp*1000 && w.purpose==='checkPosAssignment');
    assert(p.expires_at_ms-p.issued_at_ms<=2000 && now<p.expires_at_ms,'deadline');
    assert.equal(p.workload_sha256,hash(access),'workload');
    assert.equal(p.command_sha256,hash(jcs(body)),'command');
    eligibility(body.previous_grant,now,assignment);
    assert(!seen.has(p.jti),'replay');
    seen.add(p.jti);
  }
  check(raw,request,1000600);
  assert.throws(()=>check(raw,request,1000600),/replay/);
  assert.throws(()=>check(raw,request,1001100),/deadline/);
  assert.throws(()=>check(raw,{...request,previous_grant:signed({generation:4})},1000600),/command/);
  assert.throws(()=>check(raw,request,1000600,issue(bearer,{...service,jti:sample.jti},issuer)),/workload/);
  assert.throws(()=>check(issue(header,proofs[0],signer),request,1000600));
  assert.throws(()=>decode(raw,header,signer));
});

test('late withdrawal fences new decisions and drains the durable maximum before an immutable acknowledgement', () => {
  const notice = example('withdrawal'), ack = example('withdrawalAck');
  const message = issue(kind('pos-withdrawal'),notice,cutKey);
  const delivery = notice.issued_at_ms + 5000;
  const db = { last:0, fence:null, ack:null };
  function approve(now, budget) {
    assert(!db.fence,'fenced');
    db.last = Math.max(db.last,Math.min(assignment.expires_at_ms,now+budget));
  }
  function receive(raw,now) {
    const cut = parseSigned(raw,'withdrawal',cutKey,'pos-withdrawal',now);
    match(cut,assignment);
    db.fence ??= { id:cut.jti, digest:hash(raw), until:db.last };
    assert(db.fence.id===cut.jti && db.fence.digest===hash(raw),'collision');
    assert(now>=db.fence.until,'draining');
    db.ack ??= issue(kind('pos-withdrawal-ack'),
      {...ack,issued_at_ms:now,withdrawal_sha256:db.fence.digest},ackKey);
    return db.ack;
  }
  const deadline = delivery+1900;
  function complete(raw,now) {
    const value = parseSigned(raw,'withdrawalAck',ackKey,'pos-withdrawal-ack',now);
    match(value,notice);
    assert.equal(value.withdrawal_sha256,hash(message),'wrong notice');
    assert(value.issued_at_ms>=deadline,'early');
  }
  approve(delivery-100,2000);
  approve(delivery-10,50);
  assert.throws(()=>receive(message,delivery),/draining/);
  assert.equal(db.fence.until,deadline);
  assert.throws(()=>approve(delivery,2000),/fenced/);
  assert.throws(()=>receive(message,deadline-1),/draining/);
  const valid = receive(message,deadline);
  complete(valid,deadline);
  assert.equal(receive(message,deadline+1),valid);
  assert.throws(()=>receive(issue(kind('pos-withdrawal'),{...notice,issued_at_ms:deadline},cutKey),deadline),/collision/);
  assert.throws(()=>complete(undefined,deadline));
  assert.throws(()=>complete(message,deadline));
  assert.throws(()=>complete(issue(kind('pos-withdrawal-ack'),ack,ackKey),deadline+200),/wrong notice/);
  for (const patch of [{generation:4},{device_id:'other'},{issued_at_ms:deadline-1}])
    assert.throws(()=>complete(issue(kind('pos-withdrawal-ack'),
      {...ack,issued_at_ms:deadline,withdrawal_sha256:hash(message),...patch},ackKey),deadline));
});

test('an organization barrier preserves the authenticated intention across quota changes, expiry and restart', () => {
  const binding = example('withdrawal');
  const revoke = { action:'revoke', organization_id:binding.organization_id, command_id:commands[0].command_id,
    actor_id:commands[0].actor_id, data:{assignment_id:binding.assignment_id,generation:binding.generation} };
  let state = { version:4, pending:null, receipt:null, active:true };
  function begin(cmd) {
    const digest = hash(jcs(cmd));
    const prior = state.receipt ?? state.pending;
    if (prior?.id===cmd.command_id) {
      assert.equal(prior.digest,digest,'conflict');
      return prior;
    }
    assert(!state.pending,'busy');
    state.pending = { version:state.version,id:cmd.command_id,digest,targets:[binding] };
    return state.pending;
  }
  function finish(expected,acknowledged) {
    assert.deepEqual(state.pending,expected);
    assert.equal(state.version,expected.version);
    assert.deepEqual(acknowledged,expected.targets,'missing target');
    state.active = false;
    state.receipt = {...expected,outcome:'revoked'};
    state.pending = null;
    state.version++;
  }
  const pending = begin(revoke);
  state = structuredClone(state);
  assert.deepEqual(begin(revoke),pending);
  assert.throws(()=>begin({...revoke,actor_id:'other'}),/conflict/);
  for (const action of ['grant_extra','revoke_extra','reserve','activate','release','transfer','select_base'])
    assert.throws(()=>begin({...revoke,command_id:commands[1].command_id,action}),/busy/);
  state.active = false; // Natural expiry while acknowledgement is in transit.
  assert.throws(()=>finish(pending,[]),/missing target/);
  finish(pending,[binding]);
  assert.equal(begin(revoke).outcome,'revoked');
  assert.equal(state.active,false);
  assert.equal(state.version,5);
  assert.equal(state.pending,null);
});

test('transfer claims the destination and handover globally before fencing the original POS', () => {
  const target = 'new-device', handover = 'handover-1';
  const source = { ...assignment };
  let db = { source, devices:[target], used:[], notice:false, pending:null };
  function start(device, id) {
    assert(device!==source.device_id && !db.devices.includes(device),'occupied');
    assert(!db.used.includes(id),'consumed');
    db.pending = { device,id };
    db.notice = true;
  }
  function compete(device,id) {
    assert(db.pending.device!==device && db.pending.id!==id,'held');
  }
  function finish(ack,expired) {
    assert(ack,'pending');
    const { device,id } = db.pending;
    db.used.push(id);
    db.source = db.pending = null;
    if (!expired) db.devices.push(device);
  }
  assert.throws(()=>start(target,handover),/occupied/);
  db.devices = [];
  db.used.push('old');
  assert.throws(()=>start(target,'old'),/consumed/);
  assert.equal(db.notice,false);
  assert.deepEqual(db.source,source);
  start(target,handover);
  db = structuredClone(db);
  assert.throws(()=>finish(false,false),/pending/);
  assert.throws(()=>compete(target,'other'),/held/);
  assert.throws(()=>compete('other',handover),/held/);
  const pending = structuredClone(db);
  finish(true,false);
  assert.equal(db.source,null);
  assert.deepEqual(db.devices,[target]);
  assert.deepEqual(db.used,['old',handover]);
  db = pending;
  finish(true,true);
  assert.equal(db.source,null);
  assert.deepEqual(db.devices,[]);
  assert.deepEqual(db.used,['old',handover]);
});
