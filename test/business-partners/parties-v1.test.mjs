import assert from 'node:assert/strict';
import {generateKeyPairSync,sign,verify} from 'node:crypto';
import test from 'node:test';
import {Parser} from '@asyncapi/parser';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {envelope,files,noticeSchema,problem,read,resolve} from '../../scripts/business-partners/parties-v1.mjs';

const policy = read(files.policy), samples = read(files.fixtures), proofs = read(files.proofs);
const rules = new Map(policy.operations.map(r=>[r.operation,r]));
const sample = kind=>samples[kind].find(v=>v.valid).data;
const good = kind=>samples[kind].filter(v=>v.valid).map(v=>v.data);
const proof = (name,op)=>proofs[name].find(v=>v.valid&&v.description===op).data;
const capture = 'captureSaleRecipient';
const lookup = 'getPartyOperation';
const grant = proof('Decision',capture);
const organization_id = grant.organization_id;
const expected = {
  searchCustomers:'search',selectCustomer:'search',createCustomer:'create',getCustomerCreation:'create',
  getParty:'read',updateParty:'edit',updatePartyContacts:'edit',changePartyState:'status',
  findPartyCandidates:'search',mergeParties:'merge',compensatePartyMerge:'compensate',
  provisionFinalConsumer:'create',readPartyHistory:'read',getPartyOperation:'origin',captureSaleRecipient:'capture',
};
const sensitive = new Set(['updateParty','changePartyState','mergeParties','compensatePartyMerge']);

test('separate permissions, four PWA actions, privacy and workload isolation at each boundary',()=>{
  assert.equal(policy.production_enabled,false);
  assert.equal(policy.runtime_demonstrated,false);
  assert.deepEqual([...rules.keys()],Object.keys(expected));
  for(const [file,pub] of [[files.publicApi,true],[files.privateApi,false]]) {
    const api = read(file);
    const ops = Object.values(api.paths).flatMap(path=>Object.values(path).map(op=>op.operationId));
    assert.deepEqual(ops,pub?Object.keys(expected).slice(0,4):Object.keys(expected));
    for(const operation of ops) {
      const rule = rules.get(operation);
      const op = api.paths[rule.path.slice(7)][rule.method.toLowerCase()];
      assert.equal(new URL(api.servers[0].url).pathname+rule.path.slice(7),rule.path);
      assert.equal(op.operationId,operation);
      assert.equal(rule.public,Object.keys(expected).slice(0,4).includes(operation));
      assert.equal(rule.permission,operation===lookup?'origin':'parties.'+expected[operation]);
      assert.equal(rule.step_up,operation===lookup?'origin':sensitive.has(operation));
      assert.equal(op['x-permission'],rule.permission);
      assert.equal(op['x-step-up'],rule.step_up);
      assert.deepEqual(op.security,[pub?{session:[]}:{workload:[],delegation:[]}]);
      assert.equal(op['x-workload'],pub?undefined:operation===capture?'sales-pos.party-capture':'gateway-bff.parties');
      const params = op.parameters.filter(p=>p.required).map(p=>p.name);
      assert.deepEqual(op.parameters.filter(p=>p.in==='query').map(p=>p.name),
        operation===lookup?['organization_id','original_action']:['organization_id']);
      assert.equal(params.includes('X-CSRF-Token'),pub&&rule.method==='POST');
      assert.equal(params.includes('Origin'),pub&&rule.method==='POST');
      assert.equal(params.includes('X-OC-Client-Signal'),!pub);
      assert.equal(params.includes('Idempotency-Key'),rule.mutation);
      for(const header of ['X-OC-Operation-Id','X-OC-Original-Request-SHA256'])
        assert.equal(params.includes(header),!rule.input);
      if(rule.input)assert.deepEqual(op.requestBody.content['application/json'].example,sample(rule.input));
      const result = op.responses[200].content['application/json'];
      assert(samples[rule.output].some(v=>v.valid&&jcs(v.data)===jcs(result.example)));
      if(rule.mutation) {
        assert.equal(result.schema.allOf[1].properties.action.const,operation);
        const input = sample(rule.input), receipt = result.example;
        assert.equal(receipt.action,operation);
        assert.equal(receipt.operation_id,input.operation_id);
        if(input.expected_version) assert.equal(receipt.version,input.expected_version+1);
        if(input.survivor) {
          assert.notEqual(receipt.party_id,receipt.related.party_id);
          assert.equal(receipt.party_id,input.survivor.party_id);
          assert.equal(receipt.version,input.survivor.version+1);
          assert.deepEqual(receipt.related,{...input.duplicate,version:input.duplicate.version+1});
        }
      }
    }
  }
  const authority = read(files.authority);
  assert.deepEqual(Object.values(authority.paths).map(p=>p.post.security),
    [[{workload:[],session:[]}],[{workload:[]}]]);
  const minimal = ['SearchPage','Preview','Receipt','CreationResult','Matches','HistoryPage','Notice'];
  for(const item of [...minimal.flatMap(good),...Object.values(proofs).flat().filter(v=>v.valid).map(v=>v.data)])
    assert.doesNotMatch(JSON.stringify(item),/"(?:body|document|contacts|address|customer|legal_name|email|name|number|commercial_address|identity|vat_condition)":/);
});

