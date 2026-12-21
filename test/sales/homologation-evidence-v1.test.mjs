import assert from 'node:assert/strict';
import test from 'node:test';
import {hash} from '../../scripts/catalog/security-v1-common.mjs';
import {digest,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {env,rows,vector,monetaryCases} from '../../scripts/fiscal/homologation-vectors-v1.mjs';
import {validateResolved} from '../../scripts/sales/fiscal-v2.mjs';
import {files,read} from '../../scripts/fiscal/homologation-source-v1.mjs';

const fixture=read(files.cases);
const json=value=>JSON.stringify(value);
const bytes=value=>hash(Buffer.from(json(value)));
const fail=fn=>assert.throws(fn,assert.AssertionError);
// Each owner sees its own serialized copy, even when the fixture builder
// shares values. Mutating an event cannot silently change its corroboration.
function altered(value,edit){
  const wire=JSON.parse(json(value));
  edit(wire);
  return wire;
}
const groups=[
  ['RI','A','001','discriminated',['RI','MT']],
  ['RI','B','006','contained',['EX','CF0','CFI','CFG']],
  ['MT','C','011','monotax',['RI','MT','EX','CF0','CFI','CFG']],
  ['EX','C','011','exempt_issuer',['RI','MT','EX','CF0','CFI','CFG']]
];
const expected=groups.flatMap(([issuer,letter,document_type,treatment,buyers])=>buyers.map(recipient=>({
  issuer,letter,document_type,recipient,operation:'V',treatment,total:letter==='C'?'100.00':'121.00',
  legend:letter==='B'?'tax_transparency':letter==='A'&&recipient==='MT'?'law_27618':'ordinary',issuance:'blocked'
})));
const key=row=>row.issuer+'/'+row.recipient;
const matrix=list=>{
  assert.deepEqual(list,expected);
  assert.equal(new Set(list.map(key)).size,18);
};
test('four independent blocked F2-01 V sets cover all 18 keys without reassignment',()=>{
  matrix(rows);
  assert.deepEqual([fixture.synthetic,fixture.activation,fixture.profile,fixture.environment],[true,false,env.profile,env.environment]);
  assert.deepEqual(fixture.matrix.map(g=>g.rows.length),[2,4,6,6]);
  for(const [index,item] of rows.entries()){
    for(const edit of [list=>list.splice(index,1),list=>list.push(item),
      list=>list[index].issuer=item.issuer==='EX'?'MT':'EX',list=>list[index].issuance='enabled',
      list=>list[index].document_type='099'])fail(()=>matrix(altered(rows,edit)));
  }
  assert.equal(read(files.s_policy).fiscal.status,'all_rows_blocked');
  assert.equal(read(files.s_policy).activation,false);
  for(const p of [read(files.c_policy),read(files.d_policy)])
    assert.deepEqual([p.production_enrollment,p.external_authority,p.runtime_demonstrated,p.sales_v3],
      [false,false,false,'blocked']);
});

const cents=value=>{
  assert.match(value,/^(?:0|[1-9]\d*)\.\d\d$/u);
  return BigInt(value.replace('.',''));
};
function allowedShape(recipient,total,deduction,other=false){
  if(other)return false;
  const below=cents(total)<1000000000n;
  if(deduction)return below&&recipient.case==='CFG'&&recipient.document?.kind==='CUIT';
  if(recipient.case==='CF0')return below&&!recipient.document;
  return recipient.case==='CFI' && recipient.document?.kind==='DNI' && (below?recipient.reason==='voluntary':recipient.reason==='threshold');
}
test('full sale, not cash tender or installments, determines CF identity and deduction',()=>{
  assert.deepEqual(fixture.thresholds,['9999999.99','10000000.00','10000000.01']);
  const [anon,identified,deduct]=rows.slice(3,6).map(r=>vector(r).event.payload.fiscal_context.recipient.recipient);
  for(const [i,total]of fixture.thresholds.entries()){
    assert.equal(allowedShape(anon,total,false),i===0);
    assert.equal(allowedShape(identified,total,false),i===0);
    assert.equal(allowedShape({...identified,reason:'threshold'},total,false),i!==0);
    assert.equal(allowedShape(identified,total,true),false);
    assert.equal(allowedShape(deduct,total,true),i===0);
    assert.equal(allowedShape({...deduct,document:identified.document},total,true),false);
    assert.equal(allowedShape(deduct,total,false),false);
    assert.equal(allowedShape(anon,total,false,true),false);
  }
});

// Synthetic 21% parallel group only. Calculate at 34 decimal places, then
// allocate closing cents by fractional remainder and stable line id.
function includedGroup(lines){
  const scale=10n**34n;
  const round=(n,d)=>(2n*n+d)/(2n*d);
  const rows=lines.map(([id,gross])=>{
    const base=round(cents(gross)*scale,121n);
    const tax=round(base*21n,100n);
    return {id,tax,amount:tax*100n/scale,rest:tax*100n%scale};
  });
  const sum=round(rows.reduce((v,r)=>v+r.tax,0n)*100n,scale);
  const left=sum-rows.reduce((v,r)=>v+r.amount,0n);
  rows.sort((a,b)=>a.rest===b.rest?(a.id<b.id?-1:1):a.rest>b.rest?-1:1);
  for(let i=0;i<left;i++)rows[i].amount++;
  assert.equal(rows.reduce((v,r)=>v+r.amount,0n),sum);
  return {sum,assigned:Object.fromEntries(rows.map(r=>[r.id,r.amount]))};
}
test('34-place intermediate calculations, group closure, deterministic ties and strict scales',()=>{
  const lines=[['b','0.03'],['a','0.03']];
  assert.deepEqual(includedGroup(lines),{sum:1n,assigned:{a:1n,b:0n}});
  assert.deepEqual(includedGroup(lines.reverse()),includedGroup(lines.toReversed()));
  assert.deepEqual(includedGroup([['b','0.01'],['c','0.01'],['a','0.01']]).assigned,{a:1n,b:0n,c:0n});
  assert.deepEqual([1,2,3,4,5].map(i=>includedGroup([['a','0.0'+i]]).sum),[0n,0n,1n,1n,1n]);
  for(const bad of ['1.001','-0.00','00.00','1e2'])fail(()=>cents(bad));
});

function captured(row,x,owners=x){
  const {event,confirmation,canonical,review,entry,grant,accept,accepted,taxCapture,partyCapture,preparation,intention}=x;
  const sale=event.payload,f=sale.fiscal_context,{issuer,recipient,document:d,commercial,establishment,
    establishment_evidence,classifications}=f;
  const tax=issuer.capture.result,buyer=recipient.recipient,proposal=confirmation.proposal,snap=intention.snapshot;
  const {organization_id,operation_id,sale_id}=sale,{branch_id,pos_id}=sale.context;
  const date=f.requested_fiscal_date;
  assert.deepEqual([event.organization_id,event.event_type,event.schema_version,f.tax_snapshot_schema_version,
    sale.calculation_policy_version,f.environment,f.requested_document_profile],
    [organization_id,'sales.sale.completed.v5',1,3,'sales-homologation-ars-1',env.environment,env.profile]);
  assert.deepEqual([d.issuer,d.recipient,d.operation,d.variant,d.letter,d.document_type,d.catalog_class],
    [row.issuer,row.recipient,'V','ordinary',row.letter,row.document_type,row.letter]);
  assert.deepEqual([issuer.basis,tax.vat_condition,d.basis_ref],[row.issuer,
    ({RI:'registered',MT:'monotax',EX:'exempt'})[row.issuer],issuer.professional_evidence.source_ref]);
  assert.deepEqual([recipient.condition,recipient.issuer_revision_id,proposal.issuer_revision_id,
    proposal.selection.sale.profile_id,proposal.selection.sale.profile_version],
    [row.recipient,tax.revision_id,tax.revision_id,tax.profile_id,tax.version]);
  const condition=row.recipient.startsWith('CF')?'CF':row.recipient;
  assert.deepEqual([buyer.vat_condition,buyer.case],[condition,condition==='CF'?row.recipient:'TAXPAYER']);
  if(condition==='CF')assert(allowedShape(buyer,row.total,recipient.sale.deduction,recipient.sale.other_identification_required));
  else assert(buyer.legal_name && buyer.commercial_address && buyer.document?.kind==='CUIT');
  assert.equal(d.CondicionIVAReceptorId,fixture.synthetic_condition_catalog[d.letter][condition]);
  assert.deepEqual(d.legends.map(l=>l.kind),[row.legend]);
  assert.equal(d.legends[0].text,'Ejemplo sintético '+row.legend);
  assert.deepEqual(d.legends[0].rule,d.rule);
  const proof=(e,owner,scope,value)=>{
    assert(e && e.version>0 && e.source_ref && e.revision_id && e.verification_ref);
    assert.deepEqual([e.organization_id,e.branch_id,e.owner,e.scope,e.subject_sha256],
      [organization_id,branch_id,owner,scope,digest(value)]);
    assert(e.valid_from<=date && (!e.valid_to||e.valid_to>date));
  };
  proof(issuer.accreditation,'tax-compliance','tax_profile',issuer.capture);
  for(const [i,scope]of ['national','province','municipality'].entries())
    proof([issuer.national_evidence,issuer.provincial_evidence,issuer.municipal_evidence][i],
      'tax-compliance',scope,tax.jurisdictions[i]);
  const {row_sha256,...document}=d;
  const {capture,basis}=owners.taxCapture.response.snapshot;
  const {fiscal_date}=owners.taxCapture.request.input;
  assert.equal(date,fiscal_date);
  assert.deepEqual(issuer,owners.taxCapture.response.snapshot,'TAX_SOURCE');
  proof(issuer.professional_evidence,'tax-compliance','professional_review',{capture,basis,fiscal_date});
  assert.equal(row_sha256,digest({issuer_evidence:issuer.professional_evidence,issuer_revision_id:tax.revision_id,
    recipient_evidence:recipient.accreditation,document}));
  proof(establishment_evidence,'tax-compliance','establishment',establishment);
  proof(commercial.accreditation,'identity-tenancy','commercial_address',commercial.address);
  proof(recipient.accreditation,'business-partners','customer',buyer);
  proof(recipient.condition_evidence,'business-partners','condition_or_anonymous_rule',recipient.sale);
  proof(d.condition_catalog,'fiscal-arca','FEParamGetCondicionIvaReceptor',{letter:d.letter,id:d.CondicionIVAReceptorId,condition});
  proof(d.document_catalog,'fiscal-arca','document_type',{letter:d.letter,document_type:d.document_type});
  assert(establishment.activity_started_on<=date);
  assert.equal(issuer.iibb_ref,tax.registrations[1].source_ref);
  const source=owners.catalogCapture;
  const {capture_id,captured_at,pricing_bundle_version}=source;
  const conditions=sale.lines.map(({line_id,document_eligible,discount_rule:manual})=>({line_id,document_eligible,manual}));
  const bundle={lines:sale.lines.map(l=>l.catalog),conditions,document:sale.document_rule};
  assert.deepEqual([sale.capture_id,sale.captured_at,sale.pricing_bundle_version,digest(bundle)],
    [capture_id,captured_at,pricing_bundle_version,pricing_bundle_version],'CATALOG_BINDING');
  assert.deepEqual(source,{...bundle,capture_id,captured_at,organization_id,operation_id,pricing_bundle_version,
    preparation_id:entry.attempt_id,request_hash:digest(canonical),consistent_group:true},'CATALOG_SOURCE');
  assert.equal(classifications.length,sale.lines.length);
  for(const [i,{attestation,...classified}]of classifications.entries()){
    const prior=source.lines[i];
    assert(prior.classification.selectable);
    for(const [k,v]of Object.entries(classified))assert.deepEqual(v,prior[k],k);
    assert.equal(classified.line_id,sale.lines[i].line_id);
    assert.deepEqual(attestation,{owner:'catalog-pricing',scope:'classification',capture_id,captured_at,
      organization_id,operation_id,pricing_bundle_version,capture_sha256:digest(source),
      subject_sha256:digest({capture_id,pricing_bundle_version,...classified})},'CATALOG_ATTESTATION');
  }
  assert.deepEqual([preparation.commercial.snapshot,preparation.issuer.snapshot.issuer,
    preparation.issuer.snapshot.establishment],[commercial,issuer,establishment]);
  const {sale:selected,reference}=proposal.selection;
  assert.deepEqual([selected,reference],[recipient.sale,recipient.reference]);
  assert.equal(proposal.selection.selection_sha256,digest({canonicalization_version:'parties-request-v1',
    organization_id,operation:'selectCustomer',method:'POST',path:'/api/v1/business-partners/selection',
    query:{organization_id},body:{sale:selected,reference},idempotency_key:null,original_request_sha256:null}));
  assert.deepEqual([selected.operation_id,selected.sale_id,selected.branch_id,selected.pos_id,selected.total_ars],
    [operation_id,sale_id,branch_id,pos_id,row.total]);
  assert.deepEqual(proposal.discounts,{lines:[],document:null});
  assert.deepEqual([proposal.payment.method,proposal.payment.applied,review.proposal_sha256,confirmation.review_sha256,
    canonical.body.body_sha256,canonical.body.discounts_sha256,accepted.discount_authority],
    ['cash',row.total,digest(proposal),digest(review),digest(confirmation),digest(proposal.discounts),null]);
  const requestHash=digest(canonical),attempt=entry.attempt_id;
  assert.deepEqual([entry.request,accept.request,accept.attempt_id,accept.client_signal,grant.delegation.request_hash],
    [canonical,canonical,attempt,entry.client_signal,requestHash]);
  assert.deepEqual([accepted.attempt_id,grant.delegation.delegation_id,accept.cae_decision_id],
    [attempt,preparation.request.proof.delegation_id,preparation.commit.decision_id]);
  for(const item of [grant,accepted]){
    const a=item.authorization;
    assert.deepEqual([item.environment,item.profile,item.fiscal_permission,a.permission,a.request_hash,a.organization_id],
      [env.environment,env.profile,'fiscal.homologation.issue','sales.finalize',requestHash,organization_id]);
    assert(a.authorized && a.scope.branch_ids.includes(branch_id)&&a.scope.pos_ids.includes(pos_id));
    for(const k of ['account_ref','session_ref','device_ref','membership_ref','versions'])
      assert.deepEqual(a[k],grant.authorization[k]);
  }
  for(const [name,{request,response}]of [['issuer',taxCapture],['recipient',partyCapture]]){
    assert.deepEqual(request.proof,response.decision.proof);
    assert.deepEqual(response.snapshot,f[name]);
    assert.deepEqual([request.proof.owner_sha256,entry[name+'_sha256'],accept[name+'_sha256'],request.proof.attempt_id,
      request.proof.request_hash,accept[name+'_decision_ref'],accepted[name+'_decision_ref']],
      [digest(request.input),digest(request.input),digest(request.input),attempt,requestHash,
        response.decision.decision_ref,response.decision.decision_ref]);
  }
  assert.deepEqual(partyCapture.request.input.selection,proposal.selection);
  const id=partyCapture.response.decision.decision_ref;
  assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u);
  assert.equal(snap.recipient_decision_id,id);
  assert.deepEqual(taxCapture.request.input,preparation.request.input.issuer_input);
  assert.equal(preparation.request.proof.input_sha256,digest(preparation.request.input));
  for(const check of [preparation.issuer.decision.check,preparation.commit.check,preparation.commercial])
    assert.deepEqual(check.proof,preparation.request.proof);
  assert.equal(accept.allocation_sha256,digest({pricing_bundle_version:sale.pricing_bundle_version,lines:sale.lines,
    document_rule:sale.document_rule,document_discount:sale.document_discount}));
  const sources=digest({issuer,recipient,commercial,establishment,establishment_evidence,classifications,document:d});
  assert.deepEqual([snap.sources_sha256,accept.sources_sha256,accepted.sources_sha256],[sources,sources,sources]);
  assert.deepEqual([snap.fiscal_context,snap.totals,snap.proposal_sha256,snap.review_sha256],
    [f,sale.totals,digest(proposal),digest(review)]);
}

