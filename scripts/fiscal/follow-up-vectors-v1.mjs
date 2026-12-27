import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {hash,jcs} from '../catalog/security-v1-common.mjs';
import {change,digest,resolver,uid} from './cae-vectors-v1.mjs';
import {administration,delivery} from './electronic-vectors-v1.mjs';
import {files} from './follow-up-source-v1.mjs';

const read=file=>JSON.parse(readFileSync(file));
export const policy=read(files.policy);
export const profiles=read(files.auth).paths['/internal/identity/oauth/token'].post['x-electronic-workloads-v19'];
const time='2026-12-16T16:05:00.000Z',expires_at='2026-12-16T16:10:00.000Z';
export const environments=Object.keys(policy.profiles);
const pair=environment=>({environment,profile:policy.profiles[environment]});
const scope={branch_id:uid(2),pos_id:uid(3)};
const instant=Date.parse(time)/1000;
const common={origin_device_generation:4};
const opaque=n=>Buffer.alloc(32,n).toString('base64url');
const status=()=>({authorized:true,checked_at:time,valid_for_ms:1900});
const placeholder='synthetic.unsignable.example';

export function preparation(environment){
  const request={...pair(environment),issuer_profile_id:uid(20),issuer_revision_id:uid(21),issuer_profile_version:1,
    issuer_condition:'RI',accreditation_ref:uid(9),content_sha256:digest('synthetic'),content_bytes:32,
    replaces_certificate_id:null,attempt_id:uid(23),expected_version:1,reason:'Synthetic'};
  const device={kid:uid(26),key_generation:4,challenge_id:uid(27)};
  const context={request,account_id:uid(5),session_id:uid(6),organization_id:uid(1),action:'create',
    upload_id:uid(22),object_id:uid(24),...device,created_at:time,expires_at};
  const header={alg:'RSA-OAEP-256',enc:'A256GCM',...device,protected_context_sha256:digest(context)};
  return {context,header};
}

export function result(action,code=null,replay=false){
  const rule=policy.responses[action],error=policy.errors[code];
  const kind=code?['read','early','recorded'].find(k=>rule[k].includes(code)):rule.success;
  assert(kind);
  return {kind,status:error?.status??200,code,retryable:error?.retryable??false,replayed:kind==='recorded'?replay:null,
    media_type:code?'application/problem+json':action==='downloadFiscalDelivery'?'application/pdf':'application/json'};
}

export function fiscal(environment,action,code=null,replay=false){
  const output=policy.responses[action].authority==='delivery';
  const older=output?delivery(action,environment,action==='getFiscalOutputStatus'?null:'original'):administration(action,environment);
  const outcome=result(action,code,replay);
  const trace=uid(511),body=code?{type:'urn:opencomerix:problem:'+code,code,title:'Solicitud fiscal no completada',
    trace_id:trace,instance:'urn:uuid:'+trace,status:outcome.status,retryable:outcome.retryable}:{synthetic:true};
  const bytes=Buffer.from(JSON.stringify(body)),response_sha256=hash(bytes);
  const frame=id=>({version:5,challenge:uid(id)});
  const delegation={...older.delegation,...frame(501)};
  const signed={...frame(501),delegation:placeholder,request_sha256:digest(delegation)};
  const claims={...older.signed,...common,version:5,aud:older.signed.aud.replace('cae-v3','cae-v4'),iat:instant-1,exp:instant+19};
  const assignments=output?{}:{assignments:[],affected_set_sha256:digest([])};
  const check={...older.check,...frame(502),...common,...assignments,outcome,response_sha256};
  if(!output&&code)check.preparation=null;
  const initial={...check,...frame(503),outcome:null,response_sha256:null,...(output?{}:{preparation:null})};
  const decide=input=>({...older.decision,claims,...common,version:5,challenge:input.challenge,
    decision_id:uid(input.outcome?504:505),...(output?{}:{affected_set_sha256:input.affected_set_sha256}),
    outcome:input.outcome,request_sha256:digest(input),response_sha256:input.response_sha256,...status()});
  const final=decide(check),prior=decide(initial);
  const release={...older.release,...frame(506),...common,fiscal_decision_id:final.decision_id,outcome,response_sha256};
  const released={...older.released,...frame(506),...common,...status(),fiscal_decision_id:final.decision_id,
    outcome,response_sha256,request_sha256:digest(release)};
  return structuredClone({delegation,signed,claims,check,initial,prior,final,release,released,bytes});
}