function intent(operation,body,query={organization_id},idempotency_key=null,original_request_sha256=null) {
  const {method,path} = rules.get(operation);
  return {canonicalization_version:'parties-request-v1',organization_id,operation,method,path,
    query,body,idempotency_key,original_request_sha256};
}
const fingerprint = value=>hash(jcs(value));
test('canonical vectors bind original action, exact body, tenant and origin fingerprint on recovery',()=>{
  assert.deepEqual(policy.canonicalization.keys,Object.keys(intent(capture,sample('CaptureRequest'))));
  for(const [operation,rule] of rules) {
    const original_action = operation===lookup?'mergeParties':null;
    const source = rule.input?rule:rules.get(original_action??'createCustomer');
    const body = sample(source.input), key = source.mutation?body.operation_id:null;
    const original = intent(source.operation,body,undefined,key);
    const current = rule.input?original:intent(operation,null,
      original_action?{organization_id,original_action}:{organization_id},key,fingerprint(original));
    const expected = fingerprint(current);
    const req = proof('DelegationRequest',operation), decision = proof('Decision',operation);
    assert.equal(decision.permission,source.permission);
    assert.equal(decision.signal_sha256,hash(req.client_signal));
    assert.equal(decision.scope,body.sale?'branch_pos':'organization');
    assert.equal(decision.mfa,true);
    assert.equal(decision.authorized,true);
    const elapsed = Date.parse(decision.step_up_expires_at)-Date.parse(decision.step_up_at);
    if(source.step_up)assert.equal(elapsed,900000);
    else assert.deepEqual([decision.step_up_at,decision.step_up_expires_at],[null,null]);
    for(const kind of ['DelegationRequest','Delegation','AuthorizationRequest','DelegationClaims','Decision']) {
      const item = proof(kind,operation);
      assert.equal(item.organization_id,organization_id);
      assert.equal(item.operation,operation);
      assert.equal(item.attempt_id,req.attempt_id);
      assert.equal(item.original_action,original_action);
      assert.equal(item.request_sha256,expected);
      assert.deepEqual(item.sale,body.sale?Object.fromEntries(
        ['branch_id','pos_id','sale_id','operation_id'].map(k=>[k,body.sale[k]])):null);
      if(item.delegation_id)assert.equal(item.delegation_id,decision.delegation_id);
    }
    for(const k of Object.keys(current))assert.notEqual(fingerprint({...current,[k]:'altered'}),expected);
  }
  assert.equal(sample('Preview').selection_sha256,fingerprint(intent('selectCustomer',sample('Selection'))));
});

