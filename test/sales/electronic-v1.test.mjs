import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parse} from 'yaml';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {electronicPaths,beforeElectronic,electronicScope} from '../../tools/architecture/electronic-history.mjs';
import {base,files,ids,roots,domains,surfaces,schemas,registryFile,read,sourceMetadata,intentions,dependencies,
  dependencyFiles,sourceGraph} from '../../scripts/fiscal/electronic-source-v1.mjs';
import {matrix,sample,policy,profiles,invoice,administration,delivery,corpus,ownerExchange,accreditation,recovery} from '../../scripts/fiscal/electronic-vectors-v1.mjs';
import {rows} from '../../scripts/fiscal/homologation-vectors-v1.mjs';
import {digest,change,uid} from '../../scripts/fiscal/cae-vectors-v1.mjs';

const raw=worktreeReader(process.cwd());
const source=createGitReader()(process.cwd(),'f03038622ec1827871927d56ff8b3f5039c25dc0');
const prior=createGitReader()(process.cwd(),base),before=JSON.parse(prior(registryFile));
const workflow='.github/workflows/ci.yml',native='scripts/fiscal/validate-electronic-v1.sh';
const fail=fn=>assert.throws(fn,assert.AssertionError);
const destinations=['homologation','production'];
const environments={homologation:'CAE_HOMOLOGATION',production:'CAE_PRODUCTION'};
const operations=doc=>Object.values(doc.paths).flatMap(path=>Object.values(path));
const encode=v=>Buffer.from(JSON.stringify(v,null,2)+'\n');

test('A plans exactly the reviewed operations without modifying admitted roots, consumers, drafts or locks',()=>{
  assert.equal(base,'e90a512f87dc1059bd84280b073479b9115dd171');
  assert.deepEqual([before.contracts.length,before.planned.length,before.preservedFiles.length],[495,2,236]);
  const current=JSON.parse(source(registryFile));
  for(const [path,value] of sourceMetadata(before,source))assert(source(path).equals(encode(value)),path);
  assert.deepEqual([roots.length,schemas.length,surfaces.length,domains.length,dependencies.length],[50,24,20,7,114]);
  const unique=new Set([...before.contracts,...before.planned].map(v=>v.id));
  const plans=intentions(source);
  assert.equal(plans.flatMap(x=>x.operations).length,94);
  assert.deepEqual(plans.map(p=>p.id),Object.values(ids));
  const published=new Set([...before.contracts,...before.preservedFiles].map(c=>c.path));
  const closure=new Set(dependencyFiles(source,before));
  assert.equal(closure.size,196);
  let mappings=0;
  for(const p of plans){
    assert(!unique.has(p.id)&&!published.has(p.path),p.id);
    unique.add(p.id);
    assert.deepEqual([p.status,p.materializeIn],['planned','F2-04UA']);
    const graph=sourceGraph(p,current,source);
    for(const file of graph.files){
      assert(published.has(file.path)||roots.includes(file.path),file.path);
      closure.add(file.path);
    }
    for(const {path,uri} of graph.uriMappings){assert.equal(JSON.parse(source(path)).$id,uri);mappings++;}
  }
  assert.equal(mappings,221);
  for(const p of roots)assert(closure.has(p),p);
  for(const p of new Set([...published,...[...closure].filter(p=>!roots.includes(p)),'package.json','pnpm-lock.yaml',
    ...['index',...before.requiredConsumers].map(name=>'registry/consumers/'+name+'.json')]))
    assert(prior(p).equals(raw(p)),p);
});

test('historical projections need every exact UA root and the right metadata revision',()=>{
  const registry=source(registryFile);
  const scope=electronicScope(registry,source);
  assert(scope.registry.equals(prior(registryFile)));
  assert.deepEqual(electronicPaths,[registryFile,...domains.map(d=>d+'/index.json'),workflow,'fiscal/README.md',...roots]);
  for(const path of electronicPaths){
    const expected=source(path),changed=Buffer.concat([expected,Buffer.from(' ')]);
    assert.strictEqual(beforeElectronic(path,changed),changed);
    assert(scope.read(path).equals(roots.includes(path)?expected:prior(path)));
    if(path===registryFile){assert.deepEqual(electronicScope(changed,source).paths,[]);continue;}
    for(const other of [changed,undefined])
      assert.throws(()=>electronicScope(registry,p=>p===path?other:source(p)),/TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC/u);
  }
});

test('one existing Sales preparation and one native gate cover the exact roots and all vectors',()=>{
  const anchor='node scripts/fiscal/homologation-admission-v1.mjs --revision "$GITHUB_SHA"';
  const preparation='node scripts/fiscal/electronic-check-v1.mjs .ci-artifacts/sales-v2-electronic-ci';
  const previous=prior(workflow).toString(),line=previous.split('\n').find(l=>l.includes('sh scripts/fiscal/validate-homologation-v1.sh'));
  const expected=previous.replace(anchor,anchor+'\n          '+preparation)
    .replace(line,line+'\n      - name: Validate electronic invoicing contracts and vectors\n'+line.replaceAll('homologation','electronic'));
  const verify=live=>{
    assert(live===expected);
    const {jobs}=parse(live);
    assert.equal(Object.keys(jobs).length,23);
    const a=jobs.validate_sales_contracts,b=jobs.validate_sales_schema;
    assert.equal(a.steps.filter(s=>s.run?.split('\n').includes(preparation)&&!s.if).length,1);
    assert.equal(b.steps.filter(s=>s.run?.includes('sh '+native)&&!s.if).length,1);
    assert(b.needs.includes('validate_sales_contracts'));
    assert.equal(b.if,"needs.validation_scope.outputs.mode == 'full'");
    for(const job of [a,b])assert(!JSON.stringify(job).includes('continue-on-error'));
  };
  const live=source(workflow).toString();
  verify(live);
  for(const cmd of [preparation,native,anchor,'--test-concurrency=2 test/sales/*.test.mjs',
    'for path in .ci-artifacts/sales-v2-*/; do','tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'])
    for(const substitute of ['','echo omitted',cmd+'\n'+cmd])fail(()=>verify(live.replace(cmd,substitute)));
  const suites=corpus(),names=Object.keys(suites).sort(),tests=Object.values(suites).flatMap(v=>v.tests);
  assert.deepEqual([names.length,tests.filter(t=>t.valid).length,tests.filter(t=>!t.valid).length],[223,6521,1000]);
  const lines=['#!/bin/sh','set -eu',...schemas.map(p=>'jsonschema metaschema '+p),
    'for suite in '+names.join(' ')+'; do','  jsonschema metaschema "$1/$suite.schema.json"',
    '  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"','done'];
  const script=source(native).toString();
  const exact=value=>assert.deepEqual(value.trimEnd().split('\n'),lines);
  exact(script);
  for(const item of [...lines.slice(2),...names])fail(()=>exact(script.replace(item,'omitted')));
});

