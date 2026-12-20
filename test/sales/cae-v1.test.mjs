import assert from 'node:assert/strict';
import {beforeDelivery} from '../../tools/architecture/delivery-history.mjs';
import test from 'node:test';
import {parse} from 'yaml';
import {hash} from '../../scripts/catalog/security-v1-common.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {caePaths,caeScope,beforeCae} from '../../tools/architecture/cae-history.mjs';
import {files,roots,read,base,registryFile,sourceMetadata,dependencyFiles,sourceGraph,intentions,surfaces}
  from '../../scripts/fiscal/cae-source-v1.mjs';
import {digest,change,terminal,uid,corpus,humanCase,problem,transientFields} from '../../scripts/fiscal/cae-vectors-v1.mjs';

const previous=createGitReader()(process.cwd(),base);
const live=worktreeReader(process.cwd());
const raw=path=>beforeDelivery(path,live(path));
const sourceA=createGitReader()(process.cwd(),'9446c1c3c184efec3f81a401775b00cf56d79057');
const prior=JSON.parse(previous(registryFile)),current=JSON.parse(sourceA(registryFile));
const policy=read(files.policy),fixture=read(files.cases);
const wf='.github/workflows/ci.yml';
const failure=fn=>assert.throws(fn,assert.AssertionError);
const operations=doc=>Object.values(doc.paths).flatMap(methods=>Object.values(methods));

test('F2-04A adds precisely the source intentions, preserves published bytes, drafts, locks and exports',()=>{
  assert.equal(prior.contracts.length,420);
  assert.equal(prior.planned.length,2);
  assert.equal(roots.length,21);
  assert.equal(surfaces.length,7);
  assert.equal(new Set(roots).size,roots.length);
  const metadata=sourceMetadata(prior);
  for(const [path,value] of metadata)assert.deepEqual(JSON.parse(sourceA(path)),value,path);
  const drafts=prior.contracts.filter(row=>row.domain==='fiscal');
  assert.deepEqual(drafts.map(row=>row.status),['draft','draft','draft']);
  const retained=new Set([...prior.contracts,...prior.preservedFiles].map(row=>row.path));
  for(const file of [...retained,'package.json','pnpm-lock.yaml',
    ...['index',...prior.requiredConsumers].map(owner=>'registry/consumers/'+owner+'.json')])
    assert(raw(file).equals(previous(file)),file);
  const visits=new Map(),once=path=>{
    if(!visits.has(path))visits.set(path,raw(path));
    return visits.get(path);
  };
  const graph=new Set();
  for(const row of intentions(once)){
    assert(!retained.has(row.path));
    assert(!prior.contracts.some(old=>old.id===row.id));
    const selected=sourceGraph(row,current,once);
    for(const {path} of selected.files){
      assert(roots.includes(path)||retained.has(path),path);
      graph.add(path);
    }
  }
  for(const path of roots)assert(graph.has(path));
  assert.equal(graph.size,56);
  for(const name of ['catalog-common-v1','catalog-sale-capture-v1'])
    assert(graph.has('catalog/http/shared/v1/'+name+'.schema.json'));
  for(const path of dependencyFiles(once,prior)){
    assert(previous(path).equals(once(path)),path);
    graph.add(path);
  }
  assert.equal(graph.size,90);
  const envelope='commands/command-result-envelope-v1.schema.json';
  assert.deepEqual(JSON.parse(previous(envelope)).properties.error_code,read(envelope).properties.error_code);
  console.log('CAE source closure',JSON.stringify({roots:roots.length,union:graph.size,reads:visits.size,envelope:hash(previous(envelope))}));
  assert.deepEqual([policy.environment,policy.external_authority,policy.profile,policy.sales_v3,
    policy.production_enrollment,policy.runtime_demonstrated],['laboratory',false,'pending_profile','blocked',false,false]);
});

test('CAE projection reads each supplied co-input once, pins every source and rejects altered or missing files',()=>{
  const bytes=raw(registryFile);
  const seen=new Set([registryFile]);
  const view=caeScope(bytes,path=>{assert(!seen.has(path),path);seen.add(path);return raw(path);});
  assert.deepEqual([...seen],caePaths);
  assert.equal(seen.size,roots.length+7);
  for(const path of caePaths){
    const current=raw(path),altered=Buffer.concat([current,Buffer.from(' ')]);
    if(!roots.includes(path)&&path!=='fiscal/README.md')assert(view.read(path).equals(previous(path)));
    else assert(view.read(path).equals(current));
    assert.strictEqual(beforeCae(path,altered),altered);
    if(path===registryFile){assert.deepEqual(caeScope(altered,raw).paths,[]);continue;}
    for(const damaged of [altered,undefined])
      assert.throws(()=>caeScope(bytes,file=>file===path?damaged:raw(file)),
        {message:'TAX_PROFILE_SOURCE_DRIFT:CAE:'+path});
  }
});

