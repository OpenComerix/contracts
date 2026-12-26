import {hash} from '../catalog/security-v1-common.mjs';
import {digest,uid,change,resolver} from './cae-vectors-v1.mjs';
import {rows,vector,operation,historyCases} from './homologation-vectors-v1.mjs';
import {files,read} from './electronic-source-v1.mjs';

export const policy=read(files.c_policy),sample=read(files.cases);
export const profiles=read(files.d_auth).paths['/internal/identity/oauth/token'].post['x-electronic-invoicing-workloads'];
export const matrix=[...rows.map(row=>({...row,variant:'ordinary',withholding:'not_applicable',cash:'full'})),
  ...sample.variants.map(row=>({...rows.find(r=>r.letter==='A'&&r.recipient===row.recipient),
    ...row,document_type:row.type,cash:row.cash==='conditional'?'full':row.cash}))];
const at='2026-12-16T16:00:00.000Z',until='2026-12-17T16:00:00.000Z';
const stamp=n=>({source_ref:uid(n),revision_id:uid(n+1),generation:1,
  observed_at:at,valid_from:at,valid_until:until});
const pair=environment=>({environment,profile:policy.profiles[environment]});
const witnesses=['identity','tax','party','catalog','fiscal'];
const selection={environment_revision:2,assignment_revision:3,assignment_id:uid(320),device_generation:4};
const reference=n=>({owner_ref:uid(n),source_revision:uid(n+1),source_generation:4});
const anchors=Object.fromEntries(witnesses.map((key,i)=>[key,reference(370+i*2)]));
const decisions=start=>Object.fromEntries(witnesses.map((key,i)=>[key,{
  decision_id:uid(start+i),revision_id:anchors[key].source_revision,generation:4,verified_at:at}]));
const generation={certificate_id:uid(330),generation:3};
const bytes=value=>hash(Buffer.from(JSON.stringify(value)));
export const effects={intention:0,sale:0,number:0,stock:0,cash:0,issue:0,external:0};

