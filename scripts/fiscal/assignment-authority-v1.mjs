import assert from 'node:assert/strict';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {operationPointers,resolveSelection} from '../../tools/architecture/graph.mjs';
import {change,digest,resolver,uid} from './cae-vectors-v1.mjs';
import {administration} from './electronic-vectors-v1.mjs';

export const base='aceae174a9623c4ed92b6360e8eee6374d717063';
export const registry='registry/contracts.json';
export const schema='identity/http/shared/v4/cae-authority-v4.schema.json';
export const api='identity/http/private/v4/cae-authority-v4.yaml';
export const route='/internal/identity/fiscal-decisions';
export const priorSchema='identity/http/shared/v3/cae-authority-v3.schema.json';
export const priorApi='identity/http/private/v3/cae-authority-v3.yaml';
export const auth='identity/http/private/v18/identity-internal-auth-v18.yaml';
export const operations='fiscal/http/shared/v3/fiscal-operations-v3.schema.json';
export const policy='fiscal/http/shared/v3/cae-policy-v3.json';
export const types='tools/architecture/assignment-authority-types.json';
export const prepare='scripts/fiscal/assignment-authority-check-v1.mjs';
export const native='scripts/fiscal/validate-assignment-authority-v1.sh';

export function intentions(read){
  return [[schema,'identity.cae-authority.schema.v4','v4'],[api,'identity.cae-authority.v4','4.0.0']]
    .map(([path,id,version])=>({id,domain:'identity',owner:'identity-tenancy',materializeIn:'F2-04UF',
      status:'planned',path,version,operations:[...operationPointers(JSON.parse(read(path))).keys()],
      constraint:'Private v4 check only. Retain delegation and release v3 and workload v18. Joint admission and full CI before use.'}));
}
export function sourceMetadata(prior,read){
  const previous=JSON.parse(prior(registry));
  const planned=[...previous.planned,...intentions(read)];
  const source={...previous,planned};
  return new Map([[registry,source],['identity/index.json',domainIndex(source,'identity')]]);
}

// Include the v3 command and response policy, v18 workloads and the local
// Licensing projection contract. Build one union for both roots.
export const dependencies=[priorApi,auth,policy,'fiscal/http/shared/v1/fiscal-errors-v1.json',
  'fiscal/http/private/v3/fiscal-delegated-v3.yaml','licensing/http/private/v2/licensing-pos-check-v2.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'fiscal/fixtures/electronic-invoicing/v1/cases.json','fiscal/fixtures/homologation/v1/cases.json',
  'fiscal/fixtures/cae/v1/cases.json','business-partners/fixtures/parties/v1/cases.json',
  'fiscal/fixtures/fiscal-delivery/v1/cases.json','identity/http/private/v16/identity-internal-auth-v16.yaml',
  'identity/http/private/v17/identity-internal-auth-v17.yaml','fiscal/http/shared/v1/cae-policy-v1.json',
  'fiscal/http/shared/v2/cae-policy-v2.json'];
export function semanticPaths(read){
  const descriptors=JSON.parse(read(registry));
  const paths=new Set([types,prepare,native,'scripts/fiscal/assignment-authority-v1.mjs',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs',
    'scripts/sales/resolved-vectors-v1.mjs','package.json','pnpm-lock.yaml',...['cae','delivery','homologation','electronic'].flatMap(name=>
      ['source','vectors'].map(kind=>'scripts/fiscal/'+name+'-'+kind+'-v1.mjs'))]);
  for(const path of dependencies){
    const row=descriptors.contracts.find(r=>r.path===path);
    assert.equal(row?.status,'active',path);
    const selection=resolveSelection(read,row,{version:row.version,operations:[],pointers:['']},descriptors);
    for(const file of selection.files)paths.add(file.path);
  }
  return [...paths];
}