test('Sales cannot substitute issuer evidence or a Catalog revision by recomputing local hashes',()=>{
  const row=rows[0],owners=vector(row);
  const forge=(edit,reason)=>{
    const x=structuredClone(owners);
    const s=x.event.payload,f=s.fiscal_context,c=x.catalogCapture,a=f.classifications[0];
    edit(s,f,c,a);
    const {issuer,recipient,commercial,establishment,establishment_evidence,classifications,document}=f;
    const {row_sha256,...fields}=document;
    document.row_sha256=digest({issuer_evidence:issuer.professional_evidence,issuer_revision_id:issuer.capture.result.revision_id,
      recipient_evidence:recipient.accreditation,document:fields});
    const {attestation,...classification}=a;
    Object.assign(s.lines[0].catalog,classification);
    c.lines=[s.lines[0].catalog];
    const {lines,conditions,document:rule}=c;
    const pricing_bundle_version=s.pricing_bundle_version=c.pricing_bundle_version=digest({lines,conditions,document:rule});
    const capture_id=s.capture_id=c.capture_id;
    Object.assign(attestation,{capture_id,pricing_bundle_version,capture_sha256:digest(c),
      subject_sha256:digest({capture_id,pricing_bundle_version,...classification})});
    x.accept.allocation_sha256=digest({pricing_bundle_version,lines:s.lines,document_rule:s.document_rule,document_discount:s.document_discount});
    x.intention.snapshot.sources_sha256=x.accept.sources_sha256=x.accepted.sources_sha256=digest(
      {issuer,recipient,commercial,establishment,establishment_evidence,classifications,document});
    x.intention.key.original_sha256=bytes(x.event);
    x.intention.key.snapshot_sha256=digest(x.intention.snapshot);
    x.command.payload.binding.intent_sha256=digest(x.intention);
    assert.throws(()=>captured(row,x,owners),error=>error instanceof assert.AssertionError&&error.message.includes(reason));
  };
  forge((s,f)=>f.issuer.professional_evidence.revision_id=uid(701),'TAX_SOURCE');
  forge((s,f)=>f.issuer.professional_evidence.verification_ref=uid(704),'TAX_SOURCE');
  forge((s,f,c)=>c.capture_id=uid(702),'CATALOG_BINDING');
  forge((s,f,c,a)=>a.classification.version++,'CATALOG_BINDING');
  forge((s,f,c,a)=>a.product_id=uid(703),'CATALOG_BINDING');
  forge((s,f,c,a)=>a.product_version++,'CATALOG_BINDING');
  forge((s,f,c,a)=>a.attestation.captured_at='2026-12-16T16:00:01.000Z','CATALOG_ATTESTATION');
});