function checkCapture({snapshot,key},preparation,acceptedAt) {
  const {commercial,establishment,issuer_captured_at,fiscal_context:f}=snapshot;
  const {request:{input,proof},issuer,commercial:address,commit}=preparation;
  const i=f.issuer.capture,r=i.result,day=input.fiscal_date,v=input.issuer_input;
  for(const field of transientFields)assert(!Object.hasOwn(snapshot,field),field);
  for(const field of ['organization_id','branch_id','pos_id','sale_id','operation_id'])
    assert.equal(proof[field],key[field],field);
  assert.notEqual(key.attempt_id,proof.attempt_id);
  assert.deepEqual(address.proof,proof);
  assert.deepEqual(issuer.decision.check,{purpose:'tax',proof});
  assert.deepEqual(commit.check,{purpose:'commit',proof});
  assert.deepEqual(commercial,address.snapshot);
  assert.deepEqual({issuer:f.issuer,establishment,fiscal_date:day,captured_at:issuer_captured_at},issuer.snapshot);
  const decisions=[[address.decision,commercial.captured_at,snapshot.commercial_decision_id],
    [issuer.decision,issuer_captured_at,snapshot.issuer_decision_id],[commit,acceptedAt,snapshot.commit_decision_id]];
  assert.equal(new Set(decisions.map(([, ,id])=>id)).size,3);
  for(const [decision,time,reference] of decisions){
    assert.equal(decision.decision_id,reference);
    assert.equal(decision.authorized,true);
    const elapsed=Date.parse(time)-Date.parse(decision.checked_at);
    assert(elapsed>=0&&elapsed<Math.min(policy.limits.authority_ms,decision.valid_for_ms));
  }
  assert.equal(proof.issuer_sha256,digest(v));
  assert.equal(proof.input_sha256,digest(input));
  assert.equal(day,f.requested_fiscal_date);
  assert.equal(input.establishment_branch_id,proof.branch_id);
  assert.deepEqual([v.profile_id,v.profile_version,v.revision_id,v.query.branch_id,v.query.operation_id,
    v.query.expected_time_zone_version,v.time_zone,v.query.first_received_at,v.query.business_date],
    [r.profile_id,r.version,r.revision_id,proof.branch_id,proof.operation_id,i.branch.time_zone_version,
      i.branch.iana_zone,i.first_received_at,i.business_date]);
  assert.deepEqual([i.organization_id,i.operation_id,i.branch.branch_id],
    [proof.organization_id,proof.operation_id,proof.branch_id]);
  assert.equal(r.source,'tax-compliance');
  assert.equal(commercial.source,'identity-tenancy');
  assert.equal(commercial.organization_id,proof.organization_id);
  assert.equal(commercial.branch_id,proof.branch_id);
  assert.equal(establishment.branch_id,proof.branch_id);
  assert(establishment.source_ref&&establishment.activity_started_on<=day);
  assert(commercial.source_ref&&commercial.revision_id&&commercial.address.street&&r.fiscal_address.street);
  assert.notEqual(establishment.source_ref,commercial.source_ref);
  for(const dto of [r,commercial])assert(dto.valid_from<=day&&(dto.valid_to===null||day<dto.valid_to));
  for(const instant of [i.captured_at,commercial.captured_at,issuer_captured_at])
    assert(Date.parse(instant)<=Date.parse(acceptedAt));
  assert(Date.parse(f.issuer.valid_from_utc)<=Date.parse(i.captured_at));
  if(f.issuer.valid_to_utc!==null)assert(Date.parse(i.captured_at)<Date.parse(f.issuer.valid_to_utc));
}

function validateOrigin({command:c,intention:i,original:e,preparation},originalBytes=JSON.stringify(e)) {
  const {snapshot:s,key:k}=i,p=e.payload;
  assert.equal(c.producer,'sales-pos');
  assert.equal(c.target,'fiscal-arca');
  assert.equal(c.command_type,'fiscal.issue-cae.v1');
  assert.equal(c.schema_version,1);
  assert.deepEqual(c.payload.binding.key,k);
  assert.equal(digest(i),c.payload.binding.intent_sha256);
  assert.equal(digest(s),k.snapshot_sha256);
  assert.equal(hash(originalBytes),k.original_sha256);
  assert.equal(c.deadline_at,undefined);
  assert.equal(c.payload.deadline_at,i.deadline_at);
  assert(Date.parse(i.deadline_at)>Date.parse(c.requested_at));
  assert.deepEqual([k.organization_id,k.branch_id,k.pos_id,k.sale_id,k.operation_id,k.process_id,k.sale_version,
    k.source_event_id,k.source_event_type,k.source_schema_version],
    [e.organization_id,e.branch_id,e.pos_id,p.sale_id,p.operation_id,p.process_id,p.sale_version,
      e.event_id,'sales.sale.completed.v4',1]);
  assert.deepEqual([c.organization_id,c.correlation_id,c.causation_id],[k.organization_id,k.process_id,e.event_id]);
  for(const prop of ['capture_id','completed_at','operating_date','currency'])assert.deepEqual(s[prop],p[prop]);
  assert.equal(s.fiscal_context.requested_document_profile,'CAE_LAB');
  assert.equal(s.fiscal_context.fiscal_status,'pending');
  assert.deepEqual(s.fiscal_context,p.fiscal_context);
  assert.deepEqual(s.totals,p.totals);
  assert.deepEqual(s.lines,p.lines.map(({line_id,catalog,quantity,commercial_total})=>({
    line_id,description:catalog.description,quantity,unit_price:catalog.unit_price,commercial_total})));
  checkCapture(i,preparation,p.accepted_at);
}

test('raw v4 checksum, canonical intention and owner revisions bind a distinct laboratory command',()=>{
  validateOrigin(fixture);
  const historical=read('sales/fixtures/resolved-sale/v1/completed.json');
  assert.equal(historical.payload.fiscal_context.requested_document_profile,'SYNTHETIC_NO_EMISSION');
  assert.notEqual(historical.event_id,fixture.original.event_id);
  failure(()=>validateOrigin(fixture,JSON.stringify(fixture.original)+'\n'));
  for(const edit of [x=>x.command.producer='gateway-bff',x=>x.command.target='sales-pos',
    x=>x.command.schema_version++,x=>x.command.organization_id=uid(990),x=>x.command.causation_id=uid(990),
    x=>x.intention.snapshot.totals.commercial_total='120.00',x=>x.intention.key.revision++,
    x=>x.intention.snapshot.fiscal_context.requested_document_profile='SYNTHETIC_NO_EMISSION'])
    failure(()=>validateOrigin(change(fixture,edit)));
});

function reseal(value){
  const {intention,command,original}=value;
  intention.key.snapshot_sha256=digest(intention.snapshot);
  intention.key.original_sha256=hash(JSON.stringify(original));
  command.payload.binding={key:structuredClone(intention.key),intent_sha256:digest(intention)};
  return value;
}

