import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {admittedReadmeSha256,beforeTaxAuthorityV2} from '../../tools/architecture/tax-profile-history.mjs';
import {beforeTaxConsumers} from '../../tools/architecture/tax-profile-consumers.mjs';
import {files,envelope} from './profile-v1.mjs';

export const sourceCommit = 'ece81ab5cd1aba12e87a91adf5e806d24bbed4d8';
const root = fileURLToPath(new URL('../../',import.meta.url));
const gitReader = createGitReader();
const registryPath = 'registry/contracts.json';
const readme = 'tax-compliance/README.md';
const domains = ['tax-compliance','identity','common'];
const full = value=>typeof value==='string' && /^[0-9a-f]{40}$/.test(value);
const encode = value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const git = (...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trim();
const paths = output=>output.split('\0').filter(Boolean);

// Selection is closed. Versions, owners and operation order come from the immutable A.
const specifications = [
  ['tax-compliance.profile.http-public.v1',files.publicApi,'http-public','Configure and inspect the issuer through Gateway.'],
  ['tax-compliance.profile.http-private.v1',files.privateApi,'http-private','Enforce human authority and isolate the private issuer snapshot.'],
  ['tax-compliance.profile.schema.v1',files.types,'schema','Represent civil validity, evidence, recovery and restricted snapshots.'],
  ['tax-compliance.profile.policy.v1',files.policy,'policy','Bind authority, timeline, privacy and recovery rules.'],
  ['tax-compliance.profile.changed.v1',files.event,'events','Announce an immutable revision without disclosing the declaration.'],
  ['tax-compliance.profile.asyncapi.v1',files.asyncApi,'documentation','Describe internal notice delivery without enabling subscribers.'],
  ['identity.tax-profile.authority.v1',files.authority,'http-private','Delegate and confirm authority for one bound request.'],
  ['identity.tax-profile.authority.schema.v1',files.authorityTypes,'schema','Bind purpose, tenant, establishments, version and time.'],
  ['identity.internal-auth.v11',files.auth,'http-private','Preserve v10 and isolate four fresh workload profiles.'],
  ['common.error-catalog.v12',files.errors,'errors','Extend v11 with stable tax errors and retry behavior.'],
  ['common.error-catalog.schema.v12',files.errorSchema,'schema','Validate the additive v12 catalog.'],
  ['tax-compliance.profile.fixtures.v1',files.fixtures,'validation','Check synthetic profile and notice examples.'],
  ['identity.tax-profile.fixtures.v1',files.proofs,'validation','Check synthetic authorization and workload examples.'],
];
const ids = specifications.map(([id])=>id);
const initialPaths = [
  registryPath,...domains.map(domain=>domain+'/index.json'),readme,'.github/workflows/ci.yml',
  'scripts/tax-compliance/profile-admission-v1.mjs',
  'test/tax-compliance/profile-v1.test.mjs','test/tax-compliance/profile-admission-v1.test.mjs',
  'test/sales/checkout-context-v1.test.mjs',
  'tools/architecture/tax-profile-history.mjs','tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json',
];

export function expectedMetadata(source) {
  const before = JSON.parse(source(registryPath));
  const plans = before.planned.filter(row=>row.materializeIn==='F2-01B'||ids.includes(row.id));
  assert.deepEqual(plans.map(({id,path,status})=>[id,path,status]),
    specifications.map(([id,path])=>[id,path,'planned']),'TAX_INTENTIONS');
  const predecessor = before.contracts.find(row=>row.id==='identity.internal-auth.v10');
  const envelopeMapping = {uri:JSON.parse(source(envelope)).$id,path:envelope};
  const additions = plans.map(({id,domain,owner,version,path,operations},index)=>{
    const [,,surface,purpose] = specifications[index];
    const uriMappings = path===files.auth ? predecessor.uriMappings :
      [files.event,files.asyncApi].includes(path) ? [envelopeMapping] : [];
    return {
      id,domain,surface,owner,status:'active',capability:'tax-compliance.profile',purpose,
      reasonForChange:'F2-01B. Establish versioned issuer configuration without activating issuance or Sales.',
      retirement:'Drain incompatible callers before withdrawal. Preserve evidence, history and operation recovery.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings,
    };
  });
  const registry = {...before,contracts:[...before.contracts,...additions],
    planned:before.planned.filter(row=>!ids.includes(row.id))};
  return new Map([[registryPath,encode(registry)],
    ...domains.map(domain=>[domain+'/index.json',encode(domainIndex(registry,domain))])]);
}

export function checkInitial(parentIds,changed) {
  assert.deepEqual(parentIds,[sourceCommit],'TAX_INITIAL_LINEAGE');
  assert.deepEqual([...changed].sort(),[...initialPaths].sort(),'TAX_INITIAL_PATHS');
}

export function checkMetadata(metadata,path,bytes) {
  if(metadata.has(path))assert(bytes.equals(metadata.get(path)),'TAX_METADATA:'+path);
  return bytes;
}

// The domain map describes admission in B. Only its reviewed bytes may replace A's map.
export function checkReadme(read) {
  assert.equal(sha256(read(readme)),admittedReadmeSha256,'TAX_METADATA:'+readme);
}

function verifyLineage(finalRevision,metadata) {
  if(finalRevision===null) {
    // Candidate B is still uncommitted. Include staged and new files in the scope.
    const changed = paths(git('diff','--no-renames','--name-only','-z','HEAD','--'));
    const untracked = paths(git('ls-files','--others','--exclude-standard','-z'));
    checkInitial([git('rev-parse','HEAD')],[...changed,...untracked]);
    return;
  }
  const [initial] = git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/);
  assert(full(initial),'TAX_INITIAL_REVISION');
  const lineage = git('rev-list','--parents','-n','1',initial).split(' ');
  checkInitial(lineage.slice(1),paths(git('diff','--no-renames','--name-only','-z',sourceCommit,initial)));
  if(initial!==finalRevision) {
    const first = gitReader(root,initial);
    checkReadme(first);
    for(const path of metadata.keys())checkMetadata(metadata,path,first(path));
  }
}