function amounts(row,{event,intention,record}){
  const {lines,totals,payment,fiscal_context:f}=event.payload;
  const a=f.calculation,g=a.groups[0],l=a.lines[0],detail=record.request.detail;
  const gross=cents(row.total);
  assert.deepEqual([lines.length,a.lines.length,a.groups.length,l.line_id,g.line_ids],[1,1,1,lines[0].line_id,[l.line_id]]);
  for(const total of [totals.gross,totals.commercial_total,payment.applied,lines[0].commercial_total,
    lines[0].catalog.unit_price,intention.snapshot.lines[0].commercial_total,a.totals.total,detail.ImpTotal])
    assert.equal(cents(total),gross);
  assert.equal(totals.discount,'0.00');
  assert.equal(lines[0].line_discount,null);
  assert.equal(event.payload.document_discount,null);
  assert.equal(detail.ImpTotConc,'0.00');
  assert.equal(detail.ImpOpEx,'0.00');
  assert.equal(detail.ImpTrib,'0.00');
  if(row.letter==='C'){
    assert.deepEqual([a.method,g.treatment,g.basis_ref,g.category],['c_subtotal',row.treatment,f.document.basis_ref,'c_subtotal']);
    assert.deepEqual({...l.subtotal,line_ids:g.line_ids},g);
    assert.deepEqual([l.other_taxes,a.other_groups], [[],[]]);
    assert.deepEqual(a.totals,{subtotal:row.total,other_taxes:'0.00',total:row.total});
    assert.deepEqual([g.amount,g.theoretical_amount,g.allocated_residue,detail.ImpNeto,detail.ImpIVA],
      [row.total,row.total,'0.00',row.total,'0.00']);
    for(const key of ['vat','rate','base','exempt','Iva'])assert(!Object.hasOwn(g,key)&&!Object.hasOwn(detail,key));
  }else{
    const vat=includedGroup([[l.line_id,row.total]]).sum,net=gross-vat;
    assert.equal(a.method,row.treatment);
    const c=l.components[0];
    assert.deepEqual([g.category,g.rate,c.rate,g.tax_code,c.tax_code],['vat','21','21','SYNTH_VAT','SYNTH_VAT']);
    for(const n of [g.amount,c.amount,c.theoretical_amount,a.totals.vat,detail.ImpIVA,detail.Iva[0].Importe])
      assert.equal(cents(n),vat);
    for(const n of [g.base,c.base,g.allocated_base,c.allocated_base,a.totals.taxable_net,detail.ImpNeto,detail.Iva[0].BaseImp])
      assert.equal(cents(n),net);
    assert.equal(Object.values({...a.totals,total:'0.00'}).reduce((s,v)=>s+cents(v),0n),gross);
  }
}

