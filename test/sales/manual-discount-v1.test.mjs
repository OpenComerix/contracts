import assert from 'node:assert/strict';
import {beforeCae} from '../../tools/architecture/cae-history.mjs';
import test from 'node:test';
import {parse} from 'yaml';
import {decimal,mul,divide,fixed,cents,amount,largestRemainder} from '../../scripts/sales/decimal-v2.mjs';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {beforeDiscount,discountPaths,discountScope} from '../../tools/architecture/manual-discount-history.mjs';
import {managementScope} from '../../tools/architecture/pos-management-history.mjs';
import {base,registry,context,files,roots,surfaces,intentions,sourceMetadata,inspect}
  from '../../scripts/sales/manual-discount-source-v1.mjs';
import {corpus,replacement,size,authorityCase,refresh} from '../../scripts/sales/manual-discount-vectors-v1.mjs';

const previous=createGitReader()(process.cwd(),base);
const rawCae=worktreeReader(process.cwd());
const live=path=>beforeCae(path,rawCae(path));
const ctx=context(live),json=ctx.document;
const sourceA=createGitReader()(process.cwd(),'c3f8745d9f587a94e5ea28651fb7de2ddea036ae');
const policy=json(files.rules),v=json(files.vectors);
const {originals}=json(files.examples);
const digest=value=>hash(jcs(value));
const wf='.github/workflows/ci.yml';

test('all source intentions, immutable inputs, unchanged consumers and exact local closure',()=>{
  const before=JSON.parse(previous(registry)),metadata=sourceMetadata(before,ctx);
  assert.equal(before.contracts.length,404);
  assert.equal(roots.length,16);
  assert.equal(surfaces.length,6);
  const draft=intentions(ctx);
  for(const row of draft)assert.equal(row.owner,({sales:'sales-pos',catalog:'catalog-pricing',identity:'identity-tenancy'})[row.domain]);
  assert.equal(new Set(draft.map(r=>r.id)).size,16);
  for(const [path,value] of metadata)assert.deepEqual(JSON.parse(sourceA(path)),value,path);
  for(const row of draft)assert(!before.contracts.some(r=>r.id===row.id||r.path===row.path));
  const closure=inspect(ctx,JSON.parse(sourceA(registry)));
  for(const f of roots)assert(closure.has(f),f);
  const retained=[...before.contracts,...before.preservedFiles].map(r=>r.path);
  for(const f of new Set([...retained,'package.json','pnpm-lock.yaml',
    ...['index',...before.requiredConsumers].map(n=>'registry/consumers/'+n+'.json')]))
    assert(ctx.read(f).equals(previous(f)),f);
  assert.equal(before.requiredConsumers.length,10);
  for(const f of closure)assert(roots.includes(f)||retained.includes(f),f);
  assert.equal(policy.activation,false);
  assert.equal(policy.runtime_demonstrated,false);
});

test('one projection per revision, shared reads do not grow with the number of examples',()=>{
  const inputs=['registry/contracts.json','sales/index.json','identity/index.json','catalog/index.json',wf];
  const metrics=[];
  for(const [revision,raw] of [['base',previous],['candidate',live]])for(const n of [1,5]){
    const visits=new Map(),started=performance.now();
    const once=file=>{
      visits.set(file,(visits.get(file)??0)+1);
      return raw(file);
    };
    const allowed=new Set();
    let history=0;
    function prepare(){history++;return managementScope(allowed,once(registry),once);}
    const view=prepare();
    const prepared=performance.now(),reads=visits.size;
    assert.equal(allowed.size,reads);
    for(const file of inputs.slice(0,n)){
      const value=file===registry?view.registry:view.read(file);
      assert(value.length>0,file);
    }
    const total=performance.now();
    assert.equal(visits.size,reads);
    assert.equal(Math.max(...visits.values()),1);
    assert.equal(history,1);
    metrics.push({revision,n,history,reads,prep_ms:Math.round(prepared-started),cases_us:Math.round(1000*(total-prepared))});
  }
  assert.equal(metrics[0].reads,metrics[1].reads);
  assert.equal(metrics[2].reads,metrics[3].reads);
  assert.equal(metrics[2].reads-metrics[0].reads,roots.length);
  console.log('F2-03C source history',JSON.stringify(metrics));
});

