import assert from 'node:assert/strict';
import {isUtf8} from 'node:buffer';
import {constants,createDecipheriv,privateDecrypt,webcrypto} from 'node:crypto';
import {hash,jcs} from '../catalog/security-v1-common.mjs';
import {digest} from './cae-vectors-v1.mjs';
import {result} from './follow-up-vectors-v1.mjs';

// Contract oracles supplied with independent, already verified authority and
// owner state. These do not authenticate people, operate a database or do I/O.
export function disclosed(call,original,current,consumed){
  const {claims,delegation,check,final,release,released,bytes}=call;
  assert.deepEqual(claims,original.claims);
  assert.equal(claims.version,5);
  assert.equal(claims.request_hash,digest(delegation.request));
  assert.equal(claims.invocation_id,delegation.invocation_id);
  assert.deepEqual(check.request,delegation.request);
  assert.equal(check.client_signal,delegation.client_signal);
  assert.deepEqual(check.assignments,original.check.assignments);
  if(check.assignments){
    assert.equal(digest(check.assignments),check.affected_set_sha256);
    assert.equal(final.affected_set_sha256,check.affected_set_sha256);
    assert.deepEqual(current.assignments,check.assignments);
  }
  assert.equal(claims.origin_device_generation,current.generation);
  assert(current.permissions.includes(claims.permission));
  assert.equal(current.actor,claims.account_id);
  assert.equal(current.session,claims.session_id);
  assert.equal(current.membership,claims.membership_id);
  assert.equal(check.delegation_id,claims.jti);
  assert.equal(check.invocation_id,claims.invocation_id);
  assert.deepEqual(final.claims,claims);
  assert.equal(final.challenge,check.challenge);
  assert.equal(final.request_sha256,digest(check));
  assert.equal(final.authorized,true);
  assert.equal(released.authorized,true);
  assert.equal(released.request_sha256,digest(release));
  assert.notEqual(release.challenge,check.challenge);
  assert.equal(released.challenge,release.challenge);
  assert.deepEqual(release.request,check.request);
  assert.equal(release.client_signal,check.client_signal);
  assert.deepEqual(check.outcome,result(claims.action,check.outcome.code,check.outcome.replayed));
  assert.deepEqual(check.outcome,original.check.outcome);
  assert.equal(check.response_sha256,hash(bytes));
  if(check.outcome.code){
    assert.equal(check.preparation??null,null);
    const {status,code,retryable}=check.outcome;
    const problem=JSON.parse(Buffer.from(bytes));
    assert.deepEqual(problem,{status,code,retryable,title:'Solicitud fiscal no completada',
      trace_id:problem.trace_id,instance:'urn:uuid:'+problem.trace_id,type:'urn:opencomerix:problem:'+code});
  }else if(claims.action==='prepareFiscalCertificateUpload')assert.deepEqual(check.preparation,current.preparation);
  for(const value of [check,final,release,released]){
    assert.equal(value.version,5);
    assert.deepEqual(value.outcome,check.outcome);
    assert.equal(value.origin_device_generation,current.generation);
    assert.equal(value.response_sha256,check.response_sha256);
  }
  for(const value of [release,released]){
    assert.equal(value.delegation_id,claims.jti);
    assert.equal(value.invocation_id,claims.invocation_id);
    assert.equal(value.fiscal_decision_id,final.decision_id);
  }
  assert.equal(released.request_hash,claims.request_hash);
  assert(current.elapsed<Math.min(final.valid_for_ms,released.valid_for_ms,current.remaining));
  assert(!consumed.has(final.decision_id));
  consumed.add(final.decision_id);
  return Buffer.from(bytes);
}

// Identity checks only the requested purpose and the current authority at
// lookup. Neither the operation identifier nor the result goes into this call.
export function authorizeOrigin(selection,actor){
  assert(actor.current&&actor.read);
  if(selection.operation_id==='listOwnSales'){
    assert(!Object.hasOwn(selection,'fiscal_result'));
    return;
  }
  assert.equal(selection.operation_id,'acknowledgeOwnSale');
  assert.equal(typeof selection.fiscal_result,'boolean');
  assert.deepEqual(selection.origin,actor.origin);
  if(selection.fiscal_result)assert(actor.fiscalRead);
}