test('signed intent vectors reject replay, expired or revoked authority, wrong scope and substitutions',()=>{
  const {privateKey,publicKey} = generateKeyPairSync('ec',{namedCurve:'P-256'});
  const encode = obj=>Buffer.from(jcs(obj)).toString('base64url');
  const claims = proof('DelegationClaims',capture), request = sample('CaptureRequest');
  const compact = value=>encode({typ:'party-delegation+jwt',alg:'ES256',kid:'fixture'})+'.'+encode(value);
  const bytes = Buffer.from(compact(claims));
  const signature = sign('sha256',bytes,{key:privateKey,dsaEncoding:'ieee-p1363'});
  const signed = value=>verify('sha256',Buffer.from(compact(value)),{key:publicKey,dsaEncoding:'ieee-p1363'},signature);
  assert(signed(claims));
  for(const k of Object.keys(claims))assert(!signed({...claims,[k]:'other'}));
  assert.deepEqual(policy.security.budgets,{technical_seconds:300,delegation_seconds:30,
    decision_ms:2000,step_up_seconds:900,automatic_retries:0,reuse:false});
  const {iss,iat,exp,jti,type,aud,...bound} = claims;
  assert.equal(exp-iat,30);
  const {authorized,decision_ref,checked_at,valid_for_ms,...confirmed} = grant;
  assert.deepEqual(bound,confirmed);
  const checked = Date.parse(checked_at);
  const consumed = new Set();
  // Contract oracle for example comparisons. Runtime tests must exercise the actual transaction.
  const accept = (live,body,now)=>!consumed.has(jti) && checked<=now &&
    now<Math.min(exp*1000,checked+valid_for_ms) && jcs(live)===jcs(confirmed) &&
    fingerprint(intent(capture,body))===live.request_sha256;
  for(const key of ['session_ref','device_ref','membership_ref','account_ref','attempt_id','organization_id',
    'caller','recipient','operation','permission','delegation_id','signal_sha256'])
    assert(!accept({...bound,[key]:'other'},request,checked));
  for(const key of Object.keys(bound.versions))
    assert(!accept({...bound,versions:{...bound.versions,[key]:'2'}},request,checked));
  for(const key of ['sale','reference'])for(const field of Object.keys(request[key]))
    assert(!accept(bound,{...request,[key]:{...request[key],[field]:'other'}},checked));
  assert(!accept(bound,request,checked+2000));
  assert(!accept(bound,request,exp*1000));
  assert(accept(bound,request,checked+1999));
  consumed.add(jti);
  assert(!accept(bound,request,checked+1999));
});

function validTaxId(number) {
  if(!/^\d{11}$/.test(number))return false;
  const weights = [5,4,3,2,7,6,5,4,3,2];
  const digit = 11-weights.reduce((sum,w,i)=>sum+w*Number(number[i]),0)%11;
  return Number(number[10])===(digit===11?0:digit===10?9:digit);
}

// A synthetic branch has a known civil zone. Never infer a tenant's zone from UTC.
const civilDay = new Intl.DateTimeFormat('en-CA',{
  timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',
});
function eligible({sale,reference,recipient,sales_v3,captured_at}) {
  if(!reference || sales_v3!=='blocked' || sale.rule_version!=='AR-F2-01-v1' ||
    sale.other_identification_required || !recipient || !recipient.vat_condition)return false;
  const mandatory = BigInt(sale.total_ars.replace('.',''))>=1000000000n;
  const {document,reason,vat_condition} = recipient;
  if(recipient.case!=='CF0') {
    const evidence = recipient.provenance, instant = Date.parse(captured_at);
    if(!Number.isFinite(instant) || !(Date.parse(evidence?.recorded_at)<=instant))return false;
    if(evidence.state==='verified') {
      const day = civilDay.format(instant);
      if(!(evidence.valid_from<=day && (evidence.valid_to===null || day<evidence.valid_to)))return false;
    }
  }
  if(vat_condition!=='CF')return ['RI','MT','EX'].includes(vat_condition) && recipient.case==='TAXPAYER' && document?.kind==='CUIT' &&
    validTaxId(document.number) && !!recipient.legal_name && !!recipient.commercial_address &&
    recipient.provenance?.state==='verified';
  if(sale.deduction)return !mandatory && recipient.case==='CFG' && reason==='deduction' &&
    document?.kind==='CUIT' && validTaxId(document.number);
  if(recipient.case==='CF0')return !mandatory && reason==='identification_not_required' && !document;
  return recipient.case==='CFI' && reason===(mandatory?'threshold':'voluntary') &&
    ['DNI','CUIL','CDI','PASSPORT','FOREIGN_ID','FOREIGN_CARD'].includes(document?.kind) &&
    (document.kind!=='CUIL'||validTaxId(document.number));
}

