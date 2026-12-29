import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {operationPointers,worktreeReader} from '../../tools/architecture/graph.mjs';
import {authorityPaths,beforeIngress,electronicPaths,electronicScope,followUpPaths,ingressPaths}
  from '../../tools/architecture/electronic-history.mjs';
import {sourceGraph} from '../../scripts/fiscal/cae-source-v1.mjs';
import {change,digest,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {base,domains,files,helpers,intentions,map,native,prepare,registry,roots,schemas,semanticPaths,
  sourceMetadata,surfaces,types,workflow} from '../../scripts/fiscal/cae-ingress-source-v1.mjs';
import {claims,directions,envelopes,environments,policy,profiles,receipt,suites,terminal} from '../../scripts/fiscal/cae-ingress-vectors-v1.mjs';

const raw=worktreeReader(process.cwd());
const source=createGitReader()(process.cwd(),'055a3a883e8ac7d69de5315b70d3601b40558c8e');
const prior=createGitReader()(process.cwd(),base);
const docs=new Map();
const read=path=>{if(!docs.has(path))docs.set(path,JSON.parse(source(path)));return docs.get(path);};
const deny=fn=>assert.throws(fn,assert.AssertionError);
const calls=doc=>Object.values(doc.paths).flatMap(item=>Object.values(item)).filter(item=>item.operationId);
const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
  'node '+prepare+' .ci-artifacts/sales-v2-cae-ingress-ci'];
const validation='sh '+native+' .ci-artifacts/sales-v2-cae-ingress-ci';

test('A only plans seven CAE ingress roots. Keep every historical transport, intent, pin and consumer export',()=>{
  const after=read(registry),previous=JSON.parse(prior(registry));
  assert.deepEqual([after.contracts.length,after.planned.length,after.preservedFiles.length],[563,9,236]);
  assert.deepEqual({...after,planned:after.planned.slice(0,2)},previous);
  for(const [file,data]of sourceMetadata(prior,source))
    assert(source(file).equals(Buffer.from(JSON.stringify(data,null,2)+'\n')),file);
  const plans=intentions(source);
  assert.deepEqual(plans.map(p=>p.path),roots);
  assert.deepEqual(plans.map(p=>p.operations.length),[0,0,0,1,1,0,2]);
  assert.deepEqual(after.planned.slice(2),plans);
  const paths=new Set(semanticPaths(source));
  for(const plan of plans){
    assert(!after.contracts.some(x=>x.path===plan.path||x.id===plan.id));
    assert.equal(plan.status,'planned');
    assert.equal(plan.owner,{identity:'identity-tenancy',sales:'sales-pos',fiscal:'fiscal-arca'}[plan.domain]);
    const graph=sourceGraph(plan,after,source);
    for(const {uri,path}of graph.uriMappings)assert.equal(uri,read(path).$id);
    for(const {path}of graph.files)paths.add(path);
  }
  for(const name of ['index',...after.requiredConsumers])paths.add('registry/consumers/'+name+'.json');
  for(const path of paths){
    if(!helpers.includes(path)&&!roots.includes(path))assert(prior(path).equals(source(path)),path);
    assert(raw(path).equals(source(path)),path);
  }
  for(const path of ['identity/http/private/v18/identity-internal-auth-v18.yaml',
    'identity/http/private/v19/identity-internal-auth-v19.yaml','sales/http/private/v3/cae-intention-v3.yaml',
    'fiscal/http/private/v3/cae-result-v3.yaml',...roots])assert(paths.has(path),path);
});

test('one flat historical scope rejects missing files, substitutions and a mixture with H5',()=>{
  const metadata=[registry,...domains.map(d=>d+'/index.json'),workflow,map];
  assert.deepEqual(ingressPaths,roots);
  const seen=new Set([registry]);
  const view=electronicScope(source(registry),path=>{
    assert(!seen.has(path));
    seen.add(path);
    return source(path);
  });
  assert.deepEqual(view.paths,[...electronicPaths,...authorityPaths,...followUpPaths,...roots]);
  assert.deepEqual([...seen],view.paths);
  for(const path of metadata)assert(beforeIngress(path,source(path)).equals(prior(path)),path);
  for(const path of [...metadata.slice(1),...roots]){
    const drift=Buffer.concat([source(path),Buffer.from(' ')]);
    assert.strictEqual(beforeIngress(path,drift),drift);
    for(const value of [undefined,drift,...(metadata.includes(path)?[prior(path)]:[])])
      assert.throws(()=>electronicScope(source(registry),p=>p===path?value:source(p)),/TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC/u);
  }
});