const recorded=[null,'sales_version_conflict','sales_state_conflict'];
const early=['sales_resource_not_found','sales_idempotency_key_reused','sales_idempotency_request_in_progress'];
export function follow(environment,kind,{code=null,replayed=false,fiscalRead=false}={}){
  const origin={...pair(environment),environment_revision:7},operation_id=uid(620);
  const terminal=kind==='commercial'?{commercial_version:3,commercial_state:'rejected',fiscal:null}:
    {commercial_version:5,commercial_state:'completed',fiscal:{state:kind==='rejection'?'rejected':'authorized',revision:8}};
  const item={operation_id,origin},receipt={...item,terminal,seen:true},ack={origin,terminal};
  const get=kind==='list',id=get?'listOwnSales':'acknowledgeOwnSale';
  const {signed,delegation:{client_signal}}=administration('getFiscalConfiguration',environment);
  const invocation_id=uid(601),lookup_id=uid(602),frame=i=>({version:1,challenge:uid(i),invocation_id});
  const start=i=>({...frame(i),client_signal});
  const answer=(request,i)=>({...frame(i),request_sha256:digest(request)});
  const selection=get?{operation_id:id,scope,limit:10,origin_cursor:null,public_cursor_sha256:null}:
    {operation_id:id,scope,origin,fiscal_result:terminal.fiscal!==null};
  const query={...start(603),selection},page={...answer(query,603),...status(),decision_id:uid(604),lookup_id,expires_at,
    origin,current_cursor:opaque(1),next_cursor:null};
  const path='/api/v1/sales/electronic/operations';
  const request={scope,origin,lookup_id,operation_id:id,...(get?
    {method:'GET',path,limit:10,cursor:null,public_cursor_sha256:null}:
    {method:'POST',path:path+'/'+operation_id+'/acknowledgements',terminal,idempotency_key:uid(621)})};
  const delegation={...start(605),request};
  const grant={...answer(delegation,605),delegation:placeholder};
  const claims={...signed,...common,version:1,invocation_id,lookup_id,action:id,permission:'sales.read',
    origin,request_hash:digest(request),signal_sha256:hash(client_signal),iat:instant-1,exp:instant+30,
    aud:'sales-pos.sale-follow-up-v1.'+environment+'.user-api',fiscal_permission:(get?fiscalRead:!!terminal.fiscal)?'fiscal.'+environment+'.read':null};
  for(const k of ['step_up_expires_at','initiating_permission','profile','environment'])delete claims[k];
  const ownerPage={items:[item],next_cursor:opaque(2)},publicPage={items:[item],next_cursor:opaque(3)};
  assert(get?code===null:recorded.includes(code)||early.includes(code));
  const trace_id=uid(614),http=code===null?200:code==='sales_resource_not_found'?404:409;
  const problem={code,status:http,retryable:code==='sales_idempotency_request_in_progress',trace_id,
    title:'Solicitud de venta no completada',instance:'urn:uuid:'+trace_id,type:'urn:opencomerix:problem:'+code};
  // Deliberately not JCS. Exact response digests must not normalize these bytes.
  const privateBytes=JSON.stringify(get?ownerPage:code?problem:receipt,null,1);
  const publicBytes=get?jcs(publicPage):privateBytes;
  const outcome={status:http,code,replayed:get||early.includes(code)?null:replayed,response_sha256:hash(privateBytes)};
  const public_response_sha256=hash(publicBytes);
  const initial={...start(610),...common,delegation_id:claims.jti,request,outcome:null};
  const prior={...answer(initial,610),...status(),decision_id:uid(611),claims,outcome:null};
  const check={...start(606),...common,delegation_id:claims.jti,request,outcome};
  const decision={...answer(check,606),...status(),decision_id:uid(607),claims,outcome};
  const release={...check,...frame(608),sales_decision_id:decision.decision_id,public_response_sha256};
  const released={...answer(release,608),...status(),...common,lookup_id,decision_id:uid(609),
    sales_decision_id:decision.decision_id,delegation_id:claims.jti,public_response_sha256,outcome};
  const exchange={query,page,request,delegation,grant,claims,initial,prior,check,decision,release,released,
    item,ack,receipt,ownerPage,publicPage,outcome,privateBytes,publicBytes};
  return Object.fromEntries(Object.entries(exchange).map(([k,v])=>[k,structuredClone(v)]));
}

