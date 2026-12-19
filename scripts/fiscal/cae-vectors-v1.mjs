import assert from 'node:assert/strict';
import {posix} from 'node:path';
import {pointer} from '../sales/schema-v2.mjs';
import {hash,jcs} from '../catalog/security-v1-common.mjs';
import {files,read} from './cae-source-v1.mjs';

export const digest=value=>hash(jcs(value));
export const uid=i=>'019b2aa0-0000-7000-8000-'+String(i).padStart(12,'0');
export const change=(value,edit)=>{const copy=structuredClone(value);edit(copy);return copy;};

// Resolve only reachable fragments of the local, acyclic schemas. A sibling
// of $ref constrains the same instance, including in Draft 2020-12.
export function resolver() {
  const documents=new Map(),cache=new Map();
  return function expand(file,part='',stack=[]) {
    assert(/^(?:[a-z-]+\/(?:http|events|commands|errors)\/|(?:events|commands)\/)/u.test(file),file);
    const key=file+'#'+part;
    assert(!stack.includes(key),'CAE_CYCLE');
    if(cache.has(key))return cache.get(key);
    if(!documents.has(file))documents.set(file,read(file));
    function walk(value) {
      if(Array.isArray(value))return value.map(walk);
      if(!value||typeof value!=='object')return value;
      const out=Object.fromEntries(Object.entries(value)
        .filter(([k])=>!['$schema','$id','$ref','$defs'].includes(k)).map(([k,v])=>[k,walk(v)]));
      if(!value.$ref)return out;
      assert(!/[:%\\]|^\//u.test(value.$ref),'CAE_LOCAL');
      const [relative,p='',...extra]=value.$ref.split('#');
      assert.equal(extra.length,0);
      const target=relative?posix.join(posix.dirname(file),relative):file;
      const resolved=expand(target,p,[...stack,key]);
      return Object.keys(out).length?{allOf:[resolved,out]}:resolved;
    }
    const expanded=walk(pointer(documents.get(file),part));
    cache.set(key,expanded);
    return expanded;
  };
}

export function terminal(accepted) {
  const {result,notice}=read(files.cases);
  if(accepted){
    result.status='succeeded';
    delete result.error_code;
    result.payload.document_id=uid(520);
    notice.event_type='fiscal.document.authorized.v2';
    notice.payload.result_sha256=digest(result);
  }
  const {step,result_revision:revision,transition_id}=result.payload;
  const state={step,state:accepted?'authorized':'rejected',revision,transition_id,
    evidence_ref:uid(600),changed_at:result.occurred_at,result,result_sha256:digest(result)};
  return {result,notice,state};
}

// Generate syntactically valid, unissued examples only. No credential or URL.
export function humanCase(id='getFiscalStatus',which=0,replacing=false){
  const {actions}=read(files.policy);
  const {setting,copy,intention:{key}}=read(files.cases);
  const action=actions[id],pos=action.scope==='pos';
  const operations=[{...key},{...key,pos_id:uid(801),operation_id:uid(802)}];
  const resource=operations[which];
  const {branch_id,pos_id,operation_id,organization_id}=resource;
  const query=pos?{branch_id,pos_id}:{};
  const scope=pos?{kind:'pos',...query}:{kind:'organization'};
  const scopes=operations.map(({branch_id,pos_id})=>({kind:'pos',branch_id,pos_id}));
  const path=action.path.replace('{operation_id}',operation_id).replace('{certificate_id}',uid(803));
  const body={...setting,content_bytes:123,content_sha256:digest('synthetic')};
  const payload=({
    createFiscalCopy:copy,prepareFiscalCertificateUpload:{...body,replaces_certificate_id:replacing?uid(803):null},
    revokeFiscalCertificate:setting,createFiscalCertificate:{...body,upload_id:uid(804)},
    replaceFiscalCertificate:{...body,upload_id:uid(805)},
    putFiscalConfiguration:{...setting,branch_id,pos_id,device_id:key.device_id,fiscal_point:1,document_types:['006']}
  })[id]??null;
  const upload=id==='prepareFiscalCertificateUpload';
  const request={canonicalization_version:'fiscal-request-v1',operation_id:id,method:action.method,path,query,
    body:payload?{body_sha256:digest(payload),...(upload?{upload_action:replacing?'replace':'create'}:{})}:null,
    idempotency_key:payload?uid(806):null};
  const iat=Date.parse('2026-12-16T16:05:00.000Z')/1000;
  const current={account_id:uid(807),session_id:uid(808),device_id:key.device_id,membership_id:uid(809),
    credential_version:1,security_version:1,membership_version:1,authorization_version:1,organization_id,
    mfa_verified_at:new Date(iat*1000-1000).toISOString(),
    step_up_expires_at:action.step_up?new Date(iat*1000+20000).toISOString():null};
  const permission=upload&&replacing?action.replace_permission:action.permission;
  const signed={...current,iss:'https://identity.internal.example',aud:'fiscal-arca.user-api',caller:'gateway-bff',
    jti:uid(810+which),iat,exp:iat+60,scope,action:id,permission,request_hash:digest(request)};
  const delegation={request,client_signal:'v1.'+'A'.repeat(43)};
  const check={...delegation,delegation_id:signed.jti,organization_id,scope};
  const decision={authorized:true,decision_id:uid(815),checked_at:new Date(iat*1000).toISOString(),
    valid_for_ms:2000,step_up_valid_for_ms:action.step_up?2000:0,claims:structuredClone(signed)};
  return structuredClone({delegation,signed,check:structuredClone(check),decision,resource,payload,current,
    grants:{active:true,scopes,reauthenticated:action.step_up,password_checked_at:iat*1000-880000,
      permissions:[permission],expires_at:iat*1000+60000},elapsed:1999});
}

export function problem(code,status,retryable=false){
  return {code,status,retryable,type:'urn:opencomerix:problem:'+code,title:'Request could not be processed',
    instance:'urn:uuid:'+uid(820),trace_id:uid(821)};
}

export const transientFields=['capture','proof','input','attempt_id','delegation_id','request_hash','issuer_sha256','input_sha256'];

export function corpus(expand=resolver()) {
  const {original,preparation,intention,command,copy,setting}=read(files.cases);
  const {snapshot,key}=intention;
  const {request:capture,commercial:address,issuer}=preparation;
  const out={};
  function suite(name,file,def,valid,invalid){
    const schema=expand(file,def?.startsWith('/')?def:def?'/$defs/'+def:'');
    const tests=[...valid,...invalid].map((data,i)=>({description:name+' '+i,data,valid:i<valid.length}));
    out[name]={schema,tests};
  }
  const invalid=(v,...edits)=>edits.map(edit=>change(v,edit));
  const bad=x=>x.secret='forbidden';
  const originalFile='sales/events/v4/sales.sale.completed.v4.schema.json';
  suite('Original',originalFile,null,[original],invalid(original,x=>x.event_type='sales.sale.completed.v3'));
  const forbidden=transientFields.map(k=>x=>x.snapshot[k]=k==='capture'?capture:
    (capture[k]??capture.proof[k]));
  const projections=['250','250.5','999999999999.99'].map(text=>
    change(intention,x=>x.snapshot.lines[0].unit_price=text));
  const badProjections=['0','-1','250.123','1000000000000'].map(text=>
    change(intention,x=>x.snapshot.lines[0].unit_price=text));
  suite('Intention',files.binding,'Intention',[intention,...projections],[
    ...invalid(intention,x=>delete x.snapshot.commercial,x=>delete x.snapshot.establishment.activity_started_on,
      x=>delete x.snapshot.fiscal_context.requested_fiscal_date,x=>x.key.revision=0,x=>x.key.original_sha256='abc',
      x=>x.snapshot.fiscal_context.fiscal_status='authorized',x=>x.environment='production',...forbidden),
    ...badProjections]);
  const get='/paths/~1internal~1sales~1cae~1{operation_id}/get/responses/200/content/application~1json/schema';
  suite('GetIntention',files.sales,get,[intention],invalid(intention,...forbidden));
  const sample=original.payload.lines[0].catalog;
  suite('CatalogPrice','catalog/http/shared/v1/catalog-sale-capture-v1.schema.json','CommercialSnapshot',
    [sample,...projections.map(x=>({...sample,unit_price:x.snapshot.lines[0].unit_price}))],
    badProjections.map(x=>({...sample,unit_price:x.snapshot.lines[0].unit_price})));
  suite('Capture',files.identity,'CaptureRequest',[capture],invalid(capture,
    x=>delete x.proof.request_hash,x=>delete x.proof.issuer_sha256,x=>x.proof.input_sha256='bad',bad));
  suite('Address',files.identity,'AddressResponse',[address],invalid(address,
    x=>x.snapshot.source='tax-compliance',x=>delete x.snapshot.revision_id,x=>delete x.snapshot.address.street));
  suite('Issuer',files.issuer,'Response',[issuer],invalid(issuer,
    x=>delete x.snapshot.establishment.source_ref,x=>delete x.snapshot.establishment.activity_started_on,
    x=>delete x.snapshot.issuer.capture.result.fiscal_address,x=>x.decision.valid_for_ms=2001));
  const {command_id,correlation_id,requested_at,payload:{binding,deadline_at}}=command;
  const step={command_id,correlation_id,requested_at,binding,deadline_at};
  const decision={authorized:true,decision_id:uid(721),step,valid_for_ms:2000,
    checked_at:new Date(Date.parse(requested_at)+100).toISOString()};
  suite('Step',files.binding,'Decision',[decision],invalid(decision,
    x=>x.authorized=false,x=>x.valid_for_ms=0,x=>x.valid_for_ms=2001,x=>delete x.step.command_id));
  const withHint=value=>change(value,x=>x.payload.delivery_hint='replay');
  suite('Command',files.command,null,[command],invalid(command,x=>x.target='sales-pos',
    x=>x.producer='gateway-bff',x=>x.schema_version=2,x=>delete x.payload.binding.key.attempt_id,
    x=>x.payload.delivery_hint='replay',bad));
  const readers=[command],states=[],results=[];
  const negatives=[],badStates=[];
  for(const ok of [false,true]){
    const {state,result,notice}=terminal(ok);
    states.push(state);results.push(result);readers.push(notice,result);
    suite(ok?'Authorized':'Rejected',ok?files.authorized:files.rejected,null,[notice],
      invalid(notice,x=>x.producer='sales-pos',x=>x.payload.target='fiscal-arca',x=>delete x.payload.result_id,
        x=>x.payload.document_id=uid(520),x=>x.branch_id=key.branch_id,x=>x.schema_version=2,
        x=>x.payload.cae='00000000000000',x=>x.payload.soap='forbidden',x=>x.payload.delivery_hint='live'));
    negatives.push(...invalid(result,x=>x.retryable=true,x=>x.status='unknown',x=>delete x.result_id,
      x=>x.payload.target='gateway-bff',x=>delete x.payload.step.binding.key.attempt_id,
      x=>ok?delete x.payload.document_id:x.payload.document_id=uid(520),
      x=>ok?x.error_code='fiscal_cae_rejected':delete x.error_code));
    badStates.push(...invalid(state,x=>x.state=ok?'rejected':'authorized',x=>delete x.result));
  }
  for(const name of ['pending','unknown','requires_attention']){
    const state={step,state:name,revision:1,transition_id:uid(711),changed_at:command.requested_at,evidence_ref:uid(712),
      ...(name==='requires_attention'?{attention_ref:uid(713)}:{next_check_at:'2026-12-16T16:00:04.000Z'})};
    states.push(state);
    badStates.push(...invalid(state,x=>x.result=results[0],x=>x.document_id=uid(520),x=>x.state='failed'));
  }
  suite('Result',files.result,null,results,negatives);
  suite('Reader',files.reader,null,[...readers,...readers.map(withHint)],readers.flatMap(value=>
    invalid(value,x=>x.payload.delivery_hint='skip',x=>x.payload.token='forbidden',x=>x.schema_version=9)));
  suite('Recovery',files.state,'Status',states,badStates);
  suite('Copy',files.human,'CopyRequest',[copy],invalid(copy,x=>x.confirmed=false,x=>delete x.reason,bad));
  const upload={...setting,replaces_certificate_id:null,content_bytes:20971520,content_sha256:digest('synthetic')};
  suite('Upload',files.human,'UploadRequest',[upload],invalid(upload,
    x=>x.content_bytes++,x=>x.environment='production',x=>x.reason='',x=>x.password='forbidden'));
  const action={...setting,upload_id:uid(714),content_bytes:128,content_sha256:upload.content_sha256};
  suite('Import',files.human,'Import',[action],invalid(action,x=>delete x.upload_id,x=>x.private_key='forbidden'));
  suite('Change',files.human,'Change',[setting],invalid(setting,x=>delete x.expected_version,x=>x.reason=' '));
  const settings={...setting,branch_id:key.branch_id,pos_id:key.pos_id,device_id:key.device_id,fiscal_point:1,document_types:['006']};
  suite('Settings',files.human,'Settings',[settings],invalid(settings,x=>x.fiscal_point=0,
    x=>x.document_types.push('006'),x=>delete x.device_id,x=>x.organization_id=key.organization_id));
  const prepare='prepareFiscalCertificateUpload';
  const actions=Object.keys(read(files.policy).actions);
  const humans=[...actions.map(id=>humanCase(id)),humanCase('getFiscalStatus',1),humanCase(prepare,0,true)];
  const {delegation,signed,check,decision:grant}=humans[0];
  const organization={kind:'organization'};
  const changedUpload=humanCase(prepare).delegation;
  suite('DelegationRequest',files.identity,'DelegationRequest',humans.map(x=>x.delegation),[
    ...invalid(delegation,x=>delete x.request.query.branch_id,x=>delete x.request.query.pos_id,
      x=>x.request.query.pos_id=[key.pos_id],x=>x.request.body={},x=>x.request.idempotency_key=uid(720)),
    ...invalid(changedUpload,x=>delete x.request.body.upload_action,x=>x.request.query=delegation.request.query,
      x=>x.request.body.upload_action='revoke')]);
  suite('Delegation',files.identity,'Delegation',humans.map(x=>x.signed),invalid(signed,
    x=>x.scope=organization,x=>delete x.scope.pos_id,x=>x.caller='sales-pos',x=>x.aud='sales',
    x=>delete x.request_hash,x=>x.permission='unknown'));
  suite('AuthorizationRequest',files.identity,'AuthorizationRequest',humans.map(x=>x.check),
    invalid(check,x=>x.scope=organization,x=>delete x.scope.branch_id,x=>delete x.delegation_id,
      x=>x.request.query={},x=>x.organization_id='invalid'));
  suite('Authorization',files.identity,'Authorization',humans.map(x=>x.decision),invalid(grant,
    x=>x.claims.scope=organization,x=>x.authorized=false,x=>x.valid_for_ms=0,x=>x.valid_for_ms=2001,
    x=>x.step_up_valid_for_ms=2001,x=>delete x.claims.membership_version));
  const dto=name=>'/components/responses/'+name+'/content/application~1problem+json/schema';
  const conflicts=['fiscal_conflict','fiscal_idempotency_key_reused','fiscal_aggregate_version_conflict',
    'fiscal_idempotency_request_in_progress'].map(code=>problem(code,409,code.endsWith('_in_progress')));
  const malformed=list=>list.flatMap((example,index)=>invalid(example,x=>x.retryable=!x.retryable,
    x=>x.type=list[(index+1)%list.length].type,x=>x.code='fiscal_unregistered'));
  suite('MutationConflict',files.public,dto('Problem409Mutation'),conflicts,malformed(conflicts));
  assert.deepEqual(out.MutationConflict.schema,expand(files.delegated,dto('Problem409Mutation')));
  const denial=['identity_session_invalid_or_expired','platform_workload_invalid'].map(code=>problem(code,401));
  suite('Delegation401',files.authority,dto('Delegation401'),denial,malformed(denial));
  suite('Commit',files.identity,'CaptureDecision',[preparation.commit],invalid(preparation.commit,
    x=>x.authorized=false,x=>delete x.check.proof.input_sha256,x=>x.valid_for_ms=0));
  suite('Error','common/errors/v13/error-catalog-v13.schema.json','',[],[]);
  const catalog=read(files.errors);
  out.Error.schema=expand('common/errors/v13/error-catalog-v13.schema.json','/properties/errors/items');
  out.Error.tests=[...catalog.errors,change(catalog.errors[0],x=>delete x.owner)].map((data,i)=>({
    description:'Fiscal catalog entry '+i,data,valid:i<catalog.errors.length}));
  return out;
}