test('validate every co-input before projection. Missing, altered or changed readers cannot reuse a verdict',()=>{
  const bytes=live(registry);
  const view=discountScope(bytes,live);
  assert.deepEqual(view.paths,discountPaths);
  assert(view.registry.equals(previous(registry)));
  assert.equal(discountPaths.length,roots.length+6);
  for(const path of discountPaths){
    const raw=live(path),extra=Buffer.concat([raw,Buffer.from(' ')]);
    if(!roots.includes(path))assert(beforeDiscount(path,raw).equals(previous(path)));
    assert.strictEqual(beforeDiscount(path,extra),extra);
    if(path===registry){assert.deepEqual(discountScope(extra,live).paths,[]);continue;}
    const copy=view.read(path);copy[0]^=1;
    assert(!copy.equals(view.read(path)));
    for(const broken of [extra,undefined]){
      const altered=p=>p===path?broken:live(p);
      assert.throws(()=>discountScope(bytes,altered),{message:'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'+path});
    }
  }
  const data=new Map(roots.map(p=>[p,live(p)]));
  const raw=path=>data.has(path)?data.get(path):live(path);
  const existing=discountScope(bytes,raw);
  data.set(files.actions,Buffer.alloc(0));
  assert(existing.read(files.actions).equals(live(files.actions)));
  assert.throws(()=>discountScope(bytes,raw),/DISCOUNT:/);
  data.set(files.actions,undefined);
  assert.throws(()=>discountScope(bytes,raw),/DISCOUNT:/);
});

test('explicit administration and human purposes, exact v13 inheritance and isolated credentials',()=>{
  const v14=json(files.auth),prior=JSON.parse(previous('identity/http/private/v13/identity-internal-auth-v13.yaml'));
  const post=v14.paths['/internal/identity/oauth/token'].post;
  const profiles=post['x-manual-discount-workloads'],security=post['x-manual-discount-security'];
  assert.equal(profiles.length,10);
  for(const prop of ['clientId','audience','operationId'])assert.equal(new Set(profiles.map(p=>p[prop])).size,10);
  assert.equal(security.reuse,false);
  assert.equal(security.algorithm,'ES256');
  assert.equal(security.max_seconds,300);
  for(const {claims,caller,audience,operationId} of profiles){
    const fields=json(files.authorization).$defs[claims.$ref.split('/').at(-1)].properties;
    assert.deepEqual([fields.caller.const,fields.aud.const,fields.purpose.const],[caller,audience,operationId]);
  }
  delete post['x-manual-discount-workloads'];delete post['x-manual-discount-security'];
  v14.info=prior.info;
  const old=prior.paths['/internal/identity/oauth/token'].post;
  assert(post.description.startsWith(old.description));
  post.description=old.description;
  assert.deepEqual(v14,prior);
  assert.deepEqual(Object.keys(policy.permissions),['pricing.discount.manage','sales.discount.apply','sales.discount.approve']);
  const errors=json('common/errors/v13/error-catalog-v13.json').errors;
  for(const path of surfaces.filter(p=>p!==files.auth)){
    const spec=json(path),browser=path.includes('/public/');
    assert.equal(spec.openapi,'3.1.0');
    assert.equal(spec.info.license.identifier,'LicenseRef-Proprietary');
    assert.deepEqual(spec.security,browser?[{session:[]}]:[{workload:[]}]);
    for(const item of Object.values(spec.paths))for(const [method,op] of Object.entries(item)){
      const headers=op.parameters?.filter(p=>p.in==='header')??[];
      if(browser){
        assert.equal(headers.find(h=>h.name==='Origin').required,method!=='get');
        assert.equal(headers.some(h=>h.name==='X-CSRF-Token' && h.required),method!=='get');
      }else assert(profiles.some(p=>p.operationId===op['x-workload-purpose']));
      if(method==='get')assert(!op.requestBody);
      for(const [status,r] of Object.entries(op.responses)){
        const response=r.$ref?spec.components.responses[r.$ref.split('/').at(-1)]:r;
        assert.equal(response.headers['Cache-Control'].schema.const,'no-store');
        if(status==='200')continue;
        const [common,shape,options]=response.content['application/problem+json'].schema.allOf;
        assert(common.$ref.endsWith('problem-details-v3.schema.json'));
        assert.deepEqual(shape.properties,{detail:false,errors:false,status:{const:Number(status)}});
        for(const {properties:fields} of options.oneOf??[options]){
          const e=errors.find(x=>x.code===fields.code.const);
          assert(e.statuses.includes(Number(status)));
          assert.equal(fields.type.const,'urn:opencomerix:problem:'+e.code);
          assert.equal(fields.title.const,e.description);
          assert.equal(fields.retryable.const,e.retryable_by_default);
        }
      }
    }
  }
});

function changeInvariant(change,expected,bytes=Buffer.from(jcs(change))){
  const {previous:old,next}=change.payload;
  assert(bytes.length<=policy.limits.message_bytes,'OVERFLOW');
  assert.equal(change.organization_id,change.aggregate_id);
  assert.deepEqual(old,expected);
  assert.equal(next.version,old.version+1);
  assert.equal(change.aggregate_version,next.version);
  for(const {value} of [old,next]) {
    assert(size(value)<=policy.limits.policy_value_jcs_bytes,'VALUE_SIZE');
    if(!value.enabled)continue;
    assert(!value.valid_to||value.valid_from<value.valid_to);
    for(const [list,key] of [['products','product_id'],['presentations','presentation_id'],['operators','account_ref']])
      assert.equal(new Set(value[list].map(r=>r[key])).size,value[list].length);
  }
}

