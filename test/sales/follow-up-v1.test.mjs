import assert from 'node:assert/strict';
import test from 'node:test';
import {generateKeyPairSync} from 'node:crypto';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {operationPointers,worktreeReader} from '../../tools/architecture/graph.mjs';
import {authorityPaths,beforeFollowUp,electronicPaths,electronicScope,followUpPaths}
  from '../../tools/architecture/electronic-history.mjs';
import {hash,jcs} from '../../scripts/catalog/security-v1-common.mjs';
import {sourceGraph} from '../../scripts/fiscal/cae-source-v1.mjs';
import {change,digest,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {base,domains,files,helpers,intentions,map,native,prepare,registry,roots,schemas,semanticPaths,
  sourceMetadata,surfaces,types,workflow} from '../../scripts/fiscal/follow-up-source-v1.mjs';
import {environments,fiscal,follow,policy,preparation,profiles,suites} from '../../scripts/fiscal/follow-up-vectors-v1.mjs';
import {authorizeOrigin,disclosed,open,seal,verifyTracking} from '../../scripts/fiscal/follow-up-exchange-v1.mjs';

const raw=worktreeReader(process.cwd());
const source=createGitReader()(process.cwd(),'4be32bbba0e7b4942121428695af5d9636de6aa2');
const prior=createGitReader()(process.cwd(),base);
const docs=new Map();
const read=path=>{if(!docs.has(path))docs.set(path,JSON.parse(source(path)));return docs.get(path);};
const deny=fn=>assert.throws(fn,assert.AssertionError);
const calls=doc=>Object.values(doc.paths).flatMap(item=>Object.values(item)).filter(item=>item.operationId);
const commands=['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',
  'node '+prepare+' .ci-artifacts/sales-v2-follow-up-ci'];
const validation='sh '+native+' .ci-artifacts/sales-v2-follow-up-ci';

test('A only plans 16 new roots. Keep every historical transport, intent, pin and consumer export',()=>{
  const after=read(registry),previous=JSON.parse(prior(registry));
  assert.deepEqual([after.contracts.length,after.planned.length,after.preservedFiles.length],[547,18,236]);
  assert.deepEqual({...after,planned:after.planned.slice(0,2)},previous);
  for(const [file,data]of sourceMetadata(prior,source))
    assert(source(file).equals(Buffer.from(JSON.stringify(data,null,2)+'\n')),file);
  const plans=intentions(source);
  assert.deepEqual(plans.map(p=>p.path),roots);
  assert.deepEqual(plans.map(p=>p.operations.length),[0,0,21,21,3,3,0,6,2,0,0,5,0,0,2,2]);
  assert.deepEqual(after.planned.slice(2),plans);
  const paths=new Set(semanticPaths(source));
  for(const plan of plans){
    assert(!after.contracts.some(x=>x.path===plan.path||x.id===plan.id));
    assert.equal(plan.status,'planned');
    assert.equal(plan.owner,plan.path.includes('/public/')?'gateway-bff':
      {identity:'identity-tenancy',sales:'sales-pos',fiscal:'fiscal-arca'}[plan.domain]);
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
    'identity/http/private/v4/cae-authority-v4.yaml','sales/http/private/v9/pos-sales-recovery-v9.yaml',
    'fiscal/http/private/v3/cae-result-v3.yaml',...roots])assert(paths.has(path),path);
});

