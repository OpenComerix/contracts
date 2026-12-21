import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {posix} from 'node:path';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {beforeHomologation,homologationPaths,homologationScope} from '../../tools/architecture/homologation-history.mjs';
import {base,files,roots,schemas,surfaces,domains,read,intentions,registryFile,sourceMetadata,
  sourceGraph,dependencyFiles,declaration} from '../../scripts/fiscal/homologation-source-v1.mjs';
import {corpus,env,operation,profiles,historyCases} from '../../scripts/fiscal/homologation-vectors-v1.mjs';
import {files as sales} from '../../scripts/sales/resolved-source-v1.mjs';
import {validateResolved} from '../../scripts/sales/fiscal-v2.mjs';
import {cents,line} from '../../scripts/sales/decimal-v2.mjs';
import {digest,uid,change} from '../../scripts/fiscal/cae-vectors-v1.mjs';
import {files as old} from '../../scripts/fiscal/delivery-source-v1.mjs';

const workflow='.github/workflows/ci.yml';
const prior=createGitReader()(process.cwd(),base);
const raw=worktreeReader(process.cwd());
const source=createGitReader()(process.cwd(),'7d83f84e7bbb8dbc6b21dcebb7cdb8b7d31a140a');
const previous=JSON.parse(prior(registryFile));
const current=JSON.parse(source(registryFile));
const fail=fn=>assert.throws(fn,assert.AssertionError);
const policy=read(files.c_policy),delivery=read(files.d_policy);
const meta=[registryFile,...domains.map(d=>d+'/index.json'),workflow,'fiscal/README.md','tools/architecture/layout.mjs'];

test('H1 A adds only 44 plans and five indices, without admitting, changing or migrating any published source',()=>{
  assert.equal(base,'1553b1b736cac2652e224e035ee49d11461e2cd1');
  assert.deepEqual([previous.contracts.length,previous.planned.length,previous.preservedFiles.length],[451,2,236]);
  assert.deepEqual(['active','draft','historical'].map(s=>previous.contracts.filter(c=>c.status===s).length),[428,12,11]);
  assert.deepEqual({...current,planned:current.planned.slice(0,2)},previous);
  assert.deepEqual([roots.length,new Set(roots).size,schemas.length,surfaces.length],[44,44,21,17]);
  assert.deepEqual(['fiscal','sales','identity','tax-compliance','business-partners'].map(domain=>
    roots.filter(path=>path.startsWith(domain+'/')).length),[18,13,7,4,2]);
  const cached=new Map();
  const once=path=>{
    if(!cached.has(path))cached.set(path,source(path));
    return cached.get(path);
  };
  for(const [path,value]of sourceMetadata(previous,once))
    assert(source(path).equals(Buffer.from(JSON.stringify(value,null,2)+'\n')),path);
  const registered=[...previous.contracts,...previous.preservedFiles].map(row=>row.path);
  for(const path of [...registered,'package.json','pnpm-lock.yaml',
    ...['index',...previous.requiredConsumers].map(name=>'registry/consumers/'+name+'.json')])
    assert(prior(path).equals(raw(path)),path);
  const ids=new Set([...previous.planned,...previous.contracts].map(v=>v.id));
  const closure=new Set();
  for(const plan of intentions(once)){
    assert(!ids.has(plan.id)&&!registered.includes(plan.path));
    ids.add(plan.id);
    assert.deepEqual([plan.status,plan.materializeIn],['planned','F2-04H1']);
    const graph=sourceGraph(plan,current,once);
    for(const file of graph.files){
      assert(registered.includes(file.path)||roots.includes(file.path),file.path);
      closure.add(file.path);
    }
    for(const {path,uri}of graph.uriMappings)assert.equal(JSON.parse(once(path)).$id,uri);
  }
  for(const path of roots)assert(closure.has(path),path);
  assert.equal(closure.size,98);
  const dependencies=dependencyFiles(once,previous);
  assert.equal(dependencies.length,140);
  for(const path of dependencies){
    assert(prior(path).equals(once(path)),path);
    closure.add(path);
  }
  assert.equal(closure.size,184);
});

test('historical projections require the complete pinned source set and reject changed or missing inputs',()=>{
  assert.deepEqual(homologationPaths,[...meta,...roots,declaration]);
  const bytes=source(registryFile);
  const seen=new Set([registryFile]);
  const scope=homologationScope(bytes,path=>{
    assert(!seen.has(path));
    seen.add(path);
    return source(path);
  });
  assert.deepEqual([...seen],homologationPaths);
  assert(scope.registry.equals(prior(registryFile)));
  for(const path of homologationPaths){
    const original=source(path),altered=Buffer.concat([original,Buffer.from(' ')]);
    assert.strictEqual(beforeHomologation(path,altered),altered);
    assert(scope.read(path).equals(meta.includes(path)?prior(path):original),path);
    if(path===registryFile){
      assert.deepEqual(homologationScope(altered,source).paths,[]);
      continue;
    }
    for(const bad of [altered,undefined])assert.throws(()=>homologationScope(bytes,p=>p===path?bad:source(p)),
      {message:'TAX_PROFILE_SOURCE_DRIFT:HOMOLOGATION:'+path});
  }
});