test('AR amounts use integer cents and minimal CFI or CFG never imply a resolved sale',()=>{
  const results = samples.CaptureResult.filter(v=>v.valid&&v.eligible).map(v=>v.data);
  for(const result of results) {
    const {sale,reference,purpose} = result;
    assert(eligible(result));
    assert.equal(result.request_sha256,fingerprint(intent(capture,{sale,reference,purpose})));
    assert(!('contacts' in result.recipient));
    assert(!eligible({...result,reference:null}));
    assert(!eligible({...result,sales_v3:'resolved'}));
    assert(!eligible({...result,sale:{...sale,other_identification_required:true}}));
  }
  for(const kind of ['CFI','CFG']) {
    const minimal = results.find(v=>v.recipient.case===kind && !v.recipient.legal_name &&
      !v.recipient.commercial_address);
    assert(minimal);
    assert(!eligible({...minimal,sale:{...minimal.sale,total_ars:'10000000.00',deduction:true}}));
  }
  const system = results.find(v=>v.recipient.case==='CF0');
  assert.equal(system.sale.total_ars,'9999999.99');
  assert(!eligible({...system,sale:{...system.sale,total_ars:'10000000.00'}}));
  const cfg = results.find(v=>v.recipient.case==='CFG');
  const document = {...cfg.recipient.document,number:'30000000008'};
  assert(!eligible({...cfg,recipient:{...cfg.recipient,document}}));
  const cfi = sample('CaptureResult');
  assert(!eligible({...cfi,recipient:{...cfi.recipient,document:cfg.recipient.document}}));
  const other = {...intent(capture,sample('CaptureRequest')),organization_id:system.reference.party_id,
    query:{organization_id:system.reference.party_id}};
  assert.notEqual(fingerprint(other),cfi.request_sha256);
});

test('history independently reconstructs exact envelopes and detects collisions, gaps and reordering',async()=>{
  const spec = read(files.asyncApi), notice = sample('Notice');
  const payload = spec.components.messages['party.changed.v1'].payload;
  assert.equal(resolve(files.asyncApi,payload.schema.$ref),files.event);
  payload.schema = noticeSchema();
  const {document,diagnostics} = await new Parser().parse(spec);
  assert(document && diagnostics.every(d=>d.severity>1),diagnostics.map(d=>d.message).join(', '));
  assert.deepEqual(spec['x-delivery'].consumers,[]);
  const history = sample('HistoryPage'), item = history.items[0];
  const reconstruct = row=>({
    event_id:row.event_id,event_type:'party.changed.v1',schema_version:1,occurred_at:row.recorded_at,
    producer:'business-partners',organization_id:history.organization_id,aggregate_type:'party',
    aggregate_id:row.party_id,aggregate_version:row.version,correlation_id:row.correlation_id,
    causation_id:row.operation_id,payload:{revision_id:row.revision_id,sequence:row.sequence,change:row.change},
  });
  assert.deepEqual(reconstruct(item),notice);
  const seen = new Map();
  let checkpoint = 0n;
  function process(row) {
    const digest = fingerprint(reconstruct(row));
    if(digest!==row.serialized_sha256)return 'conflict';
    if(seen.has(row.event_id))return seen.get(row.event_id)===digest?'duplicate':'conflict';
    if(BigInt(row.sequence)!==checkpoint+1n)return 'gap';
    seen.set(row.event_id,digest);
    checkpoint++;
    return 'accepted';
  }
  const next = {...item,sequence:'2',version:2,change:'updated',event_id:grant.decision_ref};
  next.serialized_sha256 = fingerprint(reconstruct(next));
  assert.equal(process(next),'gap');
  assert.equal(process(item),'accepted');
  assert.equal(process(item),'duplicate');
  assert.equal(process({...item,version:2}),'conflict');
  const collision = {...next,event_id:item.event_id};
  assert.equal(process({...collision,serialized_sha256:fingerprint(reconstruct(collision))}),'conflict');
  assert.equal(String(checkpoint),history.high_watermark);
  assert.equal(process(next),'accepted');
});

