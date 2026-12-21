import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {admittedHash,checkHomologationMetadata} from '../../tools/architecture/homologation-history.mjs';
import {base,files,domains,registryFile,intentions,sourceGraph,dependencyFiles,declaration} from './homologation-source-v1.mjs';

export const sourceCommit='7d83f84e7bbb8dbc6b21dcebb7cdb8b7d31a140a';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Closed H1 scope in source order. No selection by caller or live registry.
const approved=[
  ['s_intent','schema','Bind the operator confirmation and exact proposal review.'],
  ['s_read','schema','Separate commercial recovery from restricted multi-version history.'],
  ['s_fact','schema','Keep immutable issuer, recipient, classification and grouped ARS evidence.'],
  ['s_policy','policy','Define the blocked 18-row matrix, calculation, authority and replay.'],
  ['s_public','http-public','Confirm one reviewed cash sale through Gateway.'],
  ['s_private','http-private','Corroborate the protected sale entry at Sales.'],
  ['s_history','http-public','Expose scoped operation, commercial and restricted history reads.'],
  ['s_internal','http-private','Bind recovery reads to current authority and verified original scope.'],
  ['s_event','events','Retain a completed sale with a versioned fiscal snapshot.'],
  ['s_consumer','schema','Validate completed sale v5 without granting issue authority.'],
  ['s_async','documentation','Document the v5 producer transport and restricted replay.'],
  ['s_identity','schema','Bind resolved sale entry, owner captures and commitment decisions.'],
  ['s_authority','http-private','Check the same attempt, source evidence and current sale permissions.'],
  ['s_tax','schema','Preserve the verified issuer profile and effective professional basis.'],
  ['s_issuer','http-private','Obtain an authorized issuer snapshot from Tax.'],
  ['s_party','schema','Bind recipient evidence to the selected customer and final sale.'],
  ['s_recipient','http-private','Capture the effective recipient under the same issuer revision.'],
  ['c_binding','schema','Link the frozen sale and source decisions to an immutable CAE intention.'],
  ['c_sales','http-private','Read the bound intention and corroborate the exact issue step.'],
  ['c_issuer','schema','Distinguish fiscal establishment from commercial and tax addresses.'],
  ['c_tax','http-private','Verify the issuer and establishment against the original attempt.'],
  ['c_identity','schema','Bind fiscal authorization to issuer, generation, context and action.'],
  ['c_authority','http-private','Check delegated fiscal requests, issuer and address decisions.'],
  ['c_command','commands','Request CAE only for the bound completed sale and attempt.'],
  ['c_result','commands','Report the exact revision of the issue result.'],
  ['c_authorized','events','Identify an authorized document without exposing its contents.'],
  ['c_rejected','events','Report a corroborated rejection without fabricating a document.'],
  ['c_reader','schema','Validate asynchronous homologation messages and their bindings.'],
  ['c_async','documentation','Describe isolated homologation queues, producers and readers.'],
  ['c_state','schema','Preserve requests, observations, reservations and unresolved outcomes.'],
  ['c_lookup','http-private','Recover the exact result by step without repeating issuance.'],
  ['c_human','schema','Separate human fiscal projections, configuration and protected import.'],
  ['c_public','http-public','Expose only scoped homologation operations through Gateway.'],
  ['c_delegated','http-private','Verify delegated human operations at Fiscal.'],
  ['c_policy','policy','Require current authority, protected custody and sufficient CAE evidence.'],
  ['d_identity','schema','Bind release to the checked response and current action decision.'],
  ['d_auth','http-private','Add distinct homologation audiences while preserving earlier workloads.'],
  ['d_authority','http-private','Recheck delivery authority and final disclosure in Identity.'],
  ['d_original','schema','Keep the evidence and exact manifest of both A4 variants.'],
  ['d_dto','schema','Distinguish output availability, preparation and access.'],
  ['d_public','http-public','Request one authorized fiscal output through Gateway.'],
  ['d_delegated','http-private','Validate and disclose the exact prepared fiscal output.'],
  ['d_policy','policy','Protect authority copies, retained evidence and exclusive output rights.'],
  ['cases','validation','Exercise synthetic blocked cases for RI A/B, MT C and EX C.']
];
assert.deepEqual(approved.map(([key])=>key),Object.keys(files));
const admittedIds=Object.freeze([
  "sales.resolved-sale.intent.v7",
  "sales.resolved-sale.read.v7",
  "sales.resolved-sale.fact.v7",
  "sales.resolved-sale.policy.v7",
  "sales.resolved-sale.public.v7",
  "sales.resolved-sale.private.v8",
  "sales.resolved-sale.history.v7",
  "sales.resolved-sale.internal.v8",
  "sales.resolved-sale.event.v5",
  "sales.resolved-sale.consumer.v5",
  "sales.resolved-sale.async.v5",
  "identity.resolved-sale.identity.v7",
  "identity.resolved-sale.authority.v7",
  "tax-compliance.resolved-sale.tax.v3",
  "tax-compliance.resolved-sale.issuer.v3",
  "business-partners.resolved-sale.party.v3",
  "business-partners.resolved-sale.recipient.v3",
  "sales.cae-intention.schema.v2",
  "sales.cae-intention.v2",
  "tax-compliance.cae-issuer.schema.v2",
  "tax-compliance.cae-issuer.v2",
  "identity.cae-authority.schema.v2",
  "identity.cae-authority.v2",
  "fiscal.issue-cae.v2",
  "fiscal.issue-cae.result.v2",
  "fiscal.document.authorized.v3",
  "fiscal.document.rejected.v3",
  "fiscal.cae-flow.consumer.v3",
  "fiscal.cae-flow.v3",
  "fiscal.cae-state.v2",
  "fiscal.cae-result.v2",
  "fiscal.operations.v2",
  "fiscal.public.v2",
  "fiscal.delegated.v2",
  "fiscal.cae-policy.v2",
  "identity.fiscal-delivery-authority.schema.v2",
  "identity.internal-auth.v17",
  "identity.fiscal-delivery-authority.v2",
  "fiscal.delivery-original.v2",
  "fiscal.delivery.schema.v2",
  "fiscal.delivery.public.v2",
  "fiscal.delivery.delegated.v2",
  "fiscal.delivery.policy.v2",
  "fiscal.homologation-cases.v1"
]);
assert.equal(new Set(admittedIds).size,44);
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json')];
const communication=['.github/workflows/ci.yml','fiscal/README.md'];
const initial=[...metadata,...communication,
  'scripts/fiscal/homologation-admission-v1.mjs','test/sales/homologation-admission-v1.test.mjs',
  'test/sales/homologation-v1.test.mjs','tools/architecture/homologation-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

// Review-time derivation only. The admission verifier uses the reviewed pins.
export function expectedMetadata(read) {
  const before=JSON.parse(read(registryFile));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04H1'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(row=>row.id),admittedIds,'HOMOLOGATION_INTENTIONS');
  assert.deepEqual(plans,intentions(read),'HOMOLOGATION_INTENTIONS');
  assert.equal(plans.flatMap(row=>row.operations).length,60,'HOMOLOGATION_OPERATIONS');
  const added=plans.map(({id,path,domain,owner,version,operations},index)=>{
    const [key,surface,purpose]=approved[index];
    assert.equal(path,files[key]);
    const capability=key.startsWith('s_')?'sales.resolved-sale':key.startsWith('d_')?'fiscal.delivery':'fiscal.cae';
    const {uriMappings}=sourceGraph(plans[index],before,read);
    return {id,domain,surface,owner,status:'active',capability,purpose,
      reasonForChange:'F2-04H1. Add isolated homologation contracts for RI A/B, MT C and EX C. All cases remain blocked.',
      retirement:'Stop new attempts. Retain earlier readers, original sales, decisions, evidence, output history and unresolved outcomes.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registryFile,encode(after)],...domains.map(d=>[d+'/index.json',encode(domainIndex(after,d))])]);
}

export function semanticPaths(read) {
  const registry=JSON.parse(read(registryFile));
  return [...new Set([...dependencyFiles(read,registry),'package.json','pnpm-lock.yaml',declaration,
    'tools/architecture/homologation-types.json','scripts/fiscal/homologation-source-v1.mjs',
    'scripts/fiscal/homologation-vectors-v1.mjs','scripts/fiscal/homologation-check-v1.mjs',
    'scripts/fiscal/homologation-http-v1.mjs','scripts/fiscal/validate-homologation-v1.sh',
    'test/sales/homologation-evidence-v1.test.mjs','scripts/fiscal/cae-source-v1.mjs',
    'scripts/fiscal/cae-vectors-v1.mjs','scripts/fiscal/delivery-source-v1.mjs',
    'scripts/fiscal/delivery-vectors-v1.mjs','scripts/catalog/security-v1-common.mjs',
    'scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs','scripts/sales/resolved-vectors-v1.mjs'])];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'HOMOLOGATION_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'HOMOLOGATION_INITIAL_SCOPE');
}

function lineage(finalRevision) {
  assert.deepEqual(git('rev-list','--parents','-n','1',sourceCommit).split(' '),[sourceCommit,base],
    'HOMOLOGATION_SOURCE_PARENT');
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'HOMOLOGATION_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [...metadata,...communication])checkHomologationMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'HOMOLOGATION_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkHomologationMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:admittedHash,projectMetadata:checkHomologationMetadata,
  });
  assert.equal(verified.closureFiles,202,'HOMOLOGATION_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'HOMOLOGATION_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