test('CI covers the actual source, declarations, bundle and native schema suites once',()=>{
  function verify(text){
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    assert(b.needs.includes('validate_sales_contracts'));
    for(const job of [a,b]){
      assert(!JSON.stringify(job).includes('continue-on-error'));
      assert.equal(job.steps.find(s=>s.name==='Checkout exact source').with['fetch-depth'],0);
    }
    const runner=a.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(runner.if,undefined);
    for(const line of commands)assert.equal(runner.run.split('\n').filter(x=>x===line).length,1);
    assert.equal(b.steps.filter(s=>!s.if&&s.run?.endsWith("-ec '"+validation+"'")).length,1);
    for(const fragment of ['for path in .ci-artifacts/sales-v2-*/; do',
      'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'])assert(text.includes(fragment));
  }
  const text=source(workflow).toString();
  verify(text);
  for(const part of [...commands,validation])for(const replacement of ['',part+part])
    deny(()=>verify(text.replace(part,replacement)));
  const shell=source(native).toString(),script=source(prepare).toString();
  assert(script.includes("'--dereferenced'")&&script.includes("'lint',...surfaces")&&script.includes("'--strict'"));
  assert(script.includes('await validateFlow(files.flow,messages)')&&script.includes('await new Parser().parse('));
  assert(shell.includes('jsonschema test')&&shell.includes('--format-assertion'));
  for(const schema of schemas)assert(shell.includes(schema));
  const keys=schemas.flatMap(file=>Object.keys(read(file).$defs).map(k=>file+'#'+k));
  assert.deepEqual(keys,Object.keys(read(types)));
  const data=suites();
  assert.deepEqual([Object.keys(data).length,Object.values(data).flatMap(s=>s.tests).filter(t=>t.valid).length,
    Object.values(data).flatMap(s=>s.tests).filter(t=>!t.valid).length],[35,62,333]);
  assert(shell.includes('test "$count" = '+Object.keys(data).length));
  for(const {tests}of Object.values(data))assert(tests.some(t=>t.valid)&&tests.some(t=>!t.valid));
});

test('v20 preserves v19 and adds only four exact tuples across Identity, HTTPS and AsyncAPI',()=>{
  const current=structuredClone(read(files.auth)),old=read('identity/http/private/v19/identity-internal-auth-v19.yaml');
  const token='/internal/identity/oauth/token',post=current.paths[token].post;
  assert.equal(current.info.version,'20.0.0');
  assert(post.description.startsWith(old.paths[token].post.description));
  post.description=old.paths[token].post.description;
  delete post['x-cae-ingress-workloads-v20'];
  current.info.version=old.info.version;
  current.info.description=old.info.description;
  assert.deepEqual(current,old);
  assert.equal(profiles.length,4);
  assert.equal(new Set(profiles.map(p=>p.clientId)).size,4);
  assert.equal(new Set(profiles.map(p=>p.audience)).size,4);
  const flow=read(files.flow),previous=read('fiscal/events/v4/cae-flow-v4.asyncapi.yaml');
  assert.deepEqual(flow.operations,previous.operations);
  assert.equal(Object.keys(flow.channels).length,4);
  assert.equal(new Set(Object.values(flow.channels).map(c=>c['x-queue'])).size,4);
  for(const file of surfaces)assert.deepEqual(read(file).info.license,
    {name:'Proprietary',identifier:'LicenseRef-Proprietary'});
  for(const direction of directions){
    const command=direction==='Command',purpose='deliverCae'+direction;
    const path=command?'/internal/fiscal/{environment}/cae/commands':'/internal/sales/{environment}/cae/notices';
    const [caller,owner]=command?['sales-pos','fiscal-arca']:['fiscal-arca','sales-pos'];
    const file=command?files.command:files.notice,api=read(file),op=api.paths[path].post;
    assert.deepEqual([...operationPointers(api).keys()],[purpose]);
    assert.deepEqual(calls(api),[op]);
    assert.deepEqual(api.security,[{workload:[],mutualTLS:[]}]);
    assert.equal(api.components.securitySchemes.mutualTLS.type,'mutualTLS');
    assert.equal(api.components.securitySchemes.workload.scheme,'bearer');
    assert.deepEqual(op.parameters.map(p=>p.name),['environment','X-OC-Challenge','Idempotency-Key','X-OC-Message-SHA256']);
    assert(op.parameters.every(p=>p.required));
    assert.deepEqual(op.parameters[0].schema.enum,environments);
    assert.equal(op.requestBody.required,true);
    assert.equal(op.operationId,purpose);
    assert.deepEqual(op['x-workload-profiles'],profiles.filter(p=>p.purpose===purpose).map(({claims,...p})=>p));
    for(const environment of environments){
      const profile='CAE_'+environment.toUpperCase(),key='DeliverCae'+direction+
        environment[0].toUpperCase()+environment.slice(1)+'Token';
      const suffix='.cae-v5.'+environment+'.deliver-cae-'+direction.toLowerCase()+'.'+caller;
      const expected={clientId:caller+suffix,caller,audience:owner+suffix,operationId:purpose,purpose,environment,profile,
        claims:{$ref:'../../shared/v20/electronic-workload-v20.schema.json#/$defs/'+key}};
      assert.deepEqual(profiles.filter(p=>p.environment===environment&&p.purpose===purpose),[expected]);
      const props=read(files.claims).$defs[key].properties;
      for(const [name,value]of Object.entries({type:'service',caller,aud:expected.audience,purpose,environment,profile}))
        assert.equal(props[name].const,value);
      const id=(command?'commands_':'events_')+environment,channel=flow.channels[id];
      assert.deepEqual(channel.messages,previous.channels[id].messages);
      assert.equal(channel.address,'/api/v1'+path.replace('{environment}',environment));
      for(const [k,v]of Object.entries({producer:caller,consumer:owner,'queue-owner':owner,profile,contract:file,
        'operation-id':purpose,transport:'private-https-mtls'}))assert.equal(channel['x-'+k],v);
    }
  }
});