test('v18 preserves v17 and assigns disjoint, complete, closed claims by caller, purpose and profile',()=>{
  const original=read('identity/http/private/v17/identity-internal-auth-v17.yaml');
  const d=read(files.d_auth),token='/internal/identity/oauth/token';
  d.info=original.info;
  d.paths[token].post.description=original.paths[token].post.description;
  delete d.paths[token].post['x-electronic-invoicing-workloads'];
  assert.deepEqual(d,original);
  const list=surfaces.filter(p=>p!==files.d_auth&&p.includes('/private/')).flatMap(path=>
    operations(read(path)).flatMap(op=>{
      const set=op['x-workload-profiles'];
      assert(set.length&&op.parameters.some(p=>p.name==='X-OC-Challenge'&&p.required));
      for(const x of set){
        assert.equal(x.operationId,op.operationId);
        assert.equal(x.profile,environments[x.environment]);
        assert.equal(set.filter(y=>x.purpose===y.purpose&&x.caller===y.caller).length,2);
      }
      return set;
    }));
  const check=claims=>{
    assert.deepEqual(claims.map(({claims,...rest})=>rest),list);
    for(const key of ['clientId','audience']){
      assert.equal(new Set(claims.map(x=>x[key])).size,156);
      for(const p of claims)assert(!JSON.stringify(original).includes('"'+p[key]+'"'));
    }
    const definitions=read(files.c_identity).$defs;
    for(const {claims,caller,audience:aud,purpose,environment,profile} of profiles){
      const schema=definitions[claims.$ref.split('/').at(-1)];
      assert.equal(schema.additionalProperties,false);
      assert.deepEqual(schema.required,Object.keys(schema.properties));
      for(const [k,v] of Object.entries({caller,aud,purpose,environment,profile}))
        assert.deepEqual(schema.properties[k],{const:v});
    }
  };
  check(profiles);
  fail(()=>check(profiles.slice(1)));
  for(const key of ['caller','purpose','environment','profile','clientId','audience','operationId']){
    const altered=structuredClone(profiles);altered[0][key]='other';fail(()=>check(altered));
  }
  const verification=profiles.filter(x=>x.operationId.startsWith('verifyCae'));
  assert.equal(verification.length,36);
  for(const claim of verification){
    assert(claim.caller==='sales-pos'?/(pre|post)_commit$/u.test(claim.purpose):
      claim.caller==='fiscal-arca'&&/(reserve|mark)$/u.test(claim.purpose));
  }
});

const {actions}=policy;
const assignmentNames=['getFiscalConfiguration','accreditFiscalIssuer','getFiscalAttempt','refreshFiscalAttempt','cancelFiscalAttempt',
  'activateFiscalCandidate','getFiscalPoints','refreshFiscalPoints','assignFiscalPoint','releaseFiscalPoint',
  'chooseFiscalEnvironment','getFiscalChoice'];
const requireAccess=(call,saved,live)=>{
  const {delegation,signed,check,decision,release,released}=call;
  const action=actions[signed.action],expected=action.permissions[signed.environment];
  assert.equal(live.active,true);
  assert.equal(signed.profile,environments[signed.environment]);
  assert.equal(signed.aud,'fiscal-arca.cae-v3.'+signed.environment+'.user-api');
  assert.equal(signed.action,delegation.request.operation_id);
  assert.equal(signed.request_hash,digest(delegation.request));
  assert.equal(signed.permission,delegation.request.body?.upload_action==='replace'?expected.replace_permission:expected.permission);
  assert(live.permissions.includes(signed.permission));
  if(action.owner)assert(live.owner);
  if(action.step_up)assert(live.mfa&&live.reauthenticated&&signed.step_up_expires_at&&decision.step_up_valid_for_ms>0);
  assert.deepEqual(delegation,saved.delegation);
  assert.deepEqual(check,saved.check);
  assert.deepEqual(signed,saved.signed);
  assert.deepEqual(decision.claims,signed);
  assert.equal(decision.response_sha256,live.response_sha256);
  if(expected.initiator_permission){
    assert.equal(check.initiator.session_id,signed.session_id);
    assert.equal(signed.initiating_permission,expected.initiator_permission[check.initiator.action]);
    assert(live.permissions.includes(signed.initiating_permission));
  }
  assert.deepEqual(release,{...delegation,delegation_id:signed.jti,response_sha256:live.response_sha256,
    fiscal_decision_id:saved.decision.decision_id});
  assert.deepEqual(released,saved.released);
  assert(!live.spent);
};
for(const environment of destinations)test(environment+' requires the initiating grant and an exact response release after receipt',()=>{
  const names=Object.keys(actions);
  assert.deepEqual(names,operations(read(files.c_public)).map(o=>o.operationId));
  assert.deepEqual(names,operations(read(files.c_delegated)).map(o=>o.operationId));
  assert.equal(names.length,21);
  const other=environment==='production'?'homologation':'production';
  for(const name of names)for(const original of ['create','replace']){
    const call=administration(name,environment,original),saved=structuredClone(call);
    if(assignmentNames.includes(name))assert.equal(call.signed.permission,'fiscal.'+environment+'.configuration.manage');
    const live={active:true,mfa:true,reauthenticated:true,owner:true,spent:false,response_sha256:call.release.response_sha256,
      permissions:[call.signed.permission,call.signed.initiating_permission].filter(Boolean)};
    requireAccess(call,saved,live);
    for(const delta of [{active:false},{spent:true},{response_sha256:digest('changed')},{permissions:[]},
      {permissions:live.permissions.map(p=>p.replace(environment,other))}])
      fail(()=>requireAccess(call,saved,{...live,...delta}));
    if(actions[name].step_up)for(const delta of [{mfa:false},{reauthenticated:false}])
      fail(()=>requireAccess(call,saved,{...live,...delta}));
    if(actions[name].owner)fail(()=>requireAccess(call,saved,{...live,owner:false}));
    if(call.check.initiator)for(const keep of live.permissions)
      fail(()=>requireAccess(call,saved,{...live,permissions:[keep]}));
    for(const edit of [x=>x.release.fiscal_decision_id=uid(101),x=>x.release.response_sha256=digest('changed'),
      x=>x.release.invocation_id=uid(100),x=>x.release.request.canonicalization_version='v2',
      x=>x.release.client_signal='other',x=>x.signed.session_id=uid(103),x=>x.signed.scope.pos_id=uid(104),
      x=>x.signed.organization_id=uid(105),x=>x.signed.credential_version++,x=>x.signed.environment=other])
      fail(()=>requireAccess(change(call,edit),saved,live));
  }
});