// Syntactic vectors only. No private material or signed credentials.
export function exchange(environment,action,replace,final){
  const initial=replace?'replace':'create';
  const {check,decision,release}=administration(action,environment,initial);
  const {claims}=decision;
  const changing=action==='revokeFiscalCertificate'||action==='activateFiscalCandidate'&&replace;
  const assignments=changing?[0,1].map(i=>({
    branch_id:i?uid(52):check.scope.branch_id,pos_id:i?uid(53):check.scope.pos_id,
    certificate_id:action==='revokeFiscalCertificate'?uid(431):uid(57),generation:3,assignment_id:uid(61+i),assignment_revision:7+i,
    device_id:i?uid(55):claims.device_id,device_generation:4+i,fiscal_point:13+i,
  })):[];
  const affected_set_sha256=digest(assignments);
  const common={version:4,challenge:uid(final?78:77),affected_set_sha256};
  const body=action==='activateFiscalCandidate'?{
    environment,profile:claims.profile,action:initial,confirmed:true,reason:'Synthetic',
    operation_id:uid(81),upload_id:check.initiator.upload_id,attempt_id:check.initiator.attempt_id,
    expected_version:2,certificate_id:uid(82),generation:4,option_id:uid(83),listing_id:uid(84),
    listing_revision:1,expected_assignment_revision:replace?7:0,device_id:claims.device_id,
    device_generation:4,affected_set_sha256,
  }:null;
  if(body){
    check.request.body.body_sha256=digest(body);
    claims.request_hash=digest(check.request);
    release.request=structuredClone(check.request);
    check.initiator.expected_version=decision.initiator.expected_version=replace?3:0;
    check.initiator.generation=decision.initiator.generation=4;
    check.initiator.attempt_revision=decision.initiator.attempt_revision=2;
  }
  if(!final){
    check.response_sha256=decision.response_sha256=null;
    check.preparation=null;
    decision.decision_id=uid(88);
  }
  claims.iat=Date.parse('2026-12-16T16:05:00.000Z')/1000;
  claims.exp=claims.iat+20;
  decision.checked_at='2026-12-16T16:05:01.000Z';
  const request={...common,authorization:check,assignments};
  const response={...common,authorization:decision,origin_device_generation:4,request_sha256:digest(request)};
  return {request,response,release:final?release:null,body};
}

export function suites(){
  const expand=resolver();
  const calls=['homologation','production'].flatMap(env=>[
    ['activateFiscalCandidate',true],['activateFiscalCandidate',false],['revokeFiscalCertificate',false],
    ['assignFiscalPoint',false],['chooseFiscalEnvironment',false],['prepareFiscalCertificateUpload',true]
  ].flatMap(([action,replace])=>[false,true].map(final=>exchange(env,action,replace,final))));
  function suite(file,key,valid,invalid){
    const tests=[...valid,...invalid].map((data,i)=>({description:key+' '+i,data,valid:i<valid.length}));
    return {tests,schema:expand(file,'/$defs/'+key)};
  }
  function build(key,property,edits){
    const valid=calls.map(c=>c[property]),sample=valid[0];
    const invalid=[sample.authorization,...Object.keys(sample).map(k=>change(sample,x=>delete x[k])),
      ...[x=>x.version=3,x=>x.challenge='invalid',x=>x.affected_set_sha256='invalid',
        x=>x.unknown=true,x=>x.authorization.version=4,...edits].map(edit=>change(sample,edit))];
    return suite(schema,key,valid,invalid);
  }
  return {
    CheckedRequest:build('CheckedRequest','request',[x=>x.assignments.push(x.assignments[0]),
      x=>x.authorization.initiator=null,x=>x.assignments[1].device_generation=0,
      x=>x.assignments[1].assignment_revision=0,x=>x.assignments[1].organization_id=uid(90),
      ...Object.keys(calls[0].request.assignments[0]).map(k=>x=>delete x.assignments[1][k])]),
    CheckedDecision:build('CheckedDecision','response',[x=>x.authorization.valid_for_ms=2001,
      x=>x.origin_device_generation=0,x=>x.request_sha256='invalid',x=>x.assignments=[],
      x=>x.authorization.claims.environment='production',x=>x.authorization.claims.initiating_permission=null]),
    LegacyRequest:suite(priorSchema,'AuthorizationRequest',calls.map(c=>c.request.authorization),calls.map(c=>c.request)),
    LegacyDecision:suite(priorSchema,'Authorization',calls.map(c=>c.response.authorization),calls.map(c=>c.response)),
  };
}