function transmitted(row,x){
  const {event,intention,step,command,record}=x;
  const {key,snapshot}=intention,{header,detail,reservation:r}=record.request;
  const f=event.payload.fiscal_context,tax=f.issuer.capture.result,buyer=f.recipient.recipient;
  assert.deepEqual([key.source_event_id,key.source_event_type,key.original_sha256,key.snapshot_sha256,
    key.organization_id,key.operation_id,key.sale_id,key.environment,key.profile,key.purpose,key.tax_snapshot_schema_version],
    [event.event_id,event.event_type,bytes(event),digest(snapshot),event.organization_id,event.payload.operation_id,
      event.payload.sale_id,env.environment,env.profile,'issue_cae',3]);
  assert.notEqual(key.attempt_id,x.entry.attempt_id);
  assert.deepEqual(command.payload.binding,{key,intent_sha256:digest(intention)});
  assert.deepEqual([command.causation_id,command.correlation_id,command.command_type],[event.event_id,key.process_id,'fiscal.issue-cae.v2']);
  assert.deepEqual(step,{command_id:command.command_id,correlation_id:command.correlation_id,
    requested_at:command.requested_at,...command.payload});
  assert.deepEqual(r.step,step);
  assert.deepEqual(r.series,{environment:env.environment,issuer_tax_id:tax.cuit,fiscal_point:1,document_type:row.document_type});
  assert.deepEqual([r.last_confirmed,r.proposed_number],[17,18]);
  assert.equal(r.proposed_number,r.last_confirmed+1);
  assert(r.fence>0&&r.revision>0&&r.owner_id&&r.reservation_id);
  assert.deepEqual(header,{PtoVta:r.series.fiscal_point,CbteTipo:row.document_type,CantReg:1});
  assert.deepEqual([detail.Concepto,detail.DocTipo,detail.DocNro,detail.CbteDesde,detail.CbteHasta,
    detail.CbteFch,detail.MonId,detail.MonCotiz,detail.CondicionIVAReceptorId],
    [1,buyer.document?.kind==='CUIT'?80:buyer.document?96:99,buyer.document?.number??'0',18,18,
      f.requested_fiscal_date,'PES','1',f.document.CondicionIVAReceptorId]);
  assert.equal(r.request_sha256,digest({header,detail}));
}