// These structural examples include isolated fiscal probes for unpayable cases.
// They never authorize a sale. Eligibility is tested independently of the wire.
export function invoice(row,environment,outcome='direct',proof={}){
  const v=vector({...row,legend:row.variant==='ordinary'?row.legend:row.recipient==='MT'?'law_27618':'ordinary'},outcome);
  const env=pair(environment),{variant,document_type,withholding,cash}=row;
  const {event,review,confirmation,canonical,entry,grant,accept,accepted,record,
    taxCapture,partyCapture,preparation,intention,step,result,transition,notice,original,manifest}=v;
  const sale=event.payload,f=sale.fiscal_context,d=f.document;
  const {snapshot,key}=intention;
  const {reservation}=record.request;
  for(const node of [review,taxCapture.request.input,taxCapture.request.proof,partyCapture.request.input,
    partyCapture.request.proof,f.issuer,f.recipient,f.commercial,preparation.request.proof,
    canonical.body,entry,grant,accept,accepted,key,intention])Object.assign(node,env);
  const {environment_revision}=selection;
  for(const node of [confirmation.proposal,f]){
    Object.assign(node,{environment,requested_document_profile:env.profile});
  }
  event.event_type='sales.sale.completed.v6';
  sale.calculation_policy_version=confirmation.proposal.calculation_policy_version=
    review.calculation_policy_version=key.calculation_policy_version='sales-cae-ars-1';
  Object.assign(d,{variant,document_type,withholding,cash,
    case_id:uid(50000+matrix.indexOf(row)),case_revision:1,rule_revision:uid(341),
    issuer_authorization:stamp(342),professional_review:stamp(344),
    withholding_basis:variant==='subject_to_withholding'?stamp(346):null,
    reported_account:variant==='reported_cbu'?stamp(348):null,eligibility:'blocked',receipt:null});
  if(proof.exception)Object.assign(d,{cash:'full',withholding:'evidenced_exception'});
  if(proof.eligibility)d.eligibility=proof.eligibility;
  if(d.eligibility==='homologated')d.receipt=stamp(90000+2*matrix.indexOf(row));
  if(variant!=='ordinary')d.legends.push({kind:variant,text:row.legend,rule:d.rule});
  const {row_sha256,...document}=d;
  d.row_sha256=digest({issuer_evidence:f.issuer.professional_evidence,
    issuer_revision_id:f.issuer.capture.result.revision_id,recipient_evidence:f.recipient.accreditation,document});
  Object.assign(f,selection,{anchors,pos_grant_ref:uid(350),fiscal_point:1,assignment_proof:stamp(352),tax_snapshot_schema_version:4});
  const {preparation_id,request_hash,consistent_group,...publicCapture}=v.catalogCapture;
  for(const item of f.classifications)item.attestation.capture_sha256=digest(publicCapture);
  const sources=['issuer','recipient','commercial','establishment','establishment_evidence','document',
    'classifications','anchors','pos_grant_ref','assignment_proof'];
  snapshot.sources_sha256=digest(Object.fromEntries(sources.map(k=>[k,f[k]])));
  Object.assign(snapshot,{owner_decisions:decisions(400),identity_commit_ref:uid(411)});
  confirmation.proposal.environment_revision=environment_revision;
  Object.assign(review,{environment_revision,proposal_sha256:digest(confirmation.proposal)});
  snapshot.proposal_sha256=review.proposal_sha256;
  snapshot.review_sha256=confirmation.review_sha256=digest(review);
  Object.assign(canonical.body,{environment_revision,body_sha256:digest(confirmation)});
  for(const node of [entry,grant,accept,accepted])node.environment_revision=environment_revision;
  for(const node of [accept,accepted])Object.assign(node,{owner_decisions:decisions(390),sources_sha256:snapshot.sources_sha256});
  for(const node of [grant,accepted]){
    node.device_id=key.device_id;
    node.device_generation=selection.device_generation;
    node.fiscal_permission='fiscal.'+environment+'.issue';
    node.authorization.request_hash=node.authorization.stock_difference.request_hash=digest(canonical);
  }
  grant.delegation.request_hash=digest(canonical);
  for(const node of [grant,preparation.commercial])node.anchor=anchors.identity;
  grant.pos_grant_ref=f.pos_grant_ref;
  preparation.issuer.anchor=taxCapture.response.anchor=anchors.tax;
  partyCapture.response.anchor=anchors.party;
  accepted.identity_commit_ref=snapshot.identity_commit_ref;
  for(const node of [taxCapture.request.proof,partyCapture.request.proof,preparation.request.proof])
    node.request_hash=digest(canonical);
  entry.issuer_sha256=accept.issuer_sha256=preparation.request.proof.issuer_sha256=
    taxCapture.request.proof.owner_sha256=digest(taxCapture.request.input);
  entry.recipient_sha256=accept.recipient_sha256=partyCapture.request.proof.owner_sha256=digest(partyCapture.request.input);
  preparation.request.proof.input_sha256=digest(preparation.request.input);
  v.catalogCapture.request_hash=digest(canonical);
  Object.assign(key,selection,{source_event_type:event.event_type,original_sha256:bytes(event),
    snapshot_sha256:digest(snapshot),tax_snapshot_schema_version:4,variant,document_type,
    row_sha256:d.row_sha256,case_id:d.case_id,case_revision:d.case_revision});
  intention.version=3;
  v.command.command_type='fiscal.issue-cae.v3';
  step.binding.intent_sha256=digest(intention);
  reservation.series.environment=environment;
  Object.assign(reservation,generation,{authorization_ref:uid(420),assignment_revision:3,device_generation:4});
  if(outcome==='recovery')record.observation.lookup_credential={certificate_id:uid(422),generation:4,
    authorization_ref:uid(423),continuity_ref:uid(424),checked_at:at};
  if(outcome==='recovery'){
    const {operation,query_context,result_get}=record.observation;
    record.observation.observation_sha256=original.observation_sha256=bytes({operation,query_context,result_get});
  }
  result.result_type='fiscal.issue-cae.result.v3';
  notice.event_type=notice.event_type.replace('.v3','.v4');
  transition.result_sha256=notice.payload.result_sha256=digest(result);
  if(original){
    const common={...env,...selection,variant,version:3,row_sha256:d.row_sha256};
    Object.assign(original,common);
    Object.assign(manifest,common,{original_sha256:digest(original),
      fiscal_context_sha256:digest(f),legends_sha256:digest(d.legends)});
    if(environment==='production')Object.assign(manifest,{notice:null,qr:{required:true,rule_ref:uid(425),payload_sha256:digest('QR')}});
  }
  Object.assign(v.projection.fiscal_context,env,{environment_revision,variant});
  return v;
}

