import {beforeTaxProfile} from '../../tools/architecture/tax-profile-history.mjs';
import {beforeTaxConsumers} from '../../tools/architecture/tax-profile-consumers.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection} from '../../tools/architecture/graph.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';

export const sourceCommit='0af257debf04eea53bd558c3ecb96e3de91e9776';
export const initialPaths=[
  "registry/contracts.json",
  "identity/index.json",
  "licensing/index.json",
  ".github/workflows/ci.yml",
  "scripts/licensing/pos-management-admission-v1.mjs",
  "test/licensing/pos-management-admission-v1.test.mjs",
  "tools/architecture/pos-management-history.mjs",
  "tools/architecture/validation-history.mjs",
  "tools/architecture/validation-tooling.json",
  "test/sales/checkout-context-v1.test.mjs",
  "test/identity/catalog-sale-offer-delegation-v1.test.mjs"
];
const specifications=[
  [
    "identity.pos-management.http-public.v1",
    "identity/http/public/v1/identity-pos-management-v1.yaml",
    "http-public",
    [
      "listPosManagement",
      "getPosManagementResult",
      "createLogicalPos",
      "reservePos",
      "activatePos",
      "releasePosReservation",
      "revokePos",
      "transferPos"
    ]
  ],
  [
    "identity.pos-management.http-private.v1",
    "identity/http/private/v1/identity-pos-management-v1.yaml",
    "http-private",
    [
      "listPosManagement",
      "getPosManagementResult",
      "createLogicalPos",
      "reservePos",
      "activatePos",
      "releasePosReservation",
      "revokePos",
      "transferPos"
    ]
  ],
  [
    "identity.pos-management.types.v1",
    "identity/http/shared/v1/identity-pos-management-v1.schema.json",
    "schema",
    []
  ],
  [
    "identity.internal-auth.v10",
    "identity/http/private/v10/identity-internal-auth-v10.yaml",
    "http-private",
    [
      "issueInternalServiceToken",
      "getInternalIdentityJwks"
    ]
  ],
  [
    "licensing.pos-management.http-private.v1",
    "licensing/http/private/v1/licensing-pos-management-v1.yaml",
    "http-private",
    [
      "managePosAssignment"
    ]
  ],
  [
    "licensing.pos-management.types.v1",
    "licensing/http/shared/v1/licensing-pos-management-v1.schema.json",
    "schema",
    []
  ],
  [
    "licensing.pos-management.policy.v1",
    "licensing/http/shared/v1/licensing-pos-management-policy-v1.json",
    "policy",
    []
  ],
  [
    "licensing.pos-management.fixtures.v1",
    "licensing/fixtures/pos-management/v1/cases.json",
    "validation",
    []
  ]
];
const root=fileURLToPath(new URL('../../',import.meta.url));
const registryPath='registry/contracts.json';
const reader=createGitReader();
const full=s=>typeof s==='string' && /^[0-9a-f]{40}$/.test(s);
const encode=j=>Buffer.from(JSON.stringify(j,null,2)+'\n');
const ids=specifications.map(([id])=>id);
const domains=['identity','licensing'];
export function expectedMetadata(read){
  const before=JSON.parse(read(registryPath));
  const plans=before.planned.filter(r=>r.materializeIn==='F1-OPT-15L'||ids.includes(r.id));
  assert.deepEqual(plans.map(r=>[r.id,r.path,r.operations]),specifications.map(([id,path,,ops])=>[id,path,ops]),'MANAGEMENT_PLANS');
  const additions=plans.map(({id,domain,owner,version,path,operations},i)=>({
    id,domain,surface:specifications[i][2],owner,status:'active',capability:'licensing.pos-management',
    purpose:'Explicit authorized holder actions on a single POS, with verified handover.',
    reasonForChange:'Keep administration and inter-service checks off the sale path.',
    retirement:'Drain live requests and preserve grants, barriers and recovery. Never fall back to another operation.',
    version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,
    uriMappings:id==='identity.internal-auth.v10'?before.contracts.find(r=>r.id==='identity.internal-auth.v9').uriMappings:[],
  }));
  const registry={...before,contracts:[...before.contracts,...additions],planned:before.planned.filter(r=>!ids.includes(r.id))};
  return new Map([[registryPath,encode(registry)],...domains.map(d=>[d+'/index.json',encode(domainIndex(registry,d))])]);
}