test('exact ordered v4 line text survives projection and cannot be substituted by rehashing',()=>{
  for(const price of ['250','250.5']){
    const sample=change(fixture,x=>{
      x.original.payload.lines[0].catalog.unit_price=price;
      x.intention.snapshot.lines[0].unit_price=price;
    });
    validateOrigin(reseal(sample));
  }
  const replacements={description:'Different product',quantity:'0.50',unit_price:'250',commercial_total:'121.01',line_id:uid(789)};
  for(const [field,text] of Object.entries(replacements))
    failure(()=>validateOrigin(reseal(change(fixture,x=>x.intention.snapshot.lines[0][field]=text))));
});

test('no relinking of human attempt, effective date, establishment, issuer or commercial provenance',()=>{
  const {preparation,original,intention}=fixture;
  const verify=(i,p)=>checkCapture(i,p,original.payload.accepted_at);
  verify(intention,preparation);
  for(const field of transientFields)
    failure(()=>verify(change(intention,x=>x.snapshot[field]=preparation.request),preparation));
  for(const edit of [x=>x.request.proof.request_hash=digest('wrong'),x=>x.request.proof.attempt_id=uid(989),
    x=>x.request.proof.delegation_id=uid(989),x=>x.request.input.fiscal_date='2026-12-17',
    x=>x.request.input.establishment_branch_id=uid(991),x=>x.request.input.issuer_input.profile_version++,
    x=>x.commit.check.proof.attempt_id=uid(987),x=>x.commit.check.purpose='tax',
    x=>x.issuer.decision.check.proof.input_sha256=digest('wrong'),x=>x.commercial.proof.sale_id=uid(987),
    x=>x.commit.checked_at='2026-12-16T15:59:58.000Z',x=>x.commit.authorized=false,
    x=>x.issuer.decision.checked_at='2026-12-16T15:59:58.000Z',x=>x.commercial.decision.valid_for_ms=0]){
    const source=change(preparation,edit);
    source.request.proof.issuer_sha256=digest(source.request.input.issuer_input);
    source.request.proof.input_sha256=digest(source.request.input);
    failure(()=>verify(intention,source));
  }
  for(const edit of [x=>x.commercial.source='tax-compliance',x=>x.commercial.source_ref=x.establishment.source_ref,
    x=>x.commercial.valid_to=preparation.request.input.fiscal_date,x=>x.commercial.captured_at=x.completed_at,
    x=>x.commercial.address.street='Another street',x=>x.commercial.revision_id=uid(990),
    x=>x.establishment.branch_id=uid(990),x=>delete x.establishment.activity_started_on,
    x=>x.establishment.activity_started_on='2027-01-01',x=>x.fiscal_context.issuer.capture.result.version++,
    x=>x.fiscal_context.issuer.capture.result.valid_to=preparation.request.input.fiscal_date,
    x=>x.fiscal_context.issuer.valid_to_utc=x.issuer_captured_at,
    ...['commercial','issuer','commit'].map(k=>x=>x[k+'_decision_id']=uid(990))])
    failure(()=>validateOrigin(reseal(change(fixture,x=>edit(x.intention.snapshot)))));
  // Mirror expired data on both sides to exercise interval checks independently of equality.
  for(const edit of [x=>x.commercial.valid_to=preparation.request.input.fiscal_date,
    x=>x.commercial.valid_from='2026-12-17',x=>x.establishment.activity_started_on='2026-12-17',
    x=>x.fiscal_context.issuer.capture.result.valid_to=preparation.request.input.fiscal_date,
    x=>x.fiscal_context.issuer.valid_to_utc=x.issuer_captured_at]){
    const edited=change(intention,x=>edit(x.snapshot)),s=edited.snapshot;
    const expected=change(preparation,x=>{
      x.issuer.snapshot.establishment=s.establishment;
      x.issuer.snapshot.issuer=s.fiscal_context.issuer;
      x.commercial.snapshot=s.commercial;
    });
    failure(()=>verify(edited,expected));
  }
});

function corroborate({state,notice},received) {
  const {command}=fixture;
  const {result}=state;
  assert(result&&state.state!=='unknown');
  const {step}=state;
  const {command_id,requested_at,correlation_id,payload:{binding,deadline_at}}=command;
  assert.deepEqual(step,{command_id,requested_at,correlation_id,binding,deadline_at});
  assert.deepEqual(result.payload.step,step);
  assert.deepEqual([result.producer,result.payload.target,result.command_id,result.causation_id,
    result.correlation_id,result.schema_version,result.payload.transition_id,result.payload.result_revision,
    result.occurred_at,result.retryable],['fiscal-arca','sales-pos',command_id,command_id,correlation_id,
      1,state.transition_id,state.revision,state.changed_at,false]);
  assert.equal(digest(result),state.result_sha256);
  const ok=state.state==='authorized';
  assert.equal(state.state,ok?'authorized':'rejected');
  assert.equal(result.status,ok?'succeeded':'failed');
  assert.equal(result.error_code,ok?undefined:'fiscal_cae_rejected');
  assert.equal(Object.hasOwn(result.payload,'document_id'),ok);
  if(notice){
    assert.deepEqual([notice.producer,notice.payload.target,notice.causation_id,notice.organization_id,
      notice.aggregate_id,notice.aggregate_version,notice.correlation_id,notice.schema_version,notice.occurred_at],
      [result.producer,'sales-pos',result.result_id,binding.key.organization_id,binding.key.operation_id,
        state.revision,correlation_id,1,state.changed_at]);
    assert.equal(notice.event_type,'fiscal.document.'+state.state+'.v2');
    assert.deepEqual(notice.payload,{step,target:'sales-pos',result_revision:state.revision,
      transition_id:state.transition_id,result_id:result.result_id,result_sha256:digest(result)});
  }
  if(received)assert.deepEqual(received,result);
  return received??result;
}