test('validate the actual workflow and all 79 native suites without omitting or repeating prior gates',()=>{
  const anchor='node scripts/fiscal/delivery-admission-v1.mjs --revision "$GITHUB_SHA"';
  const run='node scripts/fiscal/homologation-check-v1.mjs .ci-artifacts/sales-v2-homologation-ci';
  const native="sh scripts/fiscal/validate-homologation-v1.sh .ci-artifacts/sales-v2-homologation-ci'";
  const before=prior(workflow).toString(),line=before.split('\n').find(s=>s.includes('sh scripts/fiscal/validate-delivery-v1.sh'));
  const expected=before.replace(anchor,anchor+'\n          '+run).replace(line,line+
    '\n      - name: Validate fiscal homologation contracts and vectors\n'+line.replaceAll('-delivery-','-homologation-'));
  const live=source(workflow).toString();
  const verify=text=>{
    assert(text===expected);
    const {jobs}=parse(text);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    assert(b.needs.includes('validate_sales_contracts'));
    assert.equal(a.steps.filter(s=>s.run?.split('\n').includes(run)&&!s.if).length,1);
    assert.equal(b.steps.filter(s=>s.run?.endsWith(native)&&!s.if).length,1);
    assert.equal(b.if,"needs.validation_scope.outputs.mode == 'full'");
    for(const job of [a,b])assert(!JSON.stringify(job).includes('continue-on-error'));
  };
  verify(live);
  for(const cmd of [run,anchor,line,native,'--test-concurrency=2 test/sales/*.test.mjs','pnpm contracts:types:check',
    'for path in .ci-artifacts/sales-v2-*/; do','tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'])
    fail(()=>verify(live.replace(cmd,'omitted')));
  fail(()=>verify(live.replace(run,run+'\n          '+run)));
  const suites=corpus(),names=Object.keys(suites),tests=Object.values(suites).flatMap(s=>s.tests);
  assert.deepEqual([names.length,tests.filter(t=>t.valid).length,tests.filter(t=>!t.valid).length],[79,1712,440]);
  const script=source('scripts/fiscal/validate-homologation-v1.sh').toString();
  const lines=['#!/bin/sh','set -eu',...schemas.map(p=>'jsonschema metaschema '+p),
    'for suite in '+names.join(' ')+'; do','  jsonschema metaschema "$1/$suite.schema.json"',
    '  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"','done'];
  const exact=text=>assert.deepEqual(text.trimEnd().split('\n'),lines);
  exact(script);
  for(const cmd of [...lines,...names])fail(()=>exact(script.replace(cmd,'omitted')));
  const checks=source('scripts/fiscal/homologation-check-v1.mjs').toString()+
    source('scripts/fiscal/homologation-http-v1.mjs').toString();
  const fragments=['suites=corpus(expand)','Object.entries(suites)','@redocly/cli@2.53.3',
    "redocly('lint',...surfaces","redocly('bundle',file,'--dereferenced'","assert.equal(version,'2.53.3')",
    'compareBundle(file,before,after);','assert.deepEqual(fingerprints,','new Parser().parse(flow',
    'await compile(','--strict','--noEmit','HOMOLOGATION_EVENT_TYPES','HOMOLOGATION_ASYNCAPI'];
  const verifyGates=text=>fragments.forEach(part=>assert(text.includes(part),part));
  verifyGates(checks);
  for(const cmd of fragments)fail(()=>verifyGates(checks.replaceAll(cmd,'omitted')));
  assert.equal(Object.keys(read('tools/architecture/homologation-types.json')).length,158);
});

test('v17 preserves every v16 workload and binds 29 new single-use audiences to matching private operations',()=>{
  const auth=read(files.d_auth),previous=read(old.auth);
  const token=auth.paths['/internal/identity/oauth/token'].post;
  const security=token['x-fiscal-homologation-security'];
  assert.deepEqual([security.reuse,security.environment,security.algorithm,security.max_seconds],[false,'homologation','ES256',300]);
  delete token['x-fiscal-homologation-security'];
  delete token['x-fiscal-homologation-workloads'];
  auth.info.version=previous.info.version;
  auth.info.description=previous.info.description;
  assert.deepEqual(auth,previous);
  assert.equal(profiles.length,29);
  for(const name of ['clientId','audience'])assert.equal(new Set(profiles.map(x=>x[name])).size,profiles.length);
  const used=[];
  for(const file of surfaces.filter(p=>p.includes('/private/'))){
    for(const endpoints of Object.values(read(file).paths))for(const op of Object.values(endpoints)){
      const direct=op['x-workload-profile'];
      const required=op['x-workload-profiles']??(direct?.endsWith('.homologation')?
        [{clientId:direct,caller:op['x-caller'],audience:op['x-audience']}]:[]);
      for(const row of required){
        const profile=profiles.find(v=>v.clientId===row.clientId);
        assert(profile,row.clientId);
        const {operationId,claims,...actual}=profile;
        assert.deepEqual(actual,row);
        assert.equal(operationId,op.operationId);
        assert(row.audience.endsWith('.homologation')&&row.clientId.endsWith('.homologation'));
        const [relative,name]=claims.$ref.split('#/$defs/');
        const shape=read(posix.join(posix.dirname(files.d_auth),relative)).$defs[name].properties;
        assert.deepEqual([shape.caller.const,shape.aud.const,shape.purpose.const,shape.environment.const,shape.profile.const],
          [row.caller,row.audience,operationId,env.environment,env.profile]);
        used.push(row.clientId);
      }
    }
  }
  assert.deepEqual(used.sort(),profiles.map(p=>p.clientId).sort());
  assert.deepEqual(read(files.s_policy).id04,['catalog-pricing','inventory','finance']);
});