test('one flat historical scope rejects missing files, substitutions and a mixture with UF',()=>{
  const metadata=[registry,...domains.map(d=>d+'/index.json'),workflow,map];
  assert.deepEqual(followUpPaths,roots);
  const seen=new Set([registry]);
  const view=electronicScope(source(registry),path=>{
    assert(!seen.has(path));
    seen.add(path);
    return source(path);
  });
  assert.deepEqual(view.paths,[...electronicPaths,...authorityPaths,...roots]);
  assert.deepEqual([...seen],view.paths);
  for(const path of metadata)assert(beforeFollowUp(path,source(path)).equals(prior(path)),path);
  for(const path of [...metadata.slice(1),...roots]){
    const drift=Buffer.concat([source(path),Buffer.from(' ')]);
    assert.strictEqual(beforeFollowUp(path,drift),drift);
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
  assert(shell.includes('jsonschema test')&&shell.includes('--format-assertion'));
  for(const schema of schemas)assert(shell.includes(schema));
  const keys=schemas.flatMap(file=>Object.keys(read(file).$defs).map(k=>file+'#'+k));
  assert.deepEqual(keys,Object.keys(read(types)));
  const data=suites();
  assert(shell.includes('test "$count" = '+Object.keys(data).length));
  for(const {tests}of Object.values(data))assert(tests.some(t=>t.valid)&&tests.some(t=>!t.valid));
});

test('v19 isolates callers, audience, purpose and destination. Neutral access is confined to Identity',()=>{
  const fresh=read(files.auth),old=read('identity/http/private/v18/identity-internal-auth-v18.yaml');
  const issue=calls(fresh)[0],previous=calls(old)[0];
  assert.deepEqual({...issue,description:previous.description,'x-electronic-workloads-v19':undefined},
    {...previous,'x-electronic-workloads-v19':undefined});
  assert.deepEqual({...fresh,info:old.info,paths:old.paths},old);
  assert.equal(profiles.length,72);
  for(const key of ['clientId','audience'])assert.equal(new Set([...profiles,
    ...previous['x-electronic-invoicing-workloads']].map(p=>p[key])).size,228);
  const all=surfaces.filter(p=>p.includes('/private/')&&p!==files.auth).flatMap(file=>calls(read(file)));
  assert.equal(all.length,37);
  for(const op of all){
    const id=op.operationId;
    const neutral=['resolveOwnSaleOrigins','releaseEmptySaleOrigins'].includes(id);
    const expected=profiles.filter(v=>v.operationId===id);
    assert.deepEqual(op['x-workload-profiles'],expected.map(({claims,...row})=>row));
    assert.deepEqual(expected.map(v=>v.environment),neutral?[undefined]:environments);
    const target=Object.hasOwn(policy.actions,id)?'fiscal-arca':
      ['listOwnSales','acknowledgeOwnSale'].includes(id)?'sales-pos':'identity-tenancy';
    const caller=['checkFiscalAuthorization','checkFiscalDeliveryAuthorization'].includes(id)?'fiscal-arca':
      id==='checkSaleFollowUpAuthorization'?'sales-pos':'gateway-bff';
    for(const row of expected){
      assert(row.clientId.startsWith(caller+'.')&&row.audience.startsWith(target+'.'));
      assert.equal(row.caller,caller);
      assert.equal(row.purpose,id);
      assert.equal(row.profile,policy.profiles[row.environment]);
      const token=read(files.workloads).$defs[row.claims.$ref.split('/').at(-1)];
      for(const [name,key]of Object.entries({caller:'caller',aud:'audience',purpose:'purpose',environment:'environment',profile:'profile'}))
        assert.equal(token.properties[name]?.const,row[key]);
      assert.equal(token.additionalProperties,false);
    }
  }
});
test('all fiscal facades agree on the 24 actions, 14 mutations and exact committed error matrix',()=>{
  const all={},mutations=[];
  for(const [pub,priv]of [[files.public,files.delegated],[files.output,files.privateOutput]]){
    const old=read(pub.replaceAll('v4','v3')),outer=read(pub),inner=read(priv);
    assert.deepEqual([...operationPointers(outer)],[...operationPointers(old)]);
    for(const [i,item]of calls(outer).entries()){
      const id=item.operationId,peer=calls(inner)[i],rule=policy.responses[id];
      assert.equal(item['x-response-rule'],id);
      assert.equal(peer.operationId,id);
      assert.equal(peer['x-response-rule'],id);
      assert.deepEqual(item.parameters,calls(old)[i].parameters);
      assert.equal(rule.method,policy.actions[id].method);
      const post=rule.method==='POST';
      if(post)mutations.push(id);
      all[id]=rule;
      for(const [doc,op,privateCall]of [[outer,item,false],[inner,peer,true]]){
        for(const [state,row]of Object.entries(op.responses)){
          const n=Number(state),response=row.$ref?doc.components.responses[row.$ref.split('/').at(-1)]:row;
          const hs=response.headers;
          assert.equal(hs['Cache-Control'].schema.const,'no-store');
          const protectedResult=[200,404,409,422].includes(n);
          for(const header of ['X-OC-Fiscal-Authorization-Decision','X-OC-Challenge']){
            assert.equal(!!hs[header],privateCall&&protectedResult,id+' '+n+' '+header);
            if(hs[header])assert.equal(hs[header].required,n!==404);
          }
          const recorded=post&&([200,409,422].includes(n)||id==='prepareFiscalDelivery'&&n===404);
          assert.equal(!!hs['Idempotency-Replayed'],recorded,id+' '+n);
          if(recorded)assert.equal(hs['Idempotency-Replayed'].required,[200,422].includes(n));
          if(protectedResult&&n!==200){
            const problem=response.content['application/problem+json'].schema.allOf[1];
            const expected=new Set([...rule.ingress,...rule.read,...rule.early,...rule.recorded]
              .filter(code=>policy.errors[code].status===n));
            assert.deepEqual(new Set(problem.properties.code.enum),expected);
            for(const code of expected){
              const pair=problem.oneOf?.find(v=>v.properties.code.const===code);
              assert.equal((pair?.properties.retryable??problem.properties.retryable).const,policy.errors[code].retryable);
            }
            assert.equal(problem.properties.detail,false);
          }
        }
      }
    }
  }
  assert.deepEqual(all,policy.responses);
  assert.equal(Object.keys(all).length,24);
  assert.equal(mutations.length,14);
  for(const id of mutations)assert.deepEqual(all[id].early,['fiscal_idempotency_key_reused','fiscal_idempotency_request_in_progress']);
  assert.deepEqual(mutations.filter(id=>all[id].recorded.includes('fiscal_not_found')),['prepareFiscalDelivery']);
});

const current=({claims,check})=>({actor:claims.account_id,membership:claims.membership_id,session:claims.session_id,
  generation:4,assignments:check.assignments,permissions:[claims.permission],preparation:check.preparation,
  elapsed:1000,remaining:1900});

test('a checked problem releases the original bytes once, without reusing an upload or changing its binding',()=>{
  for(const env of environments){
    const upload='prepareFiscalCertificateUpload',ok=fiscal(env,upload),binding=structuredClone(ok.check.preparation);
    const state=current(ok);
    for(const [id,rule]of Object.entries(policy.responses)){
      for(const code of [...rule.early,...rule.recorded,...rule.read]){
        const call=fiscal(env,id,code),used=new Set(),authority=current(call);
        const bytes=disclosed(call,call,authority,used);
        assert(bytes.equals(Buffer.from(call.bytes)));
        deny(()=>disclosed(call,call,authority,used));
        if(rule.recorded.includes(code)){
          const replay=fiscal(env,id,code,true);
          assert(disclosed(replay,replay,current(replay),new Set()).equals(bytes));
        }
        if(id===upload){
          assert.equal(call.check.preparation,null);
          assert.deepEqual(ok.check.preparation,binding);
          deny(()=>disclosed(change(call,x=>x.check.preparation=binding),call,state,new Set()));
        }
      }
    }
    assert.deepEqual(ok.check.preparation,binding);
    disclosed(ok,ok,state,new Set());
    const conflict=fiscal(env,upload,'fiscal_idempotency_key_reused');
    for(const edit of [x=>x.check.version=4,x=>x.final.challenge=uid(22),x=>x.bytes[0]++,x=>x.release.outcome.status=200,
      x=>x.released.response_sha256=digest('other'),x=>x.released.outcome.replayed=false,x=>x.release.fiscal_decision_id=x.prior.decision_id,
      x=>x.final.origin_device_generation=1,x=>x.check.assignments.push({}),x=>x.release.client_signal='other',
      x=>x.claims.action='getFiscalStatus',x=>x.check.request.body.body_sha256=digest('changed')])
      deny(()=>disclosed(change(conflict,edit),conflict,state,new Set()));
    for(const edit of [x=>x.generation++,x=>x.actor=uid(2),x=>x.session=uid(3),x=>x.membership=uid(4),x=>x.permissions=[],
      x=>x.elapsed=x.remaining,x=>x.remaining=0,x=>x.assignments=[{}]])deny(()=>disclosed(conflict,conflict,change(state,edit),new Set()));
  }
});

test('Web Crypto and the independent recipient agree on canonical import, bytes and withdrawal',async()=>{
  const keys=generateKeyPairSync('rsa',{modulusLength:2048});
  const browserKey=keys.publicKey.toCryptoKey({name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt']);
  const pattern=new RegExp(read(files.fiscal).$defs.ProtectedImport.pattern,'u');
  for(const env of environments){
    const sample=preparation(env),{header,context}=sample;
    const trust={active:true,generation:context.key_generation,kid:context.kid},now=Date.parse(context.created_at);
    const check=(wire,p=sample,t=trust,at=now)=>open(keys.privateKey,wire,p,t,at);
    for(const clear of [Buffer.of(65),Buffer.from('á'.repeat(511))]){
      const wire=await seal(browserKey,header,clear);
      assert(pattern.test(wire));
      assert.equal(check(wire),hash(clear));
      const parts=wire.split('.');
      assert(Buffer.from(parts[0],'base64url').equals(Buffer.from(jcs(header))));
      for(const i of [0,1,2,3,4]){
        const changed=[...parts];
        changed[i]+='=';
        deny(()=>check(changed.join('.')));
      }
      deny(()=>check(wire,sample,trust,Date.parse(context.expires_at)));
      deny(()=>check(wire,sample,{...trust,active:false}));
      for(const edit of [x=>x.context.request.expected_version++,x=>x.context.session_id=uid(827),
        x=>x.context.challenge_id=uid(77),x=>x.context.upload_id=uid(78),x=>x.context.request.reason='changed'])
        deny(()=>check(wire,change(sample,edit)));
      clear.fill(0);
    }
    for(const clear of [Buffer.alloc(0),Buffer.alloc(1023,97),Buffer.of(255),...[0,10,13].map(n=>Buffer.of(65,n))]){
      const wire=await seal(browserKey,header,clear);
      deny(()=>check(wire));
      clear.fill(0);
    }
  }
});
const limits=read(files.tracking).limits;
const owner=call=>({...call.claims,operation_id:call.item.operation_id,origin:call.item.origin,current:true,read:true,
  fiscalRead:!!call.claims.fiscal_permission,original:call.receipt.terminal});

test('one private origin per page and exact current authority at each release, including maximum cursor sizes',()=>{
  for(const env of environments){
    const c=follow(env,'list'),state=owner(c);
    verifyTracking(c,state);
    for(const edit of [x=>x.current=false,x=>x.read=false,x=>x.account_id=uid(9),x=>x.session_id=uid(10),
      x=>x.membership_id=uid(11),x=>x.organization_id=uid(12),x=>x.origin_device_generation++,x=>x.origin.environment_revision++])
      deny(()=>verifyTracking(c,change(state,edit)));
    for(const edit of [x=>x.query.selection.scope.pos_id=uid(12),x=>x.page.lookup_id=uid(30),x=>x.check.client_signal='different',
      x=>x.grant.challenge=uid(27),x=>x.request.origin.environment_revision++,x=>x.decision.authorized=false,
      x=>x.publicPage.items=[],x=>x.publicPage.next_cursor=null,x=>x.released.public_response_sha256=digest('other')])
      deny(()=>verifyTracking(change(c,edit),state));
    const ownerCursor='A'.repeat(limits.owner_cursor_bytes),webCursor='B'.repeat(limits.public_cursor_bytes);
    const public_cursor_sha256=hash(webCursor);
    const expanded={...c.query,selection:{...c.query.selection,limit:50,origin_cursor:ownerCursor,public_cursor_sha256}};
    assert(Buffer.byteLength(jcs(expanded))>1024);
    for(const message of [expanded,{...c.page,current_cursor:ownerCursor,next_cursor:ownerCursor},
      {...c.check,request:{...c.request,limit:50,cursor:ownerCursor,public_cursor_sha256}},
      {...c.release,request:{...c.request,limit:50,cursor:ownerCursor,public_cursor_sha256}}])
      assert(Buffer.byteLength(jcs(message))<=limits.body_bytes);
    const items=Array.from({length:50},(_,i)=>({...c.item,operation_id:uid(1100+i)}));
    assert(Buffer.byteLength(jcs({items,next_cursor:webCursor}))<=limits.page_bytes);
    assert.equal(limits.origins_per_page,1);
    assert.equal(limits.max_items,50);
  }
  const front=calls(read(files.list)),back=calls(read(files.exact));
  assert.deepEqual(front.map(p=>p.operationId),['listOwnSales','acknowledgeOwnSale']);
  assert.deepEqual(front[0].parameters.map(p=>p.name),['branch_id','pos_id','limit','cursor']);
  assert(!front[0].requestBody);
  for(const p of [...front,...back])assert.equal(p['x-permission'],'sales.read');
  for(const name of ['Idempotency-Key','Origin','X-CSRF-Token'])
    assert(front[1].parameters.some(p=>p.name===name&&p.required));
  for(const name of ['origin_environment','origin_profile','origin_revision'])
    assert(back[0].parameters.some(p=>p.name===name&&p.required));
  const defs=read(files.sales).$defs;
  assert.deepEqual(defs.Locator.required,['operation_id','origin']);
  assert.deepEqual(defs.Page.required,['items','next_cursor']);
  assert(!('private_control_payload_bytes' in limits));
});

test('empty origin, cursor cutoff, new session, no acceptance and interrupted release are distinct',()=>{
  // Opaque handle model. Storage and credential checks belong to the owners.
  const call=follow('homologation','list'),principal=owner(call);
  const key='A'.repeat(43),cursor={...principal,limit:1,cut:3,last:1,expires:1800};
  const handles=new Map([[key,structuredClone(cursor)]]);
  function page(context,handle,now,accepted,released){
    const stored=handles.get(handle);
    assert(stored&&now<stored.expires&&context.read&&context.current);
    assert.deepEqual(context,stored);
    const scanned=accepted.filter(row=>row.sequence>stored.last&&row.sequence<=stored.cut&&
      row.account_id===stored.account_id&&row.membership_id===stored.membership_id&&
      digest(row.origin)===digest(stored.origin)).slice(0,stored.limit);
    const items=scanned.filter(r=>!r.commercialSeen&&(!context.fiscalRead||!r.fiscalSeen))
      .map(({operation_id,origin})=>({operation_id,origin}));
    assert(released);
    return {items,next_cursor:scanned.length&&scanned.at(-1).sequence<stored.cut?'B'.repeat(43):null};
  }
  const rows=[{...call.item,...principal,sequence:2},{...call.item,...principal,sequence:4,operation_id:uid(777)}];
  assert.deepEqual(page(cursor,key,100,[],true),{items:[],next_cursor:null});
  const active=page(cursor,key,100,rows,true);
  assert.deepEqual(active.items,[call.item]);
  const seen=[{...rows[0],commercialSeen:true}];
  assert.deepEqual(page(cursor,key,100,seen,true),{items:[],next_cursor:active.next_cursor});
  for(const fiscalSeen of [false,true])
    assert.deepEqual(page(cursor,key,100,[{...rows[0],fiscalSeen}],true),active);
  deny(()=>page(cursor,key,1800,rows,true));
  deny(()=>page(cursor,key+'x',100,rows,true));
  deny(()=>page(cursor,key,100,rows,false));
  for(const edit of [x=>x.current=false,x=>x.read=false,x=>x.cut++,x=>x.last++,x=>x.limit++,x=>x.session_id=uid(222),
    x=>x.membership_id=uid(223),x=>x.account_id=uid(224),x=>x.scope.pos_id=uid(225),x=>x.origin.environment_revision++])
    deny(()=>page(change(cursor,edit),key,100,rows,true));
});

test('personal terminal receipt requires actual owner state and independent current read, even on replay',async()=>{
  for(const env of environments)for(const kind of ['commercial','rejection','authorized']){
    const call=follow(env,kind),state=owner(call),seen=new Set(),effects=[];
    const acknowledge=(value,context)=>{
      verifyTracking(value,context);
      const {terminal,origin}=value.ack;
      assert.deepEqual(origin,context.origin);
      assert.deepEqual(terminal,context.original);
      assert(!context.pending&&!context.attention&&!context.uncertain);
      if(terminal.fiscal){
        assert(context.fiscalRead&&terminal.commercial_state==='completed');
        assert(['authorized','rejected'].includes(terminal.fiscal.state));
      }else assert(terminal.commercial_state==='rejected'&&!context.obligation);
      const key=digest([context.organization_id,context.account_id,context.membership_id,context.operation_id,origin,terminal]);
      if(!seen.has(key)){
        seen.add(key);
        effects.push(key);
      }
      return value.receipt;
    };
    for(const edit of [x=>x.pending=true,x=>x.uncertain=true,x=>x.attention=true,x=>x.read=false,
      x=>x.operation_id=uid(808),x=>x.account_id=uid(111),x=>x.original.commercial_version++,x=>x.membership_id=uid(112),
      ...(kind==='commercial'?[x=>x.obligation=true]:[x=>x.fiscalRead=false,x=>x.original.fiscal.revision++])])
      deny(()=>acknowledge(call,change(state,edit)));
    assert.equal(effects.length,0);
    await Promise.all([0,1].map(()=>Promise.resolve().then(()=>acknowledge(call,state))));
    assert.equal(effects.length,1);
    assert.deepEqual(acknowledge(call,state),call.receipt);
    deny(()=>acknowledge(call,{...state,current:false}));
    assert.equal(effects.length,1);
    assert(!seen.has(digest([state.organization_id,state.account_id,state.membership_id,state.operation_id,
      state.origin,{...state.original,commercial_version:state.original.commercial_version+1}])));
  }
});

test('binding the first lookup to the kind of acknowledgement without disclosing a result',()=>{
  for(const env of environments){
    const sale=follow(env,'commercial'),full=follow(env,'authorized'),refused=follow(env,'rejection');
    assert.equal(sale.query.selection.fiscal_result,false);
    assert.equal(full.query.selection.fiscal_result,true);
    assert.deepEqual(refused.query,full.query);
    assert(!Object.hasOwn(follow(env,'list').query.selection,'fiscal_result'));
  }
});

test('binding the origin page to the original invocation',()=>{
  const c=follow('production','list');
  deny(()=>verifyTracking(change(c,x=>x.page.invocation_id=uid(900)),owner(c)));
});

test('binding the check to the exact delegation despite an internally consistent reply',()=>{
  const c=follow('homologation','authorized');
  deny(()=>verifyTracking(change(c,x=>{
    x.check.delegation_id=uid(900);
    x.decision.request_sha256=digest(x.check);
  }),owner(c)));
});

test('binding coverage includes prior decisions, recorded replays and committed problems',()=>{
  const all=suites();
  for(const name of ['FollowUpCheck','FollowUpDecision','FollowUpReleaseRequest','FollowUpRelease','SalesOutcome']){
    const rows=all[name].tests.filter(t=>t.valid).map(t=>name==='SalesOutcome'?t.data:t.data.outcome);
    assert.equal(rows.includes(null),['FollowUpCheck','FollowUpDecision'].includes(name));
    const tuples=rows.filter(Boolean).map(({status,code,replayed})=>jcs([status,code,replayed]));
    assert.deepEqual(new Set(tuples),new Set([[200,null,null],...expectedOutcomes].map(row=>jcs(row))));
  }
});

const expectedOutcomes=[
  [200,null,false],[200,null,true],[404,'sales_resource_not_found',null],
  [409,'sales_version_conflict',false],[409,'sales_version_conflict',true],
  [409,'sales_state_conflict',false],[409,'sales_state_conflict',true],
  [409,'sales_idempotency_key_reused',null],[409,'sales_idempotency_request_in_progress',null]
];

test('binding the pre-search permission to the terminal, its origin and the next lookup',()=>{
  const [resolve,,delegate]=calls(read(files.controls));
  assert.match(resolve.description,/before searching.*fiscal.*read.*fiscal_result/iu);
  assert.match(delegate.description,/exact prior lookup.*fiscal_result/u);
  for(const env of environments)for(const kind of ['commercial','authorized','rejection']){
    const c=follow(env,kind),actor=owner(c),selection=c.query.selection;
    const other=environments.find(v=>v!==env);
    const fiscal=kind!=='commercial';
    assert.deepEqual(Object.keys(selection),['operation_id','scope','origin','fiscal_result']);
    authorizeOrigin(selection,actor);
    if(fiscal)deny(()=>authorizeOrigin(selection,{...actor,fiscalRead:false}));
    else verifyTracking(c,{...actor,fiscalRead:true});
    deny(()=>authorizeOrigin(selection,{...actor,read:false,fiscalRead:true}));
    deny(()=>authorizeOrigin(selection,owner(follow(other,kind))));
    deny(()=>authorizeOrigin(change(selection,x=>delete x.fiscal_result),actor));
    for(const phase of ['lookup','delegate','prior','final','release']){
      for(const permission of fiscal?['read','fiscalRead']:['read']){
        const visited=[];
        deny(()=>verifyTracking(c,actor,step=>{
          visited.push(step);
          return step===phase?{...actor,[permission]:false}:actor;
        }));
        assert.equal(visited.at(-1),phase);
      }
    }
    // Even with both permissions a lookup for one purpose cannot be exchanged
    // for the other, including when the request digest is freshly computed.
    deny(()=>verifyTracking(change(c,x=>{
      x.query.selection.fiscal_result=!fiscal;
      x.page.request_sha256=digest(x.query);
    }),{...actor,fiscalRead:true}));
    for(const edit of [
      x=>x.claims.fiscal_permission='fiscal.'+other+'.read',
      x=>x.claims.fiscal_permission=fiscal?null:'fiscal.'+env+'.read',
      x=>x.claims.invocation_id=uid(999),
      x=>x.claims.lookup_id=uid(999)
    ])deny(()=>verifyTracking(change(c,x=>{
      edit(x);
      x.prior.claims=x.decision.claims=x.claims;
    }),actor));
  }
});

function recommit(c){
  c.outcome.response_sha256=hash(c.privateBytes);
  c.release.public_response_sha256=c.released.public_response_sha256=hash(c.publicBytes);
  for(const message of [c.check,c.decision,c.release,c.released])message.outcome=c.outcome;
  c.decision.request_sha256=digest(c.check);
  c.released.request_sha256=digest(c.release);
}

test('binding every committed response to prior, final and release phases and the exact bytes',()=>{
  for(const env of environments)for(const kind of ['commercial','rejection','authorized','list']){
    const list=kind==='list';
    for(const [status,code,replayed] of list?[[200,null,null]]:expectedOutcomes){
      const c=follow(env,kind,{code,replayed}),state=owner(c);
      verifyTracking(c,state);
      assert.deepEqual(c.outcome,{status,code,replayed,response_sha256:hash(c.privateBytes)});
      assert.notEqual(c.privateBytes,jcs(JSON.parse(c.privateBytes)));
      assert.equal(c.publicBytes,list?jcs(c.publicPage):c.privateBytes);
      if(replayed)assert.equal(c.privateBytes,follow(env,kind,{code}).privateBytes);
      if(kind!=='commercial'&&!list)deny(()=>verifyTracking(c,{...state,fiscalRead:false}));
      for(const edit of [
        x=>x.page.authorized=false,x=>x.prior.authorized=false,x=>x.decision.authorized=false,x=>x.released.authorized=false,
        x=>x.prior.outcome=x.outcome,x=>x.decision.outcome=null,x=>x.released.outcome=null,
        x=>x.initial.outcome=x.outcome,x=>x.check.outcome=null,x=>x.release.outcome=null,
        x=>x.decision.decision_id=x.prior.decision_id,x=>x.released.sales_decision_id=x.prior.decision_id,
        x=>x.initial.delegation_id=uid(970),x=>x.check.delegation_id=uid(971),x=>x.release.delegation_id=uid(972),
        x=>x.released.delegation_id=uid(973),x=>x.initial.challenge=x.check.challenge,
        x=>x.initial.invocation_id=uid(974),x=>x.prior.invocation_id=uid(975),x=>x.released.invocation_id=uid(976),
        x=>x.initial.origin_device_generation++,x=>x.check.origin_device_generation++,x=>x.release.origin_device_generation++,
        x=>x.initial.request.lookup_id=uid(977),x=>x.check.request.lookup_id=uid(978),x=>x.release.request.lookup_id=uid(979),
        x=>x.prior.claims.membership_version++,x=>x.decision.claims.authorization_version++
      ])deny(()=>verifyTracking(change(c,x=>{
        edit(x);
        x.prior.request_sha256=digest(x.initial);
        x.decision.request_sha256=digest(x.check);
        x.released.request_sha256=digest(x.release);
      }),state));
      for(const edit of [x=>x.privateBytes+=' ',x=>x.publicBytes+=' ',x=>x.prior.request_sha256=digest('other'),
        x=>x.decision.request_sha256=digest('other'),x=>x.released.request_sha256=digest('other')])
        deny(()=>verifyTracking(change(c,edit),state));
      // A self-consistent pair of hashes cannot authorize re-encoding or an
      // invalid status/code/replay tuple. A list can only replace the cursor.
      for(const edit of [
        x=>x.publicBytes+=' ',x=>x.outcome.status=503,x=>x.outcome.replayed=replayed===null?false:null,
        x=>x.outcome.code='other',
        x=>x.privateBytes=x.publicBytes=JSON.stringify({...JSON.parse(x.privateBytes),detail:'unexpected'}),
        ...(code?[x=>{
          const body=JSON.parse(x.privateBytes);
          x.privateBytes=x.publicBytes=JSON.stringify({...body,retryable:!body.retryable});
        }]:[])
      ])deny(()=>verifyTracking(change(c,x=>{edit(x);recommit(x);}),state));
    }
    if(list){
      const allowed=follow(env,kind,{fiscalRead:true});
      verifyTracking(allowed,owner(allowed));
      deny(()=>verifyTracking(allowed,{...owner(allowed),fiscalRead:false}));
    }
  }
});
