import assert from 'node:assert/strict';
import {posix} from 'node:path';
import {files, read} from './resolved-source-v1.mjs';
import {pointer} from './schema-v2.mjs';

// Dereference only local schema fragments. Retain constraints next to $ref via allOf.
export function expand(file,fragment='',trail=[]) {
  const key = file+'#'+fragment;
  assert(!trail.includes(key) && /^[a-z-]+\/(?:http|events)\/|^events\//.test(file),key);
  const visit = value => {
    if(Array.isArray(value)) return value.map(visit);
    if(!value || typeof value!=='object') return value;
    const out = Object.fromEntries(Object.entries(value)
      .filter(([name])=>!['$defs','$ref','$id','$schema'].includes(name))
      .map(([name,child])=>[name,visit(child)]));
    if(!value.$ref) return out;
    assert(!/[:%\\]|^\//.test(value.$ref));
    const [relative,part=''] = value.$ref.split('#');
    const target = relative ? posix.join(posix.dirname(file),relative) : file;
    const resolved = expand(target,part,[...trail,key]);
    return Object.keys(out).length ? {allOf:[resolved,out]} : resolved;
  };
  return visit(pointer(read(file),fragment));
}
export function commercial(sale) {
  const {organization_id,sale_id,operation_id,process_id,sale_version,commercial_status,currency,
    completed_at,operating_date,lines,commercial_number,totals,payment,stock} = sale;
  const {status,method,applied,received,change,movement_id} = payment;
  return {organization_id,sale_id,operation_id,process_id,sale_version,commercial_status,currency,
    completed_at,operating_date,commercial_number:{display_number:commercial_number.display_number},
    lines:lines.map(({line_id,catalog,quantity,commercial_total})=>({
      line_id,catalog:{description:catalog.description},quantity,commercial_total})),
    totals:{commercial_total:totals.commercial_total},payment:{status,method,currency,applied,received,change,movement_id},
    stock:{movements:stock.movements.map(({movement_id})=>({movement_id})),
      reconciliation_required:stock.reconciliation_required,
      reconciliations:stock.reconciliations.map(({reconciliation_id})=>({reconciliation_id}))},
    fiscal_context:{fiscal_status:sale.fiscal_context.fiscal_status}};
}

export function variants() {
  const examples = read('business-partners/fixtures/parties/v1/cases.json').CaptureResult;
  const address = examples.find(row=>row.valid && row.data.recipient.commercial_address).data.recipient.commercial_address;
  const samples = [];
  for(const index of [0,6]) for(const fields of [0,1,2,3]) {
    const event = read(files.sample);
    const snapshot = event.payload.fiscal_context.recipient;
    const recipient = structuredClone(examples[index].data.recipient);
    delete recipient.legal_name;
    delete recipient.commercial_address;
    if(fields&1) recipient.legal_name = 'Cliente de prueba';
    if(fields&2) recipient.commercial_address = address;
    if(index===0) recipient.reason='voluntary';
    snapshot.sale.deduction = index===6;
    snapshot.recipient = recipient;
    samples.push(event);
  }
  return samples;
}

export function wideIssuer() {
  const wide = read(files.sample);
  const {result} = wide.payload.fiscal_context.issuer.capture;
  result.fiscal_address.street='á'.repeat(180);
  const ref = n=>'019b0000-0000-7000-8000-'+String(n).padStart(12,'0');
  for(let i=0;i<14;i++) {
    const code = 'TEST-'+i, n=400+i*3;
    result.jurisdictions.push({...result.jurisdictions[2],code,source_ref:ref(n)});
    result.activities.push({...result.activities[2],jurisdiction_code:code,source_ref:ref(n+1)});
    result.registrations.push({...result.registrations[2],jurisdiction_code:code,source_ref:ref(n+2),
      status:{kind:'registered',number:'TEST-LOCAL-'+i}});
  }
  return wide;
}

export function operations() {
  const sale=read(files.sample).payload, completed=commercial(sale);
  const {organization_id,operation_id,sale_id,process_id,accepted_at}=sale;
  const base = {organization_id,operation_id,sale_id,process_id,accepted_at,updated_at:accepted_at,
    version:1,status:'accepted',stock_step:'pending',payment_step:'not_requested',compensation_step:'not_requested',
    next_action:'wait',stock:null,payment:null,compensation:null,sale:null,problem:null};
  const stock={...base,version:2,status:'stock_pending',stock_step:'unknown'};
  const payment={...stock,version:3,status:'payment_pending',stock_step:'succeeded',stock:completed.stock,payment_step:'unknown'};
  const paid={...payment,version:4,status:'completion_pending',payment_step:'succeeded',payment:completed.payment};
  const closed={...paid,version:5,status:'completed',sale:completed,updated_at:sale.completed_at,next_action:'completed'};
  const rejected={...base,version:2,status:'rejected',stock_step:'rejected',next_action:'review_purchase',
    problem:{code:'inventory_insufficient_stock'}};
  const attention={...payment,version:4,status:'requires_attention',next_action:'reconcile',
    problem:{code:'sales_state_conflict'}};
  function compensate(status) {
    const success=status==='succeeded', failure=status==='rejected';
    return {...payment,version:success||failure?5:4,payment_step:'rejected',compensation_step:status,
      status:success?'rejected':failure?'requires_attention':'compensating',
      stock_step:success?'compensated':'succeeded',next_action:success?'review_purchase':failure?'reconcile':'wait',
      problem:{code:'sales_state_conflict'},compensation:{operation_id:'019a1ad0-0000-7000-8000-000000000501',
        original_operation_id:operation_id,status,
        movements:success?[{movement_id:'019a1ad0-0000-7000-8000-000000000502'}]:[]}};
  }
  return [base,stock,payment,paid,closed,rejected,attention,...['pending','unknown','succeeded','rejected'].map(compensate)];
}

export function corpus() {
  const definitions = {}, properties = {}, tests = [];
  function suite(name,file,fragment,values,invalid) {
    assert(values.length && invalid.length);
    definitions[name] = expand(file,fragment?'/$defs/'+fragment:'');
    properties[name] = {$ref:'#/$defs/'+name};
    for (const [valid,rows] of [[true,values],[false,invalid]]) for(const [i,data] of rows.entries()) {
      tests.push({description:name+' '+(valid?'positive':'negative')+' '+i,valid,data:{[name]:data}});
    }
  }
  const changed = (input,...mutations) => mutations.map(mutate=>{
    const value = structuredClone(input);
    mutate(value);
    return value;
  });
  const {confirmation:c,review,canonical,captures} = read(files.fixtures);
  const preview = {intent:'preview',proposal:c.proposal,review,review_sha256:c.review_sha256};
  const {body:legacy} = read('sales/fixtures/validation/v2/canonical-finalizeonlinesale.json');
  const versioned = {...legacy,expected_branch_time_zone_version:1};
  const invalid = [preview,...changed(c,v=>v.confirmed=false,v=>delete v.review_sha256,
    v=>v.proposal.lines[0].reference.quantity='1.0000',v=>v.proposal.observed_total=121,
    v=>v.proposal.selection.requirement='blocked',v=>v.proposal.requested_fiscal_date='2026-02-30',
    v=>v.proposal.discounts.lines[0].proposal.value={percentage:'1.1234567'},
    v=>v.proposal.operating_date.time_zone='-03:00',v=>v.proposal.context.actor='extra')];
  suite('Preview',files.intent,'Preview',[preview],[c]);
  suite('PublicRequest',files.intent,'PublicRequest',[legacy,versioned,c],invalid);
  suite('PrivateRequest',files.intent,'PrivateRequest',[versioned,c],[legacy,...invalid]);
  const reveal = {operation_id:c.proposal.operation_id,kind:'reveal',challenge:'A'.repeat(43)};
  suite('Duplex',files.intent,'PrivateRequestSequence',[[versioned],[c],[c,reveal]],
    [[preview],[legacy],[reveal,c],[c,reveal,reveal],[c,{...reveal,challenge:'x'}]]);
  suite('Canonical',files.identity,'ResolvedCanonical',[canonical],
    changed(canonical,v=>v.body=c,v=>v.body.recipient={},v=>v.method='GET',v=>delete v.body.body_sha256));
  const {entry,entry_response,commit,result,results,catalog}=read(files.fixtures);
  suite('Entry',files.identity,'ResolvedEntry',[entry],changed(entry,v=>delete v.attempt_id,v=>delete v.gateway_session_envelope));
  suite('EntryResponse','identity/http/shared/v4/identity-sales-entry-authority-v4.schema.json','EntryResponse',[entry_response],
    changed(entry_response,v=>v.authorization.authorized=false,v=>delete v.delegation.delegation_id));
  suite('Commit',files.identity,'Commit',[commit],changed(commit,v=>delete v.issuer_decision_ref,v=>delete v.allocation_sha256));
  suite('Result',files.identity,'Result',[result],changed(result,v=>delete v.branch_time_zone,
    v=>v.discount_authority.granted=false,v=>v.authorization.authorized=false));
  const frame={...commit,kind:'commit'};
  suite('Continuation',files.identity,'RequestFrame',[frame,reveal],
    changed(frame,v=>delete v.attempt_id,v=>delete v.recipient_decision_ref,v=>v.kind='reveal'));
  const event = read(files.sample), sale = event.payload;
  for(const [i,file] of [files.tax,files.party].entries()) {
    const request=captures[i],response=results[i];
    suite('Capture'+i,file,'Request',[request],[captures[1-i],{...request,delegation_jwt:'forbidden'}]);
    suite('Result'+i,file,'Response',[response],
      changed(response,v=>v.decision.valid_for_ms=0,v=>v.decision.valid_for_ms=2001,
        v=>v.decision.authorized=false,v=>v.decision.proof=captures[1-i].proof));
  }
  const extension = structuredClone(event);
  extension.payload.extensions={source_note:'synthetic'};
  const bad = changed(event,v=>v.schema_version=2,v=>v.event_type='sales.sale.completed.v5',
    v=>v.payload.calculation_policy_version='unknown',v=>v.payload.fiscal_context.fiscal_status='issued',
    v=>v.payload.fiscal_context.context_status='pending_profile',v=>v.payload.fiscal_context.tax_snapshot_schema_version=1,
    v=>delete v.payload.fiscal_context.issuer.capture.result.registrations,
    v=>delete v.payload.fiscal_context.recipient.recipient.document,
    v=>v.payload.fiscal_context.recipient.recipient.legal_name='',
    v=>v.payload.lines[0].catalog.cost='1.00',v=>v.payload.payment.applied=1,
    v=>v.payload.fiscal_context.issuer.capture.result.fiscal_address.street='á'.repeat(181));
  const wide=wideIssuer();
  bad.push(...changed(event,v=>delete v.payload.pricing_bundle_version,v=>v.payload.pricing_bundle_version='unknown'));
  suite('Producer',files.event,null,[event,wide,...variants()],[extension,...bad]);
  suite('Reader',files.consumer,null,[event,extension,...variants()],[...bad,
    ...changed(extension,v=>v.payload.extensions.source_note=0,v=>v.payload.extensions.extra=true)]);
  const older = read('sales/fixtures/completion/v2/pending.json');
  const minimal = commercial(sale);
  suite('Commercial',files.read,'Sale',[minimal,commercial(older.payload)],
    [sale,older.payload,...changed(minimal,v=>v.fiscal_context=sale.fiscal_context,v=>v.approval_ref='forbidden',
      v=>v.lines[0].catalog.cost='1.00',v=>v.session_ref='forbidden')]);
  const ops=operations();
  const [,stock,payment,paid,closed,rejected,attention,pending,,compensated,failed]=ops;
  suite('Operation',files.read,'Operation',ops,[
    ...changed(paid,v=>v.payment=null,v=>v.sale=minimal,v=>v.payment.movement_id=null,
      v=>v.compensation_step='succeeded',v=>v.stock_step='compensated'),
    ...changed(compensated,v=>v.compensation=null,v=>v.stock=null,v=>v.compensation_step='not_requested',
      v=>v.compensation.status='pending',v=>v.payment_step='succeeded',v=>v.compensation.original_operation_id=null),
    {...paid,compensation:compensated.compensation,compensation_step:'succeeded',stock_step:'compensated'},
    {...pending,compensation:{...pending.compensation,movements:compensated.compensation.movements}},
    {...failed,status:'rejected'},{...payment,status:'rejected'},{...rejected,payment:paid.payment},
    {...stock,stock:minimal.stock},{...attention,sale:minimal},{...closed,sale},{...paid,issuer:sale.fiscal_context.issuer}]);
  const history = read('identity/fixtures/sales-authority/v1/human.json')
    .find(row=>row.request.operation_id==='createSalesHistoryReadSession').request;
  const families = [2,3,4].map(v=>'sales.sale.completed.v'+v);
  const next = {...history,body:{...history.body,families}};
  suite('History',files.read,'HistoryRequest',[history.body,next.body],
    changed(next.body,v=>v.families=['sales.sale.completed.v5'],v=>v.families=families.slice(0,1).concat(families[0])));
  suite('HistoryAuthority',files.identity,'HistoryCanonical',[next],[history]);
  const offer = read('catalog/fixtures/sale-offers/v2/barcode.json');
  offer.offer.conditions = review.lines[0].conditions;
  suite('Offer',files.offer,null,[offer],changed(offer,v=>v.offer.conditions.cost='1.00',v=>delete v.offer.conditions));
  suite('Catalog',files.cat,'Capture',[catalog],changed(catalog,v=>v.consistent_group=false,v=>delete v.pricing_bundle_version,
    v=>delete v.conditions[0].manual.maximum_ars,v=>v.conditions[0].manual.floor_ars='0.00'));
  return {definitions,tests,properties};
}