test('restricted changes, explicit origin, complete maximum replacement and original envelope boundaries',()=>{
  const setting=json(files.policy)['x-setting'];
  assert.equal(setting.key,'pricing.manual_discount_policy');
  assert.equal(setting.owner,'catalog-pricing');
  assert.equal(setting.max_scope,'organization');
  assert.equal(setting.permission,'pricing.discount.manage');
  assert.deepEqual(setting.default,{enabled:false});
  assert.equal(setting.maximum_jcs_bytes,64000);
  assert.equal(policy.limits.message_bytes,131072);
  assert.equal(policy.limits.body_bytes,1048576);
  for(const file of roots.filter(p=>p.endsWith('.schema.json'))){
    const schema=json(file);
    assert.equal(schema['x-data-classification'].sensitivity,'RESTRICTED');
    assert(schema['x-data-classification'].categories.includes('PERSONAL'));
    for(const field of ['x-data-purpose','x-retention-profile','x-log-policy'])assert(schema[field].length);
  }
  assert.match(policy.storage['catalog-pricing.restricted outbox'],/after confirmed delivery only/);
  assert.match(policy.storage.common,/Unknown obligations/);
  const [first,second]=originals;
  changeInvariant(first,{origin:'system',version:0,value:{enabled:false}});
  changeInvariant(second,first.payload.next);
  const maximal=replacement(originals);
  for(const k of ['previous','next'])assert.equal(size(maximal.payload[k].value),64000);
  changeInvariant(maximal,maximal.payload.previous);
  const canonical=jcs(maximal),exact=Buffer.from(canonical.padEnd(131072));
  changeInvariant(maximal,maximal.payload.previous,exact);
  assert.throws(()=>changeInvariant(maximal,maximal.payload.previous,Buffer.concat([exact,Buffer.from(' ')])),/OVERFLOW/);
  console.log('maximum replacement bytes',Buffer.byteLength(canonical));
  for(const mutate of [
    e=>e.aggregate_id=e.correlation_id,e=>e.aggregate_version++,e=>e.payload.previous.version++,
    e=>e.payload.next.value.operators.push(e.payload.next.value.operators[0]),
    e=>e.payload.next.value.valid_to=e.payload.next.value.valid_from,
    e=>e.payload.next.value.commercial.reason_codes[0]+='X'
  ]) {
    const changed=structuredClone(maximal);mutate(changed);
    assert.throws(()=>changeInvariant(changed,maximal.payload.previous),assert.AssertionError);
  }
  const doc=json(files.async);
  assert.equal(Object.values(doc.operations)[0].action,'send');
  assert.equal(doc['x-runtime-demonstrated'],false);
  assert.equal(doc.servers,undefined);
});

test('only the requester view can carry the approval reference, never a decision reply',()=>{
  for(const path of [files.approvals,files.private]){
    const operations=Object.values(json(path).paths).flatMap(item=>Object.values(item));
    const response=name=>operations.find(op=>op.operationId.startsWith(name))
      .responses['200'].content['application/json'].schema.$ref;
    const prefix='../../shared/v1/manual-discount-approval-v1.schema.json#/$defs/';
    assert.equal(response('decideManualDiscountApproval'),prefix+'DecisionView');
    assert.equal(response('getManualDiscountApproval'),prefix+'View');
  }
  assert(v.View.approval_ref);
  assert.deepEqual(v.DecisionView,{...v.View,approval_ref:null});
  const {View,DecisionView}=corpus(ctx);
  assert(View.cases.tests.some(t=>t.valid&&jcs(t.data)===jcs(v.View)));
  assert(DecisionView.cases.tests.some(t=>!t.valid&&jcs(t.data)===jcs(v.View)));
});

function effective(history,organization,version,at){
  const latest=history.findLast(e=>e.organization_id===organization&&Date.parse(e.occurred_at)<=at);
  const revision=latest?.payload.next;
  assert(revision?.value.enabled,'POLICY_INACTIVE');
  assert.equal(revision.version,version,'POLICY_VERSION');
  const {valid_from,valid_to}=revision.value;
  assert(Date.parse(valid_from)<=at&&(!valid_to||at<Date.parse(valid_to)),'POLICY_WINDOW');
  return revision.value;
}

