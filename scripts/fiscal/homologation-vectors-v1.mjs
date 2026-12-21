import assert from 'node:assert/strict';
import { hash } from '../catalog/security-v1-common.mjs';
import { files as sales } from '../sales/resolved-source-v1.mjs';
import { commercial } from '../sales/resolved-vectors-v1.mjs';
import { files as lab } from './cae-source-v1.mjs';
import { digest, uid, change, resolver, humanCase } from './cae-vectors-v1.mjs';
import { material, example } from './delivery-vectors-v1.mjs';
import { arithmeticCases, files, priorSale, read } from './homologation-source-v1.mjs';

export const env = {environment:'homologation',profile:'CAE_HOMOLOGATION'};
const at='2026-12-16T16:00:00.000Z';
const date=at.slice(0,10);
const version='sales-homologation-ars-1';
const sample=read(files.cases);
const parties=read('business-partners/fixtures/parties/v1/cases.json').CaptureResult;
export const rows=sample.matrix.flatMap(({rows,...group})=>rows.map(row=>({...group,...row})));
export const profiles=read(files.d_auth).paths['/internal/identity/oauth/token'].post['x-fiscal-homologation-workloads'];
const bytes=value=>hash(Buffer.from(JSON.stringify(value)));

// These records exercise wire shapes only. References, catalog numbers, goods,
// amounts and all evidence are synthetic. No branch in this module grants issue.
export function vector(row, outcome='direct', amounts=null) {
  const {issuer,letter,document_type,recipient,total,legend,treatment}=row;
  const isC=letter==='C';
  const {original:event,preparation,intention,command,result,notice}=read(lab.cases);
  const sale=event.payload, f=sale.fiscal_context, line=sale.lines[0];
  const {operation_id,organization_id,sale_id}=sale;
  const {branch_id,pos_id}=sale.context;
  const {line_id,catalog}=line;
  const serial=rows.findIndex(x=>x.issuer===issuer&&x.recipient===recipient)+1;
  let counter=10000+serial*100;
  const fresh=()=>uid(++counter);
  function evidence(owner,scope,subject) {
    return {owner,scope,subject_sha256:digest(subject),organization_id,branch_id,
      revision_id:fresh(),source_ref:fresh(),version:1,valid_from:'2026-12-15',
      valid_to:null,checked_at:at,verification_ref:fresh()};
  }
  event.event_type='sales.sale.completed.v5';
  event.event_id=fresh();
  sale.calculation_policy_version=version;
  Object.assign(line,{quantity:'1',base_quantity:'1',gross_amount:total,commercial_total:total,
    discount_amount:'0.00',discount_rule:null,line_discount:null});
  catalog.unit_price=total;
  Object.assign(sale.totals,{gross:total,commercial_total:total,discount:'0.00'});
  Object.assign(sale.payment,{applied:total,received:total});
  const tax=f.issuer.capture.result;
  tax.vat_condition=({RI:'registered',MT:'monotax',EX:'exempt'})[issuer];
  if(issuer==='MT')tax.registrations[0].tax_code='SYNTH_MONOTAX';
  if(issuer==='EX')tax.registrations[0].status={kind:'exempt',basis:'SYNTHETIC_EX'};
  tax.revision_id=fresh();
  tax.profile_id=fresh();
  const proof=(scope,value)=>evidence('tax-compliance',scope,value);
  Object.assign(f.issuer,{...env,basis:issuer,iibb_ref:tax.registrations[1].source_ref,
    accreditation:proof('tax_profile',f.issuer.capture),
    national_evidence:proof('national',tax.jurisdictions[0]),
    provincial_evidence:proof('province',tax.jurisdictions[1]),
    municipal_evidence:proof('municipality',tax.jurisdictions[2]),
    professional_evidence:proof('professional_review',{basis:issuer,capture:f.issuer.capture,fiscal_date:date})});
  const {recipient:buyer,reference:partyReference}=structuredClone(parties.find(o=>o.valid &&
    (o.data.recipient.case===recipient || o.data.recipient.vat_condition===recipient)).data);
  if(buyer.case==='CFI')buyer.reason='voluntary';
  if(buyer.vat_condition==='CF'){delete buyer.legal_name;delete buyer.commercial_address;}
  const party=f.recipient;
  Object.assign(party.sale,{profile_id:tax.profile_id,total_ars:total,deduction:recipient==='CFG'});
  Object.assign(party,{...env,reference:partyReference,condition:recipient,recipient:buyer,issuer_revision_id:tax.revision_id,
    accreditation:evidence('business-partners','customer',buyer),
    condition_evidence:evidence('business-partners','condition_or_anonymous_rule',party.sale)});
  const {commercial:address,issuer:est,request,commit}=preparation;
  Object.assign(address.snapshot,{...env,accreditation:evidence('identity-tenancy','commercial_address',address.snapshot.address)});
  est.snapshot.issuer=f.issuer;
  est.snapshot.establishment_evidence=proof('establishment',est.snapshot.establishment);
  const id=sample.synthetic_condition_catalog[letter][buyer.vat_condition];
  const basis_ref=f.issuer.professional_evidence.source_ref;
  const rule={code:'SYNTHETIC_'+treatment.toUpperCase(),version:'1'};
  f.rules.push(rule);
  const document={issuer,recipient,operation:'V',variant:'ordinary',letter,document_type,
    CondicionIVAReceptorId:id,catalog_class:letter,rule,basis_ref,
    condition_catalog:evidence('fiscal-arca','FEParamGetCondicionIvaReceptor',{letter,id,condition:buyer.vat_condition}),
    document_catalog:evidence('fiscal-arca','document_type',{letter,document_type}),
    issuer_legend:'Sintético '+issuer,recipient_legend:'Sintético '+recipient,
    legends:[{kind:legend,text:'Ejemplo sintético '+legend,rule}]};
  document.row_sha256=digest({issuer_evidence:f.issuer.professional_evidence,issuer_revision_id:tax.revision_id,
    recipient_evidence:party.accreditation,document});
  let calculation;
  if(!isC)calculation={method:treatment,lines:f.lines,groups:f.groups,totals:f.totals};
  else {
    const group_id=fresh();
    const subtotal={group_id,jurisdiction:f.jurisdictions[0],concept_code:'SYNTHETIC_GOODS',
      tax_code:'SYNTH_C',rule,category:'c_subtotal',treatment,basis_ref,amount:total,
      theoretical_amount:total,allocated_residue:'0.00'};
    calculation={method:'c_subtotal',lines:[{line_id,subtotal,other_taxes:[]}],
      groups:[{...subtotal,line_ids:[line_id]}],other_groups:[],totals:{subtotal:total,other_taxes:'0.00',total}};
    f.rules=[rule];f.decisions=[{code:'SYNTHETIC_ONLY',rule}];
  }
  delete f.lines;delete f.groups;delete f.totals;
  if(amounts){
    // Preserve the exact decimal inputs of the existing synthetic oracle.
    // No prior decision, recipient, price or sale is reused as authority.
    const inputs=amounts.fiscal_context;
    const other=inputs.groups.find(g=>g.category==='other');
    if(other){
      const code=tax.jurisdictions[1].code;
      for(const c of [other,...inputs.lines.flatMap(l=>l.components.filter(c=>c.category==='other'))])
        c.jurisdiction.code=code;
      f.jurisdictions.push(other.jurisdiction);
      f.rules.push(other.rule);
      catalog.classification.components.push({tax_code:other.tax_code,jurisdiction_code:code,treatment:other.treatment,
        rule_ref:{code:other.rule.code,version:1}});
    }
    if(isC){
      const c=inputs.lines[0].components.find(c=>c.category==='other');
      calculation.lines[0].other_taxes.push(c);
      calculation.other_groups.push({...other,line_ids:[line_id]});
      for(const part of [calculation.lines[0].subtotal,calculation.groups[0]])part.amount=part.theoretical_amount='100.00';
      Object.assign(calculation.totals,{subtotal:'100.00',other_taxes:'3.00'});
    }else{
      const {lines,groups,totals}=inputs;
      Object.assign(calculation,{lines,groups,totals});
      sale.lines=amounts.lines.map(({line_id,commercial_total})=>({...line,line_id,
        catalog:{...catalog,line_id,unit_price:commercial_total},gross_amount:commercial_total,commercial_total}));
      sale.stock.movements[0].line_ids=sale.lines.map(l=>l.line_id);
    }
  }
  const bundle={lines:sale.lines.map(l=>structuredClone(l.catalog)),
    conditions:sale.lines.map(l=>({line_id:l.line_id,document_eligible:false,manual:null})),document:null};
  sale.pricing_bundle_version=digest(bundle);
  const sources={issuer:f.issuer,recipient:party,commercial:address.snapshot,establishment:est.snapshot.establishment,
    establishment_evidence:est.snapshot.establishment_evidence,document,
    classifications:[]};
  Object.assign(f,sources,{calculation,tax_snapshot_schema_version:3,requested_document_profile:env.profile,environment:env.environment});
  const {confirmation,review,entry,entry_response:grant,commit:accept,result:accepted}=read(sales.fixtures);
  const proposal=confirmation.proposal;
  const references=sale.lines.map(l=>({...proposal.lines[0].reference,line_id:l.line_id,quantity:l.quantity,
    presentation_id:l.catalog.presentation_id,price_id:l.catalog.price_id,price_list_id:l.catalog.price_list_id,
    observed_unit_price:l.catalog.unit_price}));
  const selection={sale:party.sale,reference:party.reference};
  Object.assign(proposal,{operation_id,sale_id,context:{...sale.context,device_ref:'synthetic-device'},
    lines:references.map(reference=>({reference,physical_presence_confirmed:true})),observed_total:total,issuer_revision_id:tax.revision_id,
    selection:{...selection,requirement:recipient==='CFG'?'cuit_required':'anonymous_allowed',
      selection_sha256:digest({canonicalization_version:'parties-request-v1',organization_id,operation:'selectCustomer',
        method:'POST',path:'/api/v1/business-partners/selection',query:{organization_id},body:selection,
        idempotency_key:null,original_request_sha256:null})},
    discounts:{lines:[],document:null},calculation_policy_version:version,environment:env.environment,requested_document_profile:env.profile});
  Object.assign(proposal.payment,{payment_id:sale.payment.payment_id,received:total,applied:total});
  Object.assign(review,{...env,operation_id,sale_id,organization_id,gross:total,discount:'0.00',commercial_total:total,
    calculation_policy_version:version,proposal_sha256:digest(proposal),
    lines:references.map(reference=>({line_id:reference.line_id,reference,gross_amount:reference.observed_unit_price,
      line_discount:'0.00',document_discount:'0.00',commercial_total:reference.observed_unit_price,conditions:null}))});
  confirmation.review_sha256=digest(review);
  const issuerInput=request.input.issuer_input;
  Object.assign(issuerInput,{...env,profile_id:tax.profile_id,revision_id:tax.revision_id,fiscal_date:date});
  const recipientInput={...env,selection:proposal.selection,issuer_revision_id:tax.revision_id,business_date:date,fiscal_date:date};
  const canonical={canonicalization_version:'sales-request-v1',operation_id:'finalizeOnlineSale',method:'POST',
    path:'/api/v1/sales/finalizations',query:{},idempotency_key:operation_id,
    body:{...env,operation_id,sale_id,context:proposal.context,expected_branch_time_zone_version:3,
      lines:sale.lines.map(l=>({line_id:l.line_id,quantity:l.quantity,physical_presence_confirmed:true})),body_sha256:digest(confirmation),
      intent:'confirm',approvals:[],has_discount:false,discounts_sha256:digest(proposal.discounts)}};
  Object.assign(request.proof,{...env,request_hash:digest(canonical),input_sha256:digest(request.input),issuer_sha256:digest(issuerInput)});
  const {capture_id,captured_at,pricing_bundle_version}=sale;
  const origin={organization_id,operation_id,capture_id,captured_at,pricing_bundle_version};
  const catalogCapture={...origin,consistent_group:true,request_hash:request.proof.request_hash,
    preparation_id:request.proof.attempt_id,...bundle};
  for(const {line_id,classification,product_id,product_version,presentation_id,presentation_version}of catalogCapture.lines){
    const classified={line_id,classification,product_id,product_version,presentation_id,presentation_version};
    sources.classifications.push({...classified,attestation:{...origin,owner:'catalog-pricing',scope:'classification',
      capture_sha256:digest(catalogCapture),subject_sha256:digest({capture_id,pricing_bundle_version,...classified})}});
  }
  address.proof=est.decision.check.proof=commit.check.proof=request.proof;
  function owner(input,purpose,snapshot){
    const {issuer_sha256,input_sha256,...rest}=request.proof;
    const proof={...rest,purpose,owner_sha256:digest(input)};
    return {request:{input,proof},response:{snapshot,decision:{authorized:true,proof,decision_ref:fresh(),checked_at:at,valid_for_ms:2000}}};
  }
  const taxCapture=owner(issuerInput,'captureResolvedSaleIssuer',f.issuer);
  const partyCapture=owner(recipientInput,'captureResolvedSaleRecipient',party);
  const {snapshot,key}=intention;
  Object.assign(snapshot,{fiscal_context:f,totals:sale.totals,commercial:address.snapshot,
    proposal_sha256:review.proposal_sha256,review_sha256:confirmation.review_sha256,sources_sha256:digest(sources),
    recipient_decision_id:partyCapture.response.decision.decision_ref});
  snapshot.lines=sale.lines.map(l=>({line_id:l.line_id,description:l.catalog.description,
    unit_price:l.catalog.unit_price,quantity:l.quantity,commercial_total:l.commercial_total}));
  const {attempt_id,delegation_id,request_hash,issuer_sha256}=request.proof;
  const bound={...env,request:canonical,attempt_id,issuer_sha256,recipient_sha256:digest(recipientInput)};
  Object.assign(entry,bound);
  Object.assign(accept,bound,{issuer_decision_ref:taxCapture.response.decision.decision_ref,
    recipient_decision_ref:snapshot.recipient_decision_id,sources_sha256:snapshot.sources_sha256,
    cae_decision_id:commit.decision_id,allocation_sha256:digest({pricing_bundle_version:sale.pricing_bundle_version,
      lines:sale.lines,document_rule:sale.document_rule,document_discount:sale.document_discount})});
  Object.assign(grant.delegation,{organization_id,delegation_id,request_hash,issued_at:at,expires_at:'2026-12-16T16:01:00.000Z'});
  Object.assign(accepted,{attempt_id,discount_authority:null,issuer_decision_ref:accept.issuer_decision_ref,
    recipient_decision_ref:accept.recipient_decision_ref,cae_decision_id:accept.cae_decision_id,sources_sha256:accept.sources_sha256});
  Object.assign(accepted.branch_time_zone,{organization_id,branch_id,time_zone:sale.operating_date.time_zone,version:sale.branch_time_zone_version});
  for(const decision of [grant,accepted]){
    Object.assign(decision,env,{fiscal_permission:'fiscal.homologation.issue'});
    const auth=decision.authorization;
    Object.assign(auth,{organization_id,request_hash,device_ref:proposal.context.device_ref,checked_at:at,
      scope:{organization_id,branch_ids:[branch_id],pos_ids:[pos_id]}});
    Object.assign(auth.stock_difference,{organization_id,operation_id,request_hash,lines:canonical.body.lines});
  }
  Object.assign(key,{...env,purpose:'issue_cae',calculation_policy_version:version,tax_snapshot_schema_version:3,
    source_event_id:event.event_id,source_event_type:event.event_type,original_sha256:bytes(event),snapshot_sha256:digest(snapshot)});
  Object.assign(intention,{...env,version:2});
  command.command_type='fiscal.issue-cae.v2';command.causation_id=event.event_id;
  command.payload.binding={key,intent_sha256:digest(intention)};
  const step={command_id:command.command_id,correlation_id:command.correlation_id,requested_at:command.requested_at,...command.payload};
  const series={environment:env.environment,issuer_tax_id:tax.cuit,fiscal_point:sample.point,document_type};
  const number=sample.proposed_number;
  const coordinates={PtoVta:sample.point,CbteTipo:document_type};
  const header={...coordinates,CantReg:1};
  const identity={Concepto:1,DocTipo:buyer.document?.kind==='CUIT'?80:buyer.document?96:99,
    DocNro:buyer.document?.number??'0',CbteDesde:number,CbteHasta:number,CbteFch:date};
  const detail={...identity,ImpTotal:total,ImpNeto:'100.00',ImpTotConc:'0.00',ImpOpEx:'0.00',ImpTrib:'0.00',
    ImpIVA:isC?'0.00':'21.00',MonId:'PES',MonCotiz:'1',CondicionIVAReceptorId:id,
    ...(isC?{}:{Iva:[{Id:999,BaseImp:'100.00',Importe:'21.00'}]})};
  const other=(isC?calculation.other_groups:calculation.groups).find(g=>g.category==='other');
  if(other){
    detail.ImpTrib=other.amount;
    detail.Tributos=[{Id:998,Desc:other.tax_code,BaseImp:other.allocated_base,Alic:other.rate,Importe:other.amount}];
  }
  if(!isC){
    detail.ImpNeto=detail.Iva[0].BaseImp=calculation.totals.taxable_net;
    detail.ImpIVA=detail.Iva[0].Importe=calculation.totals.vat;
  }
  const reservation={series,revision:2,reservation_id:fresh(),owner_id:fresh(),request_id:fresh(),step,fence:3,
    proposed_number:number,last_confirmed:sample.last_confirmed,request_sha256:digest({header,detail}),retained_at:command.requested_at};
  const rejected=outcome==='rejection',recovered=outcome==='recovery';
  const cae='00000000000000',expiry='2026-12-26',Resultado=rejected?'R':'A',FchProceso='20261216130003';
  const raw=recovered?{operation:'FECompConsultar',query_context:{series,number},
    result_get:{...detail,...coordinates,Resultado,FchProceso,EmisionTipo:'CAE',CodAutorizacion:cae,FchVto:expiry}}:
    {operation:'FECAESolicitar',header:{...header,Cuit:tax.cuit,Resultado,FchProceso,Reproceso:'N'},
      detail:{...identity,Resultado,...(rejected?{}:{CAE:cae,CAEFchVto:expiry})}};
  const observation={...raw,request_id:reservation.request_id,request_sha256:reservation.request_sha256,attempt_id:key.attempt_id,
    observation_ref:fresh(),observation_sha256:bytes(raw),observed_at:result.occurred_at,observations:[]};
  const record={request:{reservation,header,detail},observation};
  result.result_type='fiscal.issue-cae.result.v2';
  result.payload.step=notice.payload.step=step;
  if(!rejected){result.status='succeeded';delete result.error_code;result.payload.document_id=fresh();}
  notice.event_type='fiscal.document.'+(rejected?'rejected':'authorized')+'.v3';
  notice.payload.result_sha256=digest(result);
  const transition={step,state:rejected?'rejected':'authorized',revision:result.payload.result_revision,transition_id:result.payload.transition_id,
    evidence_ref:observation.observation_ref,changed_at:result.occurred_at,result,result_sha256:digest(result)};
  const original=rejected?null:{...env,version:2,intention,transition,request_id:reservation.request_id,reservation_id:reservation.reservation_id,
    series_revision:reservation.revision,authorization_source:observation.operation,request_sha256:reservation.request_sha256,
    observation_ref:observation.observation_ref,observation_sha256:observation.observation_sha256,processed_at:result.occurred_at,
    issued_on:date,fiscal_point:series.fiscal_point,document_type,number,cae,cae_expires_on:expiry,total_ars:total,
    letter,issuer_condition:issuer,recipient_case:recipient};
  const manifest=rejected?null:{...material().manifest,...env,version:2,notice:'HOMOLOGACIÓN · SIN VALIDEZ FISCAL',
    operation_id,document_id:result.payload.document_id,original_sha256:digest(original),fiscal_context_sha256:digest(f),
    legends_sha256:digest(document.legends),qr:{required:false,rule_ref:fresh()}};
  return structuredClone({event,preparation,taxCapture,partyCapture,catalogCapture,canonical,review,confirmation,entry,grant,accept,accepted,
    intention,command,step,record,result,transition,notice,original,manifest,projection:commercial(sale)});
}

