import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
import {parse} from 'yaml';
import {pointer} from '../../scripts/sales/schema-v2.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';
import {projectValidationTooling,reviewedValidationRevision,validateValidationTooling} from '../../tools/architecture/validation-history.mjs';
import {beforeResolved,resolvedScope} from '../../tools/architecture/resolved-sale-history.mjs';
import {files,read,roots,base,registryFile,domains,intentions,sourceGraph,sourceMetadata,surfaces,declaration}
  from '../../scripts/sales/resolved-source-v1.mjs';
import {commercial,corpus,variants,wideIssuer,operations} from '../../scripts/sales/resolved-vectors-v1.mjs';
import {decimal,add,mul,divide,fixed,cents,amount,line,largestRemainder,equal} from '../../scripts/sales/decimal-v2.mjs';
import {validateResolved,signedDecimal} from '../../scripts/sales/fiscal-v2.mjs';
import {finalizationStreamDeliveryCases} from '../../scripts/sales/finalization-stream-v1.mjs';

const prior = createGitReader()(process.cwd(),base);
const raw = worktreeReader(process.cwd());
const live = path => beforeDiscount(path,raw(path));
const sourceA = createGitReader()(process.cwd(),'5fc642acc40d10ce4284065e4f66337776c7a71b');
const json = path => JSON.parse(sourceA(path));
const workflow = '.github/workflows/ci.yml';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const ordered = value => Array.isArray(value) ? value.map(ordered) :
  value && typeof value==='object' ? Object.fromEntries(Object.keys(value).sort()
    .map(k=>[k,ordered(value[k])])) : value;
const hash = value => digest(JSON.stringify(ordered(value)));
const sample = () => read(files.sample);
const vectors = () => read(files.fixtures);
const policy = read(files.policy);
const snapshot = event => event.payload.fiscal_context;
const onePost = path => Object.values(read(path).paths)[0].post;

test('exact planned sources, selected operations, closure and byte preservation',()=>{
  const original = JSON.parse(prior(registryFile));
  const metadata = sourceMetadata(original);
  const current = json(registryFile);
  assert.equal(intentions().length,25);
  assert.equal(surfaces.length,11);
  for(const [path,doc] of metadata) assert.deepEqual(json(path),doc,path);
  const protectedPaths = new Set([...original.contracts,...original.preservedFiles].map(row=>row.path));
  for(const descriptor of original.contracts.filter(row=>row.path.endsWith('sale-offers-v2.yaml') ||
    row.path.endsWith('sale-offers-internal-v2.yaml'))) {
    const selection={version:descriptor.version,operations:[],pointers:['']};
    for(const {path} of resolveSelection(prior,descriptor,selection,original).files)protectedPaths.add(path);
  }
  for(const row of intentions()) {
    assert(!protectedPaths.has(row.path));
    const graph = sourceGraph(row,current);
    assert(graph.files.some(f=>f.path===row.path));
    for(const {path} of graph.files) assert(roots.includes(path)||protectedPaths.has(path),path);
  }
  assert.equal(original.requiredConsumers.length,10);
  for(const owner of original.requiredConsumers)protectedPaths.add('registry/consumers/'+owner+'.json');
  for(const path of [...protectedPaths,'registry/consumers/index.json','package.json','pnpm-lock.yaml'])
    assert(live(path).equals(prior(path)),path);
  assert(!roots.includes(declaration));
});

test('historical projections cover only exact inputs and reject omissions, drift and stale co-inputs',()=>{
  const registry = live(registryFile);
  const verified = resolvedScope(registry,live);
  const metadata = [registryFile,workflow,'tools/architecture/layout.mjs','sales/README.md',...domains.map(d=>d+'/index.json')];
  assert.deepEqual(verified.paths,[...metadata,...roots,declaration]);
  for(const path of verified.paths) {
    const changed = Buffer.concat([live(path),Buffer.from(' ')]);
    assert.strictEqual(beforeResolved(path,changed),changed);
    if(path===registryFile) assert.deepEqual(resolvedScope(changed,live).paths,[]);
    else for(const drift of [changed,undefined]) {
      const pending = new Set(['unrelated']);
      const reader = file=>file===path?drift:live(file);
      const expected = error=>error.message==='TAX_PROFILE_SOURCE_DRIFT:RESOLVED:'+path;
      assert.throws(()=>resolvedScope(registry,reader),expected);
      assert.throws(()=>taxProfileScope(pending,registry,reader),expected);
      assert.deepEqual([...pending],['unrelated']);
    }
  }
  for(const path of metadata)
    assert(verified.read(path).equals(prior(path)));
});

test('optimized Identity matrices project only their exact reviewed bytes',()=>{
  const historic=createGitReader()(process.cwd(),reviewedValidationRevision);
  validateValidationTooling(live);
  for(const file of ['test/identity/inventory-authority-consumer-v1.test.mjs',
    'test/identity/inventory-authority-v1-1-admission.test.mjs']) {
    const bytes=live(file),altered=Buffer.concat([bytes,Buffer.from(' ')]);
    assert(!bytes.equals(historic(file)));
    assert(projectValidationTooling(file,bytes).equals(historic(file)));
    assert.strictEqual(projectValidationTooling(file,altered),altered);
    assert.throws(()=>validateValidationTooling(path=>path===file?altered:live(path)),
      {message:'VALIDATION_TOOLING_DRIFT:'+file});
    assert.throws(()=>validateValidationTooling(path=>{
      if(path===file)throw new Error('missing:'+file);
      return live(path);
    }),{message:'missing:'+file});
  }
});

function parameter(path,value) {
  if(!value.$ref)return value;
  const [relative,fragment]=value.$ref.split('#');
  const target=posix.join(posix.dirname(path),relative);
  return parameter(target,pointer(read(target),fragment));
}
test('commercial browser GET permits omitted Origin only under current authority',()=>{
  const browser='sales/http/public/v3/sales-browser-reads-v3.yaml';
  const allowed='https://pos.example';
  for(const [route,methods] of Object.entries(read(browser).paths)) {
    const get=read(files.history).paths[route].get;
    const params=get.parameters.map(value=>parameter(files.history,value));
    assert.deepEqual(params,methods.get.parameters);
    const origin=params.find(p=>p.name==='Origin');
    assert.equal(origin.required,false);
    assert.match(origin.description,/reject foreign, null, empty, malformed or duplicate/);
    const authorize=(values,current)=>current && ((!origin.required && !values.length) ||
      (values.length===1 && values[0]===allowed));
    assert(authorize([],true) && authorize([allowed],true));
    assert(!authorize([],false) && !authorize([allowed],false));
    for(const value of [['https://other.example'],['null'],[''],[':bad'],[allowed,allowed],[allowed+', '+allowed]])
      assert(!authorize(value,true));
  }
  for(const path of [files.public,files.history])for(const {post} of Object.values(read(path).paths))if(post) {
    const params=post.parameters.map(value=>parameter(path,value));
    for(const name of ['Origin','X-CSRF-Token'])assert(params.some(p=>p.name===name && p.required));
  }
});