test('a disabled replacement cuts off the previous policy even with an open validity interval',()=>{
  const {organization_id,captured_at}=v.Capture;
  const version=v.Binding.evidence.terms.policy_version;
  const at=time=>effective(originals,organization_id,version,time);
  const start=Date.parse(originals[0].occurred_at),end=Date.parse(originals[1].occurred_at);
  assert(start<end);
  for(const time of [start,Date.parse(v.View.approved_at),Date.parse(captured_at),
    Date.parse(v.Result.authorization.checked_at),end-1])assert.equal(at(time),originals[0].payload.next.value);
  for(const time of [start-1,end,end+1])assert.throws(()=>at(time),/POLICY_INACTIVE/);
  assert.throws(()=>verify(v,end),/POLICY_INACTIVE/);
});

function checkLimits(v,review,active){
  const {approval,terms,discount_ars,approval_required}=v.CommitEvidence.evidence;
  const limits=ref=>active.operators.find(x=>x.account_ref===ref)?.limits??active.limits;
  const {autonomous_ars,supervised_ars}=limits(terms.requester_ref);
  assert.equal(terms.autonomous_ars,autonomous_ars);
  assert.equal(terms.supervised_ars,supervised_ars);
  const {lines,document_discount}=v.Allocation;
  const lineTotal=lines.reduce((sum,l)=>sum+cents(l.line_discount?.amount??'0.00'),0n);
  const document=cents(document_discount?.amount??'0.00');
  const total=lineTotal+document;
  assert.equal(lines.reduce((sum,l)=>sum+cents(l.document_allocation?.assigned??'0.00'),0n),document);
  assert.equal(total,cents(review.discount));
  assert.equal(total,cents(discount_ars));
  assert(total>0n);
  const mandatory=lines.some(l=>(l.line_discount||l.document_allocation)&&l.discount_rule.approval_required)
    ||!!(document_discount&&v.Allocation.document_rule.approval_required);
  const required=mandatory||total>cents(autonomous_ars);
  assert.equal(v.Observation.approval_needed,required,'OBSERVATION');
  assert.equal(approval_required,required,'REQUIREMENT');
  assert.equal(approval!==null,required,'APPROVAL');
  assert.equal(terms.approver!==null,required,'APPROVER');
  let ceiling=cents(autonomous_ars);
  if(required){
    const {approve_ars}=limits(approval.approver.account_ref);
    assert.equal(terms.approver.approve_ars,approve_ars);
    ceiling=cents(approve_ars)<cents(supervised_ars)?cents(approve_ars):cents(supervised_ars);
  }
  assert(total<=ceiling,'EXCESS');
  assert.equal(v.Result.discount_authority.maximum_ars,amount(ceiling),'MAXIMUM');
  for(const reduction of [...lines.map(l=>l.line_discount),document_discount].filter(Boolean))
    assert.equal(reduction.approved,required);
}