function closes(row,x){
  const sale=x.event.payload,f=sale.fiscal_context,a=f.calculation;
  const {detail}=x.record.request;
  const total=cents(row.total),isC=row.letter==='C';
  assert.equal(sale.lines.reduce((n,l)=>n+cents(l.commercial_total),0n),total);
  assert.deepEqual(sale.lines.map(l=>[l.line_id,l.commercial_total,l.catalog.unit_price]),
    x.intention.snapshot.lines.map(l=>[l.line_id,l.commercial_total,l.unit_price]));
  assert.deepEqual(x.intention.snapshot.fiscal_context.calculation,a);
  for(const n of [sale.totals.commercial_total,sale.payment.applied,a.totals.total,detail.ImpTotal])assert.equal(cents(n),total);
  assert.deepEqual([detail.ImpOpEx,detail.ImpTotConc,detail.ImpTrib],['0.00','0.00',a.totals.other_taxes]);
  assert.equal(cents(detail.ImpNeto)+cents(detail.ImpIVA)+cents(detail.ImpTrib),total);
  const other=isC?a.other_groups:a.groups.filter(g=>g.category==='other');
  if(other.length){
    assert.equal(other.length,1);
    const [g]=other;
    assert.deepEqual([g.jurisdiction.level,g.jurisdiction.code,g.rate,g.amount,g.tax_code],
      ['provincial',f.issuer.capture.result.jurisdictions[1].code,'3',a.totals.other_taxes,'SYNTH_OTHER']);
    assert.deepEqual(detail.Tributos,[{Id:998,Desc:g.tax_code,BaseImp:g.allocated_base,Alic:g.rate,Importe:g.amount}]);
    assert(f.jurisdictions.some(j=>j.level==='provincial'&&j.code===g.jurisdiction.code));
  }else assert(!detail.Tributos);
  if(isC){
    const [{line_id,subtotal,other_taxes}]=a.lines,[tax]=other_taxes;
    assert.deepEqual(a.groups,[{...subtotal,line_ids:[line_id]}]);
    assert.deepEqual([line_id,subtotal.treatment,subtotal.basis_ref,subtotal.category],
      [sale.lines[0].line_id,row.treatment,f.document.basis_ref,'c_subtotal']);
    assert.deepEqual([subtotal.amount,subtotal.theoretical_amount,subtotal.allocated_residue],['100.00','100.00','0.00']);
    assert.deepEqual(a.totals,{subtotal:'100.00',other_taxes:'3.00',total:'103.00'});
    assert.deepEqual([detail.ImpNeto,detail.ImpIVA,detail.Iva],['100.00','0.00',undefined]);
    assert.equal(other_taxes.length,1);
    const {component_id,theoretical_amount,allocated_residue,reason,included,...group}=tax;
    assert.deepEqual(other,[{...group,group_id:component_id,line_ids:[line_id]}]);
    assert.deepEqual([tax.category,tax.base,tax.allocated_base,tax.base_residue,tax.amount,theoretical_amount,
      allocated_residue,included],['other','100.00','100.00','0.00','3.00','3.00','0.00',true]);
    assert.equal(cents(subtotal.amount)+cents(tax.amount),total);
    return;
  }
  // Project only the exact retained A/B arithmetic onto the earlier independent
  // decimal oracle. Validate the row and its extra rule separately.
  assert.equal(a.method,row.treatment);
  const rules=f.rules.filter(r=>r.code!==f.document.rule.code);
  assert.deepEqual(f.rules.filter(r=>r.code===f.document.rule.code),[f.document.rule]);
  const profile={valid_from:f.issuer.valid_from_utc,valid_to:f.issuer.valid_to_utc,captured_at:sale.captured_at};
  validateResolved({...sale,fiscal_context:{...a,profile,rules,decisions:f.decisions,
    recipient:f.recipient.recipient,jurisdictions:f.jurisdictions}});
  assert.equal(detail.ImpNeto,a.totals.taxable_net);
  assert.equal(detail.ImpIVA,a.totals.vat);
  assert.deepEqual(detail.Iva,[{Id:999,BaseImp:a.totals.taxable_net,Importe:a.totals.vat}]);
  if(!other.length){
    const group=includedGroup(sale.lines.map(l=>[l.line_id,l.commercial_total]));
    assert.equal(group.sum,cents(detail.ImpIVA));
    for(const l of a.lines)assert.equal(cents(l.components[0].amount),group.assigned[l.line_id]);
  }
}