test('public and delegated operations use the same scope, controlled selectors and protected import media',()=>{
  for(const [purpose,pub,priv]of [[policy,files.c_public,files.c_delegated],[delivery,files.d_public,files.d_delegated]]){
    for(const [id,action]of Object.entries(purpose.actions)){
      assert(action.path.startsWith('/api/v1/fiscal/homologation/'));
      for(const [file,prefix]of [[pub,''],[priv,'/internal']]){
        const op=read(file).paths[prefix+action.path.slice(7)][action.method.toLowerCase()];
        assert.equal(op.operationId,id);
        const query=(op.parameters??[]).filter(x=>x.in==='query');
        if(action.scope==='pos'){
          assert.deepEqual(query.map(p=>p.name),['branch_id','pos_id']);
          assert(query.every(p=>p.required));
        }else if(id==='getFiscalConfiguration'){
          assert.deepEqual(query.map(p=>p.name),['upload_id','attempt_id']);
          assert(op.description.includes('ImportStatus'));
        }else assert.deepEqual(query,[]);
        if(action.path.includes('{attempt_id}')){
          assert.deepEqual(Object.keys(op.requestBody.content),['application/jose']);
          const binding=op.parameters.filter(p=>p.name==='X-OC-Fiscal-Context-SHA256');
          assert.equal(binding.length,1);
          assert(binding[0].required&&binding[0].in==='header');
          const request=operation(id).delegation.request;
          assert.deepEqual(Object.keys(request.body).sort(),['media_type','protected_context_sha256']);
          assert.equal(request.body.media_type,'application/jose');
        }else assert(!op.requestBody?.content?.['application/jose']);
      }
    }
  }
  const upload=read(files.c_human).$defs;
  assert.deepEqual(upload.ImportStatus.required.sort(),
    ['action','attempt_id','changed_at','environment','profile','state','upload_id','version']);
  for(const name of ['attempt_id','upload_id','challenge_id','kid','key_generation','expires_at','protected_context_sha256'])
    assert(upload.Upload.required.includes(name));
  for(const text of ['If-None-Match','RSA-OAEP-256','A256GCM','HMAC-SHA-256','consume reference and challenge once',
    'Different bytes conflict','Never retry uncertain imports automatically'])assert(policy.custody.join(' ').includes(text),text);
  assert(!JSON.stringify(read(files.cases)).includes('upload_url'));
  assert.deepEqual(Object.values(read(files.c_async).channels).map(c=>[c['x-queue'],c['x-producer'],c['x-consumer']]),
    [['fiscal.cae.homologation','sales-pos','fiscal-arca'],['sales.cae.homologation','fiscal-arca','sales-pos']]);
});

test('field privacy, purpose and retention match each declared owner schema exactly',()=>{
  const inventory=read(files.s_policy).field_inventory;
  const check=groups=>{
    for(const [kind,group]of Object.entries(groups)){
      if(kind==='digests')continue;
      assert(group.classification.startsWith('RESTRICTED ')&&group.purpose&&group.access&&group.retention);
      for(const [entry,keys]of Object.entries(group.definitions)){
        const [domain,name]=entry.split('.');
        const doc=read(files['s_'+domain]??sales[domain]);
        assert.deepEqual(keys,Object.keys(doc.$defs[name].properties).sort(),entry);
      }
    }
    const {evidence}=groups;
    assert.deepEqual([evidence.retention,evidence.classification],['restricted_authority','RESTRICTED PERSONAL AUDIT']);
    for(const field of ['fiscal_permission','sources_sha256','cae_decision_id'])
      assert(evidence.via.includes('Result.'+field)&&evidence.definitions['identity.Result'].includes(field));
    assert.equal(groups.digests['result.sources_sha256'],'restricted_authority');
  };
  check(inventory);
  for(const field of ['fiscal_permission','sources_sha256','cae_decision_id'])
    fail(()=>check(change(inventory,x=>x.evidence.definitions['identity.Result']=x.evidence.definitions['identity.Result'].filter(k=>k!==field))));
});