function verify(v,now) {
  const {Request:r,Decision:d,View:view,Commit:commit,CommitEvidence:input,Result:result,PendingBinding:binding}=v;
  const {proposal,review,finalization_key}=r??v.Normalized;
  const {organization_id,branch_id,pos_id}=proposal.context;
  const b=input.evidence,requester=result.authorization;
  const history=v.history??originals;
  const active=effective(history,organization_id,b.terms.policy_version,now);
  for(const time of [v.Capture.captured_at,requester.checked_at,b.approval?.approved_at].filter(Boolean))
    assert.equal(effective(history,organization_id,b.terms.policy_version,Date.parse(time)),active);
  assert.equal(binding.authorized,false);
  assert.equal(binding.binding_sha256,digest(input));
  assert.equal(binding.binding_ref,result.discount_authority.authorization_ref);
  assert.equal(binding.request_hash,digest(commit.request));
  assert.equal(input.request_hash,binding.request_hash);
  assert.equal(input.body_sha256,commit.request.body.body_sha256);
  for(const k of ['issuer_sha256','recipient_sha256','issuer_decision_ref','recipient_decision_ref','attempt_id','allocation_sha256'])assert.equal(input[k],commit[k]);
  assert.equal(proposal.operation_id,finalization_key);
  assert.equal(commit.request.idempotency_key,finalization_key);
  assert.equal(review.proposal_sha256,digest(proposal));
  const {pricing_bundle_version,lines,conditions,document}=v.Capture;
  assert.equal(pricing_bundle_version,digest({lines,conditions,document}));
  assert.equal(v.Allocation.pricing_bundle_version,pricing_bundle_version);
  assert.deepEqual(v.Allocation.document_rule,document);
  for(const [i,line] of v.Allocation.lines.entries()){
    assert.deepEqual(line.discount_rule,conditions[i].manual);
    assert.equal(line.discount_rule.approval_required,active.commercial.approval_required);
    assert.equal(line.document_eligible,active.commercial.document_eligible);
    assert.deepEqual(review.lines[i].conditions,v.Observation.lines[i].conditions);
    assert.equal(review.lines[i].conditions.manual.approval_required,line.discount_rule.approval_required);
  }
  const {callback,evidence}=v.Binding;
  assert.equal(callback.capture_fingerprint,digest(v.CaptureRequest));
  assert.equal(callback.request_hash,digest(commit.request));
  assert.equal(callback.preparation_id,commit.attempt_id);
  assert.deepEqual(v.Actors.callback,callback);
  assert.equal(evidence.capture_request_sha256,callback.capture_fingerprint);
  assert.equal(evidence.capture_sha256,digest(v.Capture));
  assert.equal(evidence.terms.pricing_bundle_version,pricing_bundle_version);
  assert.deepEqual(b.terms,evidence.terms);
  assert.equal(b.evidence_sha256,digest(evidence));
  assert.equal(v.Bound.evidence_sha256,b.evidence_sha256);
  assert.equal(v.Actors.requester_ref,requester.account_ref);
  assert.equal(requester.account_ref,b.terms.requester_ref);
  assert.deepEqual(v.Actors.scope,{organization_id,branch_id,pos_id});
  assert.equal(b.intent_sha256,digest({finalization_key,proposal,review,requester_ref:requester.account_ref,
    pricing_bundle_version,policy_version:b.terms.policy_version}));
  checkLimits(v,review,active);
  if(b.approval){
    const {approver}=b.approval,{request:action}=v.Delegate;
    assert.equal(v.DelegationClaims.action_sha256,digest(action));
    assert.equal(v.DelegationClaims.client_signal_sha256,hash(v.Delegate.client_signal));
    assert.equal(v.DelegationClaims.organization_id,organization_id);
    assert.equal(v.DelegationClaims.aud,'sales-pos');
    assert.notEqual(action.idempotency_key,finalization_key);
    assert.equal(action.body_sha256,digest(r));
    assert.equal(v.Proof.action_sha256,digest(action));
    assert.equal(v.Proof.lines_sha256,digest(proposal.lines.map(l=>l.reference)));
    assert.equal(b.approval.request_id,r.request_id);
    assert.equal(v.Actors.approver_ref,approver.account_ref);
    assert.notEqual(requester.account_ref,approver.account_ref);
    assert.notEqual(requester.session_ref,approver.session_ref);
    assert.equal(requester.account_ref,v.Authorized.actor.account_ref);
    assert.equal(requester.session_ref,v.Authorized.actor.session_ref);
    assert.equal(approver.account_ref,b.terms.approver.account_ref);
    assert.deepEqual(v.Authorized.scope,v.Actors.scope);
    assert.equal(d.intent_sha256,b.intent_sha256);
    assert.equal(view.intent_sha256,b.intent_sha256);
    assert.equal(view.version,d.expected_version+1);
    assert.equal(view.state,'approved');
    assert(view.approval_ref);
    assert.equal(view.approval_ref,b.approval.approval_ref);
    assert.equal(view.request_id,b.approval.request_id);
    assert.deepEqual(v.DecisionView,{...view,approval_ref:null});
    const begin=Date.parse(b.approval.approved_at),end=Date.parse(b.approval.expires_at);
    assert.equal(end-begin,120000);
    assert(begin<=now && now<end);
  }else{
    assert.equal(v.Actors.approver_ref,null);
    assert(!r&&!view&&!d&&!v.Delegate);
  }
  const normalized=structuredClone(v.Final.proposal);
  const discounts=normalized.discounts.lines.map(l=>l.proposal);
  if(normalized.discounts.document)discounts.push(normalized.discounts.document);
  assert(discounts.length);
  const ref=b.approval?.approval_ref??null;
  for(const item of discounts){assert.equal(item.approval_ref,ref,'REFERENCE');item.approval_ref=null;}
  assert.deepEqual(normalized,proposal);
  assert.deepEqual(commit.request.body.approvals,ref?[ref]:[],'APPROVAL_LIST');
  assert.equal(commit.request.body.discounts_sha256,digest(v.Final.proposal.discounts));
  assert.equal(v.Reviewed.proposal_sha256,digest(v.Final.proposal));
  assert.deepEqual({...v.Reviewed,proposal_sha256:digest(normalized)},review);
  assert.equal(v.Final.review_sha256,digest(v.Reviewed));
  assert.equal(commit.request.body.body_sha256,digest(v.Final));
  assert.equal(commit.allocation_sha256,digest(v.Allocation));
  assert.equal(binding.attempt_id,commit.attempt_id);
  assert.deepEqual(result.discount_authority.approvals,commit.request.body.approvals);
  assert.equal(result.discount_authority.allocation_sha256,commit.allocation_sha256);
  for(const f of ['issuer_decision_ref','recipient_decision_ref','attempt_id']){
    assert(commit[f]);assert.equal(commit[f],result[f]);
  }
  for(const key of ['Actors','Binding','Bound'])assert(size(v[key])<=policy.limits.private_control_payload_bytes);
}