export function administration(name,environment,initial='create'){
  const action=policy.actions[name],permission=action.permissions[environment];
  const {signed,delegation:{client_signal}}=operation('getFiscalStatus');
  const selector={branch_id:uid(2),pos_id:uid(3)},invocation_id=uid(430);
  const preparation=name==='prepareFiscalCertificateUpload';
  const jose=['createFiscalCertificate','replaceFiscalCertificate'].includes(name);
  const request={canonicalization_version:'fiscal-cae-request-v3',operation_id:name,method:action.method,
    path:action.path.replace('{environment}',environment).replace(/\{\w+\}/gu,uid(431)),query:selector,
    body:action.method==='GET'?null:jose?{media_type:'application/jose',protected_context_sha256:digest('context')}:
      {body_sha256:digest('body'),...(preparation?{upload_action:initial}:{})},
    idempotency_key:action.method==='GET'?null:uid(432)};
  Object.assign(signed,pair(environment),{action:name,invocation_id,aud:'fiscal-arca.cae-v3.'+environment+'.user-api',
    permission:preparation&&initial==='replace'?permission.replace_permission:permission.permission,
    initiating_permission:permission.initiator_permission?.[initial]??null,request_hash:digest(request),
    step_up_expires_at:action.step_up?'2026-12-16T16:05:20.000Z':null});
  const {account_id,session_id,membership_id}=signed;
  const attempt={attempt_id:uid(431),upload_id:uid(433),action:initial};
  const initiator=permission.initiator_permission?{...attempt,account_id,session_id,membership_id,
    issuer_profile_id:uid(434),issuer_revision_id:uid(435),issuer_profile_version:1,expected_version:0,
    generation:1,attempt_revision:1}:null;
  const delegation={request,client_signal,invocation_id};
  const response_sha256=digest('protected response bytes'),delegation_id=signed.jti;
  const check={...delegation,delegation_id,organization_id:signed.organization_id,scope:signed.scope,initiator,
    response_sha256,preparation:preparation?attempt:null};
  const decision={decision_id:uid(436),authorized:true,valid_for_ms:2000,checked_at:at,
    claims:signed,step_up_valid_for_ms:action.step_up?1800:0,initiator,response_sha256};
  const release={...delegation,delegation_id,fiscal_decision_id:decision.decision_id,response_sha256};
  const released={decision_id:uid(437),authorized:true,valid_for_ms:1900,checked_at:at,delegation_id,
    invocation_id,request_hash:signed.request_hash,response_sha256,fiscal_decision_id:decision.decision_id};
  return structuredClone({delegation,signed,check,decision,release,released});
}

export function delivery(name,environment,variant){
  const {delegation,signed,decision,release,released}=administration('getFiscalStatus',environment);
  const policy=read(files.d_policy).actions[name],status=name==='getFiscalOutputStatus';
  const prepare=policy.method==='POST';
  const body={...pair(environment),purpose:'download',variant,document_id:uid(495),original_sha256:digest('original'),
    representation_id:uid(496),representation_sha256:digest('representation'),template_id:uid(497),template_version:1,
    copy_id:variant==='copy'?uid(498):null};
  const request={canonicalization_version:'fiscal-cae-delivery-request-v3',operation_id:name,method:policy.method,
    path:policy.path.replace('{environment}',environment).replace('{operation_id}',uid(492)).replace('{delivery_id}',uid(493)),
    query:delegation.request.query,media_type:status?'application/json':'application/pdf',purpose:status?'status':body.purpose,
    variant,delivery_sha256:status||prepare?null:digest('delivery'),body:prepare?{body_sha256:digest(body)}:null,
    idempotency_key:prepare?uid(494):null};
  delegation.request=release.request=request;
  delete signed.step_up_expires_at;
  delete signed.initiating_permission;
  delete decision.initiator;
  delete decision.step_up_valid_for_ms;
  Object.assign(signed,{action:name,request_hash:digest(request),aud:'fiscal-arca.cae-v3.'+environment+'.delivery-api',
    permission:policy.permissions[environment].read,grant_version:3,copy_authorized:variant==='copy'});
  decision.claims=signed;
  const check={...delegation,delegation_id:signed.jti,organization_id:signed.organization_id,
    scope:signed.scope,response_sha256:decision.response_sha256};
  Object.assign(released,{request_hash:signed.request_hash,copy_authorized:signed.copy_authorized});
  return structuredClone({delegation,signed,check,decision,release,released,body:prepare?body:null});
}