test('blocked snapshots close cents, ties, residues per jurisdiction and nonzero ImpTrib through recovery',()=>{
  const inputs=monetaryCases();
  assert.equal(inputs.length,20);
  for(const {row,name,value:x}of inputs){
    captured(row,x);
    closes(row,x);
    transmitted(row,x);
    terminal(row,x);
    const bump=n=>n==='0.00'?'0.01':n.slice(0,-1)+(Number(n.at(-1))+1);
    const bad=edit=>fail(()=>closes(row,altered(x,y=>{
      const a=y.event.payload.fiscal_context.calculation;
      edit(a,y.record.request.detail);
      y.intention.snapshot.fiscal_context.calculation=structuredClone(a);
    })));
    bad(a=>a.groups[0].amount=bump(a.groups[0].amount));
    bad((a,d)=>d.ImpTotal=bump(d.ImpTotal));
    if(row.letter==='C'){
      bad(a=>a.lines[0].other_taxes[0].amount='3.01');
      bad(a=>a.lines[0].subtotal.amount='100.01');
      bad(a=>a.lines[0].subtotal.allocated_residue='0.01');
    }else{
      bad(a=>a.lines[0].components[0].amount=bump(a.lines[0].components[0].amount));
      bad(a=>a.lines[0].components[0].allocated_residue='0.01');
      bad(a=>a.groups[0].base_residue='-0.01');
      if(x.event.payload.lines.length>1)bad(a=>a.lines.reverse().forEach((l,i)=>l.line_id=a.groups[0].line_ids[i]));
    }
    if(name.includes('multi')){
      bad((a,d)=>d.ImpTrib=bump(d.ImpTrib));
      bad((a,d)=>d.Tributos[0].Importe=bump(d.Tributos[0].Importe));
      bad(a=>(a.other_groups??a.groups).at(-1).jurisdiction.code='foreign');
      const changed=altered(x.record,r=>r.observation.result_get.Tributos[0].Importe='3.01');
      const o=changed.observation;
      o.observation_sha256=bytes({operation:o.operation,query_context:o.query_context,result_get:o.result_get});
      assert.equal(verdict(changed).state,'unknown');
    }
  }
});