test('durable receipt is the only success and each private problem uses its catalog',()=>{
  const errors=['common/errors/v13/error-catalog-v13.json','fiscal/http/shared/v1/fiscal-errors-v1.json']
    .flatMap(file=>read(file).errors);
  for(const file of [files.command,files.notice]){
    const {responses}=calls(read(file))[0];
    assert.deepEqual(Object.keys(responses).map(Number),[200,400,401,403,404,406,409,413,415,422,429,500,503]);
    for(const [status,{headers,content}]of Object.entries(responses)){
      assert.equal(headers['Cache-Control'].schema.const,'no-store');
      if(status==='200'){
        assert.deepEqual(Object.keys(headers),['Cache-Control','X-OC-Challenge','Idempotency-Replayed']);
        assert(Object.values(headers).every(h=>h.required));
        continue;
      }
      assert(!headers['X-OC-Challenge']&&!headers['Idempotency-Replayed']);
      if(status==='429'||status==='503')assert.equal(headers['Retry-After'].required,status==='429');
      if(status==='401')assert(headers['WWW-Authenticate'].required);
      const branch=content['application/problem+json'].schema.allOf.at(-1);
      const variants=branch.oneOf??[branch];
      assert.equal(variants.length,status==='409'?3:1);
      for(const {properties}of variants){
        const code=properties.code.const;
        const entry=errors.find(e=>e.code===code);
        assert(entry&&!entry.deprecated&&entry.statuses.includes(Number(status)),code);
        assert.equal(properties.retryable.const,entry.retryable_by_default,code);
        assert.equal(properties.type.const,'urn:opencomerix:problem:'+code);
        if(status==='409')assert.equal(properties.retryable.const,code.endsWith('_request_in_progress'));
      }
    }
  }
});