// This owner-side projection is constructed only from the immutable intention.
export function orderedClassifications(lines){
  return lines.map(({line_id,product_id,product_version,presentation_id,presentation_version,classification})=>
    ({line_id,product_id,product_version,presentation_id,presentation_version,classification}));
}
export function ownerExchange(intention,source,stage,serial){
  const {key,snapshot}=intention;
  const {organization_id,branch_id,pos_id,device_id,environment,profile,operation_id,sale_id,
    environment_revision,assignment_revision,assignment_id,device_generation}=key;
  const f=snapshot.fiscal_context,d=f.document,t=f.issuer.capture.result;
  const {capture_id,pricing_bundle_version,capture_sha256}=f.classifications[0].attestation;
  const {letter,issuer,recipient,operation,CondicionIVAReceptorId,rule,basis_ref,issuer_legend,recipient_legend,
    catalog_class,legends,row_sha256,...fiscal}=d;
  const [owner,expected]={
    Identity:['identity',{commercial_decision_ref:snapshot.commercial_decision_id,commercial_revision:f.commercial.version,
      commercial_address_sha256:digest(f.commercial),pos_grant_ref:f.pos_grant_ref}],
    Issuer:['tax',{issuer_revision_id:t.revision_id,profile_id:t.profile_id,tax_capture_sha256:digest(f.issuer),
      establishment_sha256:digest({establishment:f.establishment,establishment_evidence:f.establishment_evidence})}],
    Recipient:['party',{selection_ref:f.recipient.accreditation.source_ref,capture_sha256:digest(f.recipient),
      recipient,total_ars:snapshot.totals.commercial_total}],
    Classification:['catalog',{capture_id,pricing_bundle_version,capture_sha256,
      ordered_lines_sha256:digest(orderedClassifications(f.classifications))}],
    Fiscal:['fiscal',{...fiscal,issuer_tax_id:t.cuit,fiscal_point:f.fiscal_point,issuer_revision_id:t.revision_id,
      recipient,condition_id:CondicionIVAReceptorId,assignment_proof:f.assignment_proof}]
  }[source];
  const anchor=f.anchors[owner],binding={organization_id,branch_id,pos_id,device_id,environment,profile,operation_id,
    sale_id,environment_revision,assignment_revision,assignment_id,device_generation,...anchor,
    fiscal_date:f.requested_fiscal_date,stage,identity_commit_ref:stage==='pre_commit'?null:snapshot.identity_commit_ref,
    verified_facts_sha256:digest(expected)};
  const request={binding,expected};
  const challenge=uid(60000+serial);
  const response={facts:structuredClone(expected),decision:{environment,profile,...anchor,challenge,decision_id:uid(70000+serial),
    decision_generation:1,valid_from:at,valid_until:until,withdrawn:false,checked_at:at,valid_for_ms:2000,authorized:true,
    verified_facts_sha256:digest(expected),request_sha256:digest(request)}};
  return {request,response,challenge};
}

export function accreditation(environment,initial=true){
  const context=pair(environment),scope={organization_id:uid(1),branch_id:uid(2),pos_id:uid(3),device_id:uid(4)};
  const publicFacts={issuer_profile_id:uid(20),issuer_profile_version:1,issuer_revision_id:uid(21),issuer_condition:'RI',
    accreditation_ref:uid(9),establishment_ref:uid(10),representation_ref:uid(11),valid_until:until};
  const facts={...publicFacts,holder_ref:uid(12),source_generation:2,issuer_tax_id:invoice(matrix[0],environment).intention
    .snapshot.fiscal_context.issuer.capture.result.cuit,establishment:stamp(1100),representation:stamp(1200)};
  const body={...context,operation_id:uid(800),expected_version:0,expected_accreditation_ref:null,reason:'Synthetic'};
  const command=initial?body:{...context,...publicFacts,attempt_id:uid(23),content_sha256:digest('synthetic'),
    content_bytes:32,replaces_certificate_id:null,expected_version:1,reason:'Synthetic'};
  if(!initial)for(const k of ['establishment_ref','representation_ref','valid_until'])delete command[k];
  const original=administration(initial?'accreditFiscalIssuer':'prepareFiscalCertificateUpload',environment).delegation.request;
  original.body.body_sha256=digest(command);
  const authority={...context,...scope,operation_id:initial?body.operation_id:uid(23),invocation_id:uid(initial?810:820),
    authority_decision_id:uid(initial?811:821),action:initial?'accreditFiscalIssuer':'prepareFiscalCertificateUpload',
    expected_version:initial?0:1,request_sha256:digest(original)};
  const request={...authority,expected:initial?null:structuredClone(facts)},challenge=uid(initial?812:822);
  const response={...authority,challenge,authorized:true,decision_id:uid(initial?813:823),checked_at:at,
    valid_for_ms:2000,verification_request_sha256:digest(request),withdrawn:false,facts};
  const released={...context,...publicFacts,operation_id:body.operation_id,version:1,branch_id:uid(2),pos_id:uid(3)};
  return {body,command,original,request,response,released,challenge};
}