// Reconstruct only the normalized observation from the retained request.
// A conclusive synthetic shape exercises the checker, never a provider.
function matchingObservation(record,context){
  const {header,detail,reservation:r}=record.request;
  const {observation:o}=record;
  assert(context.authenticated && context.exclusive && !context.late && !context.errors && context.currentFence===r.fence);
  assert.deepEqual([o.attempt_id,o.request_id,o.request_sha256],[r.step.binding.key.attempt_id,r.request_id,digest({header,detail})]);
  const {operation,observed_at,observation_ref,observation_sha256,observations,attempt_id,request_id,request_sha256,...body}=o;
  assert(observation_ref && Date.parse(observed_at)>=Date.parse(r.retained_at));
  assert.equal(observation_sha256,bytes({operation,...body}));
  assert.deepEqual(observations,[]);
  const {Concepto,DocTipo,DocNro,CbteDesde,CbteHasta,CbteFch}=detail;
  const time='20261216130003';
  if(operation==='FECompConsultar'){
    assert.deepEqual(body.query_context,{series:r.series,number:r.proposed_number});
    const {CodAutorizacion,FchVto,...rest}=body.result_get??{};
    assert.deepEqual(rest,{...detail,PtoVta:header.PtoVta,CbteTipo:header.CbteTipo,Resultado:'A',FchProceso:time,EmisionTipo:'CAE'});
    assert.match(CodAutorizacion,/^\d{14}$/u);
    assert(FchVto>=CbteFch);
    return {state:'authorized',cae:CodAutorizacion,expiry:FchVto};
  }
  assert.equal(operation,'FECAESolicitar');
  const {CAE,CAEFchVto,Resultado,...identity}=body.detail??{};
  assert.deepEqual(body.header,{...header,Cuit:r.series.issuer_tax_id,Resultado,FchProceso:time,Reproceso:'N'});
  assert.deepEqual(identity,{Concepto,DocTipo,DocNro,CbteDesde,CbteHasta,CbteFch});
  if(Resultado==='R'){
    assert(!Object.hasOwn(body.detail,'CAE')&&!Object.hasOwn(body.detail,'CAEFchVto'));
    return {state:'rejected'};
  }
  assert.equal(Resultado,'A');
  assert.match(CAE,/^\d{14}$/u);
  assert(CAEFchVto>=CbteFch);
  return {state:'authorized',cae:CAE,expiry:CAEFchVto};
}
const trusted={authenticated:true,exclusive:true,late:false,errors:false,currentFence:3};
function verdict(record,context=trusted){
  try{return matchingObservation(record,context);}
  catch(error){
    if(!(error instanceof assert.AssertionError))throw error;
    return {state:'unknown'};
  }
}
function terminal(row,x){
  const {record,step,result,notice,transition,original,manifest,event,intention}=x;
  const {reservation:r}=record.request,{observation:o}=record;
  const {state,cae,expiry}=verdict(record);
  assert.notEqual(state,'unknown');
  const n=notice.payload,p=result.payload;
  assert.deepEqual([notice.event_type,notice.causation_id,n.step,p.step,n.result_sha256,n.result_id,n.result_revision,
    n.transition_id,transition.step,transition.result,transition.result_sha256,transition.revision,transition.transition_id,
    transition.state,transition.evidence_ref,result.causation_id,notice.aggregate_id],
    ['fiscal.document.'+state+'.v3',result.result_id,step,step,digest(result),result.result_id,p.result_revision,
      p.transition_id,step,result,digest(result),p.result_revision,p.transition_id,state,o.observation_ref,
      step.command_id,event.payload.operation_id]);
  if(state==='rejected'){
    assert.deepEqual([result.status,result.error_code,Object.hasOwn(p,'document_id'),original,manifest],
      ['failed','fiscal_cae_rejected',false,null,null]);
    return;
  }
  assert(result.status==='succeeded'&&p.document_id);
  assert.deepEqual([original.intention,original.transition,original.number,original.fiscal_point,original.request_id,
    original.request_sha256,original.reservation_id,original.series_revision,original.authorization_source,original.observation_ref,
    original.observation_sha256,original.issuer_condition,original.recipient_case,original.document_type,original.letter,
    original.total_ars,original.cae,original.cae_expires_on],
    [intention,transition,r.proposed_number,r.series.fiscal_point,r.request_id,r.request_sha256,r.reservation_id,r.revision,
      o.operation,o.observation_ref,o.observation_sha256,row.issuer,row.recipient,row.document_type,row.letter,row.total,cae,expiry]);
  const f=event.payload.fiscal_context;
  assert.deepEqual([manifest.original_sha256,manifest.document_id,manifest.fiscal_context_sha256,
    manifest.legends_sha256,manifest.copy.watermark,manifest.notice],
    [digest(original),p.document_id,digest(f),digest(f.document.legends),'REIMPRESIÓN','HOMOLOGACIÓN · SIN VALIDEZ FISCAL']);
  assert.notEqual(manifest.original.content_sha256,manifest.copy.content_sha256);
}
for(const row of expected)test('blocked '+key(row)+' '+row.letter+' '+row.document_type+' through evidence and representation',()=>{
  for(const outcome of ['direct','recovery','rejection']){
    const x=vector(row,outcome);
    captured(row,x);
    amounts(row,x);
    transmitted(row,x);
    terminal(row,x);
    assert.equal(x.transition.state,outcome==='rejection'?'rejected':'authorized');
    assert(!Object.hasOwn(x.projection,'fiscal_context')||!Object.hasOwn(x.projection.fiscal_context,'issuer'));
  }
});
test('missing evidence, stale or foreign profile, altered cents, ID, outcome or copy cannot corroborate a sale',()=>{
  for(const [issuer,letter]of groups){
    const row=rows.find(r=>r.issuer===issuer&&r.letter===letter),x=vector(row);
    for(const edit of [f=>f.issuer.basis=issuer==='EX'?'MT':'EX',f=>f.issuer.professional_evidence.valid_to=f.requested_fiscal_date,
      f=>delete f.document.basis_ref,f=>f.document.CondicionIVAReceptorId=999,f=>delete f.document.CondicionIVAReceptorId,
      f=>f.recipient.issuer_revision_id=uid(99),f=>f.document.variant='special',f=>f.document.legends[0].text='changed',
      f=>f.classifications[0].attestation.organization_id=uid(4),f=>f.commercial.accreditation.branch_id=uid(3)])
      fail(()=>captured(row,altered(x,v=>edit(v.event.payload.fiscal_context))));
    for(const edit of [v=>v.accepted.fiscal_permission='sales.finalize',v=>v.accepted.authorization.versions.membership='9',
      v=>v.entry.attempt_id=uid(3),v=>v.grant.authorization.scope.pos_ids=[],v=>v.accept.cae_decision_id=uid(2),
      v=>v.taxCapture.request.input.revision_id=uid(3),v=>v.partyCapture.response.decision.proof.owner_sha256=digest('altered'),
      v=>v.confirmation.proposal.discounts.lines.push({manual:true}),v=>v.accepted.discount_authority={autonomous:true}])
      fail(()=>captured(row,altered(x,edit)));
    for(const edit of [v=>v.record.request.detail.ImpNeto='100.01',v=>v.record.request.detail.ImpIVA='21.01',
      v=>v.event.payload.fiscal_context.calculation.groups[0].amount='9.99',v=>v.event.payload.totals.commercial_total='100.01'])
      fail(()=>amounts(row,altered(x,edit)));
    for(const edit of [v=>v.event.payload.sale_id=uid(41),v=>v.intention.key.original_sha256=digest('other'),
      v=>v.step.binding.intent_sha256=digest('foreign'),v=>v.record.request.reservation.proposed_number=1,
      v=>v.command.payload.binding.key.environment='laboratory',v=>v.record.request.reservation.series.document_type='999'])
      fail(()=>transmitted(row,altered(x,edit)));
    for(const edit of [v=>v.notice.payload.result_sha256=digest('changed'),v=>v.original.letter='X',
      v=>v.manifest.legends_sha256=digest('changed'),v=>v.original.request_id=uid(9),
      v=>v.original.observation_sha256=digest('foreign'),v=>v.transition.revision++,v=>v.manifest.copy.watermark='ORIGINAL'])
      fail(()=>terminal(row,altered(x,edit)));
    fail(()=>terminal(row,altered(vector(row,'rejection'),v=>v.original=x.original)));
  }
});

