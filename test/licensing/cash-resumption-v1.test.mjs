import {beforeManagement} from '../../tools/architecture/pos-management-history.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {beforeResumption,resumptionScope} from '../../tools/architecture/cash-resumption-history.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';

const read=p=>beforeManagement(p,readFileSync(new URL('../../'+p,import.meta.url)),{local:true});
const json=p=>JSON.parse(read(p));
const digest=o=>createHash('sha256').update(jcs(o)).digest('hex');
const registry='registry/contracts.json';
const inputs=[
  "finance/http/public/v1/finance-cash-resumption-v1.yaml",
  "finance/http/private/v1/finance-cash-resumption-v1.yaml",
  "finance/http/shared/v1/finance-cash-resumption-v1.schema.json",
  "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
  "identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json",
  "identity/http/shared/v2/identity-pos-check-v2.schema.json",
  "licensing/http/private/v2/licensing-pos-check-v2.yaml",
  "licensing/fixtures/cash-resumption/v1/cases.json"
];
const [pub,priv,body,identity,types,claims,check,cases]=inputs.map(json);
const operation='resumeCashShift';
const permission='finance.cash.open';

test('explicit resumption has no balance or shift creation and cannot be inferred from reads',()=>{
  for(const [i,surface] of [pub,priv].entries()){
    assert.deepEqual(Object.keys(surface.paths),['/finance/cash-shift-resumptions']);
    const route=Object.values(surface.paths)[0];
    assert.deepEqual(Object.keys(route),['post']);
    const {post}=route;
    assert.equal(post.operationId,operation);
    assert.equal(post['x-permission'],permission);
    assert.deepEqual(post.security??surface.security,i?[{workload:[],delegation:[]}]:[{session:[]}]);
    assert.deepEqual(post.parameters.filter(p=>p.required).map(p=>p.name),i?['Idempotency-Key','X-OC-Client-Signal']:['Idempotency-Key','Origin','X-CSRF-Token']);
    assert.deepEqual(Object.keys(post.responses).filter(s=>s.startsWith('2')),['204']);
    assert(!post.responses[204].content);
    assert.equal(post.responses[204].headers['Cache-Control'].schema.const,'no-store');
    assert.deepEqual(surface['x-resumption'],identity['x-resumption']);
    assert.match(surface['x-resumption'].owner,/responsible account/);
    assert.match(surface['x-resumption'].decision,/No Licensing calls on sales/);
  }
  assert.equal(body.additionalProperties,false);
  assert.deepEqual(body.required,['operation_id','organization_id','branch_id','pos_id','cash_register_id','cash_shift_id']);
  for(const k of ['Authorization','HttpAuthorization']){
    assert.equal(types.$defs[k].properties.permission.const,permission);
    assert.equal(types.$defs[k].properties.operation_id.const,operation);
  }
  const [delegation,decision]=Object.values(identity.paths);
  assert.deepEqual(delegation.post.security,[{workload:[],originSession:[]}]);
  assert.deepEqual(decision.post.security??identity.security,[{workload:[]}]);
});

test('proof binds shift, verified operator and scope under a distinct command and a fresh hash',()=>{
  const [b,r,a,c,p]=['body','request','decision','command','proof'].map(k=>cases[k][0].data);
  assert.deepEqual(b,r.body);
  assert.equal(r.idempotency_key,b.operation_id);
  assert.equal(r.operation_id,operation);
  assert.equal(p.operation_id,operation);
  assert.equal(p.permission,permission);
  assert.equal(p.membership_id,a.membership_ref);
  assert.equal(c.actor_id,a.account_ref);
  assert.equal(c.organization_id,b.organization_id);
  assert.equal(c.data.device_id,a.device_ref);
  for(const key of ['branch_id','pos_id'])assert.equal(c.data[key],b[key]);
  assert.equal(c.data.request_hash,digest(r));
  assert.equal(a.request_hash,digest(r));
  assert.equal(p.command_sha256,digest(c));
  for(const key of body.required)assert.notEqual(digest({...r,body:{...b,[key]:'other'}}),a.request_hash);
  assert.deepEqual(check.security,[{posWorkload:[],posProof:[]}]);
  const earlier=json('licensing/http/private/v1/licensing-pos-check-v1.yaml');
  for(const [k,v] of Object.entries(earlier.components.schemas))assert.deepEqual(check.components.schemas[k],v);
  for(const k of ['withdrawal','renewal','delivery','serialization','transfer','local','verify','maximum_lifetime_ms','renew_before_ms'])
    assert.deepEqual(check['x-pos-eligibility'][k],earlier['x-pos-eligibility'][k]);
  for(const k of ['workload','time','proof'])assert.equal(check['x-pos-security'][k],earlier['x-pos-security'][k]);
  const old=json('identity/http/shared/v1/identity-pos-check-v1.schema.json');
  const next=structuredClone(claims.$defs);
  assert.equal(next.proof.properties.operation_id.enum.pop(),operation);
  assert.deepEqual(next.proof.oneOf.pop(),{properties:{operation_id:{const:operation},permission:{const:permission}}});
  assert.deepEqual(next,old.$defs);
});