function cash(row){
  if(row.variant==='reported_cbu')return 'transfer_required';
  if(row.variant==='subject_to_withholding'){
    if(row.recipient==='MT')return row.withholding==='not_applicable'?'full':'blocked';
    if(row.withholding==='required')return 'withholding_required';
    return row.withholding==='evidenced_exception'?'full':'blocked';
  }
  return row.variant==='ordinary'?'full':'blocked';
}

function eligible(d,authority,environment){
  assert.deepEqual(d,authority.document);
  assert.equal(authority.environment,environment);
  assert(authority.valid&&!authority.withdrawn);
  assert.equal(d.cash,'full');
  assert.equal(cash(d),'full');
  assert.equal(d.document_type,d.variant==='subject_to_withholding'?'051':({A:'001',B:'006',C:'011'})[d.letter]);
  if(d.eligibility==='candidate')assert.equal(environment,'homologation');
  else{
    assert(d.eligibility==='homologated'&&d.receipt);
    assert.deepEqual(Object.keys(d.receipt).sort(),['generation','observed_at','revision_id','source_ref','valid_from','valid_until']);
    assert(d.receipt.valid_from<=d.receipt.observed_at&&d.receipt.observed_at<d.receipt.valid_until);
    assert.deepEqual(d.receipt,authority.receipt);
  }
  assert.equal(authority.applied,authority.total);
  assert.equal(authority.method,'cash');
}

test('ordinary matrix plus both special A variants preserve conditional and deferred cases',()=>{
  assert.deepEqual(sample.environments,destinations);
  assert.deepEqual(policy.profiles,environments);
  assert.deepEqual([rows.length,matrix.length,sample.synthetic,sample.activation],[18,22,true,false]);
  assert.deepEqual(sample.variants.map(r=>[r.recipient,r.variant,r.type,r.defer]),[
    ['RI','reported_cbu','001','F2-13'],['MT','reported_cbu','001','F2-13'],
    ['RI','subject_to_withholding','051','F2-16'],['MT','subject_to_withholding','051',null]
  ]);
  for(const [recipient,withholding,expected]of sample.counterexamples)
    assert.equal(cash({recipient,withholding,variant:'subject_to_withholding'}),expected==='conditional'?'full':expected);
  for(const path of [files.s_policy,files.c_policy,files.d_policy]){
    const doc=read(path);
    for(const key of ['activation','production_enrollment','runtime_demonstrated','external_authority'])assert.equal(doc[key],false);
  }
});

