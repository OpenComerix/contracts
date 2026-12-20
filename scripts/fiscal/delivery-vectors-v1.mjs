import assert from 'node:assert/strict';
import {hash} from '../catalog/security-v1-common.mjs';
import {files as cae} from './cae-source-v1.mjs';
import {change,digest,humanCase,problem,resolver,terminal,uid} from './cae-vectors-v1.mjs';
import {files,read} from './delivery-source-v1.mjs';

const sample=read(files.cases);
const invalid=(value,...edits)=>edits.map(edit=>change(value,edit));
const extra=value=>value.unexpected=true;
export const tokenPath='/internal/identity/oauth/token';
export const profiles=read(files.auth).paths[tokenPath].post['x-fiscal-delivery-workloads'];
export const content=variant=>Buffer.from('synthetic bytes for '+variant,'ascii');

// Synthetic digests demonstrate binding, not PDF generation or live credentials.
export function material(){
  const {intention}=read(cae.cases);
  const {state:transition}=terminal(true);
  const {operation_id}=intention.key,{document_id}=transition.result.payload;
  const original={version:1,profile:'CAE_LAB',intention,transition,
    request_sha256:digest('request'),observation_sha256:digest('observation'),
    issued_on:intention.snapshot.fiscal_context.requested_fiscal_date,fiscal_point:1,
    document_type:'006',number:1,cae:'00000000000000',cae_expires_on:'2026-12-26',
    total_ars:intention.snapshot.totals.commercial_total};
  const identity={document_id,original_sha256:digest(original),representation_id:uid(911),
    template_id:uid(912),template_version:1};
  const variant=(name,watermark)=>({variant:name,watermark,content_type:'application/pdf',
    content_bytes:content(name).length,content_sha256:hash(content(name))});
  const manifest={version:1,profile:'CAE_LAB',operation_id,...identity,paper:'A4',
    orientation:'portrait',language:'es-AR',notice:'LABORATORIO · SIN VALIDEZ FISCAL',
    engine:'pdfkit',engine_version:'0.21.0',resources:{template_sha256:digest('template'),
      font:'Noto Sans',version:'2.015',regular_sha256:digest('regular'),bold_sha256:digest('bold')},
    original:variant('original','ORIGINAL'),copy:variant('copy','REIMPRESIÓN')};
  const binding={...identity,representation_sha256:digest(manifest)};
  return {original,manifest,binding};
}

export function transfer(variant='original',purpose='preview'){
  const {binding,manifest}=material();
  const {operation_id,delivery_id,copy_id}=sample;
  const {content_type,content_bytes,content_sha256}=manifest[variant];
  const body={...binding,variant,purpose,copy_id:variant==='copy'?copy_id:null};
  const prepared={operation_id,delivery_id,...body,content_type,content_bytes,content_sha256,
    prepared_at:'2026-12-16T16:05:00.000Z',expires_at:'2026-12-16T16:10:00.000Z'};
  return {body,prepared};
}

export function example(operation_id='downloadFiscalDelivery',variant='copy',purpose='preview',offsetSeconds=0){
  const {body,prepared}=transfer(variant,purpose);
  const {resource,delegation:{client_signal},signed:prior}=humanCase();
  const {branch_id,pos_id,organization_id}=resource;
  const action=read(files.policy).actions[operation_id],post=action.method==='POST';
  const status=operation_id==='getFiscalOutputStatus';
  const path=action.path.replace('{operation_id}',resource.operation_id).replace('{delivery_id}',prepared.delivery_id);
  const request={canonicalization_version:'fiscal-delivery-request-v1',operation_id,method:action.method,
    path,query:{branch_id,pos_id},media_type:status?'application/json':'application/pdf',
    purpose:status?'status':purpose,variant:status?null:variant,
    delivery_sha256:post||status?null:digest(prepared),body:post?{body_sha256:digest(body)}:null,
    idempotency_key:post?uid(919):null};
  const {step_up_expires_at,...claims}=prior;
  const delegation={request,client_signal};
  // Each synthetic invocation has its own issuance and two independent decisions.
  // The retained preparation and its original expiry do not move with the check.
  const iat=prior.iat+offsetSeconds;
  const serial=1000+offsetSeconds*3;
  const signed={...claims,iat,exp:iat+60,jti:uid(serial),action:operation_id,
    aud:'fiscal-arca.delivery-api',request_hash:digest(request),
    copy_authorized:variant==='copy',grant_version:1};
  const releaseRequest={...delegation,delegation_id:signed.jti};
  const check={...releaseRequest,organization_id,scope:signed.scope};
  const decision={decision_id:uid(serial+1),checked_at:new Date(iat*1000).toISOString(),
    valid_for_ms:2000,authorized:true};
  const authorization={...decision,claims:structuredClone(signed)};
  const release={...decision,decision_id:uid(serial+2),delegation_id:signed.jti,
    request_hash:signed.request_hash,copy_authorized:signed.copy_authorized};
  return structuredClone({delegation,signed,check,authorization,releaseRequest,release,body,prepared});
}