test('autonomy, mandatory decision and one decision for the full line and document set',()=>{
  const now=Date.parse(v.Capture.captured_at);
  const [own,limited,combined]=v.AuthorityCases.map(sample=>authorityCase(v,originals,sample));
  for(const sample of [own,limited,combined]){
    changeInvariant(sample.history[0],originals[0].payload.previous);
    changeInvariant(sample.history[1],sample.history[0].payload.next);
    verify(sample,now);
  }
  assert.equal(own.CommitEvidence.evidence.approval,null);
  assert.equal(own.Result.discount_authority.maximum_ars,'4.00');
  assert.deepEqual(own.Commit.request.body.approvals,[]);
  assert.equal(limited.Result.discount_authority.maximum_ars,'4.00');
  assert.equal(limited.Binding.evidence.terms.supervised_ars,'5.00');
  assert.equal(combined.Result.discount_authority.maximum_ars,'5.00');
  const ref=combined.View.approval_ref;
  const {lines,document}=combined.Final.proposal.discounts;
  assert.deepEqual([lines[0].proposal.approval_ref,document.approval_ref],[ref,ref]);
  assert.deepEqual(combined.Commit.request.body.approvals,[ref]);
  assert.equal(combined.Observation.lines[0].conditions.manual.approval_required,false);
  assert.equal(combined.Observation.approval_needed,true);
  assert.equal(combined.Request.review.lines[0].line_discount,'3.00');
  assert.equal(combined.Request.review.lines[0].document_discount,'1.00');
  for(const [base,reason,mutate] of [
    [own,'REFERENCE',x=>x.Final.proposal.discounts.lines[0].proposal.approval_ref=ref],
    [own,'APPROVAL_LIST',x=>x.Commit.request.body.approvals.push(ref)],
    [own,'MAXIMUM',x=>x.Result.discount_authority.maximum_ars='5.00'],
    [limited,'MAXIMUM',x=>x.Result.discount_authority.maximum_ars='5.00'],
    [combined,'REFERENCE',x=>x.Final.proposal.discounts.document.approval_ref=null],
    [combined,'REFERENCE',x=>x.Final.proposal.discounts.lines[0].proposal.approval_ref=null],
    [combined,'REFERENCE',x=>x.Final.proposal.discounts.document.approval_ref=x.Request.request_id],
    [combined,'APPROVAL_LIST',x=>x.Commit.request.body.approvals=[x.Request.request_id]],
    [combined,'APPROVAL_LIST',x=>x.Commit.request.body.approvals.push(ref)],
    [combined,'APPROVAL_LIST',x=>x.Commit.request.body.approvals=[]],
    [combined,'APPROVAL',x=>x.CommitEvidence.evidence.approval=null],
    [combined,'MAXIMUM',x=>x.Result.discount_authority.maximum_ars='7.00']
  ]){
    const changed=structuredClone(base);
    mutate(changed);
    refresh(changed);
    assert.equal(changed.Commit.request.body.body_sha256,digest(changed.Final));
    assert.equal(changed.Commit.request.body.discounts_sha256,digest(changed.Final.proposal.discounts));
    assert.equal(changed.PendingBinding.binding_sha256,digest(changed.CommitEvidence));
    assert.throws(()=>verify(changed,now),e=>e instanceof assert.AssertionError&&e.message.startsWith(reason));
  }
  for(const cap of ['supervised_ars','approve_ars']){
    const excess=authorityCase(v,originals,{...v.AuthorityCases[2],[cap]:'3.99',maximum_ars:'3.99'});
    assert.throws(()=>verify(excess,now),/EXCESS/);
  }
  const overAutonomy=authorityCase(v,originals,{...v.AuthorityCases[0],autonomous_ars:'3.99',maximum_ars:'3.99'});
  assert.throws(()=>verify(overAutonomy,now),/OBSERVATION/);
  assert.deepEqual(overAutonomy.Observation.lines,own.Observation.lines);
});