export function monetaryCases(){
  return [0,2,6,12].flatMap(i=>(i<6?arithmeticCases:['multi']).map(name=>{
    const amounts=read(priorSale(name)).payload;
    const row={...rows[i],total:i<6?amounts.totals.commercial_total:'103.00'};
    return {name,row,value:vector(row,'recovery',amounts)};
  }));
}

export function operation(id,selectors=false,action='create') {
  const {delegation:{request,client_signal},signed,payload}=humanCase(id);
  const policy=read(files.c_policy).actions[id];
  request.path=policy.path.replace('{operation_id}',uid(8)).replace('{certificate_id}',uid(803))
    .replace('{upload_id}',uid(804)).replace('{attempt_id}',uid(805));
  request.canonicalization_version='fiscal-homologation-request-v2';
  if(selectors){
    request.query={upload_id:uid(804),attempt_id:uid(805)};
    signed.jti=uid(action==='create'?811:812);
    signed.step_up_expires_at='2026-12-16T16:05:20.000Z';
  }
  if(payload){
    Object.assign(payload,env,id==='createFiscalCopy'?{original_sha256:digest('original')}:{issuer_condition:'RI'});
    if(payload.reason==='Laboratory rotation')payload.reason='Synthetic rotation';
    if(id==='prepareFiscalCertificateUpload')payload.attempt_id=uid(805);
    request.body=policy.path.includes('{attempt_id}')?
      {media_type:'application/jose',protected_context_sha256:digest('synthetic metadata')}:
      {...request.body,body_sha256:digest(payload)};
  }
  Object.assign(signed,env,{aud:'fiscal-arca.homologation.user-api',permission:policy.permission,request_hash:digest(request)});
  const delegation={request,client_signal},release={...delegation,delegation_id:signed.jti};
  const check={...release,organization_id:signed.organization_id,scope:signed.scope};
  const decision={decision_id:uid(808),checked_at:new Date(signed.iat*1000).toISOString(),valid_for_ms:2000,
    authorized:true,claims:signed,step_up_valid_for_ms:policy.step_up||selectors?2000:0};
  const released={decision_id:uid(action==='create'?813:814),checked_at:decision.checked_at,valid_for_ms:1800,
    authorized:true,delegation_id:signed.jti,request_hash:signed.request_hash,copy_authorized:false};
  const call={delegation,signed,check,release,decision,released,payload:policy.path.includes('{attempt_id}')?null:payload};
  if(selectors){
    decision.decision_id=uid(action==='create'?815:816);
    call.status={...env,...request.query,state:'unknown',action,version:1,changed_at:at};
    const status_sha256=digest(call.status);
    const binding={...request.query,action,status_sha256};
    check.import_status={...binding,issuer_revision_id:uid(817),key_generation:3,expected_version:action==='create'?0:2};
    decision.import_status={...binding,permission:policy.import_status.additional_permission_by_action[action]};
    call.headers={'X-OC-Fiscal-Authorization-Decision':decision.decision_id};
    release.import_status={authorization_decision_id:decision.decision_id,status_sha256};
    released.import_status={...release.import_status,...decision.import_status,step_up_valid_for_ms:1800};
  }
  return call;
}