const header='X-OC-Fiscal-Authorization-Decision';
// Build the inventory from the delivery wire, plus the distinct CAE copies
// involved in administration. A referenced object belongs to its parent copy.
function deliveryInventory(){
  const expected=new Map(),subtrees=new Map();
  const add=(group,name,keys)=>{
    for(const field of keys){
      const path=name+'.'+field;
      assert(!expected.has(path),path);
      expected.set(path,group);
    }
  };
  const names=schema=>[...new Set((schema.properties?[schema]:schema.oneOf)
    .flatMap(branch=>Object.keys(branch.properties)))];
  const types={Original:'original',Manifest:'representation',OutputStatus:'status',OwnCopy:'own_copy',
    Prepare:'request',Prepared:'preparation',DeliveryCanonicalRequest:'authority',Delegation:'authority',
    DelegationRequest:'authority',SignedDelegation:'credentials',AuthorizationRequest:'authority',
    Authorization:'authority',ReleaseRequest:'authority',Release:'authority',Copy:'copy',CopyRequest:'copy',
    Status:'status',Document:'status',Representation:'status',ImportStatus:'import_status',CanonicalRequest:'authority'};
  const ca=read(files.c_identity).$defs,da=read(files.d_identity).$defs,human=read(files.c_human).$defs;
  function include(name,type,prefix=''){
    const group=profiles.some(p=>p.claims.$ref.endsWith('/'+name))?'workload':types[name];
    assert(group,name);
    for(const field of names(type)){
      const exception={client_signal:'credentials',reason:'reason',own_copy:'own_copy'}[field];
      add(exception??group,prefix+name,[field]);
    }
  }
  for(const file of [files.d_identity,files.d_original,files.d_dto]){
    for(const [name,schema]of Object.entries(read(file).$defs)){
      if(name==='ImportRelease')continue; // Only inside ReleaseRequest.import_status.
      include(name,schema);
    }
  }
  for(const name of ['Status','Document','Representation','Copy','CopyRequest','ImportStatus'])include(name,human[name]);
  for(const name of ['CanonicalRequest','DelegationRequest','Delegation','SignedDelegation','AuthorizationRequest','Authorization'])
    include(name,ca[name],'CAE.');
  for(const [defs,name,prefix,ref,access]of [
    [ca,'AuthorizationRequest','CAE.','ImportCheck','Fiscal to Identity'],
    [ca,'Authorization','CAE.','ImportGrant','Identity to Fiscal'],
    [da,'ReleaseRequest','','ImportRelease','Gateway to Identity'],
    [da,'Release','',null,'Identity to Gateway']]){
    const path=prefix+name+'.import_status',schema=defs[name].properties.import_status;
    assert(schema);
    if(ref)assert.equal(schema.$ref,'#/$defs/'+ref);
    const obj=ref?defs[ref]:schema;
    assert.equal(obj.additionalProperties,false);
    assert.deepEqual(names(obj).sort(),[...obj.required].sort());
    subtrees.set(path,{fields:names(obj),access});
  }
  add('problems','Problem',names(read('common/http/shared/v3/problem-details-v3.schema.json')));
  add('history','RetainedCopy',[...names(human.Copy),'confirmed','previous_output']);
  add('counter','Counter',[...delivery.alert.scope,'copy_id','created_at','distinct_count']);
  add('alert_code','Alert',['signal']);
  add('transfer','Binary',['application/pdf']);
  const priorGroups=read(old.policy).privacy.groups;
  for(const [group,name]of [['history','History'],['preparation','PreparationBinding'],['replay','ReplayRecord'],
    ['representation','RetainedFiles']])add(group,name,priorGroups[group].fields[name]);
  const headers=new Set(),locators=new Set(),responses=new Set();
  for(const file of [files.d_public,files.d_delegated,files.d_authority]){
    const doc=read(file);
    for(const scheme of Object.values(doc.components.securitySchemes))headers.add(scheme.name??'Authorization');
    for(const op of Object.values(doc.paths).flatMap(p=>Object.values(p))){
      for(const param of op.parameters??[])(param.in==='header'?headers:locators).add(param.name);
      for(const response of Object.values(op.responses)){
        const value=response.$ref?doc.components.responses[response.$ref.split('/').at(-1)]:response;
        for(const name of Object.keys(value.headers))responses.add(name);
      }
    }
  }
  add('request','Locator',locators);
  for(const h of headers)add(h==='Idempotency-Key'?'replay':
    priorGroups.credentials.fields.RequestHeader.includes(h)?'credentials':'request','RequestHeader',[h]);
  for(const h of responses)add(h==='X-OC-Fiscal-Prepared'?'preparation':
    priorGroups.problems.fields.ResponseHeader.includes(h)?'problems':'transfer','ResponseHeader',[h]);
  for(const [file,prefix]of [[files.c_public,''],[files.c_delegated,'/internal']]){
    const doc=read(file),op=doc.paths[prefix+'/fiscal/homologation/configuration'].get;
    const selectors=op.parameters.filter(p=>p.in==='query').map(p=>p.name);
    assert.deepEqual(selectors,['upload_id','attempt_id']);
    assert(op.responses['200'].content['application/json'].schema.oneOf.some(s=>s.$ref.endsWith('/ImportStatus')));
    const occurrences=Object.values(doc.paths).flatMap(p=>Object.values(p)).flatMap(operation=>
      Object.entries(operation.responses).filter(([,v])=>Object.keys(v.headers??{}).some(h=>h.toLowerCase()===header.toLowerCase()))
        .map(([code])=>[operation.operationId,code]));
    assert.deepEqual(occurrences,prefix?[[op.operationId,'200']]:[]);
    if(!prefix)continue;
    assert.deepEqual(op.responses['200'].headers[header].schema,ca.Authorization.properties.decision_id);
    add('import_status','ImportSelector',selectors);
    add('authority','ResponseHeader',[header]);
    subtrees.set('ResponseHeader.'+header,{fields:[],access:'Fiscal to Gateway'});
  }
  return {expected,subtrees};
}

function validateDeliveryPrivacy(privacy,{expected,subtrees}){
  const priorPrivacy=read(old.policy).privacy;
  const {groups,lifecycle}=privacy;
  assert.deepEqual([privacy.version,privacy.default_sensitivity],[2,'RESTRICTED']);
  assert.deepEqual(lifecycle,priorPrivacy.lifecycle);
  assert.deepEqual(Object.keys(groups).sort(),[...Object.keys(priorPrivacy.groups),'import_status'].sort());
  const seen=new Map();
  for(const [id,g]of Object.entries(groups)){
    const prior=id==='import_status'?priorPrivacy.groups.preparation:priorPrivacy.groups[id];
    assert.equal(g.owner,prior.owner);
    assert.equal(g.lifecycle,id==='import_status'?'transit':prior.lifecycle);
    assert.equal(g['x-retention-profile'],lifecycle[g.lifecycle].profile);
    assert.equal(g['x-log-policy'],prior['x-log-policy']);
    assert.deepEqual(g['x-data-classification'],prior['x-data-classification']);
    for(const key of ['aggregate','x-data-purpose','basis','access','exportability'])assert(g[key]?.trim(),id+'.'+key);
    for(const [name,keys]of Object.entries(g.fields)){
      assert(Array.isArray(keys)&&keys.length);
      for(const field of keys){
        const path=name+'.'+field;
        assert(!seen.has(path),path);
        assert.equal(expected.get(path),id,path);
        seen.set(path,id);
      }
    }
  }
  assert.deepEqual(seen,expected);
  assert.match(groups.authority.access,/browser and POS receive neither/);
  assert.match(groups.import_status.access,/only after final Identity release/);
  assert.match(policy.privacy.import_status,/groups.authority/);
  const copies=groups.authority.import_copies;
  assert(Array.isArray(copies));
  assert.deepEqual(copies.map(c=>c.path).sort(),[...subtrees.keys()].sort());
  for(const copy of copies){
    const {fields,access}=subtrees.get(copy.path);
    assert.equal(seen.get(copy.path),'authority');
    assert.deepEqual(copy.fields,fields);
    assert.equal(copy.access,access);
    assert(copy.purpose?.trim());
    assert.deepEqual([copy.lifecycle,copy.retention],['authority','EPHEMERAL']);
    assert.match(copy.disposal,/One invocation.*revocation or expiry.*No export, reuse/);
  }
}