export function recovery(environment){
  const historical=historyCases(),origin=pair(environment),event={...invoice(matrix[0],environment).event,event_id:uid(59000)};
  const {organization_id,sale_id,operation_id,process_id}=event.payload;
  const pending={organization_id,sale_id,operation_id,process_id,version:1,status:'accepted',accepted_at:at,updated_at:at,
    stock_step:'not_requested',payment_step:'not_requested',compensation_step:'not_requested',next_action:'wait',
    stock:null,sale:null,problem:null,payment:null,compensation:null,origin:{...origin,environment_revision:2}};
  const family='sales.sale.completed.v6',query={origin_environment:environment};
  const single={...query,origin_revision:'2'};
  const body={...historical.session.request,organization_id,origin,families:[family],to_sequence:'5'};
  const session={...historical.session,origin,organization_id,request:body,snapshot_high_watermark:'5'};
  const page=structuredClone(historical.pages.at(-1));
  page.snapshot_high_watermark=page.requested_range.to_sequence=page.available_range.to_sequence='5';
  page.origin=origin;
  page.items=[{history_sequence:'5',event_type:family,event_id:event.event_id,schema_version:1,
    original_json:JSON.stringify(event),serialized_sha256:bytes(event)}];
  page.families=[{event_type:family,schema_version:1}];
  const frame=(operation_id,tail,query,body=null)=>({request:{canonicalization_version:'sales-request-v1',
    operation_id,path:'/api/v1/sales/'+tail,method:body?'POST':'GET',query,body,
    idempotency_key:body?.operation_id??null},client_signal:'v1.'+'A'.repeat(43)});
  const requests=[frame('getSaleFinalization','finalizations/'+operation_id,single),
    frame('getCompletedSale',sale_id,single),frame('resumeSaleFinalization','finalizations/'+operation_id+'/resume',single,
      {operation_id:uid(59001),expected_version:1,reason_code:'dependency_restored'}),
    frame('createSalesHistoryReadSession','history-read-sessions',query,body),
    frame('readSalesHistoryFacts','history-read-sessions/'+session.read_session_id+'/facts',query)];
  return {pending,session,page,requests};
}