test('canonical pre-approval, exact final body and v3 conditions, both decisions and half-open deadline',()=>{
  const now=Date.parse(v.View.approved_at);
  verify(v,now);verify(v,now+119999);
  for(const time of [now-1,now+120000])assert.throws(()=>verify(v,time),assert.AssertionError);
  for(const change of [
    x=>x.Request.proposal.context.pos_id=x.Request.proposal.context.branch_id,
    x=>x.Delegate.request.idempotency_key=x.Request.finalization_key,
    x=>x.Final.proposal.lines[0].reference.quantity='1',
    x=>x.Final.proposal.discounts.lines[0].proposal.approval_ref=null,
    x=>x.Final.proposal.discounts.lines[0].proposal.reason_code='OTHER',
    x=>x.Final.proposal.discounts.lines=[],
    x=>x.Final.proposal.discounts.document=x.Final.proposal.discounts.lines[0].proposal,
    x=>x.View.approval_ref=x.Request.request_id,
    x=>x.Authorized.scope.branch_id=x.Authorized.scope.pos_id,
    x=>x.CommitEvidence.evidence.approval.approver.account_ref=x.Authorized.actor.account_ref,
    x=>x.CommitEvidence.evidence.approval.approver.session_ref=x.Authorized.actor.session_ref,
    x=>x.Capture.conditions[0].manual.approval_required=false,
    x=>x.Binding.evidence.terms.policy_version++,x=>x.Binding.callback.capture_fingerprint='0'.repeat(64),
    x=>x.Commit.request.body.approvals.push(x.View.approval_ref),
    x=>x.Commit.request.body.approvals=[],
    x=>delete x.Commit.issuer_decision_ref,x=>delete x.Commit.recipient_decision_ref,
    x=>x.PendingBinding.attempt_id=x.Request.request_id,
    x=>x.PendingBinding.authorized=true,x=>x.PendingBinding.binding_ref=x.Request.request_id,
    x=>x.PendingBinding.binding_sha256='0'.repeat(64),x=>x.CommitEvidence.request_hash='0'.repeat(64),x=>x.Allocation.lines[0].line_discount.approved=false,
    x=>x.View.state='consumed',x=>x.CommitEvidence.evidence.approval.expires_at=x.View.approved_at
  ]){
    const altered=structuredClone(v);change(altered);
    assert.throws(()=>verify(altered,now),assert.AssertionError);
  }
  const observed=v.Observation.lines[0];
  assert.deepEqual(observed.conditions,v.Request.review.lines[0].conditions);
  assert.equal(observed.conditions.manual.approval_required,true);
  for(const data of [v.Observation,v.View,v.Allocation])
    for(const name of ['account_ref','approver_ref','session_ref','autonomous_ars','supervised_ars','approve_ars','cost','margin'])
      assert(!JSON.stringify(data).includes('"'+name+'"'));
  assert(!JSON.stringify(v.Allocation).includes('approval_ref'));
});

test('approved decimal examples cover a pack, fractional floor, combined caps, exclusion and ties',()=>{
  const {unit_floors,sequential:x,tie}=v.Boundaries;
  for(const {quantity,unit_floor_ars,minimum} of unit_floors) {
    const q=decimal(quantity),floor=cents(unit_floor_ars)*q.n;
    assert(cents(minimum)*q.d>=floor && (cents(minimum)-1n)*q.d<floor);
  }
  const {lines:[first,second,excluded]}=x;
  const percent=(base,p)=>fixed(divide(mul(decimal(base),decimal(p)),decimal('100')));
  assert.equal(percent(first.gross,x.line_percentage),first.line_reduction);
  assert.equal(cents(first.weight),cents(first.gross)-cents(first.line_reduction));
  const eligible=amount(cents(first.weight)+cents(second.weight));
  assert.equal(percent(eligible,x.document_percentage),x.document_reduction);
  assert.equal(excluded.weight,null);
  assert.equal(excluded.document_share,'0.00');
  assert.equal(cents(first.net)+cents(second.net)+cents(excluded.net),cents(x.net));
  for(const order of [[first,second],[second,first]]) {
    const shares=largestRemainder(x.document_reduction,order);
    for(const [i,row] of order.entries())assert.equal(shares[i].amount,row.document_share);
  }
  for(const weights of [tie.weights,[...tie.weights].reverse()]){
    const shares=largestRemainder(tie.discount,weights);
    assert.equal(shares.find(s=>s.amount==='0.01').line_id,tie.winner);
  }
  const total=cents(first.line_reduction)+cents(x.document_reduction);
  assert.equal(total,cents(x.discount_ars));
  assert(total>cents(x.autonomous_ars));
  for(const [limit,used] of [[x.supervised_ars,total],[x.approve_ars,total],
      [x.first_maximum,cents(first.line_reduction)+cents(first.document_share)],
      [x.document_maximum,cents(x.document_reduction)]]){
    assert(used<=cents(limit));assert(used>cents(limit)-1n);
  }
  assert.equal(cents(first.gross)-cents(first.line_reduction)-cents(first.document_share),cents(x.first_floor));
});