test('delivery privacy covers each actual authority field, nested status copy and private header exactly once',()=>{
  const expected=deliveryInventory();
  const verify=p=>validateDeliveryPrivacy(p,expected);
  verify(delivery.privacy);
  const reject=edit=>fail(()=>verify(change(delivery.privacy,edit)));
  for(const group of Object.keys(delivery.privacy.groups)){
    reject(p=>delete p.groups[group]);
    reject(p=>p.groups[group]['x-data-classification'].sensitivity='PUBLIC');
    reject(p=>p.groups[group]['x-retention-profile']='UNBOUNDED');
    reject(p=>p.groups[group]['x-log-policy']='plaintext');
    reject(p=>Object.values(p.groups[group].fields)[0].pop());
  }
  for(const [index,copy]of delivery.privacy.groups.authority.import_copies.entries()){
    const last=copy.path.lastIndexOf('.'),type=copy.path.slice(0,last),field=copy.path.slice(last+1);
    const group=p=>p.groups.authority;
    const entry=p=>group(p).import_copies[index];
    reject(p=>group(p).fields[type]=group(p).fields[type].filter(k=>k!==field));
    reject(p=>group(p).fields[type].push(field));
    reject(p=>(p.groups.credentials.fields[type]??=[]).push(field));
    reject(p=>group(p).import_copies.splice(index,1));
    reject(p=>group(p).import_copies.push(copy));
    reject(p=>entry(p).access='public');
    reject(p=>entry(p).retention='LEGAL_FISCAL_AR');
    reject(p=>entry(p).purpose='');
    reject(p=>entry(p).disposal='permanent');
    reject(p=>entry(p).fields.push('unexpected'));
    if(copy.fields.length){
      reject(p=>entry(p).fields.pop());
      reject(p=>entry(p).fields.push(copy.fields[0]));
    }
  }
  reject(p=>p.groups.status.fields.OutputStatus.push('own_copy'));
  reject(p=>p.groups.authority.fields.ReleaseRequest.push('client_signal'));
  reject(p=>p.groups.transfer.fields.ResponseHeader.push(header));
  reject(p=>p.groups.import_status.fields.ImportStatus.push('authorization_decision_id'));
  reject(p=>p.lifecycle.authority.window='permanent');
});

function access(call,retained,clock){
  const {delegation:{request,client_signal},signed,decision,release,check,released,status}=call;
  const action=policy.actions[request.operation_id];
  assert(action&&clock.current&&!clock.used&&clock.verified);
  assert.deepEqual([signed.environment,signed.profile,signed.permission,signed.action,signed.aud,signed.request_hash],
    [env.environment,env.profile,action.permission,request.operation_id,'fiscal-arca.homologation.user-api',digest(request)]);
  assert.deepEqual([request.method,request.path],[action.method,action.path]);
  assert(signed.exp>signed.iat && signed.exp-signed.iat<=60 && signed.mfa_verified_at);
  assert.deepEqual([check.request,check.delegation_id,check.client_signal,check.organization_id,check.scope],
    [request,signed.jti,client_signal,signed.organization_id,signed.scope]);
  assert.deepEqual(check,retained.check);
  assert(decision?.authorized&&clock.elapsed>=0&&clock.elapsed<decision.valid_for_ms&&decision.valid_for_ms<=2000);
  assert.deepEqual(decision.claims,signed);
  assert.equal(decision.decision_id,retained.decision.decision_id);
  assert.deepEqual([release.request,release.delegation_id,release.client_signal],[request,signed.jti,client_signal]);
  assert(released?.authorized&&clock.releaseElapsed>=clock.elapsed&&clock.releaseElapsed<decision.valid_for_ms);
  assert(clock.releaseElapsed<released.valid_for_ms&&released.valid_for_ms<=2000);
  assert.deepEqual([released.delegation_id,released.request_hash,released.copy_authorized],
    [signed.jti,digest(request),false]);
  if(!Object.keys(request.query).length){
    for(const msg of [check,decision,release,released])assert(!Object.hasOwn(msg,'import_status'));
    assert(!call.headers&&!status&&signed.step_up_expires_at===null&&decision.step_up_valid_for_ms===0);
    return;
  }
  assert.deepEqual(Object.keys(request.query).sort(),['attempt_id','upload_id']);
  for(const field of ['session_id','account_id','organization_id','membership_id','device_id','authorization_version'])
    assert.equal(signed[field],retained.signed[field]);
  assert(clock.reauthenticated&&Date.parse(signed.step_up_expires_at)>signed.iat*1000+clock.releaseElapsed);
  assert(clock.releaseElapsed<decision.step_up_valid_for_ms&&decision.step_up_valid_for_ms<=decision.valid_for_ms);
  // Only the authenticated Fiscal request carries the original action. Neither
  // caller input nor a grant supplied by the test is a source of permission.
  assert(check.import_status&&status);
  const {action:original}=check.import_status;
  const permission=action.import_status.additional_permission_by_action[original];
  assert.equal(permission,policy.actions[original+'FiscalCertificate'].permission);
  const binding={...request.query,action:original,status_sha256:digest(status)};
  assert.deepEqual([status.action,status.upload_id,status.attempt_id],[original,binding.upload_id,binding.attempt_id]);
  for(const [k,v]of Object.entries(binding))assert.equal(check.import_status[k],v);
  assert.deepEqual(decision.import_status,{...binding,permission});
  const authorization_decision_id=decision.decision_id;
  assert.deepEqual(call.headers,{[header]:authorization_decision_id});
  assert.deepEqual(release.import_status,{authorization_decision_id,status_sha256:binding.status_sha256});
  assert(released.import_status);
  const {step_up_valid_for_ms,...corroboration}=released.import_status;
  assert(clock.releaseElapsed<step_up_valid_for_ms&&step_up_valid_for_ms<=released.valid_for_ms);
  assert.deepEqual(corroboration,{authorization_decision_id,...binding,permission});
}