for(const env of destinations)test(env+' denies incompatible cash before acceptance and preserves variants on the isolated fiscal wire',()=>{
  for(const row of matrix){
    const v=invoice(row,env),f=v.event.payload.fiscal_context,d=f.document;
    const owner={document:structuredClone(d),environment:env,valid:true,withdrawn:false,method:'cash',applied:row.total,total:row.total};
    assert.equal(d.eligibility,'blocked');
    fail(()=>eligible(d,owner,env));
    const proved=row.cash==='full'?invoice(row,env,'direct',{eligibility:'homologated'}).intention.snapshot.fiscal_context.document:d;
    const active={...owner,document:structuredClone(proved),receipt:structuredClone(proved.receipt)};
    assert.equal(cash(d),row.cash);
    if(row.cash!=='full'){
      const effects={intention:0,sale:0,number:0,stock:0,cash:0,issue:0,external:0};
      fail(()=>{eligible(proved,active,env);for(const name in effects)effects[name]++;});
      assert.deepEqual(effects,sample.on_denial);
    }else{
      eligible(proved,active,env);
      for(const delta of [{withdrawn:true},{valid:false},{method:'transfer'},{applied:'0.01'}])
        fail(()=>eligible(proved,{...active,...delta},env));
      const candidate=invoice(row,'homologation','direct',{eligibility:'candidate'}).intention.snapshot.fiscal_context.document;
      for(const receipt of [null,{source_ref:uid(1)},{...proved.receipt,generation:3},
        {...proved.receipt,source_ref:uid(9999)},{...proved.receipt,valid_until:proved.receipt.observed_at}]){
        const changed={...proved,receipt};
        fail(()=>eligible(changed,{...active,document:changed},env));
      }
      const probe=()=>eligible(candidate,{...active,document:candidate},env);
      if(env==='production')fail(probe);else probe();
    }
    const {row_sha256,...document}=d;
    assert.equal(row_sha256,digest({issuer_evidence:f.issuer.professional_evidence,
      issuer_revision_id:f.issuer.capture.result.revision_id,recipient_evidence:f.recipient.accreditation,document}));
    assert.equal(v.intention.key.snapshot_sha256,digest(v.intention.snapshot));
    assert.equal(v.step.binding.intent_sha256,digest(v.intention));
    assert.equal(v.transition.result_sha256,digest(v.result));
    assert.equal(v.notice.payload.result_sha256,digest(v.result));
    assert.equal(v.manifest.original_sha256,digest(v.original));
    assert.equal(v.manifest.legends_sha256,digest(d.legends));
    assert.equal(v.record.request.header.CbteTipo,row.document_type);
    assert.equal(v.record.request.detail.ImpTotal,row.total);
    if(row.letter==='C')assert(!('Iva' in v.record.request.detail)&&v.record.request.detail.ImpIVA==='0.00');
    if(row.variant!=='ordinary')assert(d.legends.some(l=>l.kind===row.variant&&l.text===row.legend));
    assert(!/request_hash|input_sha256|delegation_id|permission|attempt_token/u.test(JSON.stringify(v.intention)));
    const recovered=invoice(row,env,'recovery'),rejected=invoice(row,env,'rejection');
    assert.equal(recovered.record.observation.operation,'FECompConsultar');
    const {operation,query_context,result_get}=recovered.record.observation;
    const proof=createHash('sha256').update(JSON.stringify({operation,query_context,result_get})).digest('hex');
    assert.equal(recovered.record.observation.observation_sha256,proof);
    assert.equal(recovered.original.observation_sha256,proof);
    assert.equal(recovered.manifest.original_sha256,digest(recovered.original));
    assert.deepEqual(recovered.record.observation.query_context.series,v.record.request.reservation.series);
    assert.equal(recovered.record.observation.query_context.number,v.record.request.reservation.proposed_number);
    assert(recovered.record.observation.query_context.number>1);
    assert.equal(rejected.original,null);
    assert(!('document_id'in rejected.result.payload));
    for(const copy of [v.intention.key,v.command.payload.binding.key,v.result.payload.step.binding.key,
      v.notice.payload.step.binding.key,v.original,v.manifest,recovered.original,rejected.result.payload.step.binding.key]){
      assert.deepEqual([copy.environment,copy.profile,copy.environment_revision,copy.variant,copy.row_sha256],
        [env,environments[env],2,d.variant,row_sha256]);
    }
  }
});

// Independent traces model the acceptance conditions, not provider, SQL or network behavior.
const trace=name=>sample.journeys.find(j=>j.given===name);
const restart=state=>JSON.parse(JSON.stringify(state));
const switchEnvironment=env=>env==='production'?'homologation':'production';
const substitutions=(obj,names)=>names.map(name=>change(obj,v=>{
  assert(Object.hasOwn(v,name),name);
  v[name]=typeof v[name]==='number'?v[name]+1:typeof v[name]==='boolean'?!v[name]:'other';
}));

test('the four acceptance journeys and substitution inventory remain mandatory',()=>{
  assert.deepEqual(sample.journeys.map(x=>x.expect),['one_binding_no_invoice','origin_unchanged','one_send_one_result','deny_without_effects']);
  assert.deepEqual(sample.deny,['organization','pos','branch','device','profile','environment','operation',
    'action','credential','revision','generation','withdrawal','replay','late_response','changed_bytes',
    'missing_authority','wrong_variant','wrong_condition','wrong_amount','expired_offer','stale_listing',
    'unknown_shift','changed_certificate','other_purpose','partial_replacement','legacy_authority']);
});