function corroborate({intention,command,step,result,transition,notice}){
  const {binding,deadline_at}=command.payload,{key}=binding;
  assert.equal(Date.parse(deadline_at)-Date.parse(command.requested_at),900000);
  assert.equal(intention.deadline_at,deadline_at);
  assert.deepEqual(intention.key,key);
  assert.equal(binding.intent_sha256,digest(intention));
  assert.deepEqual([command.causation_id,command.correlation_id,command.organization_id],
    [key.source_event_id,key.process_id,key.organization_id]);
  assert.deepEqual(step,{command_id:command.command_id,correlation_id:key.process_id,requested_at:command.requested_at,
    binding,deadline_at});
  for(const copy of [result.payload.step,transition.step,notice.payload.step])assert.deepEqual(copy,step);
  assert.deepEqual(transition.result,result);
  assert.equal(transition.result_sha256,digest(result));
  assert.equal(transition.state,result.status==='succeeded'?'authorized':'rejected');
  assert.equal(notice.event_type,'fiscal.document.'+transition.state+'.v4');
  assert.deepEqual([notice.organization_id,notice.correlation_id,notice.aggregate_id,notice.aggregate_version,
    notice.occurred_at,notice.causation_id],[key.organization_id,key.process_id,key.operation_id,transition.revision,
    result.occurred_at,result.result_id]);
  const {result_id,result_revision,result_sha256,transition_id}=notice.payload;
  assert.deepEqual([result_id,result_revision,result_sha256,transition_id],
    [result.result_id,transition.revision,digest(result),transition.transition_id]);
}

test('positive and negative terminal chains preserve the exact step, intention, result and notice',()=>{
  for(const env of environments)for(const outcome of ['direct','rejection']){
    const wire=terminal(env,outcome);
    corroborate(wire);
    const commandReceipt=receipt(wire.command),noticeReceipt=receipt(wire.notice);
    const timeline=[wire.command.requested_at,commandReceipt.received_at,wire.result.occurred_at,
      wire.notice.occurred_at,noticeReceipt.received_at].map(Date.parse);
    assert(timeline.every((t,i)=>Number.isFinite(t)&&(!i||timeline[i-1]<=t)),'receipt chronology');
    assert(timeline[1]<timeline[2]);
    for(const edit of [
      w=>{w.command.payload.deadline_at=w.command.requested_at;},w=>{w.intention.version=2;},
      w=>{w.notice.payload.result_revision++;},w=>{w.notice.payload.result_sha256='a'.repeat(64);},
      w=>{w.result.status='pending';},w=>{w.notice.causation_id=uid(5);},
      w=>{w.notice.payload.step={...w.step,deadline_at:w.command.requested_at};},
      w=>{w.notice.aggregate_id=uid(4);},w=>{w.notice.organization_id=uid(9);},
    ])deny(()=>corroborate(change(wire,edit)));
  }
});

// Contract examples model authenticated transport inputs and crash boundaries.
// They do not attest real TLS, signature verification, persistence or SQL isolation.
function delivery(original) {
  const expected=receipt(original);
  const profile=profiles.find(p=>p.environment===expected.environment&&p.purpose===expected.purpose);
  const usedTokens=new Set(),usedChallenges=new Set();
  let stored,work=0,receives=0,ack=false;
  const attempt=n=>({token:claims(profile,n),challenge:uid(10000+n),peer:profile.caller,server:expected.receiver,
    verified:true,current:true,now:1010,body:original,key:expected.message_id,hash:expected.message_sha256});
  function authenticate({token,challenge,peer,server,verified,current,now}) {
    assert(verified&&current&&peer===expected.producer&&server===expected.receiver);
    assert.deepEqual({...token,jti:null},{...claims(profile),jti:null});
    assert(token.iat<=now&&now<token.exp&&token.exp-token.iat<=policy.limits.workload_seconds);
    assert(challenge&&token.jti&&challenge!==token.jti);
  }
  function admit(request,commit=true){
    authenticate(request);
    const {token,challenge,key,hash,body}=request;
    assert(!usedTokens.has(token.jti)&&!usedChallenges.has(challenge));
    usedTokens.add(token.jti);
    usedChallenges.add(challenge);
    const bound=receipt(body);
    assert.equal(key,bound.message_id);
    assert.equal(hash,bound.message_sha256);
    assert.deepEqual(bound,expected);
    const replayed=!!stored;
    if(!commit)return;
    if(!stored){stored=bound;work++;}
    return {status:200,challenge,replayed,body:structuredClone(stored)};
  }
  function publish(request,response){
    authenticate(request);
    assert.equal(response.status,200);
    assert.equal(response.challenge,request.challenge);
    assert.equal(typeof response.replayed,'boolean');
    assert.deepEqual(response.body,expected);
    assert.equal(request.hash,expected.message_sha256);
    assert.equal(request.key,expected.message_id);
    assert.deepEqual(receipt(request.body),expected);
  }
  function consume(){
    assert(stored&&!ack&&receives<policy.limits.max_receives);
    receives++;
  }
  function confirm(effect,inbox){
    assert(stored&&receives&&effect&&inbox);
    assert.deepEqual(inbox,stored);
    assert.deepEqual(effect,stored);
    ack=true;
  }
  return {attempt,admit,publish,consume,confirm,state:()=>[work,receives,ack]};
}

