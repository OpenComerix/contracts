import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {admittedHash,checkElectronicMetadata} from '../../tools/architecture/electronic-history.mjs';
import {base,files,domains,registryFile,intentions,sourceGraph,dependencyFiles,ids} from './electronic-source-v1.mjs';
import {declaration} from './homologation-source-v1.mjs';

export const sourceCommit='f03038622ec1827871927d56ff8b3f5039c25dc0';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Closed UA scope in source order. No selection by caller or live registry.
const approved=[
  ['s_intent','schema','Bind the operator confirmation and exact proposal review.'],
  ['s_read','schema','Separate commercial recovery from restricted multi-version history.'],
  ['s_fact','schema','Keep immutable issuer, recipient, classification and grouped ARS evidence.'],
  ['s_policy','policy','Define the blocked 22-case matrix, calculation, authority and replay.'],
  ['s_public','http-public','Confirm one reviewed cash sale through Gateway.'],
  ['s_private','http-private','Corroborate the protected sale entry at Sales.'],
  ['s_history','http-public','Expose scoped operation, commercial and restricted history reads.'],
  ['s_internal','http-private','Bind recovery reads to current authority and verified original scope.'],
  ['s_event','events','Retain a completed sale with a versioned fiscal snapshot.'],
  ['s_consumer','schema','Validate completed sale v6 without granting issue authority.'],
  ['s_async','documentation','Document the v6 producer transport and restricted replay.'],
  ['s_identity','schema','Bind resolved sale entry, owner captures and commitment decisions.'],
  ['s_authority','http-private','Check the same attempt, source evidence and current sale permissions.'],
  ['s_tax','schema','Preserve the verified issuer profile and effective professional basis.'],
  ['s_issuer','http-private','Obtain an authorized issuer snapshot from Tax.'],
  ['s_party','schema','Bind recipient evidence to the selected customer and final sale.'],
  ['s_recipient','http-private','Capture the effective recipient under the same issuer revision.'],
  ['c_binding','schema','Link the frozen sale and source decisions to an immutable CAE intention.'],
  ['c_sales','http-private','Read the bound intention and corroborate the exact issue step.'],
  ['c_issuer','schema','Distinguish fiscal establishment from commercial and tax addresses.'],
  ['c_tax','http-private','Accredit the issuer before enrollment and corroborate the sale captures.'],
  ['c_identity','schema','Bind fiscal authorization to issuer, generation, context and action.'],
  ['c_authority','http-private','Check delegated fiscal requests, issuer and address decisions.'],
  ['c_command','commands','Request CAE only for the bound completed sale and attempt.'],
  ['c_result','commands','Report the exact revision of the issue result.'],
  ['c_authorized','events','Identify an authorized document without exposing its contents.'],
  ['c_rejected','events','Report a corroborated rejection without fabricating a document.'],
  ['c_reader','schema','Validate CAE messages for the two fiscal destinations and their bindings.'],
  ['c_async','documentation','Describe isolated CAE queues, producers and readers.'],
  ['c_state','schema','Preserve requests, observations, reservations and unresolved outcomes.'],
  ['c_lookup','http-private','Recover the exact result by step without repeating issuance.'],
  ['c_human','schema','Separate human fiscal projections, configuration and protected import.'],
  ['c_public','http-public','Expose only scoped electronic invoicing operations through Gateway.'],
  ['c_delegated','http-private','Verify delegated human operations at Fiscal.'],
  ['c_policy','policy','Require current authority, protected custody and sufficient CAE evidence.'],
  ['d_identity','schema','Bind release to the checked response and current action decision.'],
  ['d_auth','http-private','Add disjoint workloads by purpose and environment while preserving earlier workloads.'],
  ['d_authority','http-private','Recheck delivery authority and final disclosure in Identity.'],
  ['d_original','schema','Keep the evidence and exact manifest of both A4 variants.'],
  ['d_dto','schema','Distinguish output availability, preparation and access.'],
  ['d_public','http-public','Request one authorized fiscal output through Gateway.'],
  ['d_delegated','http-private','Validate and disclose the exact prepared fiscal output.'],
  ['d_policy','policy','Protect authority copies, retained evidence and exclusive output rights.'],
  ['cases','validation','Exercise blocked domestic combinations and special A variants.'],
  ['f_lock','schema','Fence openings until the unique POS choice reaches a proven outcome.'],
  ['f_protect','http-private','Protect and release one durable fiscal choice at Finance.'],
  ['c_sources','schema','Bind independent source decisions to the original operation and purpose.'],
  ['c_prepare','http-private','Verify exclusive POS assignment and recover the fiscal choice.'],
  ['s_class','http-private','Obtain and verify ordered Catalog evidence with fresh authority.'],
  ['s_capture','schema','Retain independently verifiable classification and capture references.']
];
assert.deepEqual(approved.map(([key])=>key),Object.keys(files));
const admittedIds=Object.freeze(approved.map(([key])=>ids[key]));
assert.equal(new Set(admittedIds).size,50);
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json')];
const communication=['.github/workflows/ci.yml','fiscal/README.md'];
const initial=[...metadata,...communication,
  'scripts/fiscal/electronic-admission-v1.mjs','test/sales/electronic-admission-v1.test.mjs',
  'test/sales/electronic-v1.test.mjs','tools/architecture/electronic-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

// Review-time derivation only. The admission verifier uses the reviewed pins.
export function expectedMetadata(read) {
  const before=JSON.parse(read(registryFile));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04UA'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(row=>row.id),admittedIds,'ELECTRONIC_INTENTIONS');
  assert.deepEqual(plans,intentions(read),'ELECTRONIC_INTENTIONS');
  assert.equal(plans.flatMap(row=>row.operations).length,94,'ELECTRONIC_OPERATIONS');
  const added=plans.map(({id,path,domain,owner,version,operations},index)=>{
    const [key,surface,purpose]=approved[index];
    assert.equal(path,files[key]);
    const capability=key.startsWith('s_')?'sales.resolved-sale':key.startsWith('d_')?'fiscal.delivery':key.startsWith('f_')?'finance.fiscal-interlock':'fiscal.cae';
    const {uriMappings}=sourceGraph(plans[index],before,read);
    return {id,domain,surface,owner,status:'active',capability,purpose,
      reasonForChange:'F2-04UA. Add isolated electronic invoicing contracts for homologation and production. No case or profile activated.',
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
    'tools/architecture/electronic-types.json','scripts/fiscal/electronic-source-v1.mjs',
    'scripts/fiscal/electronic-vectors-v1.mjs','scripts/fiscal/electronic-check-v1.mjs',
    'scripts/fiscal/electronic-http-v1.mjs','scripts/fiscal/validate-electronic-v1.sh',
    'test/sales/homologation-evidence-v1.test.mjs','scripts/fiscal/cae-source-v1.mjs',
    'scripts/fiscal/cae-vectors-v1.mjs','scripts/fiscal/delivery-source-v1.mjs',
    'scripts/fiscal/delivery-vectors-v1.mjs','scripts/catalog/security-v1-common.mjs',
    'scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs','scripts/sales/resolved-vectors-v1.mjs'])];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'ELECTRONIC_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'ELECTRONIC_INITIAL_SCOPE');
}

function lineage(finalRevision) {
  assert.deepEqual(git('rev-list','--parents','-n','1',sourceCommit).split(' '),[sourceCommit,base],
    'ELECTRONIC_SOURCE_PARENT');
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'ELECTRONIC_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [...metadata,...communication])checkElectronicMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'ELECTRONIC_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkElectronicMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:admittedHash,projectMetadata:checkElectronicMetadata,
  });
  assert.equal(verified.closureFiles,270,'ELECTRONIC_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'ELECTRONIC_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