test('field classification is complete for every schema and inherited envelope and problem field',()=>{
  const {fields,classes} = policy.privacy;
  for(const [scope,paths] of Object.entries({party:[files.types],identity:[files.authorityTypes],
    notice:[files.event,envelope],problem:[problem]})) {
    const collected = new Set();
    function visit(obj) {
      if(!obj||typeof obj!=='object')return;
      for(const k of Object.keys(obj.properties??{}))collected.add(k);
      Object.values(obj).forEach(visit);
    }
    paths.forEach(path=>visit(read(path)));
    assert.deepEqual(new Set(Object.keys(fields[scope])),collected);
    for(const name of collected) {
      const descriptor = classes[fields[scope][name]];
      assert.equal(descriptor['x-data-classification'].sensitivity,'RESTRICTED');
      for(const key of ['owner','x-log-policy','x-retention-profile','x-data-purpose','consumers'])
        assert(descriptor[key].length>0);
    }
  }
  for(const key of ['delegation_jwt','signal_sha256','client_signal','jti'])
    assert.equal(fields.identity[key],'credential');
});

test('the capture matrix distinguishes structural validity from admission at the exact instant',()=>{
  const examples = samples.CaptureResult;
  const find = name=>examples.find(v=>v.description===name);
  for(const {valid,eligible:expected,data,description} of examples) {
    assert.equal(typeof expected,'boolean');
    if(valid)assert.equal(eligible(data),expected,description);
    else assert.equal(expected,false);
  }
  const cuil = find('CFI CUIL checksum valid').data;
  assert.equal(cuil.recipient.document.number,'20000000001');
  assert(eligible(cuil));
  const invalid = find('CFI CUIL checksum invalid').data;
  assert.equal(invalid.recipient.document.number,'20000000000');
  assert(!eligible(invalid));
  for(const type of ['RI','MT','EX']) {
    const current = find(type+' current').data;
    assert.equal(current.recipient.vat_condition,type);
    assert(eligible(current));
    for(const status of ['expired','future','recorded after capture']) {
      const other = find(type+' '+status).data;
      assert.equal(other.recipient.vat_condition,type);
      assert(!eligible(other),type+' '+status);
    }
  }
  assert(eligible(find('RI').data)); // open end
  for(const [kind,outcome] of [['CFI',true],['CF0',false]]) {
    const above = find(kind+' above threshold').data;
    assert.equal(above.sale.total_ars,'10000000.01');
    assert.equal(eligible(above),outcome);
  }
  const dniOnly = find('CFG DNI alone at 1.00');
  assert.equal(dniOnly.valid,false);
  assert.equal(dniOnly.data.sale.total_ars,'1.00');
  assert.equal(dniOnly.data.sale.deduction,true);
  assert.equal(dniOnly.data.recipient.document.kind,'DNI');
  assert(!eligible(dniOnly.data));
  for(const [kind,document] of [['CFI','DNI'],['CFG','CUIT']]) {
    const choices = examples.filter(v=>v.eligible && v.data.recipient.case===kind &&
      v.data.recipient.document.kind===document && v.data.sale.total_ars==='1.00');
    const omissions = new Set(choices.map(({data})=>
      Number(!data.recipient.legal_name)+2*Number(!data.recipient.commercial_address)));
    assert.deepEqual(omissions,new Set([1,2,3]));
  }
});