test('terminal rejection has an independent identity and no document, notice loss is recoverable',()=>{
  for(const ok of [true,false]){
    const v=terminal(ok),prior=corroborate(v);
    assert.strictEqual(corroborate(v,prior),prior);
    assert.deepEqual(corroborate({state:v.state}),prior);
    failure(()=>corroborate(v,change(prior,x=>x.payload.result_revision++)));
    failure(()=>corroborate({state:{state:'unknown'},notice:v.notice}));
    failure(()=>corroborate({state:{status:404},notice:v.notice}));
    for(const field of ['organization_id','sale_id','operation_id','attempt_id','revision','original_sha256','snapshot_sha256'])
      failure(()=>corroborate(change(v,x=>x.notice.payload.step.binding.key[field]='changed')));
    for(const edit of [x=>x.notice.producer='sales-pos',x=>x.notice.payload.target='inventory',
      x=>x.notice.payload.result_id=uid(997),x=>x.notice.payload.result_sha256=digest('changed'),
      x=>x.notice.event_type=terminal(!ok).notice.event_type,x=>x.notice.aggregate_version++,
      x=>x.state.result.schema_version++,x=>x.state.result.result_id=uid(990),x=>x.state.result.payload.target='inventory'])
      failure(()=>corroborate(change(v,edit)));
  }
});

test('Identity v15 is strictly additive and profiles are fresh, audience-bound and disjoint from ID-04',()=>{
  const auth=read(files.auth),old=JSON.parse(previous('identity/http/private/v14/identity-internal-auth-v14.yaml'));
  const token=auth.paths['/internal/identity/oauth/token'].post;
  const profiles=token['x-cae-workloads'],security=token['x-cae-security'];
  assert.equal(profiles.length,19);
  for(const key of ['clientId','audience'])assert.equal(new Set(profiles.map(p=>p[key])).size,19);
  assert.deepEqual([security.reuse,security.algorithm,security.max_seconds],[false,'ES256',300]);
  delete token['x-cae-workloads'];delete token['x-cae-security'];
  auth.info.version=old.info.version;auth.info.description=old.info.description;
  assert.deepEqual(auth,old);
  const privateOps=['sales','authority','tax','lookup','delegated'].flatMap(k=>operations(read(files[k])));
  const claims=read(files.identity).$defs;
  for(const profile of profiles){
    const {clientId,caller,audience,operationId}=profile;
    const schema=claims[profile.claims.$ref.split('/').at(-1)].properties;
    assert.deepEqual([schema.type.const,schema.caller.const,schema.aud.const,schema.purpose.const],
      ['service',caller,audience,operationId]);
    const matches=privateOps.filter(o=>o.operationId===operationId);
    assert.equal(matches.length,1);
    assert(matches[0]['x-workload-profiles'].some(row=>
      row.clientId===clientId&&row.caller===caller&&row.audience===audience));
    const valid=({principal,recipient,action,elapsed,active})=>
      active&&principal===caller&&recipient===audience&&action===operationId&&elapsed<security.max_seconds;
    const sample={principal:caller,recipient:audience,action:operationId,elapsed:299,active:true};
    assert(valid(sample));
    for(const diff of [{principal:'inventory'},{recipient:'identity-tenancy.sale-issuer'},
      {action:'finalizeOnlineSale'},{elapsed:300},{active:false}])assert(!valid({...sample,...diff}));
  }
});

// Synthetic contract decisions. No signature, browser, persistence or clock is exercised here.
function verifyAuthority(id,{delegation,signed,check,decision,resource,payload,current,grants,elapsed}){
  const {request}=delegation,{limits,actions}=policy,action=actions[id];
  const {organization_id,operation_id,branch_id,pos_id}=resource;
  const path=action.path.replace('{operation_id}',operation_id).replace('{certificate_id}',uid(803));
  assert.deepEqual([request.operation_id,request.method,request.path],[id,action.method,path]);
  assert.deepEqual([signed.iss,signed.caller,signed.aud,signed.action],
    ['https://identity.internal.example','gateway-bff','fiscal-arca.user-api',id]);
  assert.deepEqual(check,{...delegation,delegation_id:signed.jti,organization_id,scope:signed.scope});
  assert.deepEqual(decision.claims,signed);
  assert.equal(decision.authorized,true);
  assert.equal(digest(request),signed.request_hash);
  assert.equal(current.organization_id,organization_id);
  for(const [field,value] of Object.entries(current))assert.equal(signed[field],value,field);
  const pos=action.scope==='pos';
  const scope=pos?{kind:'pos',branch_id,pos_id}:{kind:'organization'};
  assert.deepEqual(request.query,pos?{branch_id,pos_id}:{});
  assert.deepEqual(signed.scope,scope);
  if(pos)assert(grants.scopes.some(s=>s.kind==='pos'&&s.branch_id===branch_id&&s.pos_id===pos_id));
  const upload=id==='prepareFiscalCertificateUpload';
  const replacing=upload&&payload.replaces_certificate_id!==null;
  assert.equal(signed.permission,replacing?action.replace_permission:action.permission);
  assert(grants.active&&grants.permissions.includes(signed.permission));
  const mutation=action.method!=='GET';
  assert.equal(Boolean(request.idempotency_key),mutation);
  assert.deepEqual(request.body,mutation?{body_sha256:digest(payload),
    ...(upload?{upload_action:replacing?'replace':'create'}:{})}:null);
  const checked=Date.parse(decision.checked_at),now=checked+elapsed;
  assert(Date.parse(current.mfa_verified_at)<=checked);
  assert(signed.iat*1000<=checked&&signed.exp-signed.iat<=limits.delegation_seconds);
  assert(elapsed>=0&&elapsed<Math.min(decision.valid_for_ms,limits.authority_ms));
  assert(now<Math.min(grants.expires_at,signed.exp*1000));
  assert(decision.step_up_valid_for_ms<=decision.valid_for_ms);
  if(action.step_up){
    assert(payload.reason.trim().length>0&&grants.reauthenticated);
    assert(elapsed<decision.step_up_valid_for_ms);
    assert(now<Date.parse(current.step_up_expires_at));
    assert(Date.parse(current.step_up_expires_at)<=Math.min(grants.expires_at,
      grants.password_checked_at+limits.step_up_seconds*1000));
  }
}