for(const env of destinations){
  const profile=environments[env];
  test(env+' direct enrollment without a point and one authorized selection after restart',()=>{
    const prepare=administration('prepareFiscalCertificateUpload',env);
    const expected=prepare.signed.permission;
    assert.equal(expected,'fiscal.'+env+'.certificate.create');
    const schema=read(files.c_human).$defs;
    for(const k of ['UploadRequest','Upload','RefreshAttempt','Activate','Assign']){
      assert.equal(schema[k].additionalProperties,false);
      assert(!Object.hasOwn(schema[k].properties,'fiscal_point'));
    }
    const headers=schema.Upload.properties.headers;
    assert.equal(headers.properties['x-amz-server-side-encryption'].const,'aws:kms');
    assert(headers.required.includes('x-amz-server-side-encryption-aws-kms-key-id'));
    const owner={organization_id:uid(1),branch_id:uid(2),pos_id:uid(3),environment:env,profile,
      certificate_id:uid(11),attempt_id:uid(12),generation:2,listing_revision:4,option_id:uid(13),device_id:uid(14)};
    const offer={...owner,confirmed:true,expected_assignment_revision:0};
    const snapshot=restart({offer,available:true,expires:5,current:true,exclusive:true,
      authorized:true,candidate:true,confirmed:0,active:false,livePoints:[uid(13)],links:[uid(20),uid(21)]});
    const select=(state,request)=>{
      assert.deepEqual(request,state.offer);
      assert(state.available&&state.expires>4&&state.current&&state.exclusive&&state.authorized);
      assert(state.candidate&&!state.active&&state.livePoints.includes(request.option_id));
      assert.deepEqual(state.links,[uid(20),uid(21)]);
      return {...state,active:true,candidate:false,confirmed:state.confirmed+1};
    };
    for(const request of substitutions(offer,Object.keys(offer)))fail(()=>select(snapshot,request));
    for(const change of [{available:false},{expires:4},{current:false},{exclusive:false},{candidate:false},
      {authorized:false},{livePoints:[]},{links:[uid(20)]}])fail(()=>select({...snapshot,...change},offer));
    const activated=select(snapshot,offer);
    assert.deepEqual([activated.confirmed,activated.active,activated.candidate],[1,true,false]);
    fail(()=>select(activated,offer));
    const call=administration('activateFiscalCandidate',env);
    const valid={active:true,mfa:true,reauthenticated:true,owner:true,response_sha256:call.release.response_sha256,
      permissions:[call.signed.permission,expected]};
    requireAccess(call,restart(call),valid);
    fail(()=>requireAccess(call,restart(call),{...valid,permissions:[expected]}));
    assert.deepEqual(trace('first_enrollment').steps,['prepare_without_point','import','restart','list','select','verify_live','confirm','release']);
  });

  test(env+' Finance excludes conflicting openings until the same durable decision is proven',()=>{
    const operation={organization_id:uid(1),branch_id:uid(2),pos_id:uid(3),device_id:uid(4),
      environment:env,profile,operation_id:uid(5),expected_revision:7,guard_id:uid(6),guard_generation:2};
    const begin=(proof,held=false)=>{
      assert(!held);
      if(proof.kind==='first_enrollment')assert.equal(proof.shift_count,0);
      else{
        assert.equal(proof.kind,'confirmed_close');
        assert.equal(proof.last_shift_revision,17);
        assert(proof.close_evidence_ref);
      }
      return {...operation,held:true,status:'pending',resulting_revision:7};
    };
    const close={kind:'confirmed_close',last_shift_revision:17,close_evidence_ref:uid(77)};
    const held=begin(close);
    for(const kind of ['opening','open','counting','closing','reopening','uncertain','no_open_shift'])
      fail(()=>begin({kind}));
    assert(begin({kind:'first_enrollment',shift_count:0}).held);
    fail(()=>begin({kind:'first_enrollment',shift_count:1}));
    fail(()=>begin({...close,last_shift_revision:16}));
    fail(()=>begin({...close,close_evidence_ref:null}));
    fail(()=>begin(close,held.held));
    const commit=(current,decision)=>{
      assert.equal(current.status,'pending');
      assert(current.held);
      return {...current,status:decision,resulting_revision:current.expected_revision+(decision==='confirmed'?1:0)};
    };
    const recover=(current,outcome)=>{
      assert(current.held&&outcome&&['confirmed','cancelled'].includes(outcome.status));
      for(const key of Object.keys(operation))assert.equal(outcome[key],current[key]);
      assert.equal(outcome.resulting_revision,current.expected_revision+(outcome.status==='confirmed'?1:0));
      return {...outcome,held:false};
    };
    const confirmed=restart(commit(held,'confirmed')),cancelled=restart(commit(held,'cancelled'));
    for(const answer of [null,held,...substitutions(confirmed,[...Object.keys(operation),'resulting_revision'])])
      fail(()=>recover(held,answer));
    fail(()=>commit(cancelled,'confirmed'));
    const released=recover(held,confirmed);
    assert.deepEqual([released.resulting_revision,released.held,recover(held,cancelled).resulting_revision],[8,false,7]);
    assert(held.held);
    assert.deepEqual(trace('closed_revision').steps,['protect','choose','lose_reply','restart','resolve_same_id','release']);
  });

  test(env+' purpose-bound exchanges verify the exact contract bodies and durable owner facts',()=>{
    const reference=invoice(matrix[1],env,'direct',{eligibility:'homologated'});
    const {intention}=reference,{snapshot}=intention,f=snapshot.fiscal_context;
    const {capture_id,organization_id,operation_id,captured_at,pricing_bundle_version,lines,conditions,document}=reference.catalogCapture;
    assert.equal(f.classifications[0].attestation.capture_sha256,
      digest({capture_id,organization_id,operation_id,captured_at,pricing_bundle_version,lines,conditions,document}));
    let serial=1;
    const spent=new Set();
    for(const source of ['Identity','Issuer','Recipient','Classification','Fiscal']){
      for(const stage of ['pre_commit','post_commit','reserve','mark']){
        const caller=stage.endsWith('commit')?'sales-pos':'fiscal-arca';
        const purpose='verifyCae'+source+'_'+stage;
        const credential=profiles.find(c=>c.environment===env&&c.purpose===purpose);
        if(source==='Fiscal'&&caller==='fiscal-arca'){assert.equal(credential,undefined);continue;}
        assert.equal(credential.caller,caller);
        const exchange=ownerExchange(intention,source,stage,serial++);
        const message=restart({...exchange,credential});
        const {request,response,challenge}=exchange;
        const verify=({request:sent,response:received,credential:token})=>{
          const {binding,expected}=sent,{decision,facts}=received;
          assert(!spent.has(decision.challenge));
          assert.equal(decision.challenge,challenge);
          assert.deepEqual(token,credential);
          assert.deepEqual(binding,request.binding);
          assert.deepEqual(expected,request.expected);
          assert.deepEqual(facts,expected);
          assert.equal(binding.verified_facts_sha256,digest(facts));
          assert.equal(decision.verified_facts_sha256,binding.verified_facts_sha256);
          assert.equal(decision.request_sha256,digest(sent));
          assert.equal(binding.stage,stage);
          assert.equal(binding.identity_commit_ref,stage==='pre_commit'?null:snapshot.identity_commit_ref);
          for(const name of ['environment','profile','owner_ref','source_revision','source_generation'])
            assert.equal(decision[name],binding[name]);
          assert(decision.authorized&&!decision.withdrawn&&decision.valid_for_ms>0&&decision.valid_for_ms<=2000);
          assert(decision.valid_from<=decision.checked_at&&decision.checked_at<decision.valid_until);
          assert.deepEqual(decision,response.decision);
          spent.add(challenge);
        };
        for(const binding of substitutions(request.binding,Object.keys(request.binding))){
          const altered={...request,binding};
          fail(()=>verify({...message,request:altered,response:{...response,
            decision:{...response.decision,request_sha256:digest(altered)}}}));
        }
        for(const token of substitutions(credential,['purpose','audience','caller','clientId','environment']))
          fail(()=>verify({...message,credential:token}));
        for(const decision of substitutions(response.decision,Object.keys(response.decision)))
          fail(()=>verify({...message,response:{...response,decision}}));
        for(const facts of substitutions(response.facts,Object.keys(response.facts))){
          const binding={...request.binding,verified_facts_sha256:digest(facts)},sent={binding,expected:facts};
          const received={facts,decision:{...response.decision,verified_facts_sha256:digest(facts),request_sha256:digest(sent)}};
          fail(()=>verify({...message,request:sent,response:received}));
        }
        verify(message);fail(()=>verify(message));
      }
    }
    assert.equal(spent.size,18);
  });

  test(env+' Fiscal reproduces classification order from the intention without private capture inputs',()=>{
    const v=invoice(matrix[0],env),intent=restart(v.intention);
    const c=intent.snapshot.fiscal_context.classifications;
    const second={...restart(c[0]),line_id:uid(3998),presentation_id:uid(3999)};
    c.push(second);
    intent.snapshot.lines.push({...intent.snapshot.lines[0],line_id:second.line_id});
    const captured=restart(v.catalogCapture.lines);
    captured.push({...captured[0],line_id:second.line_id,presentation_id:second.presentation_id});
    const original=captured.map(({line_id,product_id,product_version,presentation_id,presentation_version,classification})=>
      ({line_id,product_id,product_version,presentation_id,presentation_version,classification}));
    const validate=value=>{
      const items=value.snapshot.fiscal_context.classifications;
      assert.deepEqual(value.snapshot.lines.map(l=>l.line_id),items.map(l=>l.line_id));
      const {request,response}=ownerExchange(value,'Classification','reserve',585);
      assert.equal(request.expected.ordered_lines_sha256,digest(original));
      assert.equal(response.facts.ordered_lines_sha256,digest(original));
      assert.equal(response.facts.capture_sha256,c[0].attestation.capture_sha256);
    };
    validate(intent);
    for(const edit of [x=>x.classifications.reverse(),x=>x.classifications[1].classification.version++,
      x=>x.classifications[0].presentation_id=uid(8999),x=>x.classifications[0].attestation.capture_sha256=digest('wrong')])
      fail(()=>validate(change(intent,x=>edit(x.snapshot.fiscal_context))));
    fail(()=>validate(change(intent,x=>{x.snapshot.lines.reverse();x.snapshot.fiscal_context.classifications.reverse();})));
  });

  test(env+' 051 requires positive exception evidence for RI and blocks uncertainty with no mutation',()=>{
    const v=invoice(matrix[20],env,'direct',{exception:true,eligibility:'homologated'}),d=v.event.payload.fiscal_context.document;
    const check=(withholding,cash,basis)=>{
      const document={...d,withholding,cash,withholding_basis:basis};
      const held={document:d,receipt:d.receipt,valid:!!basis,environment:env,method:'cash',total:'121.00',applied:'121.00'};
      eligible(document,held,env);
      return document;
    };
    for(const [condition,treatment,basis] of [['evidenced_exception','full',null],['undetermined','undetermined',d.withholding_basis],
      ['required','withholding_required',d.withholding_basis],['required','full',d.withholding_basis]])
      fail(()=>check(condition,treatment,basis));
    const permitted=check('evidenced_exception','full',d.withholding_basis);
    assert.deepEqual([permitted.document_type,permitted.variant],['051','subject_to_withholding']);
    const ordinary=invoice(matrix[0],env).record.request.reservation.series;
    const cbu=invoice(matrix[18],env).record.request.reservation.series;
    const own=v.record.request.reservation.series;
    assert.deepEqual(ordinary,cbu);
    assert.notDeepEqual(own,cbu);
    const next=new Map([[digest(ordinary),18],[digest(own),3]]);
    next.set(digest(cbu),next.get(digest(cbu))+1);
    assert.deepEqual([next.get(digest(ordinary)),next.get(digest(own))],[19,3]);
    assert.deepEqual(trace('incompatible').steps,['check_authority','evaluate_cash']);
  });

  test(env+' a lost acknowledgment never redirects the reserved number or permits resending',()=>{
    const v=invoice(matrix[21],env,'recovery');
    const {reservation,detail}=v.record.request;
    const marked=restart({reservation,detail,sends:1,blocked:true,status:'unknown',results:0});
    const query=restart(v.record.observation);
    const current=restart(query.lookup_credential);
    assert.notEqual(current.generation,marked.reservation.generation);
    const apply=(state,msg)=>{
      assert(state.blocked&&state.status==='unknown');
      assert.equal(msg.operation,'FECompConsultar');
      assert.deepEqual(msg.lookup_credential,current);
      assert.deepEqual(msg.query_context,{series:state.reservation.series,number:state.reservation.proposed_number});
      assert.equal(msg.request_id,state.reservation.request_id);
      assert.equal(msg.request_sha256,state.reservation.request_sha256);
      assert.equal(msg.result_get.CbteTipo,state.reservation.series.document_type);
      assert.equal(msg.result_get.PtoVta,state.reservation.series.fiscal_point);
      assert.equal(msg.result_get.Resultado,'A');
      assert.equal(msg.result_get.EmisionTipo,'CAE');
      assert(msg.result_get.CodAutorizacion&&msg.result_get.FchVto);
      for(const [key,value] of Object.entries(state.detail))assert.deepEqual(msg.result_get[key],value);
      return {...state,results:state.results+1,status:'authorized',blocked:false};
    };
    for(const edit of [x=>x.operation='FECompUltimoAutorizado',x=>x.query_context.number++,
      x=>x.query_context.series.environment=switchEnvironment(env),x=>x.query_context.series.fiscal_point++,
      x=>x.lookup_credential.generation--,x=>delete x.lookup_credential.continuity_ref,
      x=>x.request_sha256=digest('wrong'),x=>x.result_get.ImpTotal='120.99',x=>x.result_get.CbteTipo='001',
      x=>delete x.result_get.CodAutorizacion,x=>delete x.result_get.CondicionIVAReceptorId])
      fail(()=>apply(marked,change(query,edit)));
    assert.deepEqual([marked.status,marked.results,marked.blocked],['unknown',0,true]);
    const resolved=apply(marked,query);
    assert.deepEqual([resolved.sends,resolved.results,resolved.blocked],[1,1,false]);
    fail(()=>apply(resolved,query));
    assert.deepEqual(trace('marked').steps,['timeout','restart','same_lookup','authorization']);
    assert.deepEqual([policy.limits.technical_attempts,policy.limits.window_seconds,policy.limits.broker_max_receives],[5,900,5]);
  });
}