test('direct, rejected and recovered observations cannot establish a terminal state on insufficient or competing evidence',()=>{
  for(const outcome of ['direct','recovery','rejection']){
    const {record}=vector(rows[0],outcome);
    for(const invalid of [{authenticated:false},{late:true},{exclusive:false},{errors:true},{currentFence:4}])
      assert.equal(verdict(record,{...trusted,...invalid}).state,'unknown');
    for(const edit of [o=>o.request_id=uid(9),o=>o.attempt_id=uid(2),o=>o.request_sha256=digest('other'),
      o=>o.observation_sha256=digest('changed'),o=>o.observations.push('unknown')])
      assert.equal(verdict(altered(record,r=>edit(r.observation))).state,'unknown');
    const edits=outcome==='recovery'?[o=>o.result_get.ImpNeto='100.01',o=>o.result_get.Iva[0].Importe='20.99',
      o=>o.result_get.CondicionIVAReceptorId=299,o=>o.result_get.EmisionTipo='CAEA',o=>delete o.result_get.FchVto,
      o=>delete o.result_get.CodAutorizacion,o=>o.query_context.series.issuer_tax_id='other',o=>o.result_get.MonId='USD',
      o=>o.result_get.DocNro='0',o=>o.result_get.CbteTipo='011',o=>o.result_get.Resultado='R',o=>delete o.result_get.FchProceso]:
      [o=>o.header.CantReg=2,o=>o.header.Cuit='other',o=>o.header.PtoVta=2,o=>o.header.Resultado='P',o=>o.detail.CbteHasta++,
        o=>o.detail.CbteDesde++,o=>delete o.detail.DocTipo,o=>o.detail.ImpTotal='121.00',o=>o.detail.Resultado='P',
        outcome==='rejection'?o=>o.detail.CAE='00000000000000':o=>delete o.detail.CAE];
    // Even an intact digest over the *wrong* authenticated response is insufficient.
    for(const edit of [...edits,o=>o.operation='FECompUltimoAutorizado']){
      const changed=altered(record,r=>edit(r.observation)),o=changed.observation;
      const raw=o.result_get?{operation:o.operation,query_context:o.query_context,result_get:o.result_get}:
        {operation:o.operation,header:o.header,detail:o.detail};
      o.observation_sha256=bytes(raw);
      assert.equal(verdict(changed).state,'unknown');
    }
  }
});