function verifySalesBody(call,owner,list){
  const {request,privateBytes,publicBytes,outcome,release,released}=call;
  const {status,code,replayed}=outcome;
  assert.equal(outcome.response_sha256,hash(privateBytes));
  assert.equal(release.public_response_sha256,hash(publicBytes));
  assert.equal(released.public_response_sha256,release.public_response_sha256);
  const body=JSON.parse(privateBytes);
  if(list){
    assert.deepEqual([status,code,replayed],[200,null,null]);
    assert.deepEqual(body,call.ownerPage);
    assert.equal(publicBytes,jcs(call.publicPage));
    assert.deepEqual(call.ownerPage.items,call.publicPage.items);
    assert(call.publicPage.items.length<=request.limit);
    for(const item of call.publicPage.items)assert.deepEqual(item.origin,owner.origin);
    assert.equal(!!call.publicPage.next_cursor,!!(call.ownerPage.next_cursor||call.page.next_cursor));
    return;
  }
  assert.equal(publicBytes,privateBytes);
  if(code===null){
    assert.equal(status,200);
    assert.equal(typeof replayed,'boolean');
    assert.deepEqual(body,call.receipt);
    assert.deepEqual(call.receipt,{...call.ack,operation_id:owner.operation_id,seen:true});
    return;
  }
  assert(['sales_resource_not_found','sales_version_conflict','sales_state_conflict',
    'sales_idempotency_key_reused','sales_idempotency_request_in_progress'].includes(code));
  assert.equal(status,code==='sales_resource_not_found'?404:409);
  if(code==='sales_state_conflict'||code==='sales_version_conflict')assert.equal(typeof replayed,'boolean');
  else assert.equal(replayed,null);
  assert.match(body.trace_id,/^[a-f0-9]{8}-[a-f0-9]{4}-7[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u);
  assert.deepEqual(body,{status,code,trace_id:body.trace_id,instance:'urn:uuid:'+body.trace_id,
    retryable:code==='sales_idempotency_request_in_progress',type:'urn:opencomerix:problem:'+code,
    title:'Solicitud de venta no completada'});
}

export function verifyTracking(call,owner,currentAt=()=>owner){
  const {query,page,request,delegation,grant,claims,initial,prior,check,decision,release,released}=call;
  const {selection}=query;
  authorizeOrigin(selection,currentAt('lookup'));
  assert.equal(digest(query),page.request_sha256);
  assert.equal(query.challenge,page.challenge);
  assert.equal(page.authorized,true);
  assert.equal(page.invocation_id,query.invocation_id);
  assert.equal(claims.invocation_id,query.invocation_id);
  assert.deepEqual(request.scope,selection.scope);
  assert.equal(request.operation_id,selection.operation_id);
  const list=request.operation_id==='listOwnSales';
  if(list){
    assert.equal(request.limit,selection.limit);
    assert.equal(request.public_cursor_sha256,selection.public_cursor_sha256);
  }else{
    assert.deepEqual(request.origin,selection.origin);
    assert.deepEqual(request.origin,call.ack.origin);
    assert.deepEqual(request.terminal,call.ack.terminal);
    assert.equal(selection.fiscal_result,request.terminal.fiscal!==null);
    assert.equal(request.terminal.commercial_state,selection.fiscal_result?'completed':'rejected');
    assert.equal(request.path,'/api/v1/sales/electronic/operations/'+owner.operation_id+'/acknowledgements');
  }
  assert.deepEqual(page.origin,owner.origin);
  assert.deepEqual(page.origin,request.origin);
  assert.deepEqual(claims.origin,page.origin);
  assert.equal(claims.aud,'sales-pos.sale-follow-up-v1.'+owner.origin.environment+'.user-api');
  assert.deepEqual(claims.scope,{kind:'pos',...request.scope});
  assert.equal(claims.permission,'sales.read');
  assert.equal(claims.action,request.operation_id);
  assert.equal(claims.request_hash,digest(request));
  assert.equal(claims.signal_sha256,hash(query.client_signal));
  assert.equal(claims.lookup_id,page.lookup_id);
  assert.equal(page.lookup_id,request.lookup_id);
  assert.equal(page.lookup_id,released.lookup_id);
  assert.equal(new Set([query,delegation,initial,check,release].map(x=>x.challenge)).size,5);
  for(const [input,answer,phase] of [[delegation,grant,'delegate'],[initial,prior,'prior'],
    [check,decision,'final'],[release,released,'release']]){
    const actor=currentAt(phase);
    authorizeOrigin(selection,actor);
    assert.deepEqual(actor.origin,owner.origin);
    for(const k of ['account_id','session_id','membership_id','organization_id','device_id','origin_device_generation',
      'authorization_version','membership_version','credential_version','security_version'])assert.equal(actor[k],claims[k]);
    const fiscal=list?actor.fiscalRead:selection.fiscal_result;
    assert.equal(claims.fiscal_permission,fiscal?'fiscal.'+actor.origin.environment+'.read':null);
    assert.equal(input.client_signal,query.client_signal);
    assert.equal(input.invocation_id,query.invocation_id);
    assert.equal(answer.invocation_id,query.invocation_id);
    assert.deepEqual(input.request,request);
    assert.equal(answer.challenge,input.challenge);
    assert.equal(answer.request_sha256,digest(input));
  }
  for(const msg of [initial,check,release,released]){
    assert.equal(msg.delegation_id,claims.jti);
    assert.equal(msg.origin_device_generation,claims.origin_device_generation);
  }
  assert.deepEqual(prior.claims,claims);
  assert.deepEqual(decision.claims,claims);
  assert.equal(prior.outcome,null);
  assert.equal(initial.outcome,null);
  assert.equal(prior.authorized,true);
  assert.equal(decision.authorized,true);
  assert.equal(released.authorized,true);
  assert.notEqual(prior.decision_id,decision.decision_id);
  for(const msg of [check,decision,release,released])assert.deepEqual(msg.outcome,call.outcome);
  for(const msg of [release,released])assert.equal(msg.sales_decision_id,decision.decision_id);
  verifySalesBody(call,owner,list);
}

// Browser Web Crypto producer and independent Node decipher. Ephemeral values
// never leave this process. Do not record an envelope or key in a fixture.
export async function seal(key,header,plain){
  const aad=Buffer.from(Buffer.from(jcs(header)).toString('base64url'));
  const cek=webcrypto.getRandomValues(new Uint8Array(32));
  const iv=webcrypto.getRandomValues(new Uint8Array(12));
  const {subtle}=webcrypto;
  try{
    const aes=await subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
    const wrapped=await subtle.encrypt('RSA-OAEP',key,cek);
    const body=Buffer.from(await subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},aes,plain));
    return [aad.toString(),...[wrapped,iv,body.subarray(0,-16),body.subarray(-16)].map(v=>Buffer.from(v).toString('base64url'))].join('.');
  }finally{cek.fill(0);}
}