test('POS selectors bind two authorized choices, the exact delegation and independently resolved owner',()=>{
  const ids=Object.keys(policy.actions).filter(id=>policy.actions[id].scope==='pos');
  assert.deepEqual(ids,['getFiscalStatus','getFiscalDocument','getFiscalRepresentation','createFiscalCopy']);
  for(const id of ids){
    const first=humanCase(id),second=humanCase(id,1);
    for(const value of [first,second])verifyAuthority(id,value);
    assert.notEqual(first.signed.request_hash,second.signed.request_hash);
    const other=second.signed.scope;
    for(const edit of [x=>x.grants.scopes.shift(),x=>x.resource.operation_id=uid(977),
      x=>x.resource.pos_id=other.pos_id,x=>x.resource.branch_id=uid(971),x=>x.resource.organization_id=uid(973),
      x=>x.delegation.request.query.pos_id=other.pos_id,x=>x.check.request.query.branch_id=uid(975),
      x=>delete x.delegation.request.query.pos_id,x=>x.check.scope={kind:'organization'},
      x=>x.signed.scope={kind:'organization'},x=>x.decision.claims.scope=other,
      x=>x.decision.claims.request_hash=second.signed.request_hash])
      failure(()=>verifyAuthority(id,change(first,edit)));
    // Even a fresh and internally consistent delegation to the other valid POS cannot move the operation.
    const moved=change(first,x=>{
      x.delegation.request.query.pos_id=other.pos_id;
      x.check.request=structuredClone(x.delegation.request);
      x.check.scope=other;
      x.signed.scope=other;
      x.signed.request_hash=digest(x.delegation.request);
      x.decision.claims=structuredClone(x.signed);
    });
    failure(()=>verifyAuthority(id,moved));
  }
});

test('upload preparation binds the actual replacement target and distinct permission',()=>{
  const id='prepareFiscalCertificateUpload';
  for(const replace of [true,false]){
    const value=humanCase(id,0,replace),opposite=humanCase(id,0,!replace);
    verifyAuthority(id,value);
    assert.notEqual(value.signed.permission,opposite.signed.permission);
    for(const edit of [x=>x.grants.permissions=opposite.grants.permissions,
      x=>x.payload.replaces_certificate_id=opposite.payload.replaces_certificate_id,
      x=>{x.signed.permission=opposite.signed.permission;x.decision.claims.permission=x.signed.permission;},
      x=>{
        x.delegation.request.body.upload_action=opposite.delegation.request.body.upload_action;
        x.check.request=structuredClone(x.delegation.request);
        x.signed.request_hash=digest(x.delegation.request);
        x.decision.claims=structuredClone(x.signed);
      }])
      failure(()=>verifyAuthority(id,change(value,edit)));
  }
});

test('public and delegated methods preserve exact action, permission, target, and current evidence',()=>{
  const gateway=read(files.public),owner=read(files.delegated),limits=policy.limits;
  assert.deepEqual(gateway.security,[{session:[]}]);
  assert.deepEqual(owner.security,[{workload:[],delegation:[]}]);
  assert(!JSON.stringify(owner).includes('__Host-oc_session'));
  assert.deepEqual(Object.keys(policy.actions),operations(gateway).map(x=>x.operationId));
  assert.equal(limits.step_up_seconds,900);
  assert.equal(limits.upload_seconds,600);
  for(const [id,{method,path,permission,step_up,scope}] of Object.entries(policy.actions)){
    const localPath=path.slice('/api/v1'.length);
    const pub=gateway.paths[localPath][method.toLowerCase()];
    const delegated=owner.paths['/internal'+localPath][method.toLowerCase()];
    assert.equal(pub.operationId,id);
    assert.equal(delegated.operationId,id);
    assert.deepEqual(pub.requestBody,delegated.requestBody);
    assert.deepEqual(pub.responses[200],delegated.responses[200]);
    if(method==='GET'){
      assert.equal(pub.requestBody,undefined);
      assert.equal(pub.parameters.some(p=>p.name==='Idempotency-Key'),false);
      assert(id.startsWith('get'));
    }else for(const header of ['Origin','Idempotency-Key','X-CSRF-Token'])
      assert(pub.parameters.some(p=>p.required&&p.name===header));
    const custody=permission.startsWith('fiscal.certificate.');
    if(custody)assert(step_up);
    const selectors=scope==='pos'?['branch_id','pos_id']:[];
    for(const op of [pub,delegated]){
      const query=op.parameters.filter(p=>p.in==='query');
      assert.deepEqual(query.map(p=>p.name),selectors);
      assert(query.every(p=>p.required&&p.schema.format==='uuid'));
    }
    const value=humanCase(id);
    verifyAuthority(id,value);
    for(const edit of [x=>x.signed.action='finalizeOnlineSale',x=>x.signed.aud='sales-pos',
      x=>x.check.client_signal='other',x=>x.check.delegation_id=uid(992),x=>x.grants.active=false,
      x=>x.grants.permissions=[],x=>x.elapsed=2000,x=>x.elapsed=-1,x=>x.decision.valid_for_ms=1999,
      x=>x.grants.expires_at=x.signed.iat*1000+1999,x=>x.decision.authorized=false,
      x=>{x.signed.exp=x.signed.iat+1;x.decision.claims.exp=x.signed.exp;},
      x=>{x.signed.exp++;x.decision.claims.exp++;},
      x=>{x.current.mfa_verified_at=null;x.signed.mfa_verified_at=null;x.decision.claims.mfa_verified_at=null;},
      ...Object.keys(value.current).map(field=>x=>x.current[field]='revoked'),
      ...(step_up?[x=>x.grants.reauthenticated=false,x=>x.payload.reason='',
        x=>x.decision.step_up_valid_for_ms=0,x=>x.decision.step_up_valid_for_ms=1999,
        x=>{x.decision.valid_for_ms=1999;x.elapsed=0;},
        x=>x.grants.password_checked_at-=1000,
        x=>{
          const expired=new Date(x.signed.iat*1000+1999).toISOString();
          x.signed.step_up_expires_at=x.current.step_up_expires_at=x.decision.claims.step_up_expires_at=expired;
        }]:[])])failure(()=>verifyAuthority(id,change(value,edit)));
  }
  assert.deepEqual(['create','replace','revoke'].map(verb=>
    policy.actions[verb+'FiscalCertificate'].permission),['fiscal.certificate.create','fiscal.certificate.replace','fiscal.certificate.revoke']);
  assert.equal(policy.actions.prepareFiscalCertificateUpload.replace_permission,'fiscal.certificate.replace');
  for(const [key,operation] of [['sales','getCaeIntention'],['lookup','getCaeResult']]){
    const op=operations(read(files[key])).find(x=>x.operationId===operation);
    assert(!op.requestBody);
    assert.match(op.description,/No dispatch/u);
    assert.deepEqual(op.parameters.map(p=>p.name),['operation_id','X-OC-Organization-Id','X-OC-Command-Id','X-OC-Intent-Sha256']);
  }
});