export function suites(){
  const expand=resolver(),all={};
  function add(file,definition,valid,...edits){
    assert(valid.length>0&&!Object.hasOwn(all,definition));
    const bad=definition==='OwnerCursor'?['',opaque(3)+'=','A'.repeat(1025)]:definition==='Cursor'?['',opaque(3)+'=','A'.repeat(4097)]:definition==='Limit'?[0,51]:edits.map(edit=>change(valid[0],edit));
    if(typeof valid[0]==='object')bad.push({...valid[0],unknown:true});
    assert(bad.length>0);
    const tests=[...valid,...bad].map((data,i)=>({description:definition+' '+i,data,valid:i<valid.length}));
    all[definition]={file,definition,schema:expand(file,'/$defs/'+definition),tests};
  }
  const omit=k=>v=>delete v[k];
  const calls=environments.flatMap(e=>Object.keys(policy.responses).flatMap(id=>{
    const rule=policy.responses[id];
    const codes=[null,...rule.early,...rule.read,...rule.recorded];
    return codes.flatMap(code=>[fiscal(e,id,code),...(result(id,code).kind==='recorded'?[fiscal(e,id,code,true)]:[])]);
  }));
  const pick=(xs,...keys)=>xs.flatMap(x=>keys.map(k=>x[k]));
  for(const prefix of ['Administrative','Delivery']){
    const subset=calls.filter(x=>policy.responses[x.claims.action].authority===prefix.toLowerCase());
    for(const [key,props] of Object.entries({DelegationRequest:['delegation'],Delegation:['signed'],Claims:['claims'],
      Check:['check','initial'],Decision:['prior','final'],ReleaseRequest:['release'],Release:['released']})){
      const rows=pick(subset,...props);
      if(key==='Check'&&prefix==='Administrative'){
        const ok=fiscal('production','prepareFiscalCertificateUpload').check;
        const conflict=fiscal('production','prepareFiscalCertificateUpload','fiscal_idempotency_key_reused').check;
        rows.unshift(ok);
        add(files.authority,prefix+key,rows,x=>x.preparation=null,x=>x.outcome=conflict.outcome,
          x=>x.version=4,x=>x.assignments=[{}],x=>x.origin_device_generation=0,x=>x.response_sha256=null,
          x=>x.outcome.replayed=null,x=>x.outcome.kind='read');
      }else add(files.authority,prefix+key,rows,x=>x.version=4,omit(key==='Claims'?'origin_device_generation':'challenge'));
    }
  }
  for(const [key,action]of Object.entries({ReadResult:'getFiscalStatus',ChangeResult:'prepareFiscalCertificateUpload',
    StatusResult:'getFiscalOutputStatus',PrepareResult:'prepareFiscalDelivery',DownloadResult:'downloadFiscalDelivery'}))
    add(files.authority,key,calls.filter(x=>x.claims.action===action).map(x=>x.check.outcome),omit('replayed'),x=>x.retryable=true,x=>x.status=503);
  const uploads=environments.map(preparation);
  add(files.fiscal,'PreparationContext',pick(uploads,'context'),x=>x.action='replace',omit('session_id'));
  add(files.fiscal,'ImportHeader',pick(uploads,'header'),x=>x.alg='none',x=>x.key_generation=0,x=>x.zip='DEF');
  add(files.fiscal,'Overview',environments.map(e=>({...pair(e),...common,...scope,issuer:null,certificates:[],
    assignments:[],affected_set_sha256:digest([]),version:0,environment_revision:0,selected:false})),
    omit('origin_device_generation'),x=>x.origin_device_generation=0,x=>x.environment='production');
  const sales=environments.flatMap(env=>['list','commercial','rejection','authorized'].map(k=>follow(env,k)));
  const subjects=[...sales,...environments.map(env=>follow(env,'list',{fiscalRead:true}))];
  const commitments=environments.flatMap(env=>[follow(env,'list'),follow(env,'list',{fiscalRead:true}),
    ...['commercial','rejection','authorized'].flatMap(kind=>[
      ...recorded.flatMap(code=>[false,true].map(replayed=>follow(env,kind,{code,replayed}))),
      ...early.map(code=>follow(env,kind,{code}))])]);
  const empty={items:[],next_cursor:null},blank={...sales[0].page,origin:null,current_cursor:null,next_cursor:null};
  const release={version:1,challenge:uid(680),lookup_id:blank.lookup_id,invocation_id:blank.invocation_id,
    client_signal:sales[0].query.client_signal,public_response_sha256:hash(jcs(empty))};
  const {client_signal,...reply}=release;
  add(files.own,'EmptyReleaseRequest',[release],omit('lookup_id'));
  add(files.own,'EmptyRelease',[{...reply,...status(),decision_id:uid(681),request_sha256:digest(release)}],omit('request_sha256'));
  add(files.own,'OriginPage',[blank,...pick(sales,'page')],x=>x.next_cursor=opaque(4),x=>x.session_id=uid(7),x=>x.items=[]);
  add(files.own,'OriginQuery',pick(sales,'query'),omit('invocation_id'),omit('challenge'),
    x=>x.selection.fiscal_result=false,x=>x.selection={...sales[1].query.selection,fiscal_result:'false'},
    x=>{x.selection=structuredClone(sales[1].query.selection);delete x.selection.fiscal_result;});
  for(const [name,prop] of Object.entries({FollowUpDelegationRequest:'delegation',FollowUpDelegation:'grant',FollowUpClaims:'claims'}))
    add(files.own,name,pick(subjects,prop),omit('invocation_id'),omit(name==='FollowUpClaims'?'membership_id':'challenge'));
  const invalid=[
    [200,null,'false'],[200,'sales_state_conflict',false],[404,'sales_resource_not_found',false],
    [409,'sales_resource_not_found',null],[409,'sales_idempotency_key_reused',true],
    [409,'sales_idempotency_request_in_progress',false],[409,'sales_version_conflict',null],
    [409,'sales_state_conflict',null],[409,'other',null],[503,null,null]
  ].map(([status,code,replayed])=>({status,code,replayed,response_sha256:sales[0].outcome.response_sha256}));
  for(const [name,props] of Object.entries({FollowUpCheck:['check','initial'],FollowUpDecision:['decision','prior'],
    FollowUpReleaseRequest:['release'],FollowUpRelease:['released']}))
    add(files.own,name,props.flatMap((key,i)=>pick(i?subjects:commitments,key)),omit('invocation_id'),omit('challenge'),omit('outcome'),
      ...invalid.map(row=>x=>x.outcome=row),...(props.length===1?[x=>x.outcome=null]:[]));
  add(files.own,'SalesOutcome',pick(commitments,'outcome'),omit('response_sha256'),...invalid.map(row=>x=>Object.assign(x,row)));
  add(files.sales,'Canonical',pick(sales,'request'),x=>x.limit=51,x=>x.origin.environment='production',omit('lookup_id'));
  add(files.sales,'Origin',sales.map(x=>x.item.origin),x=>x.environment_revision=0,x=>x.environment='production');
  add(files.sales,'Scope',[scope],omit('pos_id'));
  add(files.sales,'Limit',[1,50]);
  add(files.sales,'Cursor',[opaque(3),'A'.repeat(4096)]);
  add(files.sales,'OwnerCursor',[opaque(2),'A'.repeat(1024)]);
  add(files.sales,'OwnerPage',[empty,...pick(sales,'ownerPage')],x=>x.next_cursor='A'.repeat(1025));
  add(files.sales,'Terminal',sales.map(x=>x.ack.terminal),x=>x.fiscal=null,x=>x.fiscal.state='unknown',x=>x.commercial_state='requires_attention');
  add(files.sales,'Acknowledgement',pick(sales,'ack'),omit('terminal'),x=>x.seen=true);
  add(files.sales,'Receipt',pick(sales,'receipt'),x=>x.seen=false);
  add(files.sales,'Locator',pick(sales,'item'),x=>x.result='authorized',x=>x.actor=uid(111));
  add(files.sales,'Page',[empty,{...empty,next_cursor:opaque(5)},...pick(sales,'ownerPage','publicPage')],
    x=>x.items=[sales[0].item,sales[0].item],x=>x.items=[{...sales[0].item,customer:'X'}]);
  for(const [i,{caller,audience:aud,purpose,claims,environment,profile}]of profiles.entries()){
    const token={caller,aud,purpose,iss:'https://identity.internal.example',jti:uid(900+i),type:'service',iat:instant,exp:instant+60,
      workload_credential_version:'synthetic-version-01',...(environment?{environment,profile}:{})};
    add(files.workloads,claims.$ref.split('/').at(-1),[token],x=>x.environment=environment==='production'?'homologation':'production',
      x=>x.aud=profiles[(i+1)%profiles.length].audience,x=>x.purpose='other',omit('workload_credential_version'));
  }
  return all;
}