test('GET paths remain reads and explicit resume/history require independent authority',()=>{
  for(const [path,source] of [[files.history,'sales/http/public/v3/pos-sales-v3.yaml'],
    [files.internal,'sales/http/private/v3/pos-sales-internal-v3.yaml']]) {
    const recovery=read(path),previous=read(source);
    assert.deepEqual(Object.keys(recovery.paths),Object.keys(previous.paths).slice(1));
    for(const [route,methods] of Object.entries(recovery.paths)) {
      const [method,op]=Object.entries(methods)[0];
      const prior=path===files.history && read('sales/http/public/v3/sales-browser-reads-v3.yaml').paths[route]
        ? 'sales/http/public/v3/sales-browser-reads-v3.yaml' : source;
      const old=read(prior).paths[route][method];
      assert.deepEqual(op.parameters.map(x=>parameter(path,x)),old.parameters.map(x=>parameter(prior,x)));
      assert.deepEqual(Object.keys(methods),Object.keys(previous.paths[route]));
      assert.equal(op.operationId,old.operationId);
      assert.equal(op['x-permission'],old['x-permission']);
      if(method==='get') assert(!op.requestBody && !op.responses[202]);
      if(route.includes('history'))assert.equal(op['x-permission'],'sales.history.read');
      else if(method==='post')assert.equal(op['x-permission'],'sales.process.resume');
      else {
        assert.equal(op['x-permission'],'sales.read');
        assert.match(op.responses[200].content['application/json'].schema.$ref,/sales-recovery-v6\.schema\.json#\/\$defs\/(?:Sale|Operation)$/);
      }
    }
  }
  for(const path of [files.private,files.public]) {
    const op=onePost(path);
    assert.equal(op['x-permission'],'sales.finalize');
    const r=op.responses[202];
    for(const header of ['Idempotency-Replayed','Location','Cache-Control'])assert(r.headers[header]);
    assert(r.content['application/json-seq'] && r.content['application/json']);
    assert(!op.responses[200]);
  }
  const rows=finalizationStreamDeliveryCases();
  assert(rows.some(row=>!row.valid && row.validReceipt));
  for(const row of rows)assert.equal(row.delivered,row.valid,row.label);
  assert.deepEqual(policy.id04,['catalog-pricing','inventory','finance']);
  const catalog=read('common/errors/v13/error-catalog-v13.json').errors;
  for(const code of Object.values(policy.errors))assert(catalog.some(row=>row.code===code&&!row.deprecated),code);
});

test('new credentials are isolated, fresh and additive to internal-auth v12',()=>{
  const before=read('identity/http/private/v12/identity-internal-auth-v12.yaml'),now=read(files.auth);
  const issue=Object.values(now.paths)[0].post;
  const profiles=issue['x-resolved-sale-workloads'];
  assert.equal(issue['x-resolved-sale-security'].reuse,false);
  assert.equal(new Set(profiles.map(p=>p.clientId)).size,4);
  const ops=[...Object.values(read(files.authority).paths),...Object.values(read(files.issuer).paths),
    ...Object.values(read(files.recipient).paths)].map(route=>route.post);
  for(const {clientId,caller,audience,operationId,claims} of profiles) {
    const properties=read(files.identity).$defs[claims.$ref.split('/').at(-1)].properties;
    const op=ops.find(row=>row.operationId===operationId);
    assert.deepEqual([op['x-workload-profile'],op['x-caller'],op['x-audience']],[clientId,caller,audience]);
    assert.deepEqual([properties.caller.const,properties.aud.const,properties.purpose.const],[caller,audience,operationId]);
    assert(!JSON.stringify(before).includes('"'+clientId+'"'));
  }
  delete issue['x-resolved-sale-workloads'];
  delete issue['x-resolved-sale-security'];
  issue.description=Object.values(before.paths)[0].post.description;
  now.info=before.info;
  assert.deepEqual(now,before);
});

// Contract examples only. The binding and approval stand in for independent,
// restricted Identity records. They are not bearer credentials or SQL evidence.
function transcript() {
  return {v:vectors(),sale:sample().payload,elapsed:[900,600,500,100],revoked:false,approvalUsed:false};
}
function selectionHash(organization_id,{sale,reference}) {
  return hash({canonicalization_version:'parties-request-v1',organization_id,operation:'selectCustomer',
    method:'POST',path:'/api/v1/business-partners/selection',query:{organization_id},body:{reference,sale},
    idempotency_key:null,original_request_sha256:null});
}
function pricing(sale) {
  return {lines:sale.lines.map(l=>l.catalog),conditions:sale.lines.map(l=>({
    line_id:l.line_id,manual:l.discount_rule,document_eligible:l.document_eligible})),document:sale.document_rule};
}
function accepted(t,replay=false) {
  const {v,sale}=t,{confirmation:c,canonical,review,captures,entry,entry_response,commit,result,catalog,binding}=v;
  const p=c.proposal,{operation_id,sale_id,context,selection}=p;
  const {organization_id,branch_id,pos_id,device_ref,...rest}=context;
  const {authorization:initial,delegation}=entry_response;
  const {attempt_id,issuer_sha256,recipient_sha256,client_signal}=entry;
  const {delegation_id,delegation_jwt}=delegation;
  const request_hash=hash(canonical);
  const request={organization_id,operation_id:canonical.operation_id,request_hash,canonicalization_version:'sales-request-v1'};
  const lines=p.lines.map(({reference:{line_id,quantity},physical_presence_confirmed})=>({line_id,quantity,physical_presence_confirmed}));
  const approvals=[...new Set([...p.discounts.lines.map(row=>row.proposal.approval_ref),p.discounts.document?.approval_ref].filter(Boolean))];
  assert.equal(c.intent,'confirm');
  assert(c.confirmed && c.review_sha256===hash(review) && hash(p)===review.proposal_sha256);
  assert.deepEqual(canonical,{canonicalization_version:'sales-request-v1',operation_id:'finalizeOnlineSale',method:'POST',
    path:'/api/v1/sales/finalizations',query:{},idempotency_key:operation_id,body:{intent:c.intent,body_sha256:hash(c),
      operation_id,sale_id,context,expected_branch_time_zone_version:p.expected_branch_time_zone_version,
      lines,discounts_sha256:hash(p.discounts),approvals,has_discount:!!(p.discounts.lines.length || p.discounts.document)}});
  assert.deepEqual(entry.request,canonical);
  const subject=({account_ref,membership_ref,session_ref,device_ref,scope,versions})=>
    ({account_ref,membership_ref,session_ref,device_ref,scope,versions});
  assert.deepEqual(binding,{...subject(initial),attempt_id,delegation_id,request_hash,
    signal_sha256:digest(client_signal),issuer_sha256,recipient_sha256,context});
  const fresh=(record,index)=>{
    assert(record.authorized && t.elapsed[index]>=0 && t.elapsed[index]<record.valid_for_ms &&
      record.valid_for_ms<=policy.limits.decision_ms && !t.revoked,'AUTHORITY');
  };
  function authorized(auth,index) {
    fresh(auth,index);
    assert.deepEqual(subject(auth),subject(initial));
    assert.equal(auth.permission,'sales.finalize');
    assert.equal(auth.device_ref,device_ref);
    for(const [k,value] of Object.entries(request)) assert.equal(auth[k],value,k);
    assert.equal(auth.scope.organization_id,organization_id);
    assert(auth.scope.branch_ids.includes(branch_id) && auth.scope.pos_ids.includes(pos_id));
    assert.deepEqual(auth.stock_difference,{permission:'inventory.sell_with_stock_difference',granted:false,
      organization_id,operation_id,request_hash,lines});
  }
  authorized(initial,0);
  for(const [k,value] of Object.entries(request))assert.equal(delegation[k],value,k);
  assert(Date.parse(delegation.expires_at)-Date.parse(delegation.issued_at)>t.elapsed[0]);
  if(replay) {
    assert.equal(t.receipt.key,operation_id);
    assert.equal(t.receipt.hash,request_hash,'sales_idempotency_key_reused');
    return 'receipt';
  }
  assert.deepEqual([sale.organization_id,sale.operation_id,sale.sale_id,sale.context,sale.occurred_at,
    sale.operating_date,sale.branch_time_zone_version,sale.calculation_policy_version],
  [organization_id,operation_id,sale_id,{organization_id,branch_id,pos_id,...rest},p.occurred_at,
    p.operating_date,p.expected_branch_time_zone_version,p.calculation_policy_version]);
  assert.deepEqual(result.branch_time_zone,{organization_id,branch_id,version:sale.branch_time_zone_version,
    time_zone:sale.operating_date.time_zone});
  const fiscal=sale.fiscal_context;
  assert.deepEqual([fiscal.requested_fiscal_date,fiscal.requested_document_profile],[p.requested_fiscal_date,p.requested_document_profile]);
  const {business_date,time_zone}=p.operating_date;
  const issuer=fiscal.issuer.capture,profile=issuer.result;
  assert.deepEqual([profile.profile_id,profile.version,profile.revision_id],
    [selection.sale.profile_id,selection.sale.profile_version,p.issuer_revision_id]);
  assert.deepEqual(captures[0].input,{query:{operation_id,branch_id,business_date,first_received_at:sale.received_at,
    day_policy:p.operating_date.date_policy_version,expected_time_zone_version:String(sale.branch_time_zone_version),
    purpose:'issuer_snapshot'},profile_id:profile.profile_id,profile_version:profile.version,revision_id:profile.revision_id,time_zone});
  assert.deepEqual(issuer.branch,{branch_id,iana_zone:time_zone,time_zone_version:String(sale.branch_time_zone_version)});
  for(const key of ['operation_id','business_date','first_received_at','day_policy','purpose'])
    assert.equal(issuer[key],captures[0].input.query[key]);
  assert.equal(issuer.organization_id,organization_id);
  assert.deepEqual(captures[1].input,{selection,issuer_revision_id:profile.revision_id,business_date});
  assert.equal(selection.selection_sha256,selectionHash(organization_id,selection));
  assert.deepEqual([selection.sale.operation_id,selection.sale.sale_id,selection.sale.branch_id,selection.sale.pos_id,
    selection.sale.total_ars],[operation_id,sale_id,branch_id,pos_id,sale.totals.commercial_total]);
  assert.equal(new Set(v.results.map(r=>r.decision.decision_ref)).size,2);
  for(const [i,key] of ['issuer','recipient'].entries()) {
    const {input,proof}=captures[i],{decision,snapshot}=v.results[i];
    fresh(decision,i+1);
    const purpose=i?'captureResolvedSaleRecipient':'captureResolvedSaleIssuer';
    assert.deepEqual(proof,{purpose,attempt_id,delegation_id,organization_id,branch_id,pos_id,operation_id,sale_id,
      request_hash,owner_sha256:hash(input)});
    assert.equal(entry[key+'_sha256'],proof.owner_sha256);
    assert.deepEqual(decision.proof,proof);
    assert.equal(decision.decision_ref,commit[key+'_decision_ref']);
    assert.equal(result[key+'_decision_ref'],decision.decision_ref);
    assert.deepEqual(fiscal[key],snapshot,key);
  }
  verified(fiscal.issuer,v.results[0].snapshot.capture.result);
  assert(eligible(fiscal.recipient,v.results[1].snapshot,selection));
  assert.equal(sale.pricing_bundle_version,hash(pricing(sale)));
  assert.deepEqual(catalog,{...pricing(sale),capture_id:sale.capture_id,organization_id,operation_id,
    preparation_id:attempt_id,request_hash,captured_at:sale.captured_at,consistent_group:true,
    pricing_bundle_version:sale.pricing_bundle_version});
  const allocation=hash({pricing_bundle_version:sale.pricing_bundle_version,lines:sale.lines,
    document_rule:sale.document_rule,document_discount:sale.document_discount});
  assert.equal(allocation,v.allocation_sha256);
  assert.deepEqual(commit,{request:canonical,client_signal,attempt_id,issuer_sha256,recipient_sha256,
    delegation_jwt,allocation_sha256:allocation,issuer_decision_ref:v.results[0].decision.decision_ref,
    recipient_decision_ref:v.results[1].decision.decision_ref});
  assert.equal(result.attempt_id,attempt_id);
  authorized(result.authorization,3);
  assert.notEqual(initial.decision_ref,result.authorization.decision_ref);
  const grant=result.discount_authority;
  assert.equal(!!grant,canonical.body.has_discount);
  assert(grant.granted && !t.approvalUsed && cents(sale.totals.discount)<=cents(grant.maximum_ars));
  assert.equal(grant.allocation_sha256,allocation);
  assert.deepEqual(grant.approvals,approvals);
  assert.deepEqual(v.approval,{...binding,authorization_ref:grant.authorization_ref,allocation_sha256:allocation,
    approval_ref:approvals[0],amount:sale.totals.discount});
  const {gross,discount,commercial_total}=sale.totals;
  assert.equal(p.observed_total,commercial_total);
  const {change,...cash}=sale.payment;
  for(const [key,value] of Object.entries(p.payment))assert.equal(cash[key],value,key);
  assert.equal(cash.applied,commercial_total);
  assert.equal(cents(cash.received)-cents(change),cents(commercial_total));
  const reviewed=sale.lines.map((l,index)=>{
    const {reference,physical_presence_confirmed}=p.lines[index],rule=l.discount_rule;
    const {line_id,quantity,barcode}=reference;
    assert.equal(l.line_id,line_id);
    assert.equal(l.quantity,quantity);
    assert.equal(l.physical_presence_confirmed,physical_presence_confirmed);
    for(const key of ['line_id','presentation_id','product_version','presentation_version','price_id',
      'price_version','price_list_id','price_list_version']) assert.equal(l.catalog[key],reference[key],key);
    assert.deepEqual([l.catalog.barcode,l.catalog.unit_price,l.catalog.classification.code,l.catalog.classification.version],
      [barcode,reference.observed_unit_price,reference.classification_code,reference.classification_version]);
    const proposed=p.discounts.lines.find(row=>row.line_id===line_id).proposal;
    assert.deepEqual(l.line_discount.value,proposed.value);
    assert.equal(l.line_discount.reason_code,proposed.reason_code);
    assert(rule.eligible && rule.reason_codes.includes(proposed.reason_code));
    assert(Date.parse(rule.valid_from)<=Date.parse(sale.captured_at) &&
      (!rule.valid_to||Date.parse(sale.captured_at)<Date.parse(rule.valid_to)));
    assert(cents(l.commercial_total)>=cents(rule.floor_ars) && cents(l.discount_amount)<=cents(rule.maximum_ars));
    assert(!rule.approval_required || l.line_discount.approved && grant.approvals.includes(proposed.approval_ref));
    return {line_id,reference,gross_amount:l.gross_amount,line_discount:l.line_discount.amount,
      document_discount:l.document_allocation?.assigned??'0.00',commercial_total:l.commercial_total,
      conditions:{manual:{rule_id:rule.rule_id,version:rule.version,approval_required:rule.approval_required},
        document:sale.document_rule,document_eligible:l.document_eligible}};
  });
  assert.deepEqual(review,{operation_id,sale_id,organization_id,proposal_sha256:hash(p),
    calculation_policy_version:sale.calculation_policy_version,lines:reviewed,gross,discount,commercial_total,
    currency:sale.currency,tax_included:sale.tax_included,review_required:true});
  return 'new';
}

test('confirmation binds current review, exact request, independent captures and fresh commit',()=>{
  assert.equal(accepted(transcript()),'new');
  const foreign='019a1ad0-0000-7000-8000-000000000777',other=hash({operation_id:foreign});
  const reject=change=>{const t=transcript();change(t.v,t.sale,t);assert.throws(()=>accepted(t),assert.AssertionError);};
  for(const k of ['account_ref','membership_ref','session_ref','device_ref']) {
    reject(v=>v.result.authorization[k]=foreign);
    reject(v=>v.approval[k]=foreign);
  }
  for(const key of ['branch_id','organization_id','pos_id','cash_shift_id','warehouse_id','location_id','cash_register_id'])
    reject(v=>v.approval.context[key]=foreign);
  for(const key of ['attempt_id','delegation_id','branch_id','organization_id','pos_id','operation_id','sale_id','request_hash','owner_sha256'])
    for(const i of [0,1])reject(v=>v.results[i].decision.proof[key]=key.endsWith('hash')||key.endsWith('sha256')?other:foreign);
  for(const i of [0,1,2,3]){
    const decision=v=>[v.entry_response.authorization,v.results[0].decision,v.results[1].decision,v.result.authorization][i];
    reject(v=>decision(v).authorized=false);
    reject((v,s,t)=>t.elapsed[i]=decision(v).valid_for_ms);
    reject(v=>decision(v).valid_for_ms=2001);
    reject(v=>decision(v).valid_for_ms=99);
  }
  for(const change of [
    (v,s,t)=>t.revoked=true,(v,s,t)=>t.approvalUsed=true,
    v=>v.confirmation.intent='preview',v=>v.confirmation.confirmed=false,
    v=>v.entry_response.authorization.scope.pos_ids=[foreign],v=>v.result.authorization.versions.session='2',
    v=>v.entry_response.delegation.expires_at=v.entry_response.delegation.issued_at,
    v=>v.commit.client_signal='v1.'+'B'.repeat(43),v=>v.commit.delegation_jwt='other.synthetic.example',
    v=>v.entry.request.body.body_sha256=other,v=>v.commit.request.idempotency_key=foreign,
    v=>v.commit.request.body.discounts_sha256=other,v=>v.commit.attempt_id=foreign,
    v=>v.commit.issuer_decision_ref=v.commit.recipient_decision_ref,v=>v.result.recipient_decision_ref=foreign,
    v=>v.entry.issuer_sha256=other,v=>v.commit.recipient_sha256=other,v=>v.commit.allocation_sha256=other,
    v=>v.result.discount_authority=null,v=>v.result.discount_authority.granted=false,
    v=>v.result.discount_authority.maximum_ars='3.99',v=>v.result.discount_authority.approvals=[foreign],
    v=>v.result.discount_authority.allocation_sha256=other,v=>v.approval.amount='4.01',
    v=>v.approval.request_hash=other,v=>v.approval.versions.approval='2',v=>v.approval.authorization_ref=foreign,
    v=>v.approval.approval_ref=foreign,v=>v.captures[1].proof=v.captures[0].proof,
    v=>v.captures[1].input.selection.sale.total_ars='1.00',
    v=>v.captures[0].input.query.first_received_at='2026-12-17T00:00:00Z',
    v=>v.results[1].snapshot.recipient.revision_id=foreign,v=>v.results[0].snapshot.capture.result.profile_id=foreign,
    v=>v.results[1].decision.proof.purpose='captureResolvedSaleIssuer',v=>v.result.branch_time_zone.version++,
    v=>v.catalog.pricing_bundle_version=other,v=>v.catalog.preparation_id=foreign,
    (v,s)=>s.operation_id=foreign,(v,s)=>s.fiscal_context.issuer.capture.result.revision_id=foreign,
    (v,s)=>s.fiscal_context.recipient.sale.total_ars='122.00',(v,s)=>s.fiscal_context.recipient.recipient.document.number='00000002',
    (v,s)=>s.pricing_bundle_version=other,(v,s)=>s.lines[0].catalog.unit_price='12.00',
    (v,s)=>s.lines[0].catalog.classification.version++,(v,s)=>s.lines[0].discount_rule.eligible=false,
    (v,s)=>delete s.lines[0].discount_rule.maximum_ars,(v,s)=>s.branch_time_zone_version++,
  ])reject(change);
  // Even internally consistent replacement proposals cannot reuse the first confirmation.
  for(const change of [p=>p.observed_total='122.00',p=>p.lines[0].reference.price_version++,
    p=>p.lines[0].reference.classification_version++,p=>p.issuer_revision_id=foreign,
    p=>p.selection.reference.version++,p=>p.expected_branch_time_zone_version++,
    p=>p.discounts.lines[0].proposal.value.amount_ars='3.00'])reject(v=>{
    change(v.confirmation.proposal);
    v.review.proposal_sha256=hash(v.confirmation.proposal);
    v.confirmation.review_sha256=hash(v.review);
    v.canonical.body.body_sha256=hash(v.confirmation);
  });
  const retry=transcript();
  retry.receipt={key:retry.sale.operation_id,hash:hash(retry.v.canonical)};
  retry.v.results=null;
  assert.equal(accepted(retry,true),'receipt');
  retry.receipt.hash=other;
  assert.throws(()=>accepted(retry,true),/sales_idempotency_key_reused/);
  retry.v.entry_response.authorization.authorized=false;
  assert.throws(()=>accepted(retry,true),/AUTHORITY/);
});

test('ARS controls close exact fractions, included taxes, independent bases, assigned cents and residues',()=>{
  const sale=sample().payload,l=sale.lines[0],catalog=l.catalog;
  const calculated=line(catalog.unit_price,l.quantity,catalog.conversion_factor,
    {minimum:catalog.minimum_quantity,increment:catalog.quantity_increment});
  assert.equal(calculated.base_quantity,l.base_quantity);
  assert.equal(calculated.commercial_total,l.gross_amount);
  assert.equal(amount(cents(l.gross_amount)-cents(l.discount_amount)),l.commercial_total);
  assert.equal(sale.payment.applied,sale.totals.commercial_total);
  assert.equal(cents(sale.payment.received)-cents(sale.payment.change),cents(sale.payment.applied));
  for(const args of [['1.001','1','1'],['1.00','1.0001','1'],['1.00','1','1.0000001'],['0','1','1']])
    assert.throws(()=>line(...args));
  for(const v of vectors().distribution) {
    const percent=(base,rate)=>fixed(divide(mul(decimal(base),decimal(rate,6)),decimal('100')));
    const weights=v.gross.map((gross,i)=>amount(cents(gross)-cents(percent(gross,v.line_percentage[i]))));
    assert.deepEqual(weights,v.weights);
    const subtotal=amount(weights.reduce((n,w)=>n+cents(w),0n));
    const target=v.document.amount_ars??percent(subtotal,v.document.percentage);
    const rows=weights.map((weight,i)=>({weight,line_id:v.line_ids[i]}));
    for(const order of [rows,[...rows].reverse()]) {
      const assigned=largestRemainder(target,order);
      for(const [i,id] of v.line_ids.entries()) {
        const share=assigned.find(row=>row.line_id===id).amount;
        const theory=fixed(divide(mul(decimal(target),decimal(weights[i])),decimal(subtotal)),34);
        assert(equal(decimal(theory),decimal(v.theoretical[i])));
        assert.equal(share,v.assigned[i]);
        assert(equal(add(decimal(theory),signedDecimal(v.residues[i])),decimal(share)));
      }
      assert.equal(amount(cents(subtotal)-assigned.reduce((n,r)=>n+cents(r.amount),0n)),v.total);
    }
  }
  for(const {fixture,expected} of vectors().tax_cases) {
    const sale=read(posix.join(posix.dirname(files.fixtures),fixture)).payload;
    validateResolved(sale);
    assert.deepEqual(sale.fiscal_context.totals,expected);
  }
  // Reuse the accounting oracle only. The original owner snapshots remain intact.
  const f=sale.fiscal_context;
  f.profile={valid_from:f.issuer.valid_from_utc,valid_to:f.issuer.valid_to_utc,captured_at:f.issuer.capture.captured_at};
  validateResolved(sale);
  f.rules[0].version='2';
  assert.throws(()=>validateResolved(sale),/UNSUPPORTED_RULE/);
  f.rules[0].version='1';
  f.lines[0].components[0].allocated_residue='0.01';
  assert.throws(()=>validateResolved(sale),/TAX_RESIDUE/);
});

function eligible(snapshot,owner,selection) {
  const {recipient:r,sale:s}=snapshot;
  if(!r || !owner || hash(snapshot)!==hash(owner) || s.rule_version!=='AR-F2-01-v1' ||
    s.other_identification_required || r.vat_condition!=='CF' || snapshot.reference.role!=='CUSTOMER' ||
    hash(s)!==hash(selection.sale) || hash(snapshot.reference)!==hash(selection.reference))return false;
  const total=cents(s.total_ars),high=total>=1000000000n;
  const requirement=s.deduction?'cuit_required':high?'identification_required':'anonymous_allowed';
  if(total<=0n || selection.requirement!==requirement)return false;
  if(r.case==='CF0')return r.party_type==='ANONYMOUS_FINAL_CONSUMER' && !high && !s.deduction &&
    r.reason==='identification_not_required' && !r.document;
  if(!r.document || !r.provenance || r.party_type==='ANONYMOUS_FINAL_CONSUMER')return false;
  if(r.case==='CFG')return !high && s.deduction && r.document.kind==='CUIT' && r.reason==='deduction';
  return r.case==='CFI' && !s.deduction && r.document.kind!=='CUIT' && r.reason===(high?'threshold':'voluntary');
}

test('final total governs CF0, CFI and CFG, preserving each optional field independently',()=>{
  const examples=read('business-partners/fixtures/parties/v1/cases.json').CaptureResult;
  const example=vectors().results[1].snapshot;
  const selection=(record,requirement)=>({sale:structuredClone(record.sale),reference:structuredClone(record.reference),requirement});
  for(const [total,below] of vectors().threshold)
    for(const index of [10,0,6])for(const deduction of [false,true])for(const other of [false,true]) {
      const {reference,recipient}=structuredClone(examples[index].data);
      if(index===0)recipient.reason=below?'voluntary':'threshold';
      const owner={...example,reference,recipient,sale:{...example.sale,total_ars:total,deduction,other_identification_required:other}};
      const record=structuredClone(owner);
      const permitted=!other && (index===10?below&&!deduction:index===0?!deduction:below&&deduction);
      const expected=deduction?'cuit_required':below?'anonymous_allowed':'identification_required';
      for(const requirement of ['anonymous_allowed','identification_required','cuit_required'])
        assert.equal(eligible(record,owner,selection(owner,requirement)),permitted && requirement===expected);
    }
  for(const [i,event] of variants().entries()) {
    const {recipient,reference}=structuredClone(examples[i<4?0:6].data);
    delete recipient.legal_name;
    delete recipient.commercial_address;
    if(i<4)recipient.reason='voluntary';
    if(i&1)recipient.legal_name='Cliente de prueba';
    if(i&2)recipient.commercial_address=examples.find(row=>row.valid&&row.data.recipient.commercial_address).data.recipient.commercial_address;
    const owner={...example,recipient,reference,sale:{...example.sale,deduction:i>=4}};
    const chosen=selection(owner,i<4?'anonymous_allowed':'cuit_required');
    const restored=snapshot(JSON.parse(JSON.stringify(event))).recipient;
    assert(eligible(restored,owner,chosen));
    assert.equal(recipient.document.kind,i<4?'DNI':'CUIT');
    assert(!eligible({...restored,recipient:examples[10].data.recipient},owner,chosen));
    for(const field of ['legal_name','commercial_address','document','revision_id','provenance']) {
      const altered=structuredClone(restored);
      if(field in altered.recipient)delete altered.recipient[field];
      else altered.recipient[field]='placeholder';
      assert(!eligible(altered,owner,chosen));
    }
    const projection=JSON.stringify(commercial(event.payload));
    for(const field of ['document','legal_name','commercial_address','recipient','issuer','authorization','cost','source_ref'])
      assert(!projection.includes('"'+field+'"'));
  }
});

function civil(instant,timeZone) {
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',
    hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  return fmt.format(new Date(instant));
}
function verified(snapshot,expected) {
  const {capture:c,valid_from_utc:start,valid_to_utc:end}=snapshot;
  const {result:r,branch:b}=c;
  assert.equal(hash(r),hash(expected));
  const codes=new Set(r.jurisdictions.map(row=>row.code));
  assert.equal(codes.size,r.jurisdictions.length,'DUPLICATE_CODE');
  const rows=[...r.jurisdictions,...r.activities,...r.registrations];
  assert.equal(new Set(rows.map(row=>row.source_ref)).size,rows.length,'DUPLICATE_REF');
  for(const row of rows)assert(row.valid_from<=c.business_date && (!row.valid_to||c.business_date<row.valid_to));
  for(const group of [r.activities,r.registrations]) {
    assert(group.every(row=>codes.has(row.jurisdiction_code)),'ORPHAN');
    for(const code of codes)assert(group.some(row=>row.jurisdiction_code===code),'MISSING');
  }

  assert.equal(b.time_zone_version,String(sample().payload.branch_time_zone_version));
  assert.equal(b.iana_zone,sample().payload.operating_date.time_zone);
  assert.equal(civil(c.first_received_at,b.iana_zone).slice(0,10),c.business_date);
  for(const [day,boundary] of [[r.valid_from,start],[r.valid_to,end]]) {
    if(day===null){assert.equal(boundary,null);continue;}
    assert.equal(civil(boundary,b.iana_zone),day+' 00:00:00');
    assert.equal(Date.parse(boundary)%1000,0);
    assert(civil(Date.parse(boundary)-1,b.iana_zone).slice(0,10)<day);
  }
  const t=Date.parse(c.first_received_at);
  assert(t>=Date.parse(start) && (end===null||t<Date.parse(end)));
}
test('civil half-open validity, exact zone and complete owner representations',()=>{
  const issuer=snapshot(sample()).issuer,r=issuer.capture.result;
  verified(issuer,r);
  assert.equal(civil('2026-12-16T02:59:59.999Z','Etc/GMT+3'),'2026-12-15 23:59:59');
  assert.equal(civil('2026-12-16T03:00:00.000Z','Etc/GMT+3'),'2026-12-16 00:00:00');
  assert.throws(()=>civil(issuer.capture.captured_at,'Etc/GMT+99'));
  for(const change of [v=>v.capture.branch.time_zone_version='4',v=>v.capture.branch.iana_zone='Etc/GMT-3',
    v=>v.valid_from_utc='2026-12-15T00:00:00Z',v=>v.capture.result.registrations.pop(),
    v=>delete v.capture.result.source_version,v=>delete v.capture.result.revision_id]) {
    const v=structuredClone(issuer);change(v);assert.throws(()=>verified(v,r));
  }
  r.valid_to='2026-12-17';issuer.valid_to_utc='2026-12-17T03:00:00Z';
  issuer.capture.first_received_at='2026-12-17T02:59:59.999Z';verified(issuer,r);
  issuer.capture.first_received_at=issuer.valid_to_utc;issuer.capture.business_date=r.valid_to;
  assert.throws(()=>verified(issuer,r));
  issuer.capture.first_received_at=issuer.valid_from_utc;issuer.capture.business_date=r.valid_from;
  verified(issuer,r);
  const wide=snapshot(wideIssuer()).issuer,actual=wide.capture.result;
  assert.equal(actual.jurisdictions.length,17);
  assert.equal(actual.fiscal_address.street.length,180);
  verified(wide,structuredClone(actual));
  for(const trim of [v=>v.jurisdictions.length=16,v=>v.fiscal_address.street=v.fiscal_address.street.slice(0,160)]) {
    const v=structuredClone(wide);trim(v.capture.result);assert.throws(()=>verified(v,actual));
  }
  for(const [mutate,reason] of [
    [x=>x.jurisdictions[16].source_ref=x.activities[0].source_ref,/DUPLICATE_REF/],
    [x=>x.jurisdictions[16].code=x.jurisdictions[0].code,/DUPLICATE_CODE/],
    [x=>x.registrations.pop(),/MISSING/],[x=>x.activities.pop(),/MISSING/],
    [x=>x.registrations[0].jurisdiction_code='UNKNOWN',/ORPHAN/],
    [x=>x.activities[0].jurisdiction_code='UNKNOWN',/ORPHAN/]
  ]) {
    const v=structuredClone(wide);mutate(v.capture.result);
    assert.throws(()=>verified(v,structuredClone(v.capture.result)),reason);
  }
});

function bounded(value,limit) {
  assert(Buffer.byteLength(value,'utf8')<=limit,'SIZE');
  return JSON.parse(value);
}
test('exact UTF-8 boundaries count the whole original message, body and escaped history page',()=>{
  const event=sample(),limits=policy.limits;
  assert.deepEqual([limits.message_bytes,limits.body_bytes,limits.page_bytes],[131072,1048576,1048576]);
  const original=JSON.stringify(event);
  const item={event_id:event.event_id,event_type:event.event_type,schema_version:1,history_sequence:'1',
    original_json:original,serialized_sha256:digest(original)};
  const page={read_session_id:event.correlation_id,organization_id:event.organization_id,
    items:[item],page:{limit:50,has_more:false,next_cursor:null},snapshot_high_watermark:'1',
    data_as_of:event.occurred_at,disposition_generation:'1',families:[{event_type:event.event_type,schema_version:1}],
    requested_range:{from_sequence:'1',to_sequence:'1'},available_range:{from_sequence:'1',to_sequence:'1'},
    missing_ranges:[],coverage:'complete_for_requested_range'};
  assert(Buffer.byteLength(original)>original.length);
  for(const [doc,limit] of [[event,limits.message_bytes],[vectors().confirmation,limits.body_bytes],[page,limits.page_bytes]]) {
    const text=JSON.stringify(doc);
    const exact=text+' '.repeat(limit-Buffer.byteLength(text));
    assert.deepEqual(bounded(exact,limit),doc);
    assert.throws(()=>bounded(exact+' ',limit),/SIZE/);
  }
  assert(Buffer.byteLength(JSON.stringify(page))>Buffer.byteLength(original));
});

const versions=[2,3,4].map(n=>'sales.sale.completed.v'+n);
function historySession(families,from,to,limit=50) {
  const e=sample();
  return {read_session_id:e.correlation_id,organization_id:e.organization_id,account_ref:'synthetic',
    request:{operation_id:e.causation_id,organization_id:e.organization_id,reason_code:'reconstruction',
      families,from_sequence:String(from),to_sequence:String(to),limit},
    created_at:'2026-12-16T16:01:00.000Z',expires_at:'2026-12-16T16:31:00.000Z',
    snapshot_high_watermark:String(to),disposition_generation:'1'};
}
function historyEvent(sequence,version=4) {
  const e=version===4?sample():read('sales/fixtures/completion/v2/pending.json');
  e.event_type='sales.sale.completed.v'+version;
  e.event_id=e.event_id.slice(0,-4)+String(sequence).padStart(4,'0');
  return e;
}
function historyItem(sequence,event=historyEvent(sequence)) {
  const original_json=JSON.stringify(event);
  return {history_sequence:String(sequence),event_id:event.event_id,event_type:event.event_type,
    schema_version:event.schema_version,original_json,serialized_sha256:digest(original_json)};
}
function historyPage(session,items,next_cursor=null) {
  const {request,read_session_id,organization_id,snapshot_high_watermark,created_at,disposition_generation}=session;
  return {read_session_id,organization_id,items,page:{limit:request.limit,has_more:next_cursor!==null,next_cursor},
    snapshot_high_watermark,data_as_of:created_at,disposition_generation,
    families:request.families.map(event_type=>({event_type,schema_version:1})),
    requested_range:{from_sequence:request.from_sequence,to_sequence:request.to_sequence??snapshot_high_watermark},
    available_range:{from_sequence:'1',to_sequence:snapshot_high_watermark},
    missing_ranges:[],coverage:'complete_for_requested_range'};
}
function decodeOriginal(bytes,checksum) {
  assert(bytes.length<=policy.limits.message_bytes,'SIZE');
  assert.equal(digest(bytes),checksum,'CHECKSUM');
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
function verifyOriginal(item,bytes,organization,families) {
    const e=decodeOriginal(bytes,item.serialized_sha256);
    assert.equal(e.event_id,item.event_id,'IDENTITY');
    assert.equal(e.event_type,item.event_type,'FAMILY');
    assert.equal(e.schema_version,item.schema_version,'VERSION');
    assert.equal(e.schema_version,1,'VERSION');
    assert(families.some(f=>f.event_type===e.event_type && f.schema_version===e.schema_version),'FAMILY');
    const sale=e.payload,f=snapshot(e);
    assert.equal(e.organization_id,organization,'TENANT');
    assert.equal(sale.organization_id,organization,'TENANT');
    assert.equal(sale.context.organization_id,organization,'TENANT');
    assert.equal(e.aggregate_id,sale.sale_id);
    assert.equal(e.aggregate_version,sale.sale_version);
    const resolved=e.event_type===versions[2];
    assert.equal(f.tax_snapshot_schema_version,resolved?2:1,'TAX_VERSION');
    assert.equal(sale.calculation_policy_version,resolved?'sales-resolved-ars-1':'sales-f1-ars-1','POLICY');
    assert.deepEqual([e.producer,e.aggregate_type,sale.commercial_status,sale.stock.status,sale.payment.status,
      sale.payment.method,sale.currency,f.fiscal_status],['sales-pos','sale','completed','posted','paid','cash','ARS','pending'],'ENUM');
    assert(resolved?f.context_status==='resolved':['pending_profile','resolved'].includes(f.context_status),'CONTEXT');
    if(f.context_status==='resolved') {
      const supported=r=>r.version==='1' && ['SYNTHETIC_VAT','SYNTHETIC_OTHER'].includes(r.code);
      assert(f.rules.length && f.rules.every(supported),'RULE');
      for(const row of [...f.groups,...f.decisions,...f.lines.flatMap(l=>l.components)])
        assert(supported(row.rule) && f.rules.some(rule=>hash(row.rule)===hash(rule)),'RULE');
      if(resolved){
        for(const row of sale.lines.flatMap(l=>l.catalog.classification.components))
          assert(f.rules.some(r=>r.code===row.rule_ref.code && r.version===String(row.rule_ref.version)),'RULE');
        assert(['CF0','CFI','CFG'].includes(f.recipient.recipient.case) && f.issuer.capture.result.state==='resolved','ENUM');
      }
    }
}

function historyReader(session) {
  const {request,organization_id}=session;
  const from=BigInt(request.from_sequence),to=BigInt(request.to_sequence??session.snapshot_high_watermark);
  const families=request.families.map(event_type=>({event_type,schema_version:1}));
  const filtered=versions.some(type=>!request.families.includes(type));
  let state={checkpoint:from-1n,originals:new Map(),cursor:null};
  function consume(page) {
    assert(Buffer.byteLength(JSON.stringify(page))<=policy.limits.page_bytes,'SIZE');
    assert.equal(page.organization_id,organization_id,'TENANT');
    assert.equal(page.read_session_id,session.read_session_id,'SESSION');
    assert.equal(page.snapshot_high_watermark,session.snapshot_high_watermark,'SNAPSHOT');
    assert.equal(page.data_as_of,session.created_at,'SNAPSHOT');
    assert.equal(page.disposition_generation,session.disposition_generation,'GENERATION');
    assert.deepEqual(page.families,families,'FILTER');
    assert.deepEqual(page.requested_range,{from_sequence:String(from),to_sequence:String(to)},'RANGE');
    assert(page.coverage==='complete_for_requested_range' && !page.missing_ranges.length &&
      page.available_range && BigInt(page.available_range.from_sequence)<=from &&
      BigInt(page.available_range.to_sequence)>=to && BigInt(page.snapshot_high_watermark)>=to,'COVERAGE');
    const {limit,has_more,next_cursor}=page.page;
    assert(limit===request.limit && page.items.length<=limit,'LIMIT');
    assert(has_more?page.items.length>0 && typeof next_cursor==='string' && next_cursor.length>0:next_cursor===null,'CURSOR');
    // Stage the originals and cursor together. A later failure must discard both.
    const originals=new Map(state.originals);
    let checkpoint=state.checkpoint,previous=from-1n;
    for(const item of page.items) {
      const sequence=BigInt(item.history_sequence);
      assert(sequence>previous && sequence<=to,'ORDER');
      previous=sequence;
      const bytes=Buffer.from(item.original_json,'utf8');
      verifyOriginal(item,bytes,organization_id,page.families);
      const prior=originals.get(item.event_id);
      if(prior) {
        assert(prior.bytes.equals(bytes) && prior.sequence===sequence,'CONFLICT');
        continue;
      }
      assert(sequence>checkpoint,'CONFLICT');
      if(!filtered)assert.equal(sequence,checkpoint+1n,'GAP');
      originals.set(item.event_id,{bytes,sequence});
      checkpoint=sequence;
    }
    if(has_more)assert(previous<to,'CURSOR');
    else if(!filtered)assert.equal(checkpoint,to,'GAP');
    // Replaying an already consumed page never replaces a later cursor.
    if(checkpoint===state.checkpoint && page.items.length)return;
    state={checkpoint:has_more?checkpoint:to,originals,cursor:next_cursor};
  }
  return {consume,state:()=>state};
}

test('history verifies original bytes, tenant, critical rules and coverage before advancing',()=>{
  const session=historySession(versions,1,3);
  const reader=historyReader(session);
  const events=versions.map((_,i)=>historyEvent(i+1,i+2));
  const page=historyPage(session,events.map((e,i)=>historyItem(i+1,e)));
  reader.consume(page);
  const committed=reader.state();
  assert.equal(committed.checkpoint,3n);
  assert.equal(committed.originals.size,3);
  reader.consume(structuredClone(page));
  assert.strictEqual(reader.state(),committed);
  for(const [i,e] of events.entries()) {
    const original=Buffer.from(JSON.stringify(e));
    e.payload.lines[0].catalog.description='changed after sale';
    assert(committed.originals.get(e.event_id).bytes.equals(original));
    const changed=structuredClone(page);
    changed.items[i]=historyItem(i+1,e);
    assert.throws(()=>reader.consume(changed),/CONFLICT/);
    assert.strictEqual(reader.state(),committed);
  }
  const invalid=Buffer.from([255]);
  assert.throws(()=>decodeOriginal(invalid,digest('other')),/CHECKSUM/);
  assert.throws(()=>decodeOriginal(invalid,digest(invalid)),TypeError);
  const next=historyEvent(5);
  const full=historySession(versions,4,5);
  const fresh=historyReader(full),initial=fresh.state();
  assert.throws(()=>fresh.consume(historyPage(full,[historyItem(5)])),/GAP/);
  assert.throws(()=>fresh.consume(historyPage(full,[historyItem(4)])),/GAP/);
  assert.strictEqual(fresh.state(),initial);
  for(const [mutate,reason] of [
    [e=>e.schema_version=2,/VERSION/],[e=>e.event_type='sales.sale.completed.v5',/FAMILY/],
    [e=>e.organization_id=e.branch_id,/TENANT/],[e=>e.payload.organization_id=e.branch_id,/TENANT/],
    [e=>e.payload.context.organization_id=e.branch_id,/TENANT/],[e=>snapshot(e).tax_snapshot_schema_version=3,/TAX_VERSION/],
    [e=>e.payload.calculation_policy_version='unknown',/POLICY/],[e=>snapshot(e).rules[0].version='2',/RULE/],
    [e=>snapshot(e).decisions[0].rule.code='NEW',/RULE/],[e=>snapshot(e).groups[0].rule.version='3',/RULE/],
    [e=>snapshot(e).lines[0].components[0].rule.version='2',/RULE/],
    [e=>e.payload.lines[0].catalog.classification.components[0].rule_ref.version=2,/RULE/],
    [e=>e.payload.payment.status='refunded',/ENUM/],[e=>e.payload.stock.status='pending',/ENUM/],
    [e=>snapshot(e).recipient.recipient.case='unknown',/ENUM/],[e=>snapshot(e).context_status='pending_profile',/CONTEXT/],
    [e=>snapshot(e).fiscal_status='issued',/ENUM/],[e=>e.payload.commercial_status='new',/ENUM/]
  ]) {
    const event=structuredClone(next);mutate(event);
    const changed=historyPage(full,[historyItem(4),historyItem(5,event)]);
    assert.throws(()=>fresh.consume(changed),reason);
    assert.strictEqual(fresh.state(),initial);
    assert.equal(initial.originals.size,0);
  }
  fresh.consume(historyPage(full,[historyItem(4),historyItem(5)]));
  assert.equal(fresh.state().checkpoint,5n);
  assert.equal(fresh.state().originals.size,2);
});

test('filtered HistoryPage verifies the full authorized range and commits originals and cursor atomically',()=>{
  const session=historySession([versions[2]],4,15,2);
  const reader=historyReader(session);
  const first=historyPage(session,[historyItem(5),historyItem(8)],'synthetic-cursor');
  const last=historyPage(session,[historyItem(10),historyItem(13)]);
  const defs=read(files.read).$defs;
  for(const [value,schema] of [[session,defs.HistorySession],[session.request,defs.HistoryRequest],
    [first,defs.HistoryPage],[last,defs.HistoryPage],[first.items[0],defs.HistoryItem],
    [first.families[0],defs.HistoryPage.properties.families.items]])
    assert.deepEqual(Object.keys(value).sort(),[...schema.required].sort());
  assert.deepEqual(defs.HistoryPage.properties.families.items.properties.event_type.enum,versions);
  assert.equal(defs.HistoryPage.properties.families.items.properties.schema_version.const,1);
  reader.consume(first);
  const prior=reader.state();
  assert.deepEqual([prior.checkpoint,prior.cursor,prior.originals.size],[8n,'synthetic-cursor',2]);
  for(const [mutate,reason] of [
    [p=>p.coverage='partial',/COVERAGE/],[p=>p.coverage='unverifiable',/COVERAGE/],
    [p=>p.missing_ranges=[{from_sequence:'11',to_sequence:'11'}],/COVERAGE/],
    [p=>p.available_range.to_sequence='14',/COVERAGE/],[p=>p.requested_range.from_sequence='9',/RANGE/],
    [p=>p.requested_range.to_sequence='13',/RANGE/],[p=>p.disposition_generation='2',/GENERATION/],
    [p=>p.organization_id='other',/TENANT/],[p=>p.families=[versions[2]],/FILTER/],
    [p=>p.families[0].schema_version=2,/FILTER/],[p=>p.families[0].event_type=versions[1],/FILTER/],
    [p=>p.items[1]=historyItem(13,historyEvent(13,3)),/FAMILY/],
    [p=>p.items[1].event_type=versions[1],/FAMILY/],[p=>p.items[1].schema_version=2,/VERSION/],
    [p=>p.items[1].event_id=p.items[0].event_id,/IDENTITY/],
    [p=>p.items[1].serialized_sha256='0'.repeat(64),/CHECKSUM/],
    [p=>p.items[1].history_sequence='16',/ORDER/],[p=>p.items.reverse(),/ORDER/],
    [p=>p.items[1]=historyItem(13,historyEvent(10)),/CONFLICT/],
    [p=>p.page.has_more=true,/CURSOR/]
  ]) {
    const changed=structuredClone(last);mutate(changed);
    assert.throws(()=>reader.consume(changed),reason);
    assert.strictEqual(reader.state(),prior);
    assert.deepEqual([prior.checkpoint,prior.cursor,prior.originals.size],[8n,'synthetic-cursor',2]);
  }
  reader.consume(last);
  const done=reader.state();
  assert.deepEqual([done.checkpoint,done.cursor,done.originals.size],[15n,null,4]);
  reader.consume(first);
  assert.strictEqual(reader.state(),done);
  const empty=historyReader(session);
  empty.consume(historyPage(session,[]));
  assert.deepEqual([empty.state().checkpoint,empty.state().originals.size],[15n,0]);
});

test('commercial operation keeps pending effects and validates compensation links',()=>{
  function verify(op) {
    if(op.sale) {
      assert.deepEqual(op.sale.stock,op.stock);
      assert.deepEqual(op.sale.payment,op.payment);
      for(const key of ['organization_id','operation_id','sale_id','process_id'])assert.equal(op[key],op.sale[key]);
    }
    const c=op.compensation;
    if(c) {
      assert.equal(c.status,op.compensation_step);
      assert.equal(c.original_operation_id,op.operation_id);
      assert.notEqual(c.operation_id,op.operation_id);
      const prior=new Set(op.stock.movements.map(m=>m.movement_id));
      assert.equal(c.movements.length,c.status==='succeeded'?prior.size:0);
      for(const m of c.movements)assert(!prior.has(m.movement_id));
    }
  }
  const ops=operations();
  for(const op of ops)verify(op);
  assert.equal(ops[3].payment.movement_id,sample().payload.payment.movement_id);
  assert.equal(ops[3].sale,null);
  for(const mutate of [o=>o.compensation.original_operation_id=o.sale_id,o=>o.compensation.operation_id=o.operation_id,
    o=>o.compensation.movements=[],o=>o.compensation.movements=o.stock.movements]) {
    const changed=structuredClone(ops[9]);mutate(changed);assert.throws(()=>verify(changed));
  }
});

test('retention follows the Identity authorization path independently of Sales evidence',()=>{
  const authorization=read(files.identity).$defs.Result.properties.authorization;
  const [relative,fragment]=authorization.allOf[0].$ref.split('#');
  const owner=posix.join(posix.dirname(files.identity),relative);
  assert.equal(owner,'identity/http/shared/v2/identity-sales-authority-v2.schema.json');
  assert.equal(fragment,'/$defs/Authorization');
  const path=fragment+'/properties/request_hash';
  const field=pointer(read(owner),path);
  const lifecycle=read('sales/http/shared/v2/sales-lifecycle-policy-v2.json');
  const rows=lifecycle.transport_fields.filter(r=>r.source==='identity/http/shared/v1/identity-sales-authority-v1.schema.json' &&
    r.pointer===path);
  assert.equal(rows.length,1);
  const profile=rows[0].profile;
  assert.equal(profile,'ephemeral_authority');
  assert.equal(field['x-retention-profile'],profile);
  assert.equal(lifecycle.profiles[profile].persistence,'prohibited; RAM only');
  function check(digests) {
    assert.equal(digests['authorization.request_hash'],profile,'RETENTION');
    assert.equal(digests['proof.request_hash'],'attempt');
    for(const key of ['canonical.body.body_sha256','canonical.body.discounts_sha256','commit.allocation_sha256'])
      assert.equal(digests[key],'restricted_authority');
  }
  const {digests}=policy.field_inventory;
  check(digests);
  assert.throws(()=>check({...digests,'authorization.request_hash':'restricted_authority'}),/RETENTION/);
  const row=live('sales/README.md').toString().split('\n').find(line=>line.includes('Result.authorization.request_hash'));
  assert(row?.includes(profile) && row.includes('RAM') && row.includes('Prohibido persistirlo'));
});

test('privacy inventory covers equivalent paths and blocks authority or fiscal data on commercial channels',()=>{
  const {digests,...groups}=policy.field_inventory;
  const docs=live('sales/README.md').toString();
  const definitions=[];
  for(const {definitions:listed,classification,retention,purpose,access,via} of Object.values(groups)) {
    assert(classification.startsWith('RESTRICTED ') && retention && purpose && access && via.length);
    for(const [ref,fields] of Object.entries(listed)) {
      const [domain,name]=ref.split('.');
      definitions.push(ref);
      assert.deepEqual(fields,Object.keys(read(files[domain]).$defs[name].properties).sort(),ref);
    }
  }
  for(const name of ['tax.Snapshot','party.Snapshot','intent.Discount','intent.Review','intent.Proposal',
    'cat.Capture','cat.DiscountRule','fact.Manual','fact.Allocation','identity.Result','identity.Commit',
    'identity.ResolvedEntry','identity.IssuerProof','identity.RecipientProof'])assert(definitions.includes(name));
  const keys=input=>input && typeof input==='object'?Object.entries(input).flatMap(([k,v])=>[k,...keys(v)]):[];
  const known=new Set(Object.keys(digests).map(k=>k.split('.').at(-1)));
  const sensitive=new Set([...known,'issuer','recipient','approval_ref','approval_required','approvals','authorization',
    'discount_rule','document_rule','conditions','reason_code','account_ref','session_ref','decision_ref','cost',
    'document','legal_name','commercial_address','jurisdictions','registrations','discount_authority','provenance',
    'source_ref','gateway_session_envelope','client_signal','delegation_jwt','challenge','authorization_ref']);
  for(const field of keys([vectors(),sample(),read(files.read).$defs.HistoryItem]))if(/_sha256$|request_hash/.test(field)) {
    assert(known.has(field),field);
    assert(docs.includes(field),field);
  }
  function safe(output) {
    for(const field of keys(output))assert(!sensitive.has(field),'LEAK:'+field);
  }
  for(const op of operations())safe(op);
  for(const event of [sample(),wideIssuer(),...variants()])safe(commercial(event.payload));
  for(const field of sensitive)assert.throws(()=>safe({problem:{[field]:'leak'}}),/LEAK/);
  for(const branch of read(files.intent).$defs.ReviewDifferences.items.oneOf) {
    assert.deepEqual(Object.keys(branch.properties),['path','code','message']);
    assert.equal(branch.additionalProperties,false);
    assert(!new RegExp(branch.properties.message.pattern).test(vectors().confirmation.review_sha256));
  }
  const original=keys(sample());
  for(const key of ['account_ref','authorization_ref','session_ref','approval_ref','approvals','client_signal',
    'delegation_jwt','authorization','discount_authority','proof','gateway_session_envelope'])assert(!original.includes(key));
  for(const key of ['logs','trazas','métricas','notificaciones','cachés'])assert(docs.includes(key));
});

const prepare='node scripts/sales/resolved-prepare-v1.mjs .ci-artifacts/sales-v2-resolved-ci';
const native='sh scripts/sales/validate-resolved-v1.sh .ci-artifacts/sales-v2-resolved-ci';
const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
  'node scripts/sales/resolved-lint-v1.mjs','node scripts/sales/resolved-types-v1.mjs',prepare,
  'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do',native];
function coverage(content,script,suites) {
  const {jobs}=parse(content),a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
  const full="needs.validation_scope.outputs.mode == 'full'";
  assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
  assert.equal(b.if,full);
  assert(b.needs.includes('validate_sales_contracts'));
  for(const job of [a,b]) {
    assert(!JSON.stringify(job).includes('continue-on-error'));
    assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
  }
  assert.equal(a.steps.find(step=>step.uses?.startsWith('actions/upload-artifact')).with.name,'validate_sales_contracts');
  assert.equal(b.steps.find(step=>step.uses?.startsWith('actions/download-artifact')).with.name,'validate_sales_contracts');
  for(const command of commands) {
    const matches=(command===native?b:a).steps.flatMap(step=>(step.run??'').split('\n'))
      .filter(line=>command===native?line.endsWith("-ec '"+native+"'"):line===command);
    assert.equal(matches.length,1,command);
    if(command===native)for(const token of ['--read-only','--network none','--cap-drop ALL',':ro','v16.10.0'])
      assert(matches[0].includes(token));
  }
  assert(script.startsWith('#!/bin/sh\nset -eu\n'));
  for(const path of roots.filter(f=>f.endsWith('.schema.json')))
    assert(script.split('\n').includes('jsonschema metaschema '+path),path);
  const names=script.match(/^for suite in (.+); do$/m)[1].split(' ');
  assert.deepEqual([...names].sort(),[...suites].sort());
  assert(script.includes('  jsonschema metaschema "$1/$suite.schema.json"\n'+
    '  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"\ndone'));
}
test('workflow rejects each missing command or native suite, preserving 179 synthetic outcomes',()=>{
  const content=live(workflow).toString(),script=live('scripts/sales/validate-resolved-v1.sh').toString();
  const {tests,definitions}=corpus(),suites=Object.keys(definitions);
  assert.equal(tests.length,179);
  assert.equal(digest(JSON.stringify(tests.sort((a,b)=>a.description<b.description?-1:1))),
    '7cdea56c771d65cd00dd21cfd9a9c679afc925cefa5ed581b5ddc7782e85bcde');
  coverage(content,script,suites);
  for(const cmd of commands)assert.throws(()=>coverage(content.replace(cmd,'omitted'),script,suites));
  for(const input of [...suites,...roots.filter(f=>f.endsWith('.schema.json')),'set -eu','jsonschema test'])
    assert.throws(()=>coverage(content,script.replace(input,'omitted'),suites));
});
