import {beforeHomologation} from '../../tools/architecture/homologation-history.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {posix} from 'node:path';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {beforeDelivery,deliveryScope,deliveryPaths} from '../../tools/architecture/delivery-history.mjs';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {base,files,roots,surfaces,intentions,sourceMetadata,sourceGraph,registryFile,dependencyFiles,read}
  from '../../scripts/fiscal/delivery-source-v1.mjs';
import {files as cae} from '../../scripts/fiscal/cae-source-v1.mjs';
import {change,digest,resolver,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {content,corpus,example,material,profiles,tokenPath} from '../../scripts/fiscal/delivery-vectors-v1.mjs';

const prior=createGitReader()(process.cwd(),base);
const live=worktreeReader(process.cwd());
const raw=path=>beforeHomologation(path,live(path));
const source=createGitReader()(process.cwd(),'e530f9ca8f1ac1daa772f60a4690d2c6e33798fe');
const previous=JSON.parse(prior(registryFile));
const current=JSON.parse(source(registryFile));
const workflow='.github/workflows/ci.yml';
const policy=read(files.policy);
const fail=fn=>assert.throws(fn,assert.AssertionError);
const api=read(files.public),internal=read(files.delegated),authority=read(files.authority);
const actions=['getFiscalOutputStatus','prepareFiscalDelivery','downloadFiscalDelivery'];
const download=actions[2];
const operations=doc=>Object.values(doc.paths).flatMap(path=>Object.values(path));

test('F2-04E source appends only the ten planned roots and preserves every existing contract and consumer',()=>{
  assert.deepEqual([previous.contracts.length,previous.planned.length,previous.preservedFiles.length],[441,2,236]);
  assert.equal(roots.length,10);
  assert.equal(new Set(roots).size,10);
  assert.deepEqual(current.contracts,previous.contracts);
  assert.equal(current.planned.length,12);
  for(const [path,value] of sourceMetadata(previous,source))assert.deepEqual(JSON.parse(source(path)),value,path);
  const old=new Set([...previous.contracts,...previous.preservedFiles].map(row=>row.path));
  for(const path of [...old,'package.json','pnpm-lock.yaml',
    ...['index',...previous.requiredConsumers].map(owner=>'registry/consumers/'+owner+'.json')])
    assert(raw(path).equals(prior(path)),path);
  const graph=new Set(),cache=new Map();
  const once=path=>{
    if(!cache.has(path))cache.set(path,raw(path));
    return cache.get(path);
  };
  for(const row of intentions(once)){
    assert.equal(row.materializeIn,'F2-04E');
    assert.equal(row.status,'planned');
    assert(!old.has(row.path));
    assert(!previous.contracts.some(old=>old.id===row.id));
    const selection=sourceGraph(row,current,once);
    for(const {path} of selection.files){
      assert(roots.includes(path)||old.has(path),path);
      graph.add(path);
    }
    for(const {uri,path} of selection.uriMappings)assert.equal(JSON.parse(once(path)).$id,uri);
  }
  for(const path of roots)assert(graph.has(path));
  assert.equal(graph.size,47);
  const dependencies=dependencyFiles(once,previous);
  assert.equal(dependencies.length,54);
  for(const path of dependencies){
    assert(prior(path).equals(once(path)),path);
    graph.add(path);
  }
  assert.equal(graph.size,64);
  assert.deepEqual([policy.profile,policy.sales_v3,policy.production_enrollment,policy.external_authority,
    policy.environment,policy.document_profile,policy.runtime_demonstrated],
    ['pending_profile','blocked',false,false,'laboratory','CAE_LAB',false]);
});

test('historical projections require the exact supplied metadata and one complete set of source bytes',()=>{
  const bytes=raw(registryFile);
  const visited=new Set([registryFile]);
  const snapshot=deliveryScope(bytes,path=>{
    assert(!visited.has(path),path);
    visited.add(path);
    return raw(path);
  });
  assert.deepEqual([...visited],deliveryPaths);
  assert.deepEqual(deliveryPaths,[registryFile,'identity/index.json','fiscal/index.json',workflow,'fiscal/README.md',...roots]);
  for(const path of deliveryPaths){
    const live=raw(path),altered=Buffer.concat([live,Buffer.from(' ')]);
    const expected=roots.includes(path)?live:prior(path);
    assert(snapshot.read(path).equals(expected),path);
    assert(beforeDelivery(path,live).equals(expected),path);
    assert.strictEqual(beforeDelivery(path,altered),altered);
    if(path===registryFile){
      assert.deepEqual(deliveryScope(altered,raw).paths,[]);
      continue;
    }
    for(const bad of [undefined,altered])
      assert.throws(()=>deliveryScope(bytes,p=>p===path?bad:raw(p)),{message:'TAX_PROFILE_SOURCE_DRIFT:DELIVERY:'+path});
  }
});

test('v16 preserves v15 exactly and adds six isolated ES256 profiles for the three ports on each owner',()=>{
  const auth=read(files.auth),old=read(cae.auth),token=auth.paths[tokenPath].post;
  const existing=Object.entries(token).filter(([k,v])=>k!=='x-fiscal-delivery-workloads'&&k.endsWith('-workloads')&&Array.isArray(v))
    .flatMap(([,v])=>v);
  const security=token['x-fiscal-delivery-security'];
  assert.deepEqual([security.algorithm,security.max_seconds,security.reuse],['ES256',300,false]);
  assert.equal(auth.info.version,'16.0.0');
  delete token['x-fiscal-delivery-workloads'];
  delete token['x-fiscal-delivery-security'];
  auth.info.version=old.info.version;
  auth.info.description=old.info.description;
  assert.deepEqual(auth,old);
  assert.deepEqual(profiles.map(p=>p.operationId),
    ['createFiscalDeliveryDelegation','checkFiscalDeliveryAuthorization','checkFiscalDeliveryRelease',...actions]);
  const privateOps=[...operations(authority),...operations(internal)];
  for(const field of ['clientId','audience']){
    assert.equal(new Set(profiles.map(p=>p[field])).size,6);
    for(const p of profiles)assert(!existing.some(other=>other[field]===p[field]));
  }
  for(const {operationId,caller,audience,clientId,claims} of profiles){
    assert.equal(caller,operationId==='checkFiscalDeliveryAuthorization'?'fiscal-arca':'gateway-bff');
    const [file,name]=claims.$ref.split('#/$defs/');
    assert.equal(posix.join(posix.dirname(files.auth),file),files.identity);
    const dto=read(files.identity).$defs[name].properties;
    assert.deepEqual([dto.aud.const,dto.caller.const,dto.type.const,dto.purpose.const],
      [audience,caller,'service',operationId]);
    const matching=privateOps.filter(op=>op.operationId===operationId);
    assert.equal(matching.length,1);
    assert.deepEqual(matching[0]['x-workload-profiles'],[{clientId,caller,audience}]);
  }
  assert.deepEqual(authority.security,[{workload:[]}]);
  const [issue,check,release]=operations(authority);
  assert.deepEqual(issue.security,[{workload:[],originSession:[]}]);
  assert.deepEqual(release.security,issue.security);
  assert.equal(check.security,undefined);
  assert.deepEqual(policy.limits,{workload_seconds:300,delegation_seconds:60,authority_ms:2000,
    preparation_seconds:300,replay_days:7,json_utf8_bytes:1048576,pdf_bytes:4194304});
});

test('both HTTP surfaces expose exact explicit POS queries, authenticated POST and one full binary GET',()=>{
  assert.deepEqual(Object.keys(policy.actions),actions);
  const intent=['X-OC-Fiscal-Intent','X-OC-Fiscal-Variant','X-OC-Fiscal-Delivery-SHA256'];
  for(const [doc,privateApi] of [[api,false],[internal,true]]){
    assert.deepEqual(doc.security,privateApi?[{workload:[],delegation:[]}]:[{session:[]}]);
    assert.deepEqual(operations(doc).map(op=>op.operationId),actions);
    for(const [id,action] of Object.entries(policy.actions)){
      const path=action.path.slice('/api/v1'.length);
      assert.equal(action.path,'/api/v1/fiscal/operations/{operation_id}'+
        ['/output-status','/deliveries','/deliveries/{delivery_id}/content'][actions.indexOf(id)]);
      const item=doc.paths[(privateApi?'/internal':'')+path],post=id===actions[1],binary=id===download;
      assert.deepEqual(Object.keys(item),[post?'post':'get']);
      assert.equal(action.method,post?'POST':'GET');
      assert.deepEqual([action.read,action.copy,action.step_up,action.scope],['fiscal.read','fiscal.copy',false,'pos']);
      const op=item[action.method.toLowerCase()],params=op.parameters,success=op.responses[200];
      assert.equal(op.operationId,id);
      assert.equal(op.requestBody?.required,post?true:undefined);
      const names=kind=>params.filter(p=>p.in===kind).map(p=>p.name);
      assert.deepEqual(names('path'),binary?['operation_id','delivery_id']:['operation_id']);
      assert.deepEqual(names('query'),['branch_id','pos_id']);
      assert.deepEqual(names('header'),[...(post?['Idempotency-Key']:[]),
        ...(privateApi?['X-OC-Client-Signal']:post?['Origin','X-CSRF-Token']:['Origin']),...(binary?intent:[])]);
      for(const p of params)assert.equal(p.required,p.name!=='Origin'||post);
      assert.equal(success.headers['Cache-Control'].schema.const,'no-store');
      assert.deepEqual(Object.keys(success.content),[binary?'application/pdf':'application/json']);
      if(post)assert.equal(success.headers['Idempotency-Replayed'].required,true);
      if(!binary)continue;
      const headers=success.headers;
      assert(Object.values(headers).every(header=>header.required));
      assert.equal(headers['Content-Length'].schema.maximum,4194304);
      assert.equal(headers['X-Content-Type-Options'].schema.const,'nosniff');
      assert.equal(headers['Content-Disposition'].schema.const,'attachment; filename="comprobante.pdf"');
      assert.equal(!!headers['X-OC-Fiscal-Prepared'],privateApi);
      if(privateApi)assert(headers['X-OC-Fiscal-Prepared'].content['application/json'].schema.$ref.endsWith('#/$defs/Prepared'));
      assert.deepEqual(headers['X-OC-Fiscal-Variant'].schema.enum,['original','copy']);
      for(const name of ['X-OC-Fiscal-Content-SHA256','X-OC-Fiscal-Delivery-SHA256'])
        assert.equal(headers[name].schema.pattern,'^[a-f0-9]{64}$');
      assert(!op.responses[206]&&!op.responses[302]);
    }
  }
});

test('every problem maps a single registered status, retry policy and URN with correct public exposure',()=>{
  const entries=[...read('common/errors/v13/error-catalog-v13.json').errors,...read(cae.errors).errors,...read(files.errors).errors];
  const byCode=new Map(entries.map(e=>[e.code,e]));
  assert.equal(byCode.size,entries.length);
  const used=new Set();
  for(const doc of [api,internal,authority]){
    for(const op of operations(doc)){
      for(const [status,response] of Object.entries(op.responses)){
        if(status==='200')continue;
        const problem=doc.components.responses[response.$ref.split('/').at(-1)];
        assert.equal(problem.headers['Cache-Control'].schema.const,'no-store');
        if(status==='429')assert.equal(problem.headers['Retry-After'].required,true);
        const shape=problem.content['application/problem+json'].schema.allOf[1],props=shape.properties;
        assert.equal(props.status.const,Number(status));
        assert.equal(props.errors.maxItems,0);
        if(doc===api&&status==='401')assert.deepEqual(props.code.enum,['identity_session_invalid_or_expired']);
        if(props.code.enum.length>1)assert.equal(shape.oneOf.length,props.code.enum.length);
        for(const [i,code] of props.code.enum.entries()){
          const definition=byCode.get(code);
          assert(definition?.statuses.includes(Number(status)),code);
          assert.equal(props.type.enum[i],'urn:opencomerix:problem:'+code);
          if(doc===api)assert.notEqual(definition.exposure,'internal');
          if(code==='gateway_csrf_invalid')assert.equal(op.operationId,'prepareFiscalDelivery');
          const branch=shape.oneOf?.[i].properties;
          if(branch)assert.deepEqual([branch.code.const,branch.type.const],[code,props.type.enum[i]]);
          assert.equal(branch?.retryable?.const??props.retryable.const??props.retryable.enum[0],definition.retryable_by_default);
          used.add(code);
        }
      }
    }
  }
  for(const entry of read(files.errors).errors)assert(used.has(entry.code));
  assert(!used.has('fiscal_cae_rejected'));
});

function verifyChain({original,manifest,binding}){
  const {intention,transition}=original,{step,result}=transition;
  assert.equal(original.profile,'CAE_LAB');
  assert.equal(transition.state,'authorized');
  assert.equal(result.status,'succeeded');
  assert.equal(digest(intention.snapshot),intention.key.snapshot_sha256);
  assert.equal(hash(Buffer.from(JSON.stringify(read(cae.cases).original))),intention.key.original_sha256);
  assert.equal(digest(intention),step.binding.intent_sha256);
  assert.deepEqual(step.binding.key,intention.key);
  assert.deepEqual(result.payload.step,step);
  assert.equal(transition.revision,result.payload.result_revision);
  assert.equal(transition.transition_id,result.payload.transition_id);
  assert.equal(digest(result),transition.result_sha256);
  assert.equal(original.total_ars,intention.snapshot.totals.commercial_total);
  assert.equal(original.issued_on,intention.snapshot.fiscal_context.requested_fiscal_date);
  assert.equal(manifest.operation_id,intention.key.operation_id);
  assert.equal(manifest.document_id,result.payload.document_id);
  assert.equal(manifest.original_sha256,digest(original));
  assert.notEqual(manifest.original_sha256,intention.key.original_sha256);
  for(const [name,value] of Object.entries(binding))
    assert.equal(name==='representation_sha256'?digest(manifest):manifest[name],value);
  for(const variant of ['copy','original']){
    assert.equal(manifest[variant].variant,variant);
    assert.equal(manifest[variant].content_sha256,hash(content(variant)));
    assert.equal(manifest[variant].content_bytes,content(variant).length);
  }
}

test('Sales v4 bytes, typed fiscal Original, Manifest, original and copy content have independent hashes',()=>{
  const sample=material();
  verifyChain(sample);
  for(const edit of [
    x=>x.original.intention.snapshot.lines.reverse().push(x.original.intention.snapshot.lines[0]),
    x=>x.original.intention.key.original_sha256=digest(x.original),
    x=>x.original.transition.revision++,x=>x.original.transition.evidence_ref=uid(972),
    x=>x.original.transition.result.payload.document_id=uid(966),x=>x.original.issued_on='2026-12-17',
    x=>x.original.total_ars='120.00',x=>x.manifest.template_version++,x=>x.manifest.resources.bold_sha256=digest('new'),
    x=>x.manifest.copy.content_sha256=x.manifest.original.content_sha256,x=>x.binding.document_id=uid(965)
  ])fail(()=>verifyChain(change(sample,edit)));
  const total='sales/http/shared/v6/sales-resolved-snapshot-v6.schema.json';
  const pointer='/$defs/Sale/properties/totals/properties/commercial_total';
  const absolute=new URL(read(cae.human).$defs.Document.properties.total_ars.$ref,read(cae.human).$id).href;
  assert.equal(absolute,read(total).$id+'#'+pointer);
  const expand=resolver();
  assert.deepEqual(expand(cae.human,'/$defs/Document/properties/total_ars'),expand(total,pointer));
  assert.deepEqual(expand(files.original,'/$defs/Original/properties/total_ars'),expand(total,pointer));
});

// Contract vectors only. No browser, SQL exclusion, JWT validation or physical output is simulated.
function validateRelease(input,previous){
  const {delegation,signed,check,authorization,releaseRequest,release,prepared,body,header,elapsed,now,before}=input;
  const {request,client_signal}=delegation;
  assert.equal(request.operation_id,download);
  assert.equal(request.delivery_sha256,hash(Buffer.from(header)));
  assert.equal(header,jcs(prepared));
  assert.equal(request.path,policy.actions[download].path.replace('{operation_id}',prepared.operation_id)
    .replace('{delivery_id}',prepared.delivery_id));
  const {branch_id,pos_id,organization_id}=read(cae.cases).intention.key;
  assert.deepEqual(request.query,{branch_id,pos_id});
  assert.deepEqual(signed.scope,{kind:'pos',branch_id,pos_id});
  assert.equal(signed.organization_id,organization_id);
  assert.equal(signed.action,download);
  assert.equal(signed.request_hash,digest(request));
  assert.equal(signed.permission,'fiscal.read');
  assert.equal(signed.aud,'fiscal-arca.delivery-api');
  assert.equal(signed.caller,'gateway-bff');
  assert.equal(signed.exp-signed.iat,60);
  const issued=signed.iat*1000,expiry=signed.exp*1000;
  const fiscalAt=Date.parse(authorization.checked_at),releaseAt=Date.parse(release.checked_at);
  assert(issued<=fiscalAt&&fiscalAt<=before&&before<=releaseAt&&releaseAt<=now&&now<expiry);
  for(const decision of [authorization,release])
    assert(decision.valid_for_ms>0&&decision.valid_for_ms<=policy.limits.authority_ms);
  assert(before-fiscalAt<authorization.valid_for_ms);
  assert(now-releaseAt<release.valid_for_ms);
  const ids=[signed.jti,authorization.decision_id,release.decision_id];
  if(previous)ids.push(previous.signed.jti,previous.authorization.decision_id,previous.release.decision_id);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(releaseRequest,{request,client_signal,delegation_id:signed.jti});
  assert.deepEqual(check,{...releaseRequest,organization_id,scope:signed.scope});
  assert.deepEqual(authorization.claims,signed);
  assert(authorization.authorized&&release.authorized);
  assert.equal(release.request_hash,signed.request_hash);
  assert.equal(release.delegation_id,signed.jti);
  assert.equal(request.purpose,prepared.purpose);
  assert.equal(request.variant,prepared.variant);
  assert.equal(request.media_type,prepared.content_type);
  if(request.variant==='copy')assert(signed.copy_authorized&&release.copy_authorized&&prepared.copy_id);
  else assert.equal(prepared.copy_id,null);
  for(const [key,value] of Object.entries(body))assert.equal(prepared[key],value);
  assert.equal(hash(content(prepared.variant)),prepared.content_sha256);
  assert.equal(content(prepared.variant).length,prepared.content_bytes);
  const start=Date.parse(prepared.prepared_at),end=Date.parse(prepared.expires_at);
  assert(start<=before&&before<end&&start<=now&&now<end&&end-start<=300000);
  assert(elapsed>=0&&elapsed<Math.min(release.valid_for_ms,policy.limits.authority_ms,
    end-before,signed.exp*1000-before));
}

test('stateless release binds the private preparation header, signal, resource, copy and remaining monotonic time',()=>{
  for(const variant of ['original','copy']){
    const e=example(download,variant);
    const start=Date.parse(e.prepared.prepared_at);
    const input={...e,header:jcs(e.prepared),elapsed:1999,before:start,now:start+1999};
    validateRelease(input);
    for(const edit of [
      x=>x.release.authorized=false,x=>x.release.delegation_id=uid(951),x=>x.release.request_hash=digest('other'),
      x=>x.releaseRequest.client_signal='other',x=>x.check.organization_id=uid(958),
      x=>x.check.scope.pos_id=uid(956),x=>x.check.scope.branch_id=uid(954),x=>x.signed.session_id=uid(951),
      x=>x.delegation.request.method='HEAD',x=>x.delegation.request.purpose='download',
      x=>x.delegation.request.path=x.delegation.request.path.replace(x.prepared.delivery_id,uid(959)),
      x=>x.prepared.content_bytes++,x=>x.prepared.content_sha256=digest('tampered'),x=>x.header+=' ',
      x=>x.prepared.purpose='print',x=>x.prepared.copy_id=uid(951),x=>x.elapsed++,
      x=>x.release.valid_for_ms=1999,x=>x.before+=59000,x=>x.now=Date.parse(x.prepared.expires_at)
    ])fail(()=>validateRelease(change(input,edit)));
    if(variant==='copy')fail(()=>validateRelease(change(input,x=>x.release.copy_authorized=false)));

    // A later request uses a fresh delegation and decisions. The same preparation
    // has only one second left. These are alternative invocations, not two grants of output.
    const next=example(download,variant,'preview',299);
    assert.deepEqual(next.prepared,e.prepared);
    assert.deepEqual(next.delegation,e.delegation);
    const late={...next,header:jcs(next.prepared),before:start+299000,now:start+299999,elapsed:999};
    validateRelease(late,input);
    const old=input.signed.jti;
    for(const edit of [
      x=>x.elapsed=1000,x=>x.now++,
      x=>x.authorization=input.authorization,x=>x.release=input.release,
      x=>x.authorization.checked_at=input.authorization.checked_at,
      x=>x.release.checked_at=input.release.checked_at,
      x=>x.release.checked_at=new Date(x.before-1).toISOString(),
      x=>x.release.checked_at=new Date(x.now+1).toISOString(),
      x=>x.release.valid_for_ms=999,x=>x.authorization.valid_for_ms=0,
      x=>x.authorization.decision_id=input.authorization.decision_id,
      x=>x.release.decision_id=input.release.decision_id,
      x=>x.release.decision_id=x.authorization.decision_id,
      x=>x.release.delegation_id=old,x=>x.releaseRequest.delegation_id=old,
      x=>x.check.delegation_id=old,x=>x.authorization.claims.jti=old,
      x=>{
        x.signed.jti=x.authorization.claims.jti=old;
        x.release.delegation_id=x.releaseRequest.delegation_id=x.check.delegation_id=old;
      }
    ])fail(()=>validateRelease(change(late,edit),input));

    // Reproduce the unsafe vector: advancing token times alone must not revive
    // an old jti, a previous authorization or a previous Gateway release.
    const stale=change(input,x=>{
      x.before=late.before;
      x.now=late.now;
      x.elapsed=late.elapsed;
      for(const claims of [x.signed,x.authorization.claims]){claims.iat+=299;claims.exp+=299;}
    });
    fail(()=>validateRelease(stale));
    const expired=change(input,x=>{
      x.before+=2000;
      x.now+=2000;
      x.release.checked_at=new Date(x.before).toISOString();
    });
    fail(()=>validateRelease(expired));
  }
});

test('only distinct protected copies cross the laboratory alert threshold',()=>{
  const {scope,window_seconds,distinct_copy_ids,signal}=policy.alert;
  assert.deepEqual(scope,['organization_id','document_id']);
  assert.equal(signal,'fiscal_repeated_copies');
  assert.deepEqual([window_seconds,distinct_copy_ids],[600,3]);
  const count=records=>new Set(records.filter(([at])=>at>0&&at<=window_seconds).map(([,id])=>id)).size;
  const first=[[0,uid(960)],[20,uid(961)],[40,uid(962)],[40,uid(962)]];
  assert.equal(count(first),distinct_copy_ids-1);
  assert.equal(count([...first,[600,uid(963)]]),distinct_copy_ids);
  assert.equal(policy.privacy.default_sensitivity,'RESTRICTED');
  assert.match(policy.privacy.copy_reason,/Restricted CopyRequest.reason/);
  assert.equal(read(cae.human).$defs.CopyRequest.properties.confirmed.const,true);
  assert.deepEqual(read(cae.human).$defs.CopyRequest.properties.previous_output.enum,['known','uncertain']);
});

// Inventory groups apply to the whole referenced subtree for that particular
// use. A retained fact and the transient response derived from it have separate lives.
const classifications={
  credentials:['identity-tenancy','credentials','PERSONAL AUTHENTICATION SECRET','origin session'],
  workload:['identity-tenancy','authority','AUTHENTICATION OPERATIONAL','service recipient'],
  authority:['identity-tenancy','authority','AUTHENTICATION PERSONAL FISCAL OPERATIONAL','Identity checks'],
  request:['gateway-bff','transit','PERSONAL FISCAL OPERATIONAL','fiscal.copy'],
  status:['fiscal-arca','transit','PERSONAL FISCAL FINANCIAL','fiscal.read'],
  own_copy:['fiscal-arca','transit','PERSONAL FISCAL AUDIT','same actor and membership'],
  preparation:['fiscal-arca','preparation','PERSONAL FISCAL OPERATIONAL','same authorized operator and session'],
  transfer:['fiscal-arca','transit','PERSONAL FISCAL FINANCIAL COMMERCIAL','Both grants'],
  problems:['gateway-bff','transit','FISCAL OPERATIONAL','Exact caller only'],
  replay:['fiscal-arca','replay','PERSONAL FISCAL OPERATIONAL','Only Fiscal stores'],
  original:['fiscal-arca','fiscal','FISCAL PERSONAL COMMERCIAL FINANCIAL AUDIT','Fiscal only'],
  representation:['fiscal-arca','fiscal','FISCAL PERSONAL COMMERCIAL FINANCIAL AUDIT','Fiscal only'],
  copy:['fiscal-arca','transit','FISCAL PERSONAL AUDIT','fiscal.copy'],
  reason:['fiscal-arca','fiscal','FISCAL PERSONAL AUDIT','Fiscal owner audit only'],
  history:['fiscal-arca','fiscal','FISCAL PERSONAL AUDIT','restricted owner audit only'],
  counter:['fiscal-arca','detection','FISCAL AUDIT OPERATIONAL','Fiscal only'],
  alert_code:['fiscal-arca','detection','OPERATIONAL','operational monitor only']
};

function expectedInventory(){
  const inventory=new Map();
  function add(group,name,keys){
    for(const key of keys){
      const path=name+'.'+key;
      assert(!inventory.has(path),path);
      inventory.set(path,group);
    }
  }
  const names=schema=>[...new Set((schema.properties?[schema]:schema.oneOf)
    .flatMap(branch=>Object.keys(branch.properties)))];
  const byType={
    Original:'original',Manifest:'representation',OutputStatus:'status',OwnCopy:'own_copy',
    Prepare:'request',Prepared:'preparation',DeliveryCanonicalRequest:'authority',Delegation:'authority',
    DelegationRequest:'authority',SignedDelegation:'credentials',AuthorizationRequest:'authority',
    Authorization:'authority',ReleaseRequest:'authority',Release:'authority',Copy:'copy',CopyRequest:'copy',
    Status:'status',Document:'status',Representation:'status'
  };
  const legacy=read(cae.human).$defs;
  const types={...read(files.original).$defs,...read(files.dto).$defs,...read(files.identity).$defs,
    ...Object.fromEntries(['Status','Document','Representation','Copy','CopyRequest'].map(name=>[name,legacy[name]]))};
  for(const [name,type] of Object.entries(types)){
    const group=profiles.some(p=>p.claims.$ref.endsWith('/'+name))?'workload':byType[name];
    assert(group,name);
    for(const field of names(type)){
      const exception={client_signal:'credentials',reason:'reason',own_copy:'own_copy'}[field];
      add(exception??group,name,[field]);
    }
  }
  add('problems','Problem',names(read('common/http/shared/v3/problem-details-v3.schema.json')));
  add('history','RetainedCopy',[...names(legacy.Copy),'confirmed','previous_output']);
  add('history','History',['organization_id','branch_id','pos_id','operation_id','account_id','membership_id',
    'document_id','original_sha256','representation_id','representation_sha256','template_id','template_version',
    'delivery_id','copy_id','purpose','variant','content_sha256','prepared_at','expires_at','superseded_at',
    'accessed_at','event','occurred_at']);
  add('counter','Counter',[...policy.alert.scope,'copy_id','created_at','distinct_count']);
  add('alert_code','Alert',['signal']);
  add('preparation','PreparationBinding',['account_id','membership_id','session_id','organization_id','branch_id','pos_id','state']);
  add('replay','ReplayRecord',['organization_id','account_id','action','key_digest','request_hash','status',
    'response_body','recorded_at','last_protected_receipt']);
  add('representation','RetainedFiles',['original_pdf','copy_pdf']);
  add('transfer','Binary',['application/pdf']);
  const headers=new Set(),locators=new Set(),responses=new Set();
  for(const doc of [api,internal,authority]){
    for(const scheme of Object.values(doc.components.securitySchemes))headers.add(scheme.name??'Authorization');
    for(const op of operations(doc)){
      for(const param of op.parameters??[])(param.in==='header'?headers:locators).add(param.name);
      for(const response of Object.values(op.responses)){
        const value=response.$ref?doc.components.responses[response.$ref.split('/').pop()]:response;
        for(const name of Object.keys(value.headers))responses.add(name);
      }
    }
  }
  add('request','Locator',locators);
  for(const header of headers){
    const group=header==='Idempotency-Key'?'replay':
      ['__Host-oc_session','Authorization','X-CSRF-Token','X-OC-Client-Signal','X-OpenComerix-Fiscal-Delegation']
        .includes(header)?'credentials':'request';
    add(group,'RequestHeader',[header]);
  }
  for(const header of responses){
    const group=header==='X-OC-Fiscal-Prepared'?'preparation':
      ['Cache-Control','X-Content-Type-Options','Retry-After','Idempotency-Replayed'].includes(header)?'problems':'transfer';
    add(group,'ResponseHeader',[header]);
  }
  return inventory;
}

function validatePrivacy(privacy,expected){
  assert.equal(privacy.version,1);
  assert.equal(privacy.default_sensitivity,'RESTRICTED');
  assert.match(privacy.common.disposition,/unknown.*block disposition/);
  assert.match(privacy.common.protection,/Encrypt stored data/);
  assert.match(privacy.common.jurisdiction,/No third-party/);
  assert.match(privacy.common.rights,/linked compensation/);
  assert.match(privacy.common.disclosure,/No log/);
  assert.deepEqual(Object.keys(privacy.groups).sort(),Object.keys(classifications).sort());
  const profiles={credentials:'EPHEMERAL',authority:'EPHEMERAL',transit:'EPHEMERAL',preparation:'EPHEMERAL',
    replay:'RELIABILITY',fiscal:'LEGAL_FISCAL_AR',detection:'EPHEMERAL'};
  assert.deepEqual(Object.keys(privacy.lifecycle).sort(),Object.keys(profiles).sort());
  for(const [key,profile] of Object.entries(profiles)){
    const life=privacy.lifecycle[key];
    assert.equal(life.profile,profile);
    for(const field of ['start','window','action'])assert(life[field]?.trim(),key+'.'+field);
  }
  assert.match(privacy.lifecycle.authority.window,/2000 ms/);
  assert.match(privacy.lifecycle.preparation.window,/300 s/);
  assert.match(privacy.lifecycle.replay.window,/Seven days.*35 days.*90 days/);
  assert.match(privacy.lifecycle.fiscal.window,/ten-year floor.*holds/);
  const seen=new Map();
  for(const [id,group] of Object.entries(privacy.groups)){
    const [owner,life,categories,access]=classifications[id];
    assert.equal(group.owner,owner);
    assert.equal(group.lifecycle,life);
    assert.equal(group['x-retention-profile'],profiles[life]);
    const alert=id==='alert_code';
    assert.equal(group['x-log-policy'],alert?'sanitized-code-only':'forbidden');
    assert.deepEqual(group['x-data-classification'],{
      sensitivity:alert?'INTERNAL':'RESTRICTED',categories:categories.split(' ')
    });
    for(const key of ['aggregate','x-data-purpose','basis','access','exportability'])
      assert(group[key]?.trim(),id+'.'+key);
    assert(group.access.includes(access),id);
    for(const [type,fields] of Object.entries(group.fields)){
      assert(Array.isArray(fields)&&fields.length);
      for(const name of fields){
        const path=type+'.'+name;
        assert(!seen.has(path),path);
        assert.equal(expected.get(path),id,path);
        seen.set(path,id);
      }
    }
  }
  assert.deepEqual(seen,expected);
}

test('ADR-035 and CAF-14 cover every field, sensitive exception, transient projection and retained copy',()=>{
  const inventory=expectedInventory();
  validatePrivacy(policy.privacy,inventory);
  for(const id of Object.keys(classifications)){
    for(const edit of [
      p=>delete p.groups[id],p=>delete p.groups[id].access,p=>delete p.groups[id]['x-data-purpose'],
      p=>p.groups[id]['x-data-classification'].categories=[],
      p=>p.groups[id]['x-data-classification'].sensitivity='PUBLIC',
      p=>p.groups[id]['x-retention-profile']='TECHNICAL_SHORT',
      p=>p.groups[id]['x-log-policy']='plaintext',
      p=>Object.values(p.groups[id].fields)[0].pop()
    ])fail(()=>validatePrivacy(change(policy.privacy,edit),inventory));
  }
  for(const edit of [
    p=>p.groups.reason.fields.CopyRequest=[],
    p=>p.groups.replay.lifecycle='fiscal',
    p=>p.groups.authority.fields.ReleaseRequest.push('client_signal'),
    p=>p.groups.status.fields.OutputStatus.push('own_copy'),
    p=>p.groups.transfer.fields.ResponseHeader.push('X-OC-Fiscal-Prepared'),
    p=>p.groups.credentials.access='public',p=>p.lifecycle.authority.profile='LEGAL_FISCAL_AR',
    p=>p.lifecycle.preparation.window='permanent',p=>delete p.common.disposition
  ])fail(()=>validatePrivacy(change(policy.privacy,edit),inventory));
});

test('existing sales jobs run the new commands exactly once without dropping earlier coverage',()=>{
  const before=prior(workflow).toString();
  const anchor='node scripts/fiscal/cae-admission-v1.mjs --revision "$GITHUB_SHA"';
  const run='node scripts/fiscal/delivery-check-v1.mjs .ci-artifacts/sales-v2-delivery-ci';
  const oldNative="sh scripts/fiscal/validate-cae-v1.sh .ci-artifacts/sales-v2-cae-ci'";
  const native="sh scripts/fiscal/validate-delivery-v1.sh .ci-artifacts/sales-v2-delivery-ci'";
  const line=before.split('\n').find(s=>s.endsWith(oldNative));
  const expected=before.replace(anchor,anchor+'\n          '+run)
    .replace(line,line+'\n      - name: Validate fiscal delivery contracts and vectors\n'+line.replace(oldNative,native));
  const commands=[anchor,run,native,oldNative,'node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
    'pnpm contracts:types:check','for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'];
  const verify=text=>{
    assert(text===expected);
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    assert(b.needs.includes('validate_sales_contracts'));
    const step=a.steps.find(s=>s.name==='Run original validation commands');
    assert.equal(step.if,undefined);
    assert.equal(step.run.split('\n').filter(s=>s===run).length,1);
    assert.equal(b.steps.filter(s=>s.run?.endsWith(native)).length,1);
    for(const command of commands)assert(text.includes(command),command);
    for(const job of [a,b])assert(!JSON.stringify(job).includes('continue-on-error'));
  };
  const live=source(workflow).toString();
  verify(live);
  for(const command of commands)fail(()=>verify(live.replace(command,'omitted')));
  fail(()=>verify(live.replace(run,run+'\n          '+run)));

  assert.deepEqual(surfaces,[files.auth,files.authority,files.public,files.delegated]);
  const suites=corpus(),names=Object.keys(suites);
  assert.equal(names.length,21);
  const vectors=Object.values(suites).flatMap(suite=>suite.tests);
  assert.deepEqual([vectors.filter(t=>t.valid).length,vectors.filter(t=>!t.valid).length],[80,160]);
  const lines=['#!/bin/sh','set -eu',...roots.filter(p=>p.endsWith('.schema.json')).map(p=>'jsonschema metaschema '+p),
    'for suite in '+names.join(' ')+'; do','  jsonschema metaschema "$1/$suite.schema.json"',
    '  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"','done'];
  const script=raw('scripts/fiscal/validate-delivery-v1.sh').toString();
  const exact=text=>assert.deepEqual(text.trimEnd().split('\n'),lines);
  exact(script);
  for(const cmd of [...lines,...names])fail(()=>exact(script.replace(cmd,'omitted')));
  const check=raw('scripts/fiscal/delivery-check-v1.mjs').toString();
  const fragments=['const suites=corpus()','Object.entries(suites)','@redocly/cli@2.53.3',
    "redocly('lint',...surfaces","redocly('bundle',file,'--dereferenced'","assert.equal(version,'2.53.3')",
    'assert.deepEqual(problems,[],file)','assert.deepEqual(after[key],rows,key)','assert(Object.hasOwn(read('];
  const present=text=>{for(const fragment of fragments)assert(text.includes(fragment),fragment);};
  present(check);
  for(const fragment of fragments)fail(()=>present(check.replaceAll(fragment,'omitted')));
});