export function corpus(expand=resolver()){
  const suites={};
  function add(name,key,definition,values,...edits){
    const file=files[key],schema=expand(file,definition?'/$defs/'+definition:'');
    const bad=[...edits,x=>{if(Array.isArray(x))x[0].unexpected=true;else x.unexpected=true}].map(edit=>change(values[0],edit));
    const tests=[...values,...bad].map((data,i)=>({description:name+' '+i,data,valid:i<values.length}));
    suites[name]={file,definition,schema,tests};
  }
  const envs=Object.keys(policy.profiles);
  const all=envs.flatMap(env=>matrix.flatMap(row=>['direct','rejection','recovery'].map(outcome=>invoice(row,env,outcome))));
  const accepted=all.filter(v=>v.original),rejected=all.filter(v=>!v.original);
  const pick=(name,src=all)=>src.map(x=>x[name]);
  const missing=k=>x=>delete x[k],cross=x=>x.environment='production';
  add('Snapshot','s_fact','FiscalResolved',all.map(v=>v.event.payload.fiscal_context),cross,
    x=>delete x.anchors.tax,x=>x.document.variant='reported_cbu',x=>x.document.document_type='051');
  const withholding=all.filter(v=>v.event.payload.fiscal_context.document.variant==='subject_to_withholding'&&
    v.event.payload.fiscal_context.document.recipient==='RI').map(v=>v.event.payload.fiscal_context.document);
  const exception=withholding.map(d=>({...d,withholding:'evidenced_exception',cash:'full'}));
  const unknown=withholding.map(d=>({...d,withholding:'undetermined',cash:'undetermined'}));
  const candidates=[...exception,...unknown].map(d=>{
    const {row_sha256,...document}=d;
    const f=all.find(v=>v.event.payload.fiscal_context.document.case_id===d.case_id).event.payload.fiscal_context;
    return {...d,row_sha256:digest({issuer_evidence:f.issuer.professional_evidence,
      issuer_revision_id:f.issuer.capture.result.revision_id,recipient_evidence:f.recipient.accreditation,document})};
  });
  add('Withholding','s_fact','Document',candidates,x=>x.withholding_basis=null,
    x=>x.document_type='001',x=>x.legends=x.legends.filter(l=>l.kind!=='subject_to_withholding'),
    x=>x.withholding='undetermined',x=>x.recipient='MT');
  add('Completed','s_event','',pick('event'),x=>delete x.payload.fiscal_context.assignment_revision,x=>x.event_type='sales.sale.completed.v5');
  add('Reader','s_consumer','',pick('event'),x=>x.payload.fiscal_context.environment='laboratory');
  add('Projection','s_read','Sale',pick('projection'),x=>delete x.fiscal_context.environment_revision);
  add('Confirmation','s_intent','PublicRequest',pick('confirmation'),x=>x.proposal.payment.method='credit',x=>delete x.proposal.environment_revision);
  add('Review','s_intent','Review',pick('review'),cross,missing('environment_revision'));
  add('CashBlock','s_intent','CashBlock',['transfer_required','withholding_required','withholding_undetermined']
    .map(message=>[{path:'/proposal/payment',code:'sales_fiscal_context_invalid',message}]),
    x=>x[0].message='try_again',x=>x[0].path='/account',x=>x.push(x[0]));
  add('IdentityEntry','s_identity','ResolvedEntryResponse',pick('grant'),cross,x=>x.fiscal_permission='fiscal.production.issue');
  add('Commit','s_identity','Commit',pick('accept'),cross,missing('owner_decisions'));
  add('CommitResult','s_identity','Result',pick('accepted'),cross,missing('identity_commit_ref'));
  add('Tax','s_tax','Response',all.map(v=>v.taxCapture.response),missing('anchor'));
  add('Party','s_party','Response',all.map(v=>v.partyCapture.response),missing('anchor'));
  add('Issuer','c_issuer','Response',all.map(v=>v.preparation.issuer),missing('anchor'));
  add('Intention','c_binding','Intention',pick('intention'),cross,x=>x.version=2,x=>x.snapshot.request_hash=digest('private'));
  add('Command','c_command','',pick('command'),x=>x.command_type='fiscal.issue-cae.v2');
  add('Result','c_result','',pick('result'),x=>delete x.payload.document_id);
  add('Authorized','c_authorized','',pick('notice',accepted),x=>x.payload.cae='forbidden');
  add('Rejected','c_rejected','',pick('notice',rejected),x=>x.payload.document_id=uid(451));
  add('Wire','c_reader','',all.flatMap(v=>[v.command,v.notice,v.result]),x=>x.payload.delivery_hint='other');
  add('Status','c_state','Status',pick('transition'),missing('result'));
  add('Evidence','c_state','Record',pick('record'),x=>delete x.request.reservation.generation,x=>delete x.observation.detail.CAE);
  add('Original','d_original','Original',pick('original',accepted),cross,missing('row_sha256'));
  add('Manifest','d_original','Manifest',pick('manifest',accepted),cross,x=>x.notice=null);
  const recoveries=envs.map(recovery),latest='sales.sale.completed.v6';
  const historyRequests=recoveries.map(r=>r.requests[3]);
  add('History','s_identity','DelegationRequest',historyRequests,
    x=>x.request.body.families=['sales.sale.completed.v7'],x=>x.request.body.families=[latest,latest],
    x=>x.request.body.families=['sales.sale.completed.v5',latest],x=>x.request.query.origin_environment='production');
  add('RecoveryRequest','s_identity','DelegationRequest',recoveries.flatMap(r=>r.requests),
    x=>delete x.request.query.origin_revision,x=>x.request.query.origin_revision='00',x=>delete x.request.query.origin_environment);
  add('Pending','s_read','Operation',pick('pending',recoveries),missing('origin'),x=>x.origin.environment='production');
  add('Session','s_read','HistorySession',pick('session',recoveries),missing('origin'),x=>x.origin.profile='CAE_PRODUCTION');
  add('HistoryPage','s_read','HistoryPage',pick('page',recoveries),
    x=>x.items[0].schema_version=2,x=>delete x.items[0].serialized_sha256,x=>x.items[0].event_type='sales.sale.completed.v5');
  const enrollments=envs.flatMap(e=>[accreditation(e),accreditation(e,false)]);
  add('Accredit','c_human','Accredit',pick('body',enrollments),cross,x=>x.fiscal_point=1);
  add('Accreditation','c_human','Accreditation',pick('released',enrollments),cross,x=>x.issuer_tax_id='private');
  add('AccreditationRequest','c_issuer','AccreditationRequest',pick('request',enrollments),
    cross,x=>x.action='prepareFiscalCertificateUpload',missing('authority_decision_id'));
  add('Accredited','c_issuer','Accredited',pick('response',enrollments),
    cross,x=>delete x.facts.establishment,x=>delete x.facts.representation,x=>x.withdrawn=true);
  const proofs=matrix.filter(row=>row.cash==='full'||row.variant==='subject_to_withholding').flatMap(row=>{
    const exception=row.recipient==='RI'&&row.variant==='subject_to_withholding';
    return [invoice(row,'homologation','direct',{eligibility:'homologated',exception}),
      invoice(row,'production','direct',{eligibility:'homologated',exception}),
      invoice(row,'homologation','direct',{eligibility:'candidate',exception})];
  });
  add('Proved','s_fact','FiscalResolved',proofs.map(v=>v.event.payload.fiscal_context),
    x=>delete x.document.receipt.valid_until,x=>x.document.receipt=null,x=>x.document.receipt={source_ref:uid(10)},
    x=>x.document.eligibility='candidate');
  add('ProvedIntention','c_binding','Intention',pick('intention',proofs),x=>delete x.snapshot.fiscal_context.document.receipt.generation);
  const calls=envs.flatMap(env=>Object.keys(policy.actions).flatMap(name=>
    ['create','replace'].map(initial=>administration(name,env,initial))));
  for(const [name,prop,missingKey]of [['DelegationRequest','delegation','invocation_id'],['Delegation','signed','permission'],
    ['AuthorizationRequest','check','initiator'],['Authorization','decision','response_sha256'],
    ['AdministrativeReleaseRequest','release','fiscal_decision_id'],['AdministrativeRelease','released','request_hash']])
    add(name,'c_identity',name,pick(prop,calls),missing(missingKey));
  const deliveries=envs.flatMap(env=>Object.keys(read(files.d_policy).actions).flatMap(name=>
    (name==='getFiscalOutputStatus'?[null]:['original','copy']).map(variant=>delivery(name,env,variant))));
  for(const [name,prop,missingKey]of [['DelegationRequest','delegation','invocation_id'],['Delegation','signed','permission'],
    ['AuthorizationRequest','check','response_sha256'],['Authorization','decision','response_sha256'],
    ['ReleaseRequest','release','fiscal_decision_id'],['Release','released','request_hash']])
    add('Delivery'+name,'d_identity',name,pick(prop,deliveries),missing(missingKey),x=>x.import_status={});
  add('DeliveryPrepare','d_dto','Prepare',pick('body',deliveries).filter(Boolean),cross,x=>x.variant='copy');
  const scope={organization_id:uid(1),branch_id:uid(2),pos_id:uid(3),device_id:uid(4)};
  const mandate={...scope,operation_id:uid(8),expected_revision:0,device_generation:4,authority_ref:uid(9),request_sha256:digest('choice')};
  const guards=envs.map(e=>({...mandate,...pair(e),guard_id:uid(10),guard_generation:1,
    closure:{proof:'first_enrollment',shift_count:0},held_at:at,state:'held',challenge:uid(13)}));
  guards.push(...guards.map(g=>({...g,expected_revision:7,closure:{proof:'confirmed_close',last_shift_id:uid(15),
    last_shift_revision:17,closed_at:at,close_evidence_ref:uid(16)}})));
  add('Guard','f_lock','Guard',guards,cross,missing('closure'),x=>x.closure.shift_count=1);
  const resolutions=guards.flatMap(({closure,held_at,state,...g})=>['confirmed','cancelled','pending'].map(status=>({
    ...g,status,resulting_revision:g.expected_revision+(status==='confirmed'?1:0),decision_id:uid(14),recorded_at:at})));
  add('Resolution','f_lock','Resolution',resolutions,cross,x=>x.status='expired');
  const releases=resolutions.filter(g=>g.status!=='pending').map(({resulting_revision,status,recorded_at,...g})=>({
    ...g,outcome:status,released_at:at}));
  add('Released','f_lock','Released',releases,cross,x=>x.outcome='pending',missing('decision_id'));
  const prepare=envs.map(e=>({...pair(e),accreditation_ref:uid(9),expected_version:1,reason:'Synthetic',issuer_profile_id:uid(20),issuer_profile_version:1,
    issuer_revision_id:uid(21),issuer_condition:'RI',content_sha256:digest('synthetic'),content_bytes:32,
    replaces_certificate_id:null,attempt_id:uid(23)}));
  add('UploadRequest','c_human','UploadRequest',prepare,cross,x=>x.fiscal_point=1,x=>x.content_bytes=1048577);
  const uploads=prepare.map(({reason,...context})=>({...context,upload_id:uid(22),object_id:uid(24),created_at:at,
    expires_at:'2026-12-16T16:05:00.000Z',method:'PUT',upload_url:'https://example.invalid/'+uid(24)+'?synthetic',
    headers:{'Content-Type':'application/x-pkcs12','If-None-Match':'*',
      'x-amz-checksum-sha256':Buffer.from(context.content_sha256,'hex').toString('base64'),
      'x-amz-server-side-encryption':'aws:kms',
      'x-amz-server-side-encryption-aws-kms-key-id':'arn:aws:kms:test-0:000000000000:key/'+uid(25)},
    key_generation:1,kid:uid(26),challenge_id:uid(27),protected_context_sha256:digest(context)}));
  add('Upload','c_human','Upload',uploads,cross,x=>x.headers['x-amz-server-side-encryption']='AES256',
    x=>x.headers['x-amz-server-side-encryption-aws-kms-key-id']='alias/other',x=>x.fiscal_point=1);
  const listing={listing_id:uid(31),listing_revision:1,observed_at:at,expires_at:until,source_ref:uid(33)};
  const attempts=envs.flatMap(e=>[
    {status:'available',...listing,options:[{option_id:uid(32),fiscal_point:1}]},
    {status:'empty',...listing,options:[]},...['failed','expired','pending'].map(status=>({status,checked_at:at}))
  ].map(listing=>({...pair(e),issuer_profile_id:uid(20),issuer_revision_id:uid(21),issuer_profile_version:1,
    branch_id:uid(2),pos_id:uid(3),upload_id:uid(22),attempt_id:uid(23),action:'create',version:1,expires_at:until,
    candidate:generation,state:'awaiting_selection',listing,replaces_certificate_id:null,affected_set_sha256:digest([])})));
  add('Attempt','c_human','Attempt',attempts,cross,x=>x.listing.options=[],x=>x.state='cancelled',x=>x.candidate=null);
  const activation=envs.map(e=>({...pair(e),...generation,operation_id:uid(8),expected_version:1,reason:'Synthetic',
    upload_id:uid(22),attempt_id:uid(23),action:'create',option_id:uid(32),listing_id:uid(31),listing_revision:1,
    expected_assignment_revision:0,device_id:uid(4),device_generation:4,confirmed:true,affected_set_sha256:digest([])}));
  add('Activate','c_human','Activate',activation,cross,missing('option_id'),x=>x.fiscal_point=1,x=>x.confirmed=false);
  let serial=0;
  for(const [kind,root]of Object.entries({Identity:'s_identity',Issuer:'c_issuer',Recipient:'s_party',Classification:'s_capture',Fiscal:'c_sources'})){
    const stages=kind==='Fiscal'?['pre_commit','post_commit']:['pre_commit','post_commit','reserve','mark'];
    const exchanges=proofs.flatMap(v=>stages.map(stage=>ownerExchange(v.intention,kind,stage,++serial)));
    const requests=pick('request',exchanges),responses=pick('response',exchanges);
    add(kind+'Verification',root,kind+'Verification',requests,
      x=>delete x.binding.source_generation,x=>x.binding.stage='mark',x=>delete x.expected[Object.keys(x.expected)[0]]);
    add(kind+'Attestation',root,kind+'Attestation',responses,
      x=>x.decision.withdrawn=true,x=>x.decision.valid_for_ms=2001,x=>delete x.decision.challenge);
    if(kind==='Classification'){
      add('Attestation','c_sources','Attestation',responses.map(r=>r.decision),cross,x=>x.withdrawn=true,x=>x.valid_for_ms=2001);
      add('Verification','c_sources','Verification',requests.map(r=>r.binding),cross,x=>x.stage='mark',missing('source_generation'));
    }
  }
  for(const [i,{claims,caller,audience:aud,purpose,environment,profile}]of profiles.entries()){
    const definition=claims.$ref.split('/').at(-1);
    add(definition,'c_identity',definition,[{caller,aud,purpose,environment,profile,iss:'https://identity.internal.example',
      jti:uid(51000+i),type:'service',iat:1797437100,exp:1797437160,workload_credential_version:'synthetic-version-01'}],
      x=>x.environment=environment==='production'?'homologation':'production',x=>x.aud=profiles[(i+1)%profiles.length].audience,
      x=>x.purpose='other',missing('workload_credential_version'));
  }
  return suites;
}