test('Identity withdrawal at either check suppresses the matching success without disclosing the attempt',()=>{
  for(const [surface,operationId]of [[files.c_authority,'checkFiscalAuthorization'],[files.d_authority,'checkFiscalDeliveryRelease']]){
    const op=Object.values(read(surface).paths).map(v=>v.post).find(v=>v.operationId===operationId);
    assert.equal(op.responses[403].$ref,'#/components/responses/Problem403');
  }
  for(const original of ['create','replace']){
    const call=operation('getFiscalConfiguration',true,original);
    const {check,release,decision,released}=call;
    const spec=policy.actions[check.request.operation_id];
    const required=spec.import_status.additional_permission_by_action[check.import_status.action];
    const other=policy.actions[(original==='create'?'replace':'create')+'FiscalCertificate'].permission;
    // Synthetic withdrawal at the owner. Resolve the requested permission
    // from authenticated Fiscal input, then from Identity's stored decision.
    function invoke(before,after){
      const records=new Map();
      const denied=(withdrawn,permission)=>withdrawn===spec.permission||withdrawn===permission;
      if(denied(before,required))return [403,null];
      assert.equal(decision.import_status.permission,required);
      records.set(decision.decision_id,{delegation_id:check.delegation_id,request_hash:digest(check.request),
        grant:decision.import_status});
      const saved=records.get(release.import_status.authorization_decision_id);
      assert.deepEqual([saved.request_hash,saved.delegation_id,saved.grant.status_sha256],
        [digest(release.request),release.delegation_id,release.import_status.status_sha256]);
      if(denied(after,saved.grant.permission))return [200,403];
      assert.equal(saved.grant.permission,released.import_status.permission);
      return [200,200];
    }
    for(const permission of [spec.permission,policy.actions[original+'FiscalCertificate'].permission]){
      assert.deepEqual(invoke(permission,null),[403,null]);
      assert.deepEqual(invoke(null,permission),[200,403]);
    }
    assert.deepEqual(invoke(other,other),[200,200]);
  }
});

test('configuration status binds the actual Fiscal check and Gateway release to the same original action',()=>{
  const id='getFiscalConfiguration',ordinary=operation(id);
  const spec=policy.actions[id],rules=spec.import_status;
  assert.deepEqual([spec.step_up,rules.step_up,rules.selectors],[false,true,['upload_id','attempt_id']]);
  assert(policy.authority[2].includes('mandatory paired selectors for ImportStatus'));
  assert(read(files.c_delegated).paths['/internal/fiscal/homologation/configuration'].get.responses['200'].headers[header]);
  assert(!read(files.c_public).paths['/fiscal/homologation/configuration'].get.responses['200'].headers?.[header]);
  const clock={verified:true,current:true,used:false,elapsed:10,releaseElapsed:100,reauthenticated:false};
  access(ordinary,ordinary,clock);
  for(const original of ['create','replace']){
    const status=operation(id,true,original),other=operation(id,true,original==='create'?'replace':'create');
    const retained=structuredClone(status),active={...clock,reauthenticated:true};
    assert.notEqual(ordinary.signed.request_hash,status.signed.request_hash);
    assert.deepEqual(status.delegation,other.delegation);
    fail(()=>access(status,retained,clock));
    access(status,retained,active);
    for(const delta of [{current:false},{verified:false},{used:true},{elapsed:2000},{releaseElapsed:2000},
      {reauthenticated:false}])fail(()=>access(status,retained,{...active,...delta}));
    // Withdrawal of either permission at either check yields no successful
    // Authorization or Release. A configuration-only or crossed success fails.
    const edits=[c=>delete c.delegation.request.query.upload_id,c=>c.signed.request_hash=ordinary.signed.request_hash,
      c=>c.delegation.request.query.attempt_id=uid(1),c=>c.signed.step_up_expires_at=null,
      c=>c.signed.aud='fiscal-arca.user-api',c=>c.decision.step_up_valid_for_ms=0,c=>c.decision.step_up_valid_for_ms=2001,
      c=>c.signed.session_id=uid(4),c=>c.check.import_status.key_generation++,c=>c.check.import_status.expected_version++,
      c=>c.check.import_status.issuer_revision_id=uid(7),c=>c.check.client_signal='other',
      c=>delete c.decision,c=>delete c.released,c=>delete c.headers,c=>c.release.client_signal='other',
      c=>c.released.import_status.step_up_valid_for_ms=50,c=>c.released.valid_for_ms=50,
      c=>c.decision.claims.permission=other.decision.import_status.permission,
      c=>c.delegation.request.query.action=original,c=>c.status.version++,c=>c.headers[header]=uid(1)];
    for(const field of ['check','decision','release','released']){
      edits.push(c=>delete c[field].import_status,c=>c[field].import_status=other[field].import_status,
        c=>c[field].import_status.status_sha256=digest('other'));
    }
    for(const field of ['decision','released'])edits.push(c=>c[field].import_status.permission=other[field].import_status.permission);
    for(const edit of edits){
      const wire=JSON.parse(JSON.stringify(status));edit(wire);
      fail(()=>access(wire,retained,active));
    }
    fail(()=>access(other,retained,active));
  }
});