test('a lost receipt needs fresh authority, independent replay fences and the same immutable obligation',()=>{
  for(const env of environments)for(const message of envelopes(env)){
    const {attempt,admit,publish,consume,confirm,state}=delivery(message);
    assert.equal(admit(attempt(1),false),undefined);
    deny(consume);
    assert.deepEqual(state(),[0,0,false]);
    const first=admit(attempt(2));
    assert.equal(first.replayed,false);
    assert.deepEqual(state(),[1,0,false]);
    deny(()=>admit(attempt(2)));
    deny(()=>admit({...attempt(3),challenge:first.challenge}));
    deny(()=>admit({...attempt(3),token:attempt(2).token}));
    const retry=attempt(4);
    retry.body=change(message,m=>{m.payload.delivery_hint='replay';});
    const again=admit(retry);
    assert.equal(again.replayed,true);
    assert.equal(again.body.received_at,first.body.received_at);
    assert.deepEqual(again.body,first.body);
    publish(retry,again);
    deny(()=>publish(retry,first));
    deny(()=>publish({...retry,current:false},again));
    deny(()=>publish({...retry,now:1300},again));
    for(const key of Object.keys(again.body))
      deny(()=>publish(retry,change(again,r=>{r.body[key]=null;})));
    for(const [n,edit]of [m=>{m.organization_id=uid(92);},m=>{m.causation_id=uid(93);},
      m=>{m[m.event_id?'event_id':'command_id']=uid(94);},m=>{m.payload.arbitrary=true;}].entries()){
      const body=change(message,edit),changed=receipt(body);
      deny(()=>admit({...attempt(5+n),body,key:changed.message_id,hash:changed.message_sha256}));
    }
    for(const p of profiles.filter(p=>p.environment!==env||p.purpose!==first.body.purpose))
      deny(()=>admit({...attempt(9),token:claims(p)}));
    for(const override of [{peer:'other'},{server:'other'},{verified:false},{current:false},{now:999},{now:1300},
      {challenge:uid(10)},{hash:'0'.repeat(64)}])deny(()=>admit({...attempt(10),...override}));
    consume();
    deny(()=>confirm(first.body,null));
    deny(()=>confirm(null,first.body));
    deny(()=>confirm(first.body,{...first.body,receipt_id:uid(9)}));
    assert.deepEqual(state(),[1,1,false]);
    confirm(first.body,again.body);
    assert.deepEqual(admit(attempt(11)).body,first.body);
    assert.deepEqual(state(),[1,1,true]);
    deny(consume);
  }
});

function canClaimNetwork({now,producerUntil=0,readerUntil=0}){
  return now>=producerUntil&&now>=readerUntil;
}

// One operation and revision. All times are relative to the original requested_at.
function resume({terminal=false,matching=true,authorized=true,notice=false,publicationGeneration=0,
  producerUntil,readerUntil,dispatchGeneration,observation,now=0,spent=0,local=0,retryAfter=0,provider=0,nextCheck=0}={}){
  const {sales_lookups,window_seconds,backup_after_ms}=policy.limits;
  const attempted=Number.isSafeInteger(publicationGeneration)&&publicationGeneration>0;
  if(!attempted&&notice)return 'isolate';
  if(terminal)return !notice?'done':matching?'link':'isolate';
  if(!authorized||spent>=sales_lookups||now>=window_seconds*1000)return 'attention';
  if(!attempted)return 'dispatch';
  if(!canClaimNetwork({now,producerUntil,readerUntil}))return 'transition';
  if(dispatchGeneration!==undefined&&observation?.generation!==dispatchGeneration)return 'observation';
  const observed=dispatchGeneration===undefined?0:observation.at+observation.waitMs;
  const minimum=Math.max(local,retryAfter,provider,observed,notice?0:Math.max(backup_after_ms,nextCheck));
  if(minimum>=window_seconds*1000)return 'attention';
  return now>=minimum?'getCaeResult':minimum;
}

