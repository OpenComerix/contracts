import assert from 'node:assert/strict';
import test from 'node:test';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {authorityPaths,beforeAssignmentAuthority,electronicPaths,electronicScope}
  from '../../tools/architecture/electronic-history.mjs';
import {sourceGraph} from '../../scripts/fiscal/cae-source-v1.mjs';
import {change,digest,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {api,auth,base,exchange,intentions,native,operations,policy,prepare,priorApi,priorSchema,
  registry,route,schema,semanticPaths,sourceMetadata,suites,types}
  from '../../scripts/fiscal/assignment-authority-v1.mjs';

const raw=worktreeReader(process.cwd());
const source=createGitReader()(process.cwd(),'84ab30653e9ae7ca1883380e56707461cb523577');
const prior=createGitReader()(process.cwd(),base);
const workflow='.github/workflows/ci.yml',map='fiscal/README.md';
const denied=fn=>assert.throws(fn,assert.AssertionError);
const read=path=>JSON.parse(source(path));
const environments=['homologation','production'];

test('A only plans the private check and its types with the previous consumer set',()=>{
  assert.equal(base,'aceae174a9623c4ed92b6360e8eee6374d717063');
  const after=read(registry);
  for(const [path,data]of sourceMetadata(prior,source))
    assert(source(path).equals(Buffer.from(JSON.stringify(data,null,2)+'\n')),path);
  assert.deepEqual([after.contracts.length,after.planned.length,after.preservedFiles.length],[545,4,236]);
  const plans=intentions(source);
  assert.deepEqual(plans.map(p=>[p.id,p.path,p.operations]),[
    ['identity.cae-authority.schema.v4',schema,[]],['identity.cae-authority.v4',api,['checkFiscalAuthorization']]]);
  assert.deepEqual(after.planned.slice(-2),plans);
  const semantic=semanticPaths(source);
  assert.equal(semantic.length,68);
  for(const file of [auth,priorApi,priorSchema,policy,'licensing/http/private/v2/licensing-pos-check-v2.yaml'])
    assert(semantic.includes(file),file);
  const closure=new Set(semantic);
  for(const [i,plan]of plans.entries()){
    assert(!after.contracts.some(row=>row.path===plan.path||row.id===plan.id));
    const graph=sourceGraph(plan,after,source);
    assert.equal(graph.files.length,[4,6][i]);
    for(const {path}of graph.files)closure.add(path);
    assert.deepEqual(graph.uriMappings.map(m=>m.path).sort(),
      [priorSchema,operations,'identity/http/shared/v2/identity-sales-authority-v2.schema.json'].sort());
    for(const row of graph.uriMappings)assert.equal(row.uri,read(row.path).$id);
  }
  const additions=[prepare,native,types,'scripts/fiscal/assignment-authority-v1.mjs',schema,api];
  for(const name of ['index',...after.requiredConsumers])closure.add('registry/consumers/'+name+'.json');
  for(const path of closure)if(!additions.includes(path))assert(prior(path).equals(source(path)),path);
  for(const path of closure)assert(source(path).equals(raw(path)),path);
});

test('UA and UF scopes each read their exact cut once and reject stale or mixed files even when warm',()=>{
  assert.deepEqual(authorityPaths,[schema,api]);
  for(const [reader,paths]of [[prior,electronicPaths],[source,[...electronicPaths,...authorityPaths]]]){
    const original=reader(registry),seen=new Set([registry]);
    const snapshot=electronicScope(original,path=>{
      assert(!seen.has(path),path);
      seen.add(path);
      return reader(path);
    });
    assert.deepEqual([...seen],paths);
    assert.deepEqual(snapshot.paths,paths);
    for(const path of [map,workflow,'identity/index.json',...paths.filter(p=>authorityPaths.includes(p))]){
      const bytes=reader(path);
      const changed=Buffer.concat([bytes,Buffer.from(' ')]);
      assert.strictEqual(beforeAssignmentAuthority(path,changed),changed);
      for(const other of [undefined,changed])
        assert.throws(()=>electronicScope(original,p=>p===path?other:reader(p)),/TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC/u);
    }
  }
  for(const path of [registry,map,workflow,'identity/index.json']){
    assert(beforeAssignmentAuthority(path,source(path)).equals(prior(path)));
    if(path!==registry)assert.throws(()=>electronicScope(source(registry),p=>p===path?prior(p):source(p)),
      /TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC/u);
  }
});

test('the only route retains v18 callers and v3 errors and contains no delegation or release variant',()=>{
  const current=read(api),operation=current.paths[route].post;
  const expected=read(priorApi).paths[route].post;
  assert.deepEqual(Object.keys(current.paths),[route]);
  assert.deepEqual(Object.keys(current.paths[route]),['post']);
  assert.equal(operation.operationId,'checkFiscalAuthorization');
  const ref=key=>({$ref:'../../shared/v4/cae-authority-v4.schema.json#/$defs/'+key});
  expected.requestBody.content['application/json'].schema=ref('CheckedRequest');
  expected.responses[200].content['application/json'].schema=ref('CheckedDecision');
  assert.deepEqual({...operation,description:expected.description},expected);
  const profiles=read(auth).paths['/internal/identity/oauth/token'].post['x-electronic-invoicing-workloads']
    .filter(row=>row.operationId===operation.operationId).map(({claims,...row})=>row);
  assert.deepEqual(operation['x-workload-profiles'],profiles);
  assert.deepEqual(profiles.map(p=>[p.caller,p.environment]),environments.map(e=>['fiscal-arca',e]));
  assert.equal(current['x-policy-file'],'../../../../'+policy);
  const defs=read(schema).$defs;
  assert.deepEqual(Object.keys(defs),['CheckedRequest','CheckedDecision']);
  assert.deepEqual(Object.keys(read(types)),Object.keys(defs));
  for(const [definition,legacy]of [[defs.CheckedRequest,'AuthorizationRequest'],[defs.CheckedDecision,'Authorization']]){
    assert.equal(definition.additionalProperties,false);
    assert.deepEqual(definition.required,Object.keys(definition.properties));
    assert.deepEqual(definition.properties.version,{const:4});
    assert.equal(definition.properties.authorization.$ref,'../v3/cae-authority-v3.schema.json#/$defs/'+legacy);
  }
  assert(!('device_generation' in read(priorSchema).$defs.Delegation.properties));
  assert(!('assignments' in defs.CheckedDecision.properties));
  assert.deepEqual(Object.values(suites()).map(({tests})=>[tests.filter(t=>t.valid).length,tests.filter(t=>!t.valid).length]),
    [[24,25],[24,18],[24,24],[24,24]]);
});

// Contract oracle with separate durable Fiscal evidence and current commercial
// bindings. Runtime authority, locking and persistence belong to the services.
function evidence(call){
  const {response,request}=structuredClone(call),{claims}=response.authorization;
  const {organization_id,membership_id,environment,scope,device_id}=claims;
  const origin={...scope,device_id,device_generation:response.origin_device_generation};
  const permissions=[claims.permission,claims.initiating_permission];
  const binding=({branch_id,pos_id,device_id,device_generation})=>({
    branch_id,pos_id,device_id,device_generation,organization_id,membership_id,environment,permissions:[...permissions],
  });
  return {original:request,claims,origin:binding(origin),destinations:request.assignments.map(binding)};
}

function verify({request,response,body,release},state,header){
  const {original,claims,origin,destinations}=state;
  assert.equal(request.version,4);
  assert.equal(response.version,request.version);
  assert.equal(request.challenge,header);
  assert.equal(response.challenge,header);
  assert.equal(response.request_sha256,digest(request));
  assert.equal(response.affected_set_sha256,request.affected_set_sha256);
  assert.equal(request.affected_set_sha256,digest(request.assignments));
  assert.deepEqual(request.assignments,original.assignments);
  assert.deepEqual(request.assignments.map(a=>a.assignment_id),[...new Set(request.assignments.map(a=>a.assignment_id))].sort());
  const {authorization:check}=request,{authorization:decision}=response;
  assert.deepEqual({...check,response_sha256:null},original.authorization);
  assert.deepEqual(decision.claims,claims);
  assert.equal(claims.request_hash,digest(check.request));
  assert.equal(claims.jti,check.delegation_id);
  assert.equal(claims.invocation_id,check.invocation_id);
  assert.equal(claims.organization_id,check.organization_id);
  assert.deepEqual(decision.initiator,check.initiator);
  assert.equal(decision.response_sha256,check.response_sha256);
  assert.equal(check.request.body.body_sha256,digest(body));
  assert.equal(body.affected_set_sha256,request.affected_set_sha256);
  assert.equal(body.device_generation,response.origin_device_generation);
  assert.equal(body.device_id,claims.device_id);
  assert.equal(body.environment,claims.environment);
  assert.equal(body.profile,claims.profile);
  const prefix='fiscal.'+claims.environment+'.';
  const required=[prefix+'configuration.manage',prefix+'certificate.'+body.action];
  assert.deepEqual([claims.permission,claims.initiating_permission],required);
  function checkBinding(current,tuple){
    assert(current);
    for(const key of ['organization_id','environment','membership_id'])assert.equal(current[key],claims[key]);
    for(const key of ['branch_id','pos_id','device_id','device_generation'])assert.equal(current[key],tuple[key]);
    for(const permission of required)assert(current.permissions.includes(permission));
  }
  checkBinding(origin,{...claims.scope,device_id:claims.device_id,device_generation:response.origin_device_generation});
  request.assignments.forEach((a,i)=>checkBinding(destinations[i],a));
  if(check.response_sha256===null)return assert.equal(release,null);
  assert.deepEqual(release,{request:check.request,client_signal:check.client_signal,invocation_id:check.invocation_id,
    delegation_id:check.delegation_id,fiscal_decision_id:decision.decision_id,response_sha256:check.response_sha256});
}

test('fresh original authority is required at effect and release even without prior assignments',()=>{
  for(const env of environments)for(const replace of [true,false]){
    const first=exchange(env,'activateFiscalCandidate',replace,false);
    const state=evidence(first);
    assert.equal(state.destinations.length,replace?2:0);
    if(replace)for(const key of ['branch_id','device_id','pos_id'])
      assert.notEqual(state.destinations[1][key],state.origin[key]);
    for(const final of [false,true]){
      const call=exchange(env,'activateFiscalCandidate',replace,final);
      const header=call.request.challenge;
      if(final)assert.notEqual(first.request.challenge,header);
      verify(call,state,header);
      for(const edit of [x=>x.origin.device_generation++,x=>x.origin.device_id=uid(101),
        x=>x.origin.permissions.pop(),x=>x.origin.organization_id=uid(102),x=>x.origin.environment='other',
        ...replace?[x=>x.destinations.pop(),x=>x.destinations[1].permissions.shift(),x=>x.destinations[1].permissions.pop(),
          x=>x.destinations[1].device_generation++,x=>x.destinations[1].membership_id=uid(103),
          x=>x.destinations[1].organization_id=uid(104),x=>x.destinations[1].environment='other',
          x=>x.destinations[1].device_id=x.origin.device_id]:[]])
        denied(()=>verify(call,change(state,edit),header));
      for(const edit of [x=>x.request.version=3,x=>x.response.version=3,x=>x.request.challenge=uid(104),
        x=>x.response.challenge=uid(105),x=>x.response.origin_device_generation++,x=>x.body.device_generation++,
        x=>x.body.affected_set_sha256=digest(1),x=>x.request.authorization.invocation_id=uid(106),
        x=>x.request.authorization.initiator.attempt_revision++,x=>x.request.authorization.delegation_id=uid(107),
        x=>x.response.authorization.claims.initiating_permission=null,x=>x.response.authorization.claims.environment='other',
        x=>x.response.authorization.response_sha256=digest(2),x=>x.response.affected_set_sha256=digest(3),
        ...final?[x=>x.release.response_sha256=digest(4),x=>x.release.fiscal_decision_id=uid(109)]:[]])
        denied(()=>verify(change(call,edit),state,header));
      if(replace)for(const edit of [x=>x.pop(),x=>x.reverse(),x=>x.push(x[1]),x=>x[1].assignment_revision++,
        x=>x[1].certificate_id=uid(110),x=>x[1].device_generation++,x=>x[1].pos_id=x[0].pos_id]){
        const other=structuredClone(call);
        edit(other.request.assignments);
        other.request.affected_set_sha256=other.response.affected_set_sha256=digest(other.request.assignments);
        other.response.request_sha256=digest(other.request);
        denied(()=>verify(other,state,header));
      }
    }
  }
});

test('one preparation and one isolated native step extend the complete reviewed workflow',()=>{
  const out='.ci-artifacts/sales-v2-assignment-authority-ci';
  const command='node '+prepare+' '+out,validation='sh '+native+' '+out;
  const previous='node scripts/fiscal/electronic-admission-v1.mjs --revision "$GITHUB_SHA"';
  const original=prior(workflow).toString();
  const step=original.split('\n').find(line=>line.includes('sh scripts/fiscal/validate-electronic-v1.sh'));
  const expected=original.replace(previous,previous+'\n          '+command)
    .replace(step,step+'\n      - name: Validate the private fiscal authority check\n'+step.replaceAll('electronic','assignment-authority'));
  const coverage=text=>{
    assert(text===expected);
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    const full="needs.validation_scope.outputs.mode == 'full'";
    assert.equal(a.if,full+" || needs.validation_scope.outputs.mode == 'sales-only'");
    assert.equal(b.if,full);
    assert(b.needs.includes('validate_sales_contracts'));
    for(const job of [a,b])assert(!JSON.stringify(job).includes('continue-on-error'));
    const runner=a.steps.find(step=>step.name==='Run original validation commands');
    assert.equal(runner.if,undefined);
    for(const cmd of ['node --test --test-reporter=tap --test-concurrency=2 test/sales/*.test.mjs',previous,command])
      assert.equal(runner.run.split('\n').filter(line=>line===cmd).length,1);
    assert.equal(b.steps.filter(step=>!step.if&&step.run?.endsWith("-ec '"+validation+"'")).length,1);
  };
  const value=source(workflow).toString();
  coverage(value);
  for(const fragment of [command,validation,'for path in .ci-artifacts/sales-v2-*/; do',
    'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"','--network none'])
    for(const replacement of ['',fragment+fragment])denied(()=>coverage(value.replace(fragment,replacement)));
  for(const [file,fragments]of [
    [prepare,['await compile(','assert.deepEqual(fingerprints,read(types)',"'--strict','--noEmit'",
      "redocly('lint',api","redocly('bundle',api,'--dereferenced'",'dereference(read(api).paths,api)',
      'Object.entries(data)']],
    [native,['jsonschema metaschema '+schema,'CheckedRequest CheckedDecision LegacyRequest LegacyDecision',
      'jsonschema metaschema "$1/$suite.schema.json"',
      'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"']]]){
    const script=source(file).toString();
    const requireAll=body=>{for(const fragment of fragments)assert(body.includes(fragment),fragment);};
    requireAll(script);
    for(const fragment of fragments)denied(()=>requireAll(script.replaceAll(fragment,'')));
  }
});