export function verifyAdmission({directory=root,finalRevision=null,readCurrent}={}){
  assert(finalRevision===null||full(finalRevision),'MANAGEMENT_REVISION');
  assert(finalRevision===null||!readCurrent,'JOINT_MIXED_READERS');
  const source=reader(directory,sourceCommit);
  const metadata=expectedMetadata(source);
  if(finalRevision!==null){
    const git=(...args)=>execFileSync('git',['-C',directory,'--no-replace-objects',...args],{encoding:'utf8',windowsHide:true}).trim();
    const [initial]=git('rev-list','--first-parent','--ancestry-path','--reverse',sourceCommit+'..'+finalRevision).split(/\r?\n/);
    assert(full(initial)&&git('rev-list','--parents','-n','1',initial)===initial+' '+sourceCommit,'MANAGEMENT_INITIAL_LINEAGE');
    const paths=git('diff','--no-renames','--name-only','-z',sourceCommit,initial).split('\0').filter(Boolean);
    assert.deepEqual(paths.sort(),[...initialPaths].sort(),'MANAGEMENT_INITIAL_PATHS');
    if(initial!==finalRevision){
      const read=reader(directory,initial);
      for(const [path,bytes] of metadata)assert(read(path).equals(bytes),'MANAGEMENT_INITIAL_METADATA:'+path);
    }
  }
  const registry=JSON.parse(metadata.get(registryPath));
  const inputs=new Set(['scripts/licensing/prepare-pos-management-v1.mjs','scripts/licensing/validate-pos-management-v1.sh','scripts/catalog/security-v1-common.mjs','common/errors/v10/error-catalog-v10.json']);
  for(const path of [
  "identity/http/private/v9/identity-internal-auth-v9.yaml",
  "licensing/commands/v1/licensing.pos-assignment.v1.schema.json",
  "licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json",
  "licensing/http/private/v2/licensing-pos-check-v2.yaml",
  "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
  "identity/http/shared/v1/identity-cash-workloads-policy-v1.json",
  "identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json",
  "identity/http/private/v4/identity-sales-entry-authority-v4.yaml",
  "identity/http/private/v5/identity-sales-continuation-authority-v5.yaml",
  "identity/http/shared/v1/identity-branch-time-zone-policy-v1.json",
  "finance/http/shared/v1/finance-cash-preparation-policy-v1.json",
  "finance/http/private/v1/finance-cash-resumption-v1.yaml",
  "finance/http/public/v1/finance-cash-resumption-v1.yaml",
  "identity/http/public/v1/identity-operational-options-v1.yaml",
  "identity/http/private/v1/identity-operational-options-v1.yaml"
]){
    const descriptor=registry.contracts.find(r=>r.path===path);
    assert(descriptor,'MANAGEMENT_AUTHORITY:'+path);
    const closure=resolveSelection(source,descriptor,{version:descriptor.version,operations:[],pointers:['']},registry);
    for(const f of closure.files)inputs.add(f.path);
  }
  const local=path=>{
    const bytes=readFileSync(resolve(directory,path));
    return process.platform==='win32'?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
  };
  return verifyJointDelivery({root:directory,sourceCommit,finalRevision,admittedIds:ids,semanticPaths:[...inputs],
    registrySha256:sha256(metadata.get(registryPath)),readCurrent:finalRevision===null?readCurrent??local:undefined,
    projectConsumer:beforeTaxConsumers,
    projectMetadata(path,bytes){
      // Joint delivery checks every index, including domains changed only by a later admission.
      bytes=beforeTaxProfile(path,bytes);
      if(metadata.has(path))assert(bytes.equals(metadata.get(path)),'MANAGEMENT_METADATA:'+path);
      return bytes;
    }});
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length===0||(args.length===2&&args[0]==='--revision'&&full(args[1])));
  console.log(JSON.stringify(verifyAdmission({finalRevision:args[1]??null})));
}