const families=[2,3,4,5].map(i=>'sales.sale.completed.v'+i);
function checkOriginal(item,session,limits){
  const bytes=Buffer.from(item.original_json);
  assert(bytes.length<=limits.message_bytes);
  assert.equal(sha256(bytes),item.serialized_sha256,'CHECKSUM');
  const e=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  assert.deepEqual([e.event_id,e.event_type,e.schema_version],[item.event_id,item.event_type,item.schema_version]);
  assert(session.request.families.includes(e.event_type)&&e.schema_version===1);
  const s=e.payload,f=s.fiscal_context,{stock,payment}=s;
  for(const obj of [e,s,s.context])assert.equal(obj.organization_id,session.organization_id,'TENANT');
  assert.deepEqual([e.branch_id,e.pos_id,e.aggregate_id,e.aggregate_version,e.correlation_id,e.causation_id],
    [s.context.branch_id,s.context.pos_id,s.sale_id,s.sale_version,s.process_id,s.operation_id]);
  assert.deepEqual([e.producer,e.aggregate_type,s.commercial_status,stock.status,payment.status,payment.method,
    payment.currency,s.currency,s.tax_included,f.fiscal_status],['sales-pos','sale','completed','posted','paid','cash','ARS','ARS',true,'pending']);
  const i=families.indexOf(e.event_type);
  assert.equal(f.tax_snapshot_schema_version,[1,1,2,3][i]);
  assert.equal(s.calculation_policy_version,['sales-f1-ars-1','sales-f1-ars-1','sales-resolved-ars-1','sales-homologation-ars-1'][i]);
  const ids=[stock.command_id,stock.result_id,payment.command_id,payment.result_id,payment.payment_id,payment.movement_id,
    ...stock.movements.map(m=>m.movement_id)];
  assert(ids.every(Boolean)&&new Set(ids).size===ids.length);
  assert.deepEqual(stock.movements.flatMap(m=>m.line_ids).sort(),s.lines.map(l=>l.line_id).sort());
  let gross=0n,discount=0n;
  for(const l of s.lines){
    const price=line(l.catalog.unit_price,l.quantity,l.catalog.conversion_factor);
    assert.equal(price.base_quantity,l.base_quantity);
    assert.equal(price.commercial_total,l.gross_amount);
    assert.equal(l.discount_amount,l.line_discount?.amount??'0.00');
    assert.equal(l.charge_amount,'0.00');
    assert.equal(cents(l.gross_amount)-cents(l.discount_amount),cents(l.commercial_total));
    gross+=cents(l.gross_amount);
    discount+=cents(l.discount_amount);
  }
  const total=gross-discount;
  assert.equal(cents(s.totals.commercial_total),total,'TOTAL');
  assert.deepEqual([cents(s.totals.gross),cents(s.totals.discount),cents(s.totals.charges),
    cents(payment.applied),cents(payment.received)-cents(payment.change)],[gross,discount,0n,total,total]);
  if(i<2){
    assert.deepEqual([f.context_status,f.reason],['pending_profile','profile_unavailable']);
    return;
  }
  const a=i===2?f:f.calculation;
  const tax=f.issuer.capture,recipient=f.recipient;
  assert.deepEqual([f.context_status,tax.result.state,tax.organization_id,tax.operation_id,tax.branch.branch_id,
    recipient.sale.operation_id,recipient.sale.sale_id,recipient.sale.total_ars,recipient.sale.profile_id,
    recipient.sale.profile_version,recipient.recipient.case],
    ['resolved','resolved',s.organization_id,s.operation_id,s.context.branch_id,s.operation_id,s.sale_id,
      s.totals.commercial_total,tax.result.profile_id,tax.result.version,i===2?'CFI':'TAXPAYER']);
  const conditions=s.lines.map(({line_id,discount_rule:manual,document_eligible})=>({line_id,manual,document_eligible}));
  assert.equal(s.pricing_bundle_version,digest({lines:s.lines.map(l=>l.catalog),conditions,document:s.document_rule}));
  const vat={code:'SYNTHETIC_VAT',version:'1'};
  const treatment={code:'SYNTHETIC_DISCRIMINATED',version:'1'};
  assert.deepEqual(f.rules,i===2?[vat]:[vat,treatment]);
  if(i===3){
    assert.deepEqual([f.document.rule,a.method,f.document.letter,f.document.document_type,f.issuer.basis,
      recipient.issuer_revision_id],[treatment,'discriminated','A','001','RI',tax.result.revision_id]);
    assert.equal(s.totals.discount,'0.00');
  }
  const profile={valid_from:f.issuer.valid_from_utc,valid_to:f.issuer.valid_to_utc,captured_at:s.captured_at};
  validateResolved({...s,fiscal_context:{...a,profile,rules:[vat],decisions:f.decisions,recipient:recipient.recipient,
    jurisdictions:f.jurisdictions}});
}