export function corpus(){
  const expand=resolver(),suites={};
  function add(name,file,def,valid,negative){
    const schema=expand(file,def.startsWith('/')?def:'/$defs/'+def);
    assert(valid.length&&negative.length);
    const tests=[...valid,...negative].map((data,i)=>({data,valid:i<valid.length,description:name+' '+i}));
    suites[name]={schema,tests};
  }
  const {original,manifest,binding}=material();
  const {operation_id,copy_id,malformed,content_limits,purposes}=sample;
  add('Original',files.original,'Original',[original],invalid(original,
    x=>x.document_type='001',x=>delete x.transition.evidence_ref,x=>x.transition.state='rejected',
    x=>x.transition.result.status='failed',x=>x.intention.environment='production',
    x=>x.intention.snapshot.fiscal_context.recipient.recipient.case='CFA',
    x=>x.intention.snapshot.fiscal_context.issuer.capture.result.vat_condition='exempt',
    x=>delete x.intention.key.original_sha256,x=>x.cae='abc',x=>x.total_ars=121,extra));
  add('Manifest',files.original,'Manifest',[manifest],invalid(manifest,
    x=>x.copy.watermark='ORIGINAL',x=>x.original.variant='copy',x=>x.copy.copy_id=copy_id,
    x=>x.copy.content_bytes=4194305,x=>delete x.resources.bold_sha256,
    x=>delete x.notice,x=>x.paper='Letter',x=>x.template_version=0,extra));
  const transfers=purposes.flatMap(p=>['original','copy'].map(variant=>transfer(variant,p)));
  const {body,prepared}=transfers[0],{expires_at,prepared_at}=prepared;
  const available={operation_id,available:true,...binding,original:'available',own_copy:null};
  const exposed={...available,original:'possibly_disclosed'};
  const statuses=[{operation_id,available:false,original:null,own_copy:null},available,
    {...available,original:'prepared',expires_at},exposed,
    ...[{state:'pending'},{state:'prepared',expires_at},{state:'possibly_disclosed',accessed_at:prepared_at}]
      .map(own=>({...exposed,own_copy:{...own,copy_id}}))];
  add('OutputStatus',files.dto,'OutputStatus',statuses,invalid(statuses[4],
    x=>x.own_copy.reason='restricted',x=>x.own_copy.actor_id=uid(922),x=>x.original='available',
    x=>x.own_copy.delivery_id=prepared.delivery_id,x=>x.original='printed',x=>x.available=false,extra));
  const crossed=value=>malformed.map(edit=>({...value,...edit}));
  add('Prepare',files.dto,'Prepare',transfers.map(t=>t.body),[...crossed(body),...invalid(body,
    x=>x.purpose='prefetch',x=>delete x.representation_sha256,x=>x.template_version=0,extra)]);
  const sizes=list=>list.map(content_bytes=>({...prepared,content_bytes}));
  add('Prepared',files.dto,'Prepared',[...transfers.map(t=>t.prepared),...sizes(content_limits.valid)],
    [...crossed(prepared),...sizes(content_limits.invalid),...invalid(prepared,x=>delete x.delivery_id,
      x=>x.content_sha256='x',x=>x.content_type='text/html',x=>delete x.expires_at,extra)]);
  const scenarios=Object.keys(read(files.policy).actions).flatMap(id=>['original','copy'].map(v=>example(id,v)));
  const values=field=>scenarios.map(row=>row[field]);
  const {delegation,signed,check,authorization,releaseRequest,release}=example();
  const post=example('prepareFiscalDelivery').delegation;
  add('DelegationRequest',files.identity,'DelegationRequest',values('delegation'),[
    ...invalid(delegation,x=>x.request.path+='/',x=>x.request.operation_id='prepareFiscalDelivery',
      x=>x.request.method='HEAD',x=>x.request.media_type='application/json',x=>x.request.purpose='auto',
      x=>x.request.delivery_sha256=null,x=>delete x.request.query.pos_id,x=>x.request.query.pos_id=[uid(931)],
      x=>x.request.query.extra='',x=>x.request.idempotency_key=uid(930),x=>x.client_signal='',extra),
    ...invalid(post,x=>x.request.body=null,x=>x.request.idempotency_key=null,x=>x.request.delivery_sha256=digest('bad'))]);
  add('Delegation',files.identity,'Delegation',values('signed'),invalid(signed,x=>x.scope={kind:'organization'},
    x=>x.aud='fiscal-arca.user-api',x=>x.action='createFiscalCopy',x=>x.grant_version=0,
    x=>delete x.copy_authorized,x=>delete x.mfa_verified_at,extra));
  add('AuthorizationRequest',files.identity,'AuthorizationRequest',values('check'),invalid(check,
    x=>delete x.organization_id,x=>delete x.delegation_id,x=>delete x.scope.branch_id,extra));
  add('Authorization',files.identity,'Authorization',values('authorization'),invalid(authorization,
    x=>x.authorized=false,x=>x.valid_for_ms=0,x=>x.valid_for_ms=2001,x=>delete x.claims.session_id,extra));
  const legacy=id=>{const {delegation,signed}=humanCase(id);return {...delegation,delegation_id:signed.jti};};
  add('ReleaseRequest',files.identity,'ReleaseRequest',[...values('releaseRequest'),
    ...['getFiscalStatus','getFiscalDocument','getFiscalRepresentation','createFiscalCopy'].map(legacy)],
    [legacy('getFiscalConfiguration'),legacy('putFiscalConfiguration'),...invalid(releaseRequest,
      x=>delete x.client_signal,x=>delete x.delegation_id,extra)]);
  add('Release',files.identity,'Release',[release],invalid(release,x=>x.authorized=false,
    x=>x.valid_for_ms=2001,x=>delete x.request_hash,x=>delete x.copy_authorized,extra));
  for(const {caller,audience,operationId,claims} of profiles){
    const name=claims.$ref.split('/').at(-1);
    const valid={iss:signed.iss,jti:uid(939),iat:signed.iat,exp:signed.iat+300,type:'service',
      caller,aud:audience,purpose:operationId,workload_credential_version:'synthetic_00000001'};
    add(name,files.identity,name,[valid],invalid(valid,x=>x.caller='sales-pos',x=>x.aud='other',
      x=>x.purpose='getFiscalStatus',x=>delete x.workload_credential_version,x=>delete x.jti,extra));
  }
  const errors=read(files.errors).errors;
  add('Error','common/errors/v13/error-catalog-v13.schema.json','/properties/errors/items',errors,
    invalid(errors[0],x=>delete x.owner,x=>delete x.code));
  const problems=name=>'/components/responses/'+name+'/content/application~1problem+json/schema';
  for(const [name,file] of [['Problem409Mutation',files.public],['Problem409',files.public],['Delegation401',files.authority]]){
    const spec=expand(file,problems(name)),properties=spec.allOf[1].properties;
    const valid=properties.code.enum.map(code=>problem(code,properties.status.const,code.endsWith('_in_progress')));
    add(name,file,problems(name),valid,valid.flatMap((p,i)=>invalid(p,x=>x.retryable=!x.retryable,
      x=>x.type=valid[(i+1)%valid.length].type,x=>x.status=500)));
  }
  return suites;
}