const vectors=corpus();

test('decisions do not outlive the same attempt or allow a second effect after a wait',()=>{
  const {command,preparation,result}=fixture;
  const {command_id,correlation_id,requested_at,payload:{binding,deadline_at}}=command;
  const expected={command_id,correlation_id,requested_at,binding,deadline_at};
  const [decision]=vectors.Step.tests.filter(t=>t.valid).map(t=>t.data);
  assert.equal(decision.valid_for_ms,policy.limits.authority_ms);
  const captures=[preparation.commercial.decision,preparation.issuer.decision,preparation.commit];
  // UTC identifies the command and the absolute deadline. Elapsed includes the
  // round trip and every wait from the monotonic reading before the check.
  function allows(dto,{started,tick,at,remaining,revoked,committed}){
    assert.deepEqual(dto.step,expected);
    const checked=Date.parse(dto.checked_at),elapsed=tick-started;
    return dto.authorized&&!revoked&&!committed&&
      !captures.some(c=>c.decision_id===dto.decision_id)&&
      Date.parse(requested_at)<=checked&&checked<=at&&at<Date.parse(deadline_at)&&
      elapsed>=0&&elapsed<Math.min(remaining,dto.valid_for_ms,policy.limits.authority_ms);
  }
  const before={started:100,tick:500,at:Date.parse(requested_at)+450,remaining:2000,revoked:false,committed:false};
  assert(before.at<Date.parse(result.occurred_at));
  assert(allows(decision,before));
  assert(!allows({...preparation.commercial.decision,step:expected},before));
  for(const capture of captures)
    assert(!allows({...decision,decision_id:capture.decision_id},before));
  for(const patch of [{authorized:false},{checked_at:preparation.commercial.decision.checked_at},
    {checked_at:result.occurred_at},{valid_for_ms:400}])
    assert(!allows({...decision,...patch},before));
  for(const patch of [{tick:99},{remaining:400},{revoked:true},{committed:true}])
    assert(!allows(decision,{...before,...patch}));
  // A wait cannot restart the budget even if the wall clock has stalled.
  assert(allows(decision,{...before,tick:2099}));
  assert(!allows(decision,{...before,tick:2100}));
  const deadline=Date.parse(deadline_at);
  const late={...decision,decision_id:uid(722),checked_at:new Date(deadline-450).toISOString()};
  assert(allows(late,{...before,at:deadline-100}));
  assert(!allows(late,{...before,at:deadline,tick:600}));
  for(const edit of [s=>s.command_id=uid(997),s=>s.correlation_id=uid(996),
    s=>s.requested_at=decision.checked_at,s=>s.deadline_at=result.occurred_at,
    s=>s.binding.intent_sha256=digest('other'),
    s=>s.binding.key.revision++,...['operation_id','attempt_id','step_id'].map(k=>s=>s.binding.key[k]=uid(998))])
    failure(()=>allows(change(decision,x=>edit(x.step)),before));
});

test('step budgets, upload ceiling and rollback preserve separate authority boundaries',()=>{
  const {limits,actions,authority,issuance,custody}=policy;
  assert.equal(actions.putFiscalConfiguration.step_up,true);
  assert.equal(actions.getFiscalConfiguration.step_up,false);
  assert.match(authority.join(' '),/ADR-011 §4.*putFiscalConfiguration/u);
  assert.equal(limits.broker_max_receives,5);
  assert.match(issuance.join(' '),/finite positive maximum number of technical attempts and a deadline/u);
  assert.doesNotMatch(issuance.join(' '),/five technical attempts/u);
  assert.equal(limits.attachment_bytes,20*1024*1024);
  assert.match(custody.join(' '),/approved category.*smaller applicable bound/u);
  const canUpload=(bytes,categoryMax)=>Number.isSafeInteger(categoryMax)&&bytes>0&&
    bytes<=Math.min(categoryMax,limits.attachment_bytes);
  assert(canUpload(1024,1024));
  assert(!canUpload(1025,1024));
  assert(!canUpload(1,undefined));
  assert(!canUpload(limits.attachment_bytes+1,limits.attachment_bytes+1));
  const canProbe=(limit,attempt,now,deadline)=>Number.isSafeInteger(limit)&&limit>0&&
    attempt<limit&&Number.isFinite(deadline)&&now<deadline;
  assert(canProbe(7,5,1,2));
  assert(!canProbe(2,2,1,2));
  assert(!canProbe(7,5,2,2));
  assert(!canProbe(Infinity,1,1,2));
  assert(!canProbe(7,1,1,undefined));
  assert.match(custody.join(' '),/bounded rollback window.*single signing selection.*audit retirement/u);
  assert.doesNotMatch(custody.join(' '),/retire it on success/u);
  const rollback=({current,expected,now,until,expires,status,enabled,authorized,reauthenticated,reason,audited})=>
    current===expected&&now<Math.min(until,expires)&&['active','expiring'].includes(status)&&
    enabled&&authorized&&reauthenticated&&reason&&audited;
  const available={current:2,expected:2,now:10,until:11,expires:12,status:'expiring',
    enabled:true,authorized:true,reauthenticated:true,reason:'Validation failed',audited:true};
  assert(rollback(available));
  for(const delta of [{status:'revoked'},{status:'replaced'},{status:'expired'},{enabled:false},
    {current:3},{now:11},{expires:10},{authorized:false},{reauthenticated:false},{reason:''},{audited:false}])
    assert(!rollback({...available,...delta}));
});