test('real Sales jobs, exact commands, native schemas and all positive and negative inputs',()=>{
  const workflow=live(wf).toString();
  const script=live('scripts/sales/validate-manual-discount-v1.sh').toString();
  const suites=corpus(ctx),tests=Object.values(suites).flatMap(s=>s.cases.tests);
  assert.deepEqual([tests.filter(t=>t.valid).length,tests.filter(t=>!t.valid).length],[79,96]);
  const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'node scripts/sales/manual-discount-lint-v1.mjs','node scripts/sales/manual-discount-types-v1.mjs',
    'node scripts/sales/manual-discount-prepare-v1.mjs .ci-artifacts/sales-v2-manual-discount-ci',
    'node scripts/sales/resolved-admission-v1.mjs --revision "$GITHUB_SHA"'];
  const native='sh scripts/sales/validate-manual-discount-v1.sh .ci-artifacts/sales-v2-manual-discount-ci';
  function coverage(content) {
    const {jobs}=parse(content);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    assert(b.needs.includes('validate_sales_contracts'));
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    for(const job of [a,b]){
      assert(!JSON.stringify(job).includes('continue-on-error'));
      assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    }
    const run=a.steps.find(s=>s.name==='Run original validation commands');
    assert.equal(run.if,undefined);
    for(const command of commands)assert.equal(run.run.split('\n').filter(l=>l===command).length,1,command);
    const matches=b.steps.filter(s=>s.run?.endsWith("-ec '"+native+"'"));
    assert.equal(matches.length,1);
    for(const expected of ['--read-only','--network none','--cap-drop ALL',':ro','v16.10.0'])
      assert(matches[0].run.includes(expected));
  }
  coverage(workflow);
  for(const cmd of [...commands,native,'$GITHUB_SHA'])
    assert.throws(()=>coverage(workflow.replaceAll(cmd,'omitted')),assert.AssertionError);
  const requireInputs=sh=>{
    assert(sh.startsWith('#!/bin/sh\nset -eu\n'));
    for(const path of roots.filter(f=>f.endsWith('.schema.json')))
      assert(sh.split('\n').includes('jsonschema metaschema '+path));
    assert.deepEqual(sh.match(/^for suite in (.+); do$/m)?.[1].split(' '),Object.keys(suites));
    assert(sh.includes('jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"'));
  };
  requireInputs(script);
  for(const name of [...Object.keys(suites),...roots.filter(f=>f.endsWith('.schema.json')),'jsonschema test'])
    assert.throws(()=>requireInputs(script.replaceAll(name,'omitted')),assert.AssertionError);
});

test('the private manual profile cannot grant or extend ID-04 authority or change either v3 transport',()=>{
  const profiles=[files.owner,files.private].map(path=>json(path)['x-manual-discount-capture']);
  const prior=[['catalog/http/private/v3/catalog-sale-capture-v3.yaml','captureSaleCatalog','sales-pos','catalog-pricing.sale-capture'],
    ['sales/http/private/v3/sales-catalog-capture-authority-v3.yaml','authorizeSaleCatalogCapture','catalog-pricing','sales-pos.catalog-capture-authority']];
  for(const [index,[path,operationId,caller,audience]] of prior.entries()){
    const spec=JSON.parse(previous(path)),op=Object.values(spec.paths)[0].post;
    const profile=profiles[index];
    assert(live(path).equals(previous(path)));
    assert.equal(op.operationId,operationId);
    assert.equal(profile.operationId,operationId);
    assert.deepEqual([op['x-caller'],op['x-audience']],[caller,audience]);
    assert.deepEqual(op.parameters,[]);
    assert.equal(profile.authority,false);
    assert.equal(profile.legacy_body,'unchanged');
    assert.equal(profile.selector.name,'X-OC-Discount-Capture');
    assert.equal(profile.selector.schema.const,'manual-v1');
    assert.equal(profile.entry_decision_ms,2000);
  }
  assert.deepEqual(profiles[0].selector,profiles[1].selector);
  assert.deepEqual(json('sales/http/shared/v6/sales-resolved-policy-v6.json').id04,['catalog-pricing','inventory','finance']);
  function check(discount,capture,callback,waits,authorized=true,evidence=true){
    const selection=discount?['manual-v1']:[];
    assert.deepEqual(capture,selection);
    assert.deepEqual(callback,selection);
    assert(authorized);
    assert(!discount||evidence);
    let elapsed=0;
    for(const wait of waits){
      elapsed+=wait;
      assert(elapsed<Math.min(2000,v.Actors.valid_for_ms));
    }
  }
  const header=['manual-v1'];
  check(false,[],[],[200,50]);
  check(true,header,header,[1000,799]);
  for(const bad of [[],['manual-v2'],['manual-v1','manual-v1'],['manual-v1, manual-v1']]){
    assert.throws(()=>check(true,bad,header,[1]));
    assert.throws(()=>check(true,header,bad,[1]));
  }
  for(const args of [[false,header,header,[1]],[true,header,header,[1000,800]],
    [true,header,header,[1],false],[true,header,header,[1],true,false]])
    assert.throws(()=>check(...args));
});