test('resumption source and historical metadata are exact, including Git line endings',()=>{
  const allowed=new Set();
  const options={local:true};
  const prior=resumptionScope(allowed,read(registry),read,options);
  const current=json(registry);
  const previous=JSON.parse(prior.registry);
  const planned=current.planned.filter(r=>r.materializeIn==='F1-OPT-15J');
  const rows=planned.length?planned:current.contracts.slice(-inputs.length);
  assert.deepEqual(rows.map(r=>r.path),inputs);
  assert.deepEqual({...current,planned:current.planned.slice(0,previous.planned.length),
    contracts:current.contracts.slice(0,previous.contracts.length)},previous);
  for(const d of ['finance','identity','licensing'])assert.deepEqual(json(d+'/index.json'),domainIndex(current,d));
  for(const path of allowed){
    const lf=Buffer.from(read(path).toString('latin1').replaceAll('\r\n','\n'),'latin1');
    if(!inputs.includes(path)){
      const crlf=Buffer.from(lf.toString('latin1').replaceAll('\n','\r\n'),'latin1');
      assert.notStrictEqual(beforeResumption(path,lf),lf);
      assert.strictEqual(beforeResumption(path,crlf),crlf);
      assert.equal(beforeResumption(path,crlf,options)===crlf,process.platform!=='win32');
    }
    if(path!==registry)assert.throws(()=>resumptionScope(new Set(),read(registry),
      p=>p===path?Buffer.concat([lf,Buffer.from(' ')]):read(p),options),/POS_ASSIGNMENT_SOURCE_DRIFT/);
  }
});

test('only trusted ingress supplies the unique canonical client signal on the private Finance hop',()=>{
  const original=Object.values(json('finance/http/private/v1/finance-cash-preparation-v1.yaml').paths)[0].get.parameters[1];
  const parameters=Object.values(priv.paths)[0].post.parameters;
  const validate=fields=>assert.deepEqual(fields.filter(p=>p.name.toLowerCase()==='x-oc-client-signal'),[original]);
  validate(parameters);
  assert.throws(()=>validate(parameters.slice(0,1)));
  assert.throws(()=>validate([...parameters,original]));
  assert.throws(()=>validate([{...original,required:false}]));
  assert(!Object.values(pub.paths)[0].post.parameters.some(p=>p.name.toLowerCase()==='x-oc-client-signal'));
  const shape=json('finance/http/shared/v1/finance-open-shift-v1.schema.json').$defs.PrivateClientSignal;
  assert.deepEqual(shape,json('identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json').$defs.ClientSignal);
  const field=new RegExp(shape.pattern);
  const valid='v1.'+'A'.repeat(43);
  assert(field.test(valid));
  for(const invalid of ['',valid+', '+valid,valid+'=',valid+'x'])assert(!field.test(invalid));
});

test('only Finance confirms a committed resumption before any acquisition',()=>{
  const confirm=identity.paths['/internal/identity/finance-cash-resumption-confirmations'].post;
  assert.equal(confirm.operationId,'confirmFinanceCashResumption');
  assert.equal(confirm['x-caller'],'finance');
  assert.equal(confirm['x-audience'],'identity-tenancy.finance-authority');
  assert.deepEqual(confirm.security,[{workload:[]}]);
  assert.deepEqual(Object.keys(confirm.responses).filter(k=>k.startsWith('2')),['204']);
  assert.deepEqual(types.$defs.ConfirmationRequest.required,
    ['request','client_signal','delegation_jwt','shift_version','decision_ref']);
  assert.equal(cases.confirmation[0].data.decision_ref,cases.decision[0].data.decision_ref);
  for(const surface of [pub,priv,identity,check]){
    const policy=surface['x-resumption'];
    assert.match(policy.owner,/Rollback or denial prohibits confirmation/);
    assert.match(policy.decision,/must never acquire, install, renew or activate/);
    assert.match(policy.confirmation,/Only after the Finance commit/);
    assert.match(policy.confirmation,/all original deadlines/);
    assert.match(policy.confirmation,/withdrawal fence/);
    assert.match(policy.confirmation,/only after the matching 204/);
  }
  for(const surface of [pub,priv]){
    const {responses}=Object.values(surface.paths)[0].post;
    assert(!responses['422']);
    assert.doesNotMatch(JSON.stringify(responses),/finance_history|already_open|amount_invalid|currency_unsupported/);
  }
});