test('a delayed command cannot spend any lookup and an uncertain dispatch retains the original deadline',()=>{
  const delayed={publicationGeneration:0};
  for(const now of [2000,4000,8000,16000,32000,899999]){
    assert.equal(resume({...delayed,now}),'dispatch');
    assert.equal(resume({...delayed,now,notice:true}),'isolate');
  }
  assert.equal(resume({...delayed,now:900000}),'attention');
  const uncertain={publicationGeneration:1,producerUntil:60000};
  for(const notice of [false,true]){
    assert.equal(resume({...uncertain,notice,now:59999}),'transition');
    for(let spent=0;spent<5;spent++)assert.equal(resume({...uncertain,notice,now:60000+spent*60000,spent}),'getCaeResult');
    assert.equal(resume({...uncertain,notice,now:899999,spent:5}),'attention');
    assert.equal(resume({...uncertain,notice,now:900000}),'attention');
  }
  assert.equal(canClaimNetwork({now:59999,readerUntil:60000}),false);
  assert.equal(canClaimNetwork({now:60000,readerUntil:60000}),true);
});

test('an expired lookup lease cannot bypass missing independent evidence or its late wait',()=>{
  const dispatched={publicationGeneration:1,readerUntil:8000,spent:2,dispatchGeneration:2,local:9000};
  for(const notice of [false,true]){
    const pending={...dispatched,notice};
    assert.equal(resume({...pending,now:7999}),'transition');
    assert.equal(resume({...pending,now:8000}),'observation');
    assert.equal(resume({...pending,now:60000}),'observation');
    const late={generation:2,at:60000,waitMs:50000};
    assert.equal(resume({...pending,now:60000,observation:{...late,generation:1}}),'observation');
    assert.equal(resume({...pending,now:60000,observation:late}),110000);
    assert.equal(resume({...pending,now:110000,observation:late,provider:120000}),120000);
    assert.equal(resume({...pending,now:110000,observation:late}),'getCaeResult');
    assert.equal(resume({...pending,now:899999}),'observation');
    assert.equal(resume({...pending,now:900000}),'attention');
    assert.equal(resume({...pending,now:900001,observation:{...late,at:900001}}),'attention');
  }
});

test('event wakeups respect minima, a shared five-lookup budget and the independent receive fence',()=>{
  assert.deepEqual([policy.activation,policy.production_enrollment,policy.runtime_demonstrated,
    policy.transport.polling,policy.transport.long_polling,policy.transport.fallback_transport,
    policy.transport.double_publication],Array(7).fill(false));
  const l=policy.limits;
  assert.deepEqual([l.technical_attempts,l.window_seconds,l.notice_publications,l.notice_window_seconds,
    l.max_receives,l.sales_lookups,l.backup_after_ms,l.initial_backoff_ms,l.local_backoff_cap_ms],
    [5,900,5,900,5,5,2000,1000,30000]);
  const dispatched={publicationGeneration:1};
  assert.equal(resume(dispatched),2000);
  assert.equal(resume({...dispatched,now:2000}),'getCaeResult');
  assert.equal(resume({...dispatched,now:2000,nextCheck:8000}),8000);
  const early={...dispatched,now:400,notice:true,nextCheck:8000};
  assert.equal(resume(early),'getCaeResult');
  assert.equal(resume({...early,readerUntil:5000}),'transition');
  assert.equal(resume({...early,local:1500}),1500);
  assert.equal(resume({...early,local:1500,provider:3500}),3500);
  assert.equal(resume({...early,provider:3500,retryAfter:60000}),60000);
  assert.equal(resume({...early,now:60000,retryAfter:60000,spent:4}),'getCaeResult');
  for(const s of [{now:900000},{retryAfter:900000},{spent:5},{authorized:false}])
    for(const notice of [false,true])assert.equal(resume({...early,...s,notice}),'attention');
  assert.equal(resume({terminal:true}),'done');
  assert.equal(resume({...early,terminal:true,spent:5,now:900001}),'link');
  assert.equal(resume({...early,terminal:true,matching:false}),'isolate');
  const queue=delivery(envelopes(environments[0])[1]);
  queue.admit(queue.attempt(1));
  for(let i=0;i<5;i++)queue.consume();
  deny(queue.consume);
  assert.deepEqual(queue.state(),[1,5,false]);
});