function reader(session){
  const {request}=session,{limits}=read(files.s_policy);
  let state={checkpoint:0,cursor:null,seen:new Map()};
  const all=request.families.length===families.length;
  function apply(page,authority){
    assert(authority.current&&authority.stepUp&&authority.account===session.account_ref);
    assert(authority.now>=session.created_at&&authority.now<session.expires_at);
    assert.equal(authority.organization_id,session.organization_id);
    assert.equal(authority.generation,session.disposition_generation);
    assert(Buffer.byteLength(JSON.stringify(page))<=limits.page_bytes);
    for(const key of ['organization_id','read_session_id','snapshot_high_watermark','disposition_generation'])
      assert.equal(page[key],session[key]);
    assert.equal(page.data_as_of,session.created_at);
    assert.deepEqual(page.families,request.families.map(event_type=>({event_type,schema_version:1})));
    const range={from_sequence:request.from_sequence,to_sequence:request.to_sequence};
    assert.deepEqual(page.requested_range,range);
    assert.deepEqual(page.available_range,range);
    assert(page.coverage==='complete_for_requested_range'&&!page.missing_ranges.length);
    const {has_more,limit,next_cursor}=page.page;
    assert(limit===request.limit&&page.items.length<=limit);
    assert(has_more?page.items.length&&typeof next_cursor==='string'&&next_cursor.length:next_cursor===null);
    const next=structuredClone(state);
    let previous=0;
    for(const item of page.items){
      checkOriginal(item,session,limits);
      const sequence=Number(item.history_sequence);
      assert(sequence>previous&&sequence<=Number(request.to_sequence));
      previous=sequence;
      if(next.seen.has(item.event_id)){
        assert.deepEqual(next.seen.get(item.event_id),item);
        continue;
      }
      assert(sequence>next.checkpoint&&(!all||sequence===next.checkpoint+1),'GAP');
      next.seen.set(item.event_id,structuredClone(item));
      next.checkpoint=sequence;
    }
    if(has_more)assert(previous<Number(request.to_sequence));
    else if(all)assert.equal(next.checkpoint,Number(request.to_sequence),'INCOMPLETE');
    if(next.seen.size>state.seen.size){
      next.cursor=next_cursor;
      state=next;
    }
  }
  return {apply,current:()=>structuredClone(state)};
}

test('history retains valid v2–v5 originals and advances only after a complete and authorized page',()=>{
  const defs=read(files.s_read).$defs;
  assert.deepEqual(defs.HistoryRequest.properties.families.items.enum,families);
  assert.equal(defs.HistorySession.properties.request.$ref,'#/$defs/HistoryRequest');
  assert.deepEqual(defs.HistoryItem.properties.event_type.enum,families);
  assert(!Object.hasOwn(defs.Sale.properties,'issuer'));
  const policy=read(files.s_policy);
  assert(policy.history.includes('before decoding')&&policy.recovery.includes('No checkpoint advance'));
  const {session,pages:[first,last]}=historyCases();
  const live={organization_id:session.organization_id,generation:'1',account:session.account_ref,
    now:session.created_at,current:true,stepUp:true};
  const {apply,current}=reader(session);
  apply(first,live);
  const before=current();
  assert.deepEqual([before.checkpoint,before.cursor,before.seen.size],[2,'opaque-next',2]);
  apply(first,live);
  assert.deepEqual(current(),before);
  for(const edit of [p=>p.organization_id=uid(42),p=>p.read_session_id=uid(44),p=>p.disposition_generation='2',
    p=>p.coverage='partial',p=>p.coverage='unverifiable',p=>p.available_range=null,p=>p.available_range.to_sequence='3',
    p=>p.missing_ranges.push({from_sequence:'3',to_sequence:'3'}),p=>p.families.pop(),p=>p.items.shift(),
    p=>p.items.pop(),p=>p.items[1].original_json+=' ',p=>p.items[1].original_json='{}',p=>p.items.reverse()]){
    fail(()=>apply(change(last,edit),live));
    assert.deepEqual(current(),before);
  }
  for(const delta of [{current:false},{stepUp:false},{organization_id:uid(42)},{account:'foreign'},{generation:'2'},
    {now:session.expires_at}]){
    fail(()=>apply(last,{...live,...delta}));
    assert.deepEqual(current(),before);
  }
  for(const [index,page]of [first,last].entries()){
    for(const [i,item]of page.items.entries()){
      const edits=[e=>e.event_type='sales.sale.completed.v6',e=>e.schema_version++,
        e=>e.payload.fiscal_context.tax_snapshot_schema_version++,e=>e.payload.calculation_policy_version='unknown',
        e=>e.payload.stock.movements[0].line_ids=[uid(42)],e=>e.payload.payment.status='refunded',
        e=>e.payload.payment.result_id=e.payload.stock.result_id,e=>e.payload.payment.applied='0.01',
        e=>e.payload.fiscal_context.fiscal_status='authorized',e=>e.payload.organization_id=uid(42)];
      if(index===1)edits.push(e=>e.payload.fiscal_context.rules[0].code='UNKNOWN',
        e=>e.payload.fiscal_context.recipient.sale.total_ars='0.00',
        e=>(e.payload.fiscal_context.calculation??e.payload.fiscal_context).groups[0].amount='21.01');
      const total=e=>e.payload.totals.commercial_total='121.01';
      for(const edit of [...edits,total]){
        const changed=structuredClone(page),wire=changed.items[i],event=JSON.parse(item.original_json);
        event.event_id=wire.event_id=uid(960+i);
        edit(event);
        wire.event_type=event.event_type;wire.schema_version=event.schema_version;
        wire.original_json=JSON.stringify(event);
        wire.serialized_sha256=sha256(Buffer.from(wire.original_json));
        const fresh=reader(session);
        if(index)fresh.apply(first,live);
        const prior=fresh.current();
        assert(!prior.seen.has(wire.event_id));
        if(edit===total)assert.throws(()=>fresh.apply(changed,live),/TOTAL/u);
        else fail(()=>fresh.apply(changed,live));
        assert.deepEqual(fresh.current(),prior);
      }
    }
  }
  apply(last,live);
  const final=current();
  assert.deepEqual([final.checkpoint,final.cursor,final.seen.size],[4,null,4]);
  apply(last,live);
  const changed=change(last,p=>{
    p.items[1].original_json+=' ';
    p.items[1].serialized_sha256=sha256(Buffer.from(p.items[1].original_json));
  });
  fail(()=>apply(changed,live));
  assert.deepEqual(current(),final);
  const filtered=historyCases(true),subset=reader(filtered.session);
  subset.apply(filtered.pages[0],live);
  assert.equal(subset.current().seen.size,2);
  assert.equal(subset.current().checkpoint,4);
});