for(const environment of destinations)test(environment+' delivery is bound to the final bytes, origin, action and copy authority',()=>{
  const operations=read(files.d_policy).actions;
  for(const [name,policy] of Object.entries(operations)){
    for(const variant of name==='getFiscalOutputStatus'?[null]:['original','copy']){
      const sample=delivery(name,environment,variant);
      const grants=policy.permissions[environment],live={read:grants.read,copy:grants.copy,
        response_sha256:sample.decision.response_sha256,active:true,used:false};
      const retained=restart(sample);
      const disclose=(call,state)=>{
        const {delegation,signed,check,decision,release,released}=call;
        assert(state.active&&!state.used);
        assert.equal(state.read,signed.permission);
        assert.equal(signed.aud,'fiscal-arca.cae-v3.'+environment+'.delivery-api');
        assert.deepEqual(delegation,retained.delegation);
        assert.deepEqual(signed,retained.signed);
        assert.deepEqual(check,retained.check);
        assert.deepEqual(decision,retained.decision);
        assert.deepEqual(released,retained.released);
        assert.deepEqual(decision.claims,signed);
        assert.equal(signed.request_hash,digest(delegation.request));
        if(call.body)assert.equal(delegation.request.body.body_sha256,digest(call.body));
        if(variant==='copy')assert(released.copy_authorized&&signed.copy_authorized&&state.copy===grants.copy);
        assert.deepEqual(release,{...delegation,delegation_id:signed.jti,fiscal_decision_id:decision.decision_id,
          response_sha256:state.response_sha256});
        assert.equal(released.response_sha256,decision.response_sha256);
        assert.equal(released.fiscal_decision_id,decision.decision_id);
        return {...state,used:true};
      };
      for(const delta of [{active:false},{read:null},{response_sha256:null},{response_sha256:digest('substitute')}])
        fail(()=>disclose(sample,{...live,...delta}));
      if(variant==='copy')fail(()=>disclose(sample,{...live,copy:null}));
      for(const edit of [x=>x.delegation.request.variant='other',x=>x.release.request.path='other',
        x=>x.release.fiscal_decision_id=uid(770),x=>x.release.response_sha256=digest('changed'),
        x=>x.signed.environment=switchEnvironment(environment),x=>x.check.invocation_id=uid(771),
        x=>x.decision.response_sha256=null,x=>x.released.import_status={}])
        fail(()=>disclose(change(sample,edit),live));
      fail(()=>disclose(sample,disclose(sample,live)));
    }
  }
});

