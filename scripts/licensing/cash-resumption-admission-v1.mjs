import {beforeManagement} from '../../tools/architecture/pos-management-history.mjs';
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

export const sourceCommit='4121a86aa0c56de4443073315acaef2aa20ac2f0';
export const initialPaths=[
  "registry/contracts.json",
  "finance/index.json",
  "identity/index.json",
  "licensing/index.json",
  ".github/workflows/ci.yml",
  "scripts/licensing/cash-resumption-admission-v1.mjs",
  "test/licensing/cash-resumption-admission-v1.test.mjs",
  "tools/architecture/cash-resumption-history.mjs",
  "tools/architecture/validation-history.mjs",
  "tools/architecture/validation-tooling.json",
  "test/sales/checkout-context-v1.test.mjs",
  "test/identity/catalog-sale-offer-delegation-v1.test.mjs"
];
const specifications=[
  [
    "finance.cash-resumption.http-public.v1",
    "finance/http/public/v1/finance-cash-resumption-v1.yaml",
    "http-public",
    [
      "resumeCashShift"
    ]
  ],
  [
    "finance.cash-resumption.http-private.v1",
    "finance/http/private/v1/finance-cash-resumption-v1.yaml",
    "http-private",
    [
      "resumeCashShift"
    ]
  ],
  [
    "finance.cash-resumption.types.v1",
    "finance/http/shared/v1/finance-cash-resumption-v1.schema.json",
    "schema",
    []
  ],
  [
    "identity.cash-resumption-authority.http-private.v1",
    "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
    "http-private",
    [
      "createFinanceCashResumptionDelegation",
      "checkFinanceCashResumptionAuthorization",
      "confirmFinanceCashResumption"
    ]
  ],
  [
    "identity.cash-resumption-authority.types.v1",
    "identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json",
    "schema",
    []
  ],
  [
    "identity.pos-check.claims.v2",
    "identity/http/shared/v2/identity-pos-check-v2.schema.json",
    "schema",
    []
  ],
  [
    "licensing.pos-check.v2",
    "licensing/http/private/v2/licensing-pos-check-v2.yaml",
    "http-private",
    [
      "checkPosAssignment"
    ]
  ],
  [
    "licensing.cash-resumption.fixtures.v1",
    "licensing/fixtures/cash-resumption/v1/cases.json",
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
const domains=['finance','identity','licensing'];
const maps=[
  'finance/http/shared/v1/finance-open-shift-v1.schema.json',
  'common/http/shared/v3/problem-details-v3.schema.json',
  'identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json',
  'finance/http/shared/v1/finance-cash-resumption-v1.schema.json',
];

export function expectedMetadata(read){
  const before=JSON.parse(read(registryPath));
  const plans=before.planned.filter(r=>r.materializeIn==='F1-OPT-15J'||ids.includes(r.id));
  assert.deepEqual(plans.map(r=>[r.id,r.path,r.operations]),specifications.map(([id,path,,ops])=>[id,path,ops]),'RESUME_PLANS');
  const additions=plans.map(({id,domain,owner,version,path,operations},i)=>({
    id,domain,surface:specifications[i][2],owner,status:'active',capability:'finance.cash-resumption',
    purpose:'Explicit resumption with finance.cash.open and current ownership of an open shift.',
    reasonForChange:'Keep reads separate and use signed entitlement locally during sales.',
    retirement:'Drain live requests and preserve grants, barriers and recovery. Never fall back to another operation.',
    version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,
    uriMappings:([[1],[0,1],[],[2,3],[2,3],[],[],[]][i]).map(n=>({uri:JSON.parse(read(maps[n])).$id,path:maps[n]})),
  }));
  const registry={...before,contracts:[...before.contracts,...additions],planned:before.planned.filter(r=>!ids.includes(r.id))};
  return new Map([[registryPath,encode(registry)],...domains.map(d=>[d+'/index.json',encode(domainIndex(registry,d))])]);
}

export function verifyAdmission({directory=root,finalRevision=null,readCurrent}={}){
  assert(finalRevision===null||full(finalRevision),'RESUME_REVISION');
  assert(finalRevision===null||!readCurrent,'JOINT_MIXED_READERS');
  const source=reader(directory,sourceCommit);
  const metadata=expectedMetadata(source);
  if(finalRevision!==null){
    const git=(...args)=>execFileSync('git',['-C',directory,'--no-replace-objects',...args],{encoding:'utf8',windowsHide:true}).trim();
    const [initial]=git('rev-list','--first-parent','--ancestry-path','--reverse',sourceCommit+'..'+finalRevision).split(/\r?\n/);
    assert(full(initial)&&git('rev-list','--parents','-n','1',initial)===initial+' '+sourceCommit,'RESUME_INITIAL_LINEAGE');
    const paths=git('diff','--no-renames','--name-only','-z',sourceCommit,initial).split('\0').filter(Boolean);
    assert.deepEqual(paths.sort(),[...initialPaths].sort(),'RESUME_INITIAL_PATHS');
    if(initial!==finalRevision){
      const read=reader(directory,initial);
      for(const [path,bytes] of metadata)assert(read(path).equals(bytes),'RESUME_INITIAL_METADATA:'+path);
    }
  }
  const registry=JSON.parse(metadata.get(registryPath));
  const inputs=new Set(['scripts/licensing/prepare-cash-resumption-v1.mjs','scripts/licensing/validate-cash-resumption-v1.sh',
    'scripts/finance/schema-v1.mjs','scripts/catalog/security-v1-common.mjs','common/errors/v10/error-catalog-v10.json']);
  for(const path of [
    'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    'licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json',
    'identity/http/private/v9/identity-internal-auth-v9.yaml',
    'identity/http/shared/v1/identity-cash-workloads-policy-v1.json',
    'identity/http/shared/v1/identity-finance-authority-policy-v1.json',
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
    'finance/http/shared/v1/finance-cash-preparation-policy-v1.json',
    'licensing/http/private/v1/licensing-pos-check-v1.yaml',
  ]){
    const descriptor=registry.contracts.find(r=>r.path===path);
    assert(descriptor,'RESUME_AUTHORITY:'+path);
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
      bytes=beforeManagement(path,bytes);
      if(metadata.has(path))assert(bytes.equals(metadata.get(path)),'RESUME_METADATA:'+path);
      return bytes;
    }});
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  assert(args.length===0||(args.length===2&&args[0]==='--revision'&&full(args[1])));
  console.log(JSON.stringify(verifyAdmission({finalRevision:args[1]??null})));
}