// Non-reference edges only. The joint verifier owns all thirteen source graphs.
export function semanticPaths(source) {
  const registry = JSON.parse(source(registryPath));
  const inputs = new Set([
    'scripts/catalog/security-v1-common.mjs','scripts/tax-compliance/profile-v1.mjs',
    'scripts/tax-compliance/lint-profile-v1.mjs','scripts/tax-compliance/prepare-profile-v1.mjs',
    'scripts/tax-compliance/validate-profile-v1.sh',
    'common/errors/v11/error-catalog-v11.json','common/errors/v11/error-catalog-v11.schema.json',
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
  ]);
  for(const path of ['identity/http/private/v10/identity-internal-auth-v10.yaml',
    'identity/http/private/v2/identity-branch-time-zone-v2.yaml',
    'sales/http/shared/v3/sales-types-v3.schema.json']) {
    const descriptor = registry.contracts.find(row=>row.path===path);
    assert.equal(descriptor?.status,'active','TAX_SEMANTIC_INPUT:'+path);
    const selection = {version:descriptor.version,operations:[],pointers:['']};
    for(const file of resolveSelection(source,descriptor,selection,registry).files)inputs.add(file.path);
  }
  return [...inputs];
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'TAX_REVISION');
  const source = gitReader(root,sourceCommit);
  const metadata = expectedMetadata(source);
  verifyLineage(finalRevision,metadata);
  const candidate = finalRevision===null ? worktreeReader(root) : undefined;
  const raw = candidate ?? gitReader(root,finalRevision);
  checkReadme(path=>beforeTaxAuthorityV2(path,raw(path)));
  return verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds:ids,semanticPaths:semanticPaths(source),
    registrySha256:sha256(metadata.get(registryPath)),
    readCurrent:candidate,
    projectConsumer:beforeTaxConsumers,
    projectMetadata:(path,bytes)=>checkMetadata(metadata,path,beforeTaxAuthorityV2(path,bytes)),
  });
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length===0 || (args.length===2 && args[0]==='--revision' && full(args[1]) &&
    args[1]===git('rev-parse','HEAD')),'TAX_EXPECTED_CHECKOUT_SHA');
  console.log(JSON.stringify(verifyAdmission(args[1]??null)));
}