export function historyCases(filtered=false){
  const h1=vector(rows[0]).event;
  const {organization_id}=h1;
  const events=[2,3,4,5].map(version=>{
    if(version===5)return h1;
    const source=read(version===4?sales.sample:priorSale('pending'));
    // Independent synthetic sale, process, commands, movements and numbering
    // series in one organization. Preserve each retained family on the wire.
    const event=JSON.parse(JSON.stringify(source).replaceAll(source.organization_id,organization_id)
      .replaceAll('019a1ad0-','019a1ad'+version+'-'));
    event.event_type='sales.sale.completed.v'+version;
    if(version===4){
      const {lines,document_rule:document}=event.payload;
      const conditions=lines.map(({line_id,discount_rule:manual,document_eligible})=>({line_id,manual,document_eligible}));
      event.payload.pricing_bundle_version=digest({lines:lines.map(l=>l.catalog),conditions,document});
    }
    return event;
  });
  const families=events.filter((_,i)=>!filtered||i===0||i===3).map(e=>e.event_type);
  const items=events.map(({event_id,event_type,schema_version},i)=>({
    history_sequence:String(i+1),event_id,event_type,schema_version,
    original_json:JSON.stringify(events[i]),serialized_sha256:bytes(events[i])}));
  const range={from_sequence:'1',to_sequence:'4'},request={operation_id:uid(900),organization_id,
    reason_code:'reconstruction',families,...range,limit:2};
  const binding={read_session_id:uid(filtered?902:901),organization_id,snapshot_high_watermark:'4',disposition_generation:'1'};
  const session={...binding,account_ref:'synthetic',request,created_at:'2026-12-17T01:00:00.000Z',expires_at:'2026-12-17T01:30:00.000Z'};
  const page=(items,next_cursor=null)=>({...binding,items,page:{limit:request.limit,has_more:next_cursor!==null,next_cursor},
    families:families.map(event_type=>({event_type,schema_version:1})),data_as_of:session.created_at,
    requested_range:range,available_range:range,missing_ranges:[],coverage:'complete_for_requested_range'});
  const pages=filtered?[page([items[0],items[3]])]:[page(items.slice(0,2),'opaque-next'),page(items.slice(2))];
  return {events,session,pages};
}