test('each private success binds the same invocation, never a historical outer bearer',()=>{
  const follow=(body,file)=>{
    if(!body.$ref)return body;
    const [path,pointer]=body.$ref.split('#');
    const next=path?new URL(path,'https://contracts.example/'+file).pathname.slice(1):file;
    const item=pointer.split('/').slice(1).reduce((v,k)=>v[k.replaceAll('~1','/').replaceAll('~0','~')],read(next));
    return follow(item,next);
  };
  let responses=0;
  for(const file of surfaces.filter(p=>p!==files.d_auth&&p.includes('/private/'))){
    const doc=read(file);
    for(const op of operations(doc)){
      const choices=op['x-workload-profiles'];
      assert(!/gateway-bff\.sales workload|existing sales-pos\.sales-authority|audience identity-tenancy\.sales-authority/u.test(op.description));
      const check=(input,status,token)=>{
        const request=input.parameters.map(p=>follow(p,file)).filter(p=>p.name==='X-OC-Challenge');
        assert.equal(request.length,1);
        assert(request[0].required);
        const h=follow(input.responses[status],file).headers?.['X-OC-Challenge'];
        assert(h?.required);
        assert.deepEqual(h.schema,request[0].schema);
        assert(choices.some(c=>c.clientId===token.clientId&&c.audience===token.audience&&c.purpose===token.purpose&&
          token.operationId===op.operationId&&token.caller===c.caller&&token.environment===c.environment&&token.profile===c.profile));
      };
      for(const status of Object.keys(op.responses).filter(c=>c.startsWith('2'))){
        responses++;
        for(const token of choices){
          check(op,status,token);
          for(const clientId of ['sales-pos.sales-authority','gateway-bff.sales','gateway-bff.sales-entry'])
            fail(()=>check(op,status,{...token,clientId}));
        }
        fail(()=>check(change(op,x=>delete x.responses[status].headers['X-OC-Challenge']),status,choices[0]));
      }
    }
  }
  assert(responses>60);
});