test('the same digest is retained only for its purpose and Sales carries no reusable authority',()=>{
  const {fields,classes,uses} = policy.privacy;
  const retention = use=>classes[uses[use]]['x-retention-profile'];
  assert.equal(fields.party.request_sha256,uses['CaptureResult.request_sha256']);
  assert.equal(fields.identity.request_sha256,uses['authority.request_sha256']);
  for(const use of ['CaptureResult','CaptureResult.request_sha256'])
    assert.equal(retention(use),'PERSONAL_PURPOSE');
  for(const use of ['idempotency.request_sha256','idempotency.result'])
    assert.equal(retention(use),'RELIABILITY');
  assert.equal(retention('fiscal_document.supporting_snapshot'),'LEGAL_FISCAL_AR');
  assert.equal(retention('authority.request_sha256'),'EPHEMERAL');
  assert.equal(retention('authority.redacted_audit'),'SECURITY_OPERATIONAL');
  const carrier = uses.sales_delegation;
  assert.deepEqual(carrier,{consumer:'sales-pos',operation:capture,
    transport:['delegation_jwt','client_signal'],claims:['account_ref','membership_ref','session_ref','device_ref'],
    actions:['forward_intact','compare_authorized_context'],retention:'EPHEMERAL',storage:'memory_only',
    persist:false,log:false,reuse:false});
  const claims = read(files.authorityTypes).$defs.DelegationClaims;
  for(const field of carrier.claims) {
    assert(claims.required.includes(field));
    assert.equal(fields.identity[field],'identity');
  }
  for(const field of carrier.transport)assert.equal(fields.identity[field],'credential');
  for(const name of ['identity','credential']) {
    assert.equal(classes[name]['x-retention-profile'],carrier.retention);
    assert.deepEqual(classes[name].consumers.filter(c=>c.startsWith('sales-pos')),
      ['sales-pos solo traslado y cotejo autorizado de la delegación de captura en memoria']);
  }
  for(const name of ['security_evidence','idempotency'])
    assert(!classes[name].consumers.some(c=>c.startsWith('sales-pos')));
});

test('replay header distinguishes stored rejections from key conflicts, transient failures and reads',()=>{
  const replayable = new Set(['party_version_conflict','party_state_conflict','party_invalid_identity',
    'party_duplicate_conflict','party_review_required','party_merge_conflict']);
  assert.deepEqual(new Set(policy.recovery.stored_rejections),replayable);
  const header = 'Idempotency-Replayed';
  for(const path of [files.privateApi,files.publicApi]) {
    const api = read(path), seen = new Set();
    for(const row of Object.values(api.paths)) {
      const op = Object.values(row)[0], write = rules.get(op.operationId).mutation;
      assert.equal(op.responses[200].headers[header]?.required,write?true:undefined);
      for(const [status,response] of Object.entries(op.responses)) {
        if(status==='200')continue;
        const entry = api.components.responses[response.$ref.split('/').at(-1)];
        const problem = entry.content['application/problem+json'].schema.allOf[1];
        const codes = (problem.oneOf??[problem]).map(branch=>branch.properties.code.const);
        const stored = write?codes.filter(code=>replayable.has(code)):[];
        const marker = entry.headers[header];
        if(!stored.length) {
          assert.equal(marker,undefined,op.operationId+' '+status);
          continue;
        }
        seen.add(status);
        assert.equal(marker.required,false);
        assert.equal(marker.schema.type,'boolean');
        assert.deepEqual(marker['x-stored-rejection-codes'],stored);
        assert.match(marker.description,/false al guardarlo y true al reproducirlo/);
        for(const code of codes) {
          const applies = marker['x-stored-rejection-codes'].includes(code);
          assert.equal(applies,replayable.has(code));
          if(['party_idempotency_key_reused','party_idempotency_request_in_progress'].includes(code))
            assert(!applies);
        }
      }
    }
    assert.deepEqual(seen,new Set(['409','422']));
  }
});