function responseFor(doc,op,status){
  const branch=op.responses[status];
  return branch.$ref?doc.components.responses[branch.$ref.split('/').at(-1)]:branch;
}

function permitsProblem(doc,op,value){
  const schema=responseFor(doc,op,value.status).content['application/problem+json'].schema.allOf[1];
  const {properties:p,oneOf}=schema;
  assert.equal(value.status,p.status.const);
  assert(p.code.enum.includes(value.code));
  assert.equal(value.type,'urn:opencomerix:problem:'+value.code);
  const variant=oneOf?.find(row=>row.properties.code.const===value.code)?.properties;
  if(oneOf)assert.equal(variant?.type.const,value.type);
  assert.equal((variant?.retryable??p.retryable).const,value.retryable);
}

test('both facades distinguish replay, in-flight, changed content, expired capability and stale version',()=>{
  const replay='Idempotency-Replayed';
  const inFlight=problem('fiscal_idempotency_request_in_progress',409,true);
  const changed=problem('fiscal_idempotency_key_reused',409);
  const stale=problem('fiscal_aggregate_version_conflict',409);
  for(const file of [files.public,files.delegated]){
    const doc=read(file);
    for(const op of operations(doc)){
      const id=op.operationId,action=policy.actions[id],headers=op.responses[200].headers;
      if(action.method==='GET'){
        assert(!headers[replay]);
        failure(()=>permitsProblem(doc,op,inFlight));
        continue;
      }
      assert.equal(headers[replay].required,true);
      for(const status of [200,409,422])
        assert.equal(responseFor(doc,op,status).headers[replay].schema.type,'boolean');
      for(const value of [changed,inFlight,stale]){
        permitsProblem(doc,op,value);
        failure(()=>permitsProblem(doc,op,{...value,retryable:!value.retryable}));
      }
      const original=humanCase(id),upload=id==='prepareFiscalCertificateUpload';
      const expiry=original.signed.iat*1000+policy.limits.upload_seconds*1000;
      const stored={status:200,version:2,...(upload?{expires_at:expiry,upload_id:uid(981)}:{})};
      const record={hash:original.signed.request_hash,complete:true,stored};
      const decide=(attempt,prior,version)=>{
        verifyAuthority(id,attempt);
        if(prior){
          if(prior.hash!==attempt.signed.request_hash)return changed;
          if(!prior.complete)return inFlight;
          if(upload&&prior.stored.status===200)assert(!prior.consumed&&Date.parse(attempt.decision.checked_at)+attempt.elapsed<prior.stored.expires_at);
          return {...prior.stored,[replay]:true};
        }
        if(attempt.payload.expected_version!==undefined&&attempt.payload.expected_version!==version)return stale;
        return {...stored,[replay]:false};
      };
      assert.deepEqual(decide(original,null,1),{...stored,[replay]:false});
      assert.deepEqual(decide(original,record,2),{...stored,[replay]:true});
      assert.deepEqual(decide(original,{...record,complete:false},1),inFlight);
      const altered=change(original,x=>{
        x.payload.reason='Updated reason';
        x.delegation.request.body.body_sha256=digest(x.payload);
        x.check.request=structuredClone(x.delegation.request);
        x.signed.request_hash=digest(x.delegation.request);
        x.decision.claims=structuredClone(x.signed);
      });
      assert.equal(altered.delegation.request.idempotency_key,original.delegation.request.idempotency_key);
      assert.deepEqual(decide(altered,record,1),changed);
      if(original.payload.expected_version!==undefined){
        assert.deepEqual(decide(original,null,2),stale);
        assert.deepEqual(decide(original,{...record,stored:stale},2),{...stale,[replay]:true});
      }
      failure(()=>decide(change(original,x=>x.grants.active=false),record,2));
      if(upload){
        failure(()=>decide(original,{...record,consumed:true},2));
        const now=Date.parse(original.decision.checked_at)+original.elapsed;
        failure(()=>decide(original,{...record,stored:{...stored,expires_at:now}},2));
      }
    }
  }
});

test('Gateway translates only an invalid origin session to a public 401',()=>{
  const auth=read(files.authority),gateway=read(files.public);
  const issue=operations(auth).find(op=>op.operationId==='createFiscalDelegation');
  const session=problem('identity_session_invalid_or_expired',401);
  const workload=problem('platform_workload_invalid',401);
  const generic=problem('platform_dependency_unavailable',503,true);
  const translate=raw=>{
    permitsProblem(auth,issue,raw);
    return raw.code===session.code?session:generic;
  };
  assert.deepEqual(translate(workload),generic);
  assert.deepEqual(translate(session),session);
  failure(()=>translate({...session,type:workload.type}));
  failure(()=>translate({...workload,retryable:true}));
  for(const op of operations(gateway)){
    permitsProblem(gateway,op,translate(session));
    permitsProblem(gateway,op,translate(workload));
    failure(()=>permitsProblem(gateway,op,workload));
    failure(()=>permitsProblem(gateway,op,{...generic,status:401}));
  }
});