for(const env of destinations){
  test(env+' initial accreditation and separate Tax recheck before the first upload',()=>{
    const initial=accreditation(env),upload=accreditation(env,false),retained=restart(initial.response.facts);
    const action=administration('accreditFiscalIssuer',env);
    assert.equal(action.signed.permission,'fiscal.'+env+'.configuration.manage');
    assert(actions.accreditFiscalIssuer.step_up);
    const route=profiles.find(c=>c.environment===env&&c.purpose==='attestFiscalIssuer');
    assert.equal(route.caller,'fiscal-arca');
    const verify=(call,source)=>{
      const {request,response,challenge}=call;
      assert.deepEqual(request,source.request);
      assert.equal(call.original.body.body_sha256,digest(call.command));
      assert.equal(request.request_sha256,digest(call.original));
      assert.equal(request.environment,env);
      assert.equal(response.challenge,challenge);
      assert.equal(response.challenge,source.challenge);
      assert.equal(response.verification_request_sha256,digest(request));
      for(const name of Object.keys(request).filter(k=>k!=='expected'))assert.equal(request[name],response[name]);
      assert(response.authorized&&!response.withdrawn&&response.valid_for_ms>0);
      if(request.action==='accreditFiscalIssuer')assert.equal(request.expected,null);
      else assert.deepEqual(request.expected,retained);
      assert.deepEqual(response.facts,retained);
      assert(!JSON.stringify(call).includes('fiscal_point'));
      assert(!JSON.stringify(call.released).includes('issuer_tax_id'));
    };
    for(const sample of [initial,upload]){
      verify(restart(sample),sample);
      for(const key of ['issuer_revision_id','issuer_profile_id','issuer_tax_id','representation_ref','establishment_ref',
        'source_generation','accreditation_ref','holder_ref'])
        fail(()=>verify(change(sample,x=>x.response.facts[key]=uid(956)),sample));
      for(const key of ['organization_id','branch_id','pos_id','environment','profile','invocation_id','operation_id','authority_decision_id'])
        fail(()=>verify(change(sample,x=>x.response[key]='other'),sample));
      fail(()=>verify(change(sample,x=>x.response.withdrawn=true),sample));
    }
    fail(()=>verify({...upload,response:initial.response},upload));
    fail(()=>verify(change(upload,x=>x.request.expected=null),upload));
  });

  test(env+' authorized pending and history recovery retain the original selectors across restart and POS changes',()=>{
    const saved=restart(recovery(env)),op=saved.pending;
    assert.equal(op.sale,null);
    assert.equal(op.origin.environment,env);
    const routes=[read(files.s_internal),read(files.s_history)];
    for(const frame of saved.requests){
      const name=frame.request.operation_id,history=name.includes('History');
      for(const route of routes){
        const entry=operations(route).find(x=>x.operationId===name);
        assert(entry.parameters.some(p=>p.name==='origin_environment'&&p.required&&p.in==='query'));
        assert.equal(entry.parameters.some(p=>p.name==='origin_revision'&&p.required&&p.in==='query'),!history);
      }
      const authorize=(request,origin,session,currentPos)=>{
        assert.notEqual(origin.environment,currentPos);
        const selected=request.query.origin_environment;
        const profile=profiles.find(c=>c.operationId===name&&c.environment===selected);
        assert(profile&&profile.profile===origin.profile);
        assert.equal(selected,origin.environment);
        assert.equal(digest(request),digest(frame.request));
        if(history)assert.equal(session,saved.session.read_session_id);
        else assert.equal(request.query.origin_revision,String(origin.environment_revision));
        return profile.environment;
      };
      const origin=history?saved.session.origin:op.origin,id=saved.session.read_session_id;
      assert.equal(authorize(restart(frame.request),origin,id,switchEnvironment(env)),env);
      for(const query of [{},{...frame.request.query,origin_environment:switchEnvironment(env)},
        {...frame.request.query,origin_revision:'9'}])
        fail(()=>authorize({...frame.request,query},origin,id,switchEnvironment(env)));
      if(history)fail(()=>authorize(frame.request,origin,uid(198),switchEnvironment(env)));
    }
    assert.deepEqual(saved.page.origin,saved.session.origin);
    assert.deepEqual(saved.session.request.origin,saved.session.origin);
    assert.equal(JSON.parse(saved.page.items[0].original_json).payload.fiscal_context.environment,env);
    const old=read('sales/http/shared/v7/sales-recovery-v7.schema.json').$defs;
    assert.deepEqual(old.HistoryItem.properties.event_type.enum,[2,3,4,5].map(n=>'sales.sale.completed.v'+n));
    assert.deepEqual(read(files.s_read).$defs.HistoryItem.properties.event_type,{const:'sales.sale.completed.v6'});
  });

  test(env+' positive eligibility recalculates the row, sources, commitment and retained representation',()=>{
    for(const row of matrix.filter(row=>row.cash==='full'||row.variant==='subject_to_withholding')){
      for(const eligibility of env==='production'?['homologated']:['candidate','homologated']){
        const exception=row.recipient==='RI'&&row.variant==='subject_to_withholding';
        const v=invoice(row,env,'direct',{eligibility,exception});
        const {snapshot,key}=v.intention,f=snapshot.fiscal_context;
        const {row_sha256,...document}=f.document;
        const held={document:f.document,environment:env,valid:true,receipt:f.document.receipt,
          applied:row.total,total:row.total,method:'cash'};
        eligible(f.document,held,env);
        assert.equal(row_sha256,digest({issuer_evidence:f.issuer.professional_evidence,
          issuer_revision_id:f.issuer.capture.result.revision_id,recipient_evidence:f.recipient.accreditation,document}));
        const sources=['issuer','recipient','commercial','establishment','establishment_evidence','document',
          'classifications','anchors','pos_grant_ref','assignment_proof'];
        assert.equal(snapshot.sources_sha256,digest(Object.fromEntries(sources.map(k=>[k,f[k]]))));
        assert.equal(key.snapshot_sha256,digest(snapshot));
        assert.equal(v.manifest.original_sha256,digest(v.original));
        assert.equal(v.step.binding.intent_sha256,digest(v.intention));
        assert.equal(v.transition.result_sha256,digest(v.result));
        assert.equal(v.notice.payload.result_sha256,digest(v.result));
        if(eligibility==='homologated'){
          const other=invoice(row===matrix[0]?matrix[1]:matrix[0],env,'direct',{eligibility});
          const changed={...f.document,receipt:other.intention.snapshot.fiscal_context.document.receipt};
          fail(()=>eligible(changed,{...held,document:changed},env));
        }
      }
    }
  });
}