export function open(key,wire,preparation,current,now){
  const {header,context}=preparation;
  assert(current.active&&current.generation===context.key_generation&&current.kid===context.kid);
  assert(Date.parse(context.created_at)<=now&&now<Date.parse(context.expires_at));
  assert.equal(header.protected_context_sha256,digest(context));
  const parts=wire.split('.');
  assert(parts.length===5&&parts.every(p=>p&&p===Buffer.from(p,'base64url').toString('base64url')));
  const [aad,wrapped,iv,body,tag]=parts.map(p=>Buffer.from(p,'base64url'));
  assert(aad.equals(Buffer.from(jcs({alg:'RSA-OAEP-256',enc:'A256GCM',kid:context.kid,
    key_generation:context.key_generation,challenge_id:context.challenge_id,protected_context_sha256:digest(context)}))));
  assert(iv.length===12&&tag.length===16);
  const cek=privateDecrypt({key,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},wrapped);
  let plain;
  try{
    const cipher=createDecipheriv('aes-256-gcm',cek,iv,{authTagLength:16});
    cipher.setAAD(Buffer.from(parts[0]));
    cipher.setAuthTag(tag);
    plain=cipher.update(body);
    cipher.final();
    assert(plain.length>=1&&plain.length<=1022&&isUtf8(plain)&&!plain.some(n=>[0,10,13].includes(n)));
    return hash(plain);
  }finally{cek.fill(0);plain?.fill(0);}
}