test('all error branches bind known metadata and the exact public exposure of their codes',()=>{
  const common=read('common/errors/v13/error-catalog-v13.json').errors;
  const fiscal=read(files.errors).errors;
  const all=new Map([...common,...fiscal].map(e=>[e.code,e]));
  assert.equal(all.size,common.length+fiscal.length);
  for(const row of fiscal){
    assert(row.code.startsWith('fiscal_')&&row.owner==='fiscal-arca'&&row.description.length>0);
    assert.deepEqual(row.allowed_parameters,[]);
    assert.equal(row.deprecated,false);
  }
  assert.equal(all.get(fixture.result.error_code).exposure,'internal');
  function check(op,doc){
    for(const [status,r] of Object.entries(op.responses)){
      if(status==='200')continue;
      const response=doc.components.responses[r.$ref.split('/').at(-1)];
      const {properties,oneOf}=response.content['application/problem+json'].schema.allOf[1];
      for(const code of properties.code.enum){
        const record=all.get(code);
        assert(record&&record.statuses.includes(+status)&&!record.deprecated,code);
        const branch=oneOf?.find(row=>row.properties.code.const===code)?.properties;
        if(oneOf)assert.equal(branch?.type.const,'urn:opencomerix:problem:'+code);
        assert.equal(record.retryable_by_default,(branch?.retryable??properties.retryable).const);
        assert(properties.type.enum.includes('urn:opencomerix:problem:'+code));
        assert.notEqual(code,'fiscal_cae_rejected');
        if(doc.components.securitySchemes.session)assert.notEqual(record.exposure,'internal');
      }
    }
  }
  for(const key of ['public','delegated','sales','authority','tax','lookup']){
    const doc=read(files[key]);
    for(const op of operations(doc))check(op,doc);
    const first=operations(doc)[0];
    const row=doc.components.responses[first.responses[400].$ref.split('/').at(-1)];
    const properties=row.content['application/problem+json'].schema.allOf[1].properties;
    properties.code.enum=['fiscal_unregistered'];
    failure(()=>check(first,doc));
  }
});

test('UTF-8 budgets count the full frame including multibyte characters and one extra byte',()=>{
  for(const [key,limit] of [['message_utf8_bytes',131072],['json_utf8_bytes',1048576]]){
    assert.equal(policy.limits[key],limit);
    const frame=JSON.stringify(key==='message_utf8_bytes'?fixture.notice:fixture.intention);
    const count=Buffer.byteLength(frame);
    assert(count<limit);
    const padded=Buffer.from(frame+' '.repeat(limit-count));
    assert.equal(padded.length,limit);
    assert.deepEqual(JSON.parse(padded),JSON.parse(frame));
    const decide=bytes=>bytes.byteLength<=policy.limits[key]?'accept':
      key==='message_utf8_bytes'?'reject-message':413;
    assert.equal(decide(padded),'accept');
    const over=Buffer.concat([padded,Buffer.from(' ')]);
    assert.equal(over.byteLength,limit+1);
    assert.deepEqual(JSON.parse(over),JSON.parse(frame));
    assert.equal(decide(over),key==='message_utf8_bytes'?'reject-message':413);
    if(key==='json_utf8_bytes')assert(over.toString().length<limit);
  }
  assert(!JSON.stringify(fixture).match(/private_key|upload_url|password|soap|authorization|cookie|token/i));
});

test('real workflow retains 23 job identities, complete validation and every native step',()=>{
  const check='node scripts/fiscal/cae-check-v1.mjs .ci-artifacts/sales-v2-cae-ci';
  const prior='node scripts/sales/manual-discount-admission-v1.mjs --revision "$GITHUB_SHA"';
  const priorNative="sh scripts/sales/validate-manual-discount-v1.sh .ci-artifacts/sales-v2-manual-discount-ci'";
  const native="sh scripts/fiscal/validate-cae-v1.sh .ci-artifacts/sales-v2-cae-ci'";
  const baseline=previous(wf).toString();
  const oldLine=baseline.split('\n').find(line=>line.endsWith(priorNative));
  const expected=baseline.replace(prior,prior+'\n          '+check)
    .replace(oldLine,oldLine+'\n      - name: Validate CAE contracts and vectors\n'+oldLine.replace(priorNative,native));
  const workflow=sourceA(wf).toString();
  const critical=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    check,prior,native,'for path in .ci-artifacts/sales-v2-*/; do','pnpm contracts:types:check',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'];
  const coverage=text=>{
    assert.equal(text,expected);
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    for(const key of ['validate_sales_contracts','validate_sales_schema']){
      const job=jobs[key];
      assert(job.if.includes("needs.validation_scope.outputs.mode == 'full'"));
      assert(!JSON.stringify(job).includes('continue-on-error'));
      assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    }
    const runs=jobs.validate_sales_contracts.steps.find(s=>s.name==='Run original validation commands').run;
    assert.equal(runs.split('\n').filter(c=>c===check).length,1);
    assert(jobs.validate_sales_schema.needs.includes('validate_sales_contracts'));
    assert.equal(jobs.validate_sales_schema.steps.filter(s=>s.run?.endsWith(native)).length,1);
    for(const cmd of critical)assert(text.includes(cmd),cmd);
  };
  coverage(workflow);
  for(const cmd of critical)failure(()=>coverage(workflow.replace(cmd,'omitted')));
  const nativeScript=raw('scripts/fiscal/validate-cae-v1.sh').toString();
  const source=roots.filter(f=>f.endsWith('.schema.json')).map(file=>'jsonschema metaschema '+file);
  const suites=Object.keys(vectors);
  assert.equal(source.length,10);
  assert.equal(suites.length,27);
  const commands=[...source,'jsonschema metaschema "$1/$suite.schema.json"',
    'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'];
  const verify=text=>{
    const lines=text.trimEnd().split('\n');
    assert.deepEqual(lines,['#!/bin/sh','set -eu',...source,'for suite in '+suites.join(' ')+'; do',
      ...commands.slice(source.length).map(cmd=>'  '+cmd),'done']);
  };
  verify(nativeScript);
  for(const cmd of commands)failure(()=>verify(nativeScript.replace(cmd,'omitted')));
  for(const name of suites)failure(()=>verify(nativeScript.replace(' '+name+' ', ' ').replace(' '+name+';', ';')));
});
