import assert from 'node:assert/strict';
import {posix} from 'node:path';
import {files,context} from './manual-discount-source-v1.mjs';
import {hash,jcs} from '../catalog/security-v1-common.mjs';
import {amount,cents} from './decimal-v2.mjs';
import {pointer} from './schema-v2.mjs';

// Scope this cache to one corpus. Resolve local definitions once, including
// siblings of $ref. Every emitted suite remains self-contained.
export function resolver(ctx) {
  const docs=new Map(),resolved=new Map();
  function expand(file,part='',stack=[]) {
    const key=file+'#'+part;
    if(resolved.has(key))return resolved.get(key);
    assert(!stack.includes(key)&&/^(?:[a-z-]+\/(?:http|events)|events)\//.test(file),key);
    if(!docs.has(file))docs.set(file,ctx.document(file));
    function walk(input) {
      if(Array.isArray(input))return input.map(walk);
      if(!input||typeof input!=='object')return input;
      const schema=Object.fromEntries(Object.entries(input)
        .filter(([k])=>!['$ref','$id','$schema','$defs'].includes(k)).map(([k,v])=>[k,walk(v)]));
      if(!input.$ref)return schema;
      assert(!/[:%\\]|^\//.test(input.$ref));
      const [path,fragment='']=input.$ref.split('#');
      const target=expand(path?posix.join(posix.dirname(file),path):file,fragment,[...stack,key]);
      return Object.keys(schema).length?{allOf:[target,schema]}:target;
    }
    const result=walk(pointer(docs.get(file),part));
    resolved.set(key,result);
    return result;
  }
  return expand;
}

export const size=value=>Buffer.byteLength(JSON.stringify(value));
export function maximum(original) {
  const version=structuredClone(original);
  const {operators,limits}=version;
  while(size(version)<63700)operators.push({account_ref:'test-'+operators.length+'x'.repeat(100),limits});
  const extra=64000-size(version);
  for(let i=1,left=extra;left>0;i++){
    const n=Math.min(left,200-operators[i].account_ref.length);
    operators[i].account_ref+='x'.repeat(n);
    left-=n;
  }
  assert.equal(size(version),64000);
  return version;
}

export function replacement(originals) {
  const [,change]=structuredClone(originals);
  const {previous,next}=change.payload;
  previous.value=maximum(previous.value);
  next.value=structuredClone(previous.value);
  next.value.limits.supervised_ars='4.00';
  change.payload.author_ref='x'.repeat(200);
  change.payload.change_reason='X'.repeat(64);
  return change;
}

const digest=value=>hash(jcs(value));

// Recompute bindings in dependency order so semantic negatives can carry
// internally consistent hashes, including the final v6 request and capture.
export function refresh(v) {
  const {proposal,review,finalization_key}=v.Request??v.Normalized;
  const {lines,conditions,document}=v.Capture;
  const {callback,evidence}=v.Binding;
  const {terms}=evidence;
  const input=v.CommitEvidence,b=input.evidence;
  const {request}=v.Commit,{authorization,discount_authority}=v.Result;
  const pricing_bundle_version=digest({lines,conditions,document});
  for(const target of [v.Capture,v.Allocation,terms])target.pricing_bundle_version=pricing_bundle_version;
  b.terms=structuredClone(terms);
  review.proposal_sha256=digest(proposal);
  b.intent_sha256=digest({finalization_key,proposal,review,requester_ref:terms.requester_ref,
    pricing_bundle_version,policy_version:terms.policy_version});
  if(v.Request){
    v.Bundle.terms={...terms,approver:null};
    v.Bundle.conditions=structuredClone(conditions);
    v.Bundle.document=structuredClone(document);
    for(const target of [v.View,v.Decision,v.DecisionView])target.intent_sha256=b.intent_sha256;
    v.Delegate.request.body_sha256=digest(v.Request);
    v.Check.request=structuredClone(v.Delegate.request);
    const action=digest(v.Delegate.request);
    for(const target of [v.Before,v.DelegationClaims,v.Authorized,v.Proof,v.Proven])target.action_sha256=action;
  }
  v.Reviewed={...structuredClone(review),proposal_sha256:digest(v.Final.proposal)};
  v.Final.review_sha256=digest(v.Reviewed);
  request.body.discounts_sha256=digest(v.Final.proposal.discounts);
  request.body.body_sha256=input.body_sha256=digest(v.Final);
  discount_authority.approvals=[...request.body.approvals];
  const requestHash=digest(request);
  for(const target of [authorization,authorization.stock_difference,v.CaptureRequest,v.Capture,
    callback,input,v.PendingBinding])target.request_hash=requestHash;
  callback.capture_fingerprint=evidence.capture_request_sha256=digest(v.CaptureRequest);
  v.Actors.callback=structuredClone(callback);
  evidence.capture_sha256=digest(v.Capture);
  v.Bound.evidence_sha256=b.evidence_sha256=digest(evidence);
  discount_authority.allocation_sha256=input.allocation_sha256=v.Commit.allocation_sha256=digest(v.Allocation);
  v.PendingBinding.binding_sha256=digest(input);
  return v;
}

// Independent synthetic histories. Same gross, total, selection and payment.
// Only the split, policy and presence of an approval vary.
export function authorityCase(base,originals,sample) {
  const v=structuredClone(base);
  const {mandatory,autonomous_ars,supervised_ars,approve_ars,line,document,maximum_ars}=sample;
  const supervised=approve_ars!==null;
  const policy=structuredClone(originals[0].payload.next.value);
  Object.assign(policy.limits,{autonomous_ars,supervised_ars});
  if(supervised)policy.operators[0].limits.approve_ars=approve_ars;
  Object.assign(policy.commercial,{approval_required:mandatory,document_eligible:!!document});
  const {conditions}=v.Capture;
  const observation=v.Observation.lines[0].conditions;
  const row=v.Allocation.lines[0];
  observation.manual.approval_required=conditions[0].manual.approval_required=mandatory;
  observation.document_eligible=conditions[0].document_eligible=row.document_eligible=!!document;
  row.discount_rule=structuredClone(conditions[0].manual);
  row.line_discount.approved=supervised;
  row.line_discount.value.amount_ars=row.line_discount.amount=row.line_discount.theoretical=line;
  const {proposal,review,finalization_key}=v.Request;
  const discount=proposal.discounts.lines[0].proposal;
  discount.value.amount_ars=line;
  if(document){
    const rule_id=proposal.context.organization_id;
    policy.document={maximum_ars:'10.00',approval_required:false,reason_codes:['SYNTHETIC']};
    v.Capture.document={...structuredClone(conditions[0].manual),rule_id,...policy.document};
    v.Allocation.document_rule=structuredClone(v.Capture.document);
    observation.document={rule_id,version:1,approval_required:false};
    v.Observation.document_reason_codes=['SYNTHETIC'];
    proposal.discounts.document={...discount,value:{amount_ars:document}};
    const weight=amount(cents(row.gross_amount)-cents(line));
    row.document_allocation={weight,theoretical:document,assigned:document,residue:'0.00'};
    v.Allocation.document_discount={...row.line_discount,value:{amount_ars:document},
      base:weight,theoretical:document,amount:document};
    v.View.summary.document_reason_code=discount.reason_code;
  }
  for(const target of [v.Observe,review,v.View.summary])
    Object.assign(target.lines[0],{line_discount:line,document_discount:document??'0.00'});
  review.lines[0].conditions=structuredClone(observation);
  v.Observation.approval_needed=v.CommitEvidence.evidence.approval_required=supervised;
  const {terms}=v.Binding.evidence;
  Object.assign(terms,{autonomous_ars,supervised_ars});
  v.Result.discount_authority.maximum_ars=maximum_ars;
  v.Final.proposal=structuredClone(proposal);
  const discounts=v.Final.proposal.discounts;
  if(supervised){
    terms.approver.approve_ars=approve_ars;
    v.DecisionView.summary=structuredClone(v.View.summary);
    discounts.lines[0].proposal.approval_ref=v.View.approval_ref;
    if(document)discounts.document.approval_ref=v.View.approval_ref;
  }else{
    terms.approver=v.Actors.approver_ref=v.CommitEvidence.evidence.approval=null;
    v.Normalized={proposal,review,finalization_key};
    for(const key of ['Request','Decision','DecisionView','View','Before','Bundle','Delegate',
        'Delegated','DelegationClaims','Check','Authorized','Proof','Proven'])delete v[key];
  }
  const reductions=[discounts.lines[0].proposal,discounts.document].filter(Boolean);
  v.Commit.request.body.approvals=[...new Set(reductions.map(d=>d.approval_ref).filter(Boolean))];
  v.history=structuredClone(originals);
  v.history[0].payload.next.value=policy;
  v.history[1].payload.previous.value=structuredClone(policy);
  return refresh(v);
}

export function corpus(ctx=context()) {
  const expand=resolver(ctx),suites={};
  const {originals}=ctx.document(files.examples),v=ctx.document(files.vectors);
  const [first,second]=originals,wide=replacement(originals);
  const variants=v.AuthorityCases.map(sample=>authorityCase(v,originals,sample));
  const alter=(value,...mutations)=>mutations.map(m=>{const item=structuredClone(value);m(item);return item;});
  function suite(key,name,positive,negative,fragment=name) {
    assert(positive.length && negative.length && !suites[name]);
    const target='https://contracts.opencomerix.example/tests/manual-discount/'+name;
    const schema={$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,
      ...expand(files[key],fragment?'/$defs/'+fragment:'')};
    const tests=[...positive,...negative].map((data,i)=>({description:name+' '+i,valid:i<positive.length,data}));
    suites[name]={schema,cases:{target,tests}};
  }
  const extension=structuredClone(first);
  extension.payload.extensions={source_note:'TEST'};
  const malformed=alter(first,e=>delete e.payload.previous,e=>delete e.payload.change_reason,
    e=>e.payload.author_ref='private@example.invalid',e=>e.payload.next.value.commercial.unit_floor_ars='0.00',
    e=>e.payload.scope='branch',e=>e.branch_id=null,e=>e.schema_version=2,e=>e.producer='sales-pos',
    e=>e.payload.previous.value.enabled=true,e=>delete e.causation_id,e=>e.payload.next.value.operators[0].name='x');
  suite('change','Producer',[first,second,wide],[extension,...malformed],null);
  suite('consumer','Consumer',[first,second,wide,extension],[...malformed,
    ...alter(extension,e=>e.payload.extensions.extra=true,e=>e.payload.extensions.source_note=1)],null);
  const revision=first.payload.next;
  const read={organization_id:first.organization_id,key:first.payload.key,revision};
  suite('policy','Read',[read,{...read,revision:first.payload.previous}],
    alter(read,x=>x.key='sales.manual_discount.max_pct',x=>x.revision.version=0));
  const replace={expected_version:0,value:revision.value,change_reason:null};
  suite('policy','Replace',[replace,{...replace,value:second.payload.next.value,change_reason:'TEST'},
    ...variants.map(x=>({...replace,value:x.history[0].payload.next.value}))],
    alter(replace,x=>x.expected_version=-1,x=>delete x.value.limits,x=>x.value.limits.approve_ars=1,
      x=>x.value.commercial.reason_codes.push('SYNTHETIC'),x=>delete x.value.commercial.unit_floor_ars,
      x=>x.value.valid_to='bad',x=>x.change_reason='free text',x=>x.author_ref='forbidden'));
  const cases={
    actions:{
      Request:[x=>x.proposal.discounts.lines[0].proposal.approval_ref=v.View.approval_ref,
        x=>x.proposal.discounts.lines=[],x=>delete x.finalization_key,x=>x.intent='preview',
        x=>x.proposal.discounts.lines[0].proposal.value={percentage:'100'}],
      View:[x=>x.state='cancelled',x=>x.state='expired',x=>x.summary.requester_ref='x',x=>x.summary.floor_ars='0.01'],
      DecisionView:[x=>x.approval_ref=v.View.approval_ref],
      Decision:[x=>x.decision='yes',x=>x.approver='x',x=>delete x.intent_sha256],
      Actors:[x=>x.valid_for_ms=2001,x=>delete x.callback.request_hash],
      Binding:[x=>delete x.evidence.capture_sha256,x=>delete x.callback.capture_fingerprint],
      Bound:[x=>x.bound=false,x=>delete x.evidence_sha256]
    },
    catalog:{
      Observe:[x=>x.actor='x',x=>delete x.scope.pos_id],
      Observation:[x=>x.lines[0].maximum_ars='1.00',x=>x.cost='1',x=>delete x.approval_needed],
      Before:[x=>delete x.action_sha256,x=>x.approver_ref='x'],
      Bundle:[x=>delete x.terms.supervised_ars,x=>x.terms.autonomous_ars='0.001',x=>delete x.conditions[0].manual.floor_ars]
    },
    authorization:{
      Delegate:[x=>delete x.client_signal,x=>x.request.method='GET',x=>x.request.idempotency_key=null],
      Delegated:[x=>delete x.expires_at,x=>x.delegation_jwt='bad'],
      Check:[x=>x.scope.branch_id=null,x=>delete x.delegation_jwt],
      Authorized:[x=>x.authorized=false,x=>x.permission='sales.finalize',x=>x.valid_for_ms=0],
      Proof:[x=>delete x.lines_sha256,x=>x.session='bad'],
      Proven:[x=>delete x.requester_ref,x=>x.valid_for_ms=2001],
      DelegationClaims:[x=>x.aud='gateway-bff',x=>x.type='service',x=>delete x.organization_id],
      CommitEvidence:[x=>delete x.issuer_decision_ref,x=>delete x.recipient_decision_ref,
        x=>delete x.evidence.evidence_sha256,x=>delete x.evidence.approval.approver.session_ref],
      PendingBinding:[x=>x.authorized=true,x=>delete x.binding_sha256,x=>delete x.attempt_id],
      Commit:[x=>delete x.issuer_decision_ref,x=>delete x.recipient_decision_ref,
        x=>x.request.body.has_discount=false,x=>x.binding_ref='extra'],
      Result:[x=>x.discount_authority=null,x=>delete x.attempt_id,
        x=>x.authorization.authorized=false,x=>delete x.discount_authority.authorization_ref]
    }
  };
  for(const [key,group] of Object.entries(cases))for(const [name,mutations] of Object.entries(group)) {
    const value=v[name],positive=[value];
    for(const variant of variants)if(variant[name]&&!positive.some(p=>jcs(p)===jcs(variant[name])))
      positive.push(variant[name]);
    if(name==='DecisionView')positive.push({...value,state:'rejected',approved_at:null,expires_at:null});
    if(name==='View') {
      for(const state of ['pending','rejected','invalidated','expired','consumed'])
        positive.push({...value,state,approval_ref:null,approved_at:null,expires_at:null});
      positive.push({...value,approval_ref:null});
    }
    if(name==='Decision')positive.push({...value,decision:'reject'});
    suite(key,name,positive,alter(value,...mutations));
  }
  return suites;
}