export function corpus(expand=resolver()) {
  const suites={};
  const cases=rows.map(row=>vector(row)),rejected=rows.map(row=>vector(row,'rejection')),recovered=rows.map(row=>vector(row,'recovery'));
  const edges=monetaryCases().map(c=>c.value);
  cases.push(...edges);
  const all=[...cases,...rejected,...recovered],approved=[...cases,...recovered];
  function add(name,file,definition,values,edits=[],invalid=[]){
    const path=definition?'/$defs/'+definition:'';
    const tests=[...values,...edits.map(edit=>change(values[0],edit)),...invalid].map((data,i)=>({
      description:name+' '+i,data,valid:i<values.length}));
    assert(values.length&&tests.length>values.length,name);
    suites[name]={file,definition,schema:expand(file,path),tests};
  }
  const extra=x=>x.unexpected=true;
  const pick=(name,src=cases)=>src.map(x=>x[name]);
  const old=read(lab.cases);
  const badContext=[x=>x.document.letter='C',x=>x.document.document_type='011',x=>x.document.issuer='MT',
    x=>delete x.document.CondicionIVAReceptorId,x=>delete x.document.basis_ref,x=>x.document.variant='retention',
    x=>x.issuer.basis='EX',x=>delete x.issuer.professional_evidence,x=>delete x.recipient.condition_evidence,
    x=>delete x.classifications[0].attestation,x=>x.tax_snapshot_schema_version=2,x=>x.fiscal_status='authorized',
    x=>x.requested_document_profile='CAE_LAB',x=>x.environment='production',extra];
  const ctx=cases.map(x=>x.event.payload.fiscal_context);
  add('CatalogCapture',sales.cat,'Capture',pick('catalogCapture'),[x=>delete x.pricing_bundle_version,
    x=>delete x.lines[0].classification,x=>x.consistent_group=false,extra]);
  const c=ctx.find(x=>x.document.issuer==='MT');
  add('Snapshot',files.s_fact,'FiscalResolved',ctx,badContext,[
    change(c,x=>x.calculation.lines[0].subtotal.rate='21'),change(c,x=>x.calculation.totals.vat='0.00'),
    change(c,x=>x.calculation.groups[0].treatment='exempt_issuer'),change(c,x=>x.calculation.method='contained')]);
  for(const [name,key,prop]of [['Issuer','s_tax','taxCapture'],['Recipient','s_party','partyCapture']]){
    add(name,files[key],'Response',cases.map(x=>x[prop].response),[x=>delete x.snapshot.accreditation,
      x=>x.decision.proof.environment='laboratory',x=>x.decision.valid_for_ms=2001,extra]);
    add(name+'Request',files[key],'Request',cases.map(x=>x[prop].request),[x=>delete x.proof.attempt_id,x=>delete x.input.profile,extra]);
  }
  add('CaeIssuer',files.c_issuer,'Response',cases.map(x=>x.preparation.issuer),
    [x=>delete x.snapshot.establishment_evidence,x=>delete x.snapshot.establishment.activity_started_on,extra]);
  add('Address',files.c_identity,'AddressResponse',cases.map(x=>x.preparation.commercial),[x=>delete x.snapshot.accreditation,extra]);
  add('Capture',files.c_identity,'CaptureRequest',cases.map(x=>x.preparation.request),[x=>delete x.proof.request_hash,x=>delete x.proof.input_sha256,extra]);
  add('Canonical',files.s_identity,'ResolvedCanonical',pick('canonical'),[x=>x.body.has_discount=true,x=>x.body.approvals.push(uid(1)),extra]);
  add('Entry',files.s_identity,'ResolvedEntry',pick('entry'),[x=>delete x.attempt_id,x=>delete x.profile,extra]);
  add('EntryResponse',files.s_identity,'ResolvedEntryResponse',pick('grant'),[x=>delete x.fiscal_permission,
    x=>x.fiscal_permission='sales.finalize',extra]);
  const badReference=x=>x.recipient_decision_ref='ref-1';
  add('RecipientDecision',files.s_identity,'RecipientDecision',cases.map(x=>x.partyCapture.response.decision),
    [x=>x.decision_ref='ref-1',extra]);
  add('Commit',files.s_identity,'Commit',pick('accept'),[x=>delete x.cae_decision_id,x=>delete x.sources_sha256,badReference,extra]);
  add('CommitFrame',files.s_identity,'RequestFrame',cases.map(x=>({...x.accept,kind:'commit'})),[badReference,extra]);
  add('CommitResult',files.s_identity,'Result',pick('accepted'),[x=>delete x.fiscal_permission,
    x=>x.discount_authority={},x=>delete x.cae_decision_id,badReference,extra]);
  add('Review',files.s_intent,'Review',pick('review'),[x=>x.discount='0.01',extra]);
  add('Confirm',files.s_intent,'PublicRequest',pick('confirmation'),[x=>x.proposal.discounts.lines.push({}),
    x=>x.proposal.discounts.document={},x=>delete x.proposal.environment,x=>x.proposal.requested_document_profile='CAE_LAB',
    x=>x.proposal.payment.method='credit',x=>x.confirmed=false,extra],[read(sales.fixtures).confirmation]);
  const hinted=change(cases[0].event,x=>x.payload.extensions={source_note:'synthetic'});
  add('Completed',files.s_event,'',pick('event'),[x=>x.event_type='sales.sale.completed.v4',x=>x.payload.document_discount={},
    x=>delete x.payload.fiscal_context.recipient,x=>x.schema_version=2,extra],[old.original,hinted]);
  add('Reader',files.s_consumer,'',[...pick('event'),hinted],[x=>x.payload.extensions={issue:true},extra],[old.original]);
  add('OldReader',sales.consumer,'',[old.original],[],pick('event'));
  add('Projection',files.s_read,'Sale',pick('projection'),[x=>x.fiscal_context.issuer={},extra]);
  const families=[2,3,4,5].map(n=>'sales.sale.completed.v'+n);
  const request={organization_id:uid(1),operation_id:uid(8),families,reason_code:'reconciliation',limit:50,from_sequence:'0',to_sequence:null};
  const histories=[request,...families.map(name=>({...request,families:[name]}))];
  add('History',files.s_read,'HistoryRequest',histories,[x=>x.families[0]='sales.sale.completed.v6',x=>x.families[0]=x.families[1],extra]);
  const full=historyCases(),subset=historyCases(true);
  for(const [i,event]of full.events.entries()){
    const version=i+2;
    add('PriorV'+version,'sales/events/v'+version+'/'+event.event_type+'.schema.json','',[event],
      [x=>x.schema_version=2,x=>x.event_type='sales.sale.completed.v6']);
  }
  add('Session',files.s_read,'HistorySession',[full.session,subset.session],[x=>delete x.disposition_generation,extra]);
  add('Page',files.s_read,'HistoryPage',[...full.pages,...subset.pages],
    [x=>delete x.snapshot_high_watermark,x=>x.coverage='unknown',x=>delete x.items[0].serialized_sha256,extra]);
  const historyAuthority=histories.map(body=>({request:{canonicalization_version:'sales-request-v1',operation_id:'createSalesHistoryReadSession',
    path:'/api/v1/sales/history-read-sessions',method:'POST',query:{},idempotency_key:uid(8),body},client_signal:'v1.'+'A'.repeat(43)}));
  add('HistoryDelegation',files.s_identity,'DelegationRequest',historyAuthority,[x=>delete x.request.body.reason_code,
    x=>x.request.body.families=['sales.sale.completed.v6'],extra]);
  add('Intention',files.c_binding,'Intention',pick('intention'),[x=>x.key.source_event_type='sales.sale.completed.v4',
    x=>x.key.environment='laboratory',x=>delete x.snapshot.sources_sha256,x=>x.snapshot.proof={},
    x=>x.snapshot.recipient_decision_id='ref-1',extra],[old.intention]);
  add('Command',files.c_command,'',pick('command'),[x=>x.producer='gateway-bff',x=>delete x.payload.binding.key.attempt_id,extra],[old.command]);
  add('Result',files.c_result,'',pick('result',all),[x=>delete x.payload.document_id,x=>x.retryable=true,extra],
    [old.result,change(rejected[0].result,x=>x.payload.document_id=uid(70))]);
  add('Authorized',files.c_authorized,'',pick('notice',approved),[x=>x.payload.cae='forbidden',x=>x.producer='gateway-bff',extra],pick('notice',rejected));
  add('Rejected',files.c_rejected,'',pick('notice',rejected),[x=>x.payload.document_id=uid(9),extra],pick('notice'));
  const wire=[cases[0].command,...all.flatMap(x=>[x.notice,x.result])];
  add('Wire',files.c_reader,'',[...wire,...wire.map(value=>change(value,x=>x.payload.delivery_hint='replay'))],
    [x=>x.payload.delivery_hint='wrong',x=>x.payload.token='forbidden',extra],[old.command,old.result,old.notice]);
  const open=['pending','unknown','requires_attention'].map(state=>({state,step:cases[0].step,revision:1,
    transition_id:uid(800),changed_at:at,evidence_ref:uid(801),...(state==='requires_attention'?{attention_ref:uid(802)}:{next_check_at:'2026-12-16T16:00:04.000Z'})}));
  add('Status',files.c_state,'Status',[...pick('transition',all),...open],[x=>x.state='unknown',x=>delete x.result,extra],
    open.map(x=>({...x,document_id:uid(3)})));
  const cRequest=cases.find(x=>x.original.letter==='C').record;
  add('Evidence',files.c_state,'Record',pick('record',all),[x=>delete x.observation.detail.CAE,x=>x.observation.detail.ImpTotal='121.00',
    x=>delete x.request.detail.CondicionIVAReceptorId,extra],[change(cRequest,x=>x.request.detail.ImpIVA='21.00'),
    change(cRequest,x=>x.request.detail.Iva=[{Id:999,BaseImp:'100.00',Importe:'0.00'}]),
    change(recovered[0].record,x=>x.observation.result_get.EmisionTipo='CAEA'),
    change(recovered[0].record,x=>delete x.observation.result_get.ImpTotal),
    change(rejected[0].record,x=>x.observation.detail.CAE='00000000000000')]);
  add('Original',files.d_original,'Original',pick('original',approved),
    [x=>delete x.request_sha256,x=>x.transition.state='rejected',x=>x.profile='CAE_LAB',extra],[material().original]);
  add('Manifest',files.d_original,'Manifest',pick('manifest',approved),
    [x=>delete x.legends_sha256,x=>delete x.fiscal_context_sha256,x=>x.copy.watermark='ORIGINAL',extra],[material().manifest]);
  const calls=Object.keys(read(files.c_policy).actions).map(id=>operation(id));
  const status=operation('getFiscalConfiguration',true),replace=operation('getFiscalConfiguration',true,'replace');
  calls.push(status,replace);
  const uploads=operation('prepareFiscalCertificateUpload').payload;
  add('UploadRequest',files.c_human,'UploadRequest',[uploads,{...uploads,content_bytes:1048576}],
    [x=>x.content_bytes=1048577,x=>delete x.attempt_id,x=>x.environment='laboratory',x=>x.password='forbidden',extra]);
  add('Settings',files.c_human,'Settings',[operation('putFiscalConfiguration').payload],
    [x=>x.issuer_condition='EX',x=>x.fiscal_point=0,extra]);
  add('ImportStatus',files.c_human,'ImportStatus',[status.status,replace.status],
    [x=>delete x.attempt_id,x=>x.upload_url='forbidden',extra]);
  add('DelegationRequest',files.c_identity,'DelegationRequest',pick('delegation',calls),[x=>delete x.request.query.pos_id,extra],
    [change(status.delegation,x=>delete x.request.query.upload_id),change(status.delegation,x=>delete x.request.query.attempt_id)]);
  add('Grant',files.c_identity,'Delegation',pick('signed',calls),[x=>x.aud='fiscal-arca.user-api',x=>x.permission='fiscal.read',
    x=>x.permission='fiscal.homologation.configuration.manage',extra]);
  const omitted=x=>delete x.import_status,crossed=x=>x.import_status.permission=replace.decision.import_status.permission;
  add('AuthorizationRequest',files.c_identity,'AuthorizationRequest',pick('check',calls),[extra],
    [change(status.check,omitted),change(status.check,x=>delete x.import_status.action),
      change(calls[0].check,x=>x.import_status=status.check.import_status)]);
  add('Decision',files.c_identity,'Authorization',pick('decision',calls),[x=>x.valid_for_ms=2001,x=>x.authorized=false,extra],
    [change(status.decision,x=>x.step_up_valid_for_ms=0),change(status.decision,omitted),change(status.decision,crossed)]);
  const delivery=example();
  const prepared={...delivery.prepared,...env};
  add('Prepared',files.d_dto,'Prepared',[prepared],[x=>x.variant='original',x=>x.profile='CAE_LAB',extra]);
  const r=delivery.releaseRequest;
  r.request.path=r.request.path.replace('/fiscal/','/fiscal/homologation/');
  r.request.delivery_sha256=digest(prepared);
  r.request.canonicalization_version='fiscal-homologation-delivery-request-v2';
  add('Release',files.d_identity,'ReleaseRequest',[r,...pick('release',calls)],[x=>x.request.delivery_sha256=null,extra],
    [change(status.release,omitted),change(status.release,x=>delete x.import_status.authorization_decision_id)]);
  add('Released',files.d_identity,'Release',pick('released',calls),[x=>x.authorized=false,extra],
    [change(status.released,crossed),change(status.released,x=>x.import_status.step_up_valid_for_ms=0)]);
  for(const [index,{claims,caller,audience,operationId}] of profiles.entries()){
    const [relative,def]=claims.$ref.split('#/$defs/');
    const file=relative.includes('identity-resolved')?files.s_identity:relative.includes('delivery')?files.d_identity:files.c_identity;
    const token={...env,iss:'https://identity.internal.example',iat:1,exp:301,jti:uid(600+index),
      type:'service',workload_credential_version:'synthetic_00000001',caller,aud:audience,purpose:operationId};
    add(def,file,def,[token],[x=>x.aud=audience.replace('.homologation',''),x=>x.environment='production',x=>delete x.jti,x=>x.purpose='unknown',extra]);
  }
  return suites;
}
