import {beforeResolved} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {checkPartyCommunication} from '../../tools/architecture/parties-history.mjs';
import {files,envelope} from './parties-v1.mjs';

export const sourceCommit = 'f300eae4c80eb8df92efb3f5a2e9fa270bdae0dc';
const root = fileURLToPath(new URL('../../',import.meta.url));
const gitReader = createGitReader();
const registry = 'registry/contracts.json';
const domains = ['business-partners','identity','common'];
const encode = value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const full = value=>typeof value==='string' && /^[0-9a-f]{40}$/.test(value);
const git = (...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const paths = output=>output.split('\0').filter(Boolean);

// Keep selection, transport and ownership independent from mutable branch inputs.
const specifications = [
  ['business-partners.parties.http-public.v1',files.publicApi,'http-public','Search, select, create and recover a minimal customer through Gateway.'],
  ['business-partners.parties.http-private.v1',files.privateApi,'http-private','Authorize the party master and isolate private recipient preparation.'],
  ['business-partners.parties.schema.v1',files.types,'schema','Preserve minimal identification, revision history and original receipt semantics.'],
  ['business-partners.parties.policy.v1',files.policy,'policy','Bind authority, recipient rules, retention, idempotency and recovery.'],
  ['business-partners.party.changed.v1',files.event,'events','Announce a confirmed party revision without identifying data.'],
  ['business-partners.parties.asyncapi.v1',files.asyncApi,'documentation','Describe notice delivery without activating consumers.'],
  ['identity.parties.authority.v1',files.authority,'http-private','Delegate one exact request and confirm it against current authority.'],
  ['identity.parties.authority.schema.v1',files.authorityTypes,'schema','Bind human authority, technical profiles, scope and intent to one attempt.'],
  ['identity.internal-auth.v12',files.auth,'http-private','Preserve v11 and add four isolated fresh workload profiles.'],
  ['common.error-catalog.v13',files.errors,'errors','Preserve v12 and define bounded party errors and retry semantics.'],
  ['common.error-catalog.schema.v13',files.errorSchema,'schema','Validate the additive v13 error catalog.'],
  ['business-partners.parties.fixtures.v1',files.fixtures,'validation','Exercise synthetic party requests, responses, recipient evidence and notices.'],
  ['identity.parties.fixtures.v1',files.proofs,'validation','Exercise delegation, authority and workload examples.'],
];
const ids = specifications.map(([id])=>id);
const initialPaths = [
  registry,...domains.map(domain=>domain+'/index.json'),'business-partners/README.md','.github/workflows/ci.yml',
  'scripts/business-partners/admission-v1.mjs','test/business-partners/admission-v1.test.mjs',
  'test/business-partners/source-v1.test.mjs','tools/architecture/parties-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json',
];

export function expectedMetadata(source) {
  const before = JSON.parse(source(registry));
  const plans = before.planned.filter(row=>row.materializeIn==='F2-02A'||ids.includes(row.id));
  assert.deepEqual(plans.map(({id,path,status,materializeIn})=>[id,path,status,materializeIn]),
    specifications.map(([id,path])=>[id,path,'planned','F2-02A']),'PARTIES_INTENTIONS');
  const predecessor = before.contracts.find(row=>row.id==='identity.internal-auth.v11');
  assert.equal(predecessor?.status,'active','PARTIES_OAUTH_PREDECESSOR');
  const envelopeMapping = {uri:JSON.parse(source(envelope)).$id,path:envelope};
  const additions = plans.map(({id,domain,owner,version,path,operations},index)=>{
    const [,,surface,purpose] = specifications[index];
    const uriMappings = path===files.auth ? predecessor.uriMappings :
      [files.event,files.asyncApi].includes(path) ? [envelopeMapping] : [];
    return {
      id,domain,surface,owner,status:'active',capability:'business-partners.parties',purpose,
      reasonForChange:'F2-02A. Prepare customer identity and private recipient capture without activating Sales.',
      retirement:'Stop incompatible writes and captures. Preserve receipts, aliases, snapshots and retained history.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings,
    };
  });
  const after = {...before,contracts:[...before.contracts,...additions],
    planned:before.planned.filter(row=>!ids.includes(row.id))};
  return new Map([[registry,encode(after)],
    ...domains.map(domain=>[domain+'/index.json',encode(domainIndex(after,domain))])]);
}

// Only non-reference dependencies. The joint verifier unites all thirteen root graphs.
export function semanticPaths(source) {
  const before = JSON.parse(source(registry));
  const inputs = new Set([
    'scripts/catalog/security-v1-common.mjs','scripts/business-partners/parties-v1.mjs',
    'scripts/business-partners/lint-v1.mjs','scripts/business-partners/prepare-v1.mjs',
    'scripts/business-partners/validate-v1.sh','test/business-partners/parties-v1.test.mjs',
    'common/errors/v12/error-catalog-v12.json','common/errors/v12/error-catalog-v12.schema.json',
  ]);
  for(const path of ['identity/http/private/v11/identity-internal-auth-v11.yaml',
    'sales/http/shared/v3/sales-types-v3.schema.json','sales/http/shared/v3/sales-protocol-policy-v3.json',
    'sales/http/public/v5/pos-sale-finalization-v5.yaml','sales/http/private/v6/pos-sale-finalization-entry-v6.yaml']) {
    const descriptor = before.contracts.find(row=>row.path===path);
    assert.equal(descriptor?.status,'active','PARTIES_DEPENDENCY:'+path);
    const selection = {version:descriptor.version,operations:[],pointers:['']};
    for(const file of resolveSelection(source,descriptor,selection,before).files)inputs.add(file.path);
  }
  return [...inputs];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'PARTIES_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initialPaths].sort(),'PARTIES_INITIAL_SCOPE');
}

export function checkMetadata(metadata,path,bytes) {
  if(metadata.has(path))assert(metadata.get(path).equals(bytes),'PARTIES_METADATA:'+path);
  return bytes;
}

function verifyLineage(finalRevision,metadata) {
  if(finalRevision===null) {
    const changed = paths(git('diff','--no-renames','--name-only','-z','HEAD','--'));
    const untracked = paths(git('ls-files','--others','--exclude-standard','-z'));
    checkInitial([git('rev-parse','HEAD')],[...changed,...untracked]);
    return;
  }
  const [first] = git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/);
  assert(full(first),'PARTIES_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision) {
    const initial = gitReader(root,first);
    checkPartyCommunication(initial);
    for(const path of metadata.keys())checkMetadata(metadata,path,initial(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'PARTIES_REVISION');
  const source = gitReader(root,sourceCommit);
  const metadata = expectedMetadata(source);
  verifyLineage(finalRevision,metadata);
  const candidate = finalRevision===null ? worktreeReader(root) : undefined;
  const raw = candidate??gitReader(root,finalRevision);
  checkPartyCommunication(path=>beforeResolved(path,raw(path)));
  return verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds:ids,semanticPaths:semanticPaths(source),
    registrySha256:sha256(metadata.get(registry)),readCurrent:candidate,
    projectMetadata:(path,bytes)=>checkMetadata(metadata,path,beforeResolved(path,bytes)),
  });
}

export function revisionArgument(args,head,ciSha) {
  if(args.length===0 && ciSha===undefined)return null;
  assert(args.length===2 && args[0]==='--revision' && full(args[1]) && args[1]===head &&
    (ciSha===undefined||args[1]===ciSha),'PARTIES_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const revision = revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),process.env.GITHUB_SHA);
  console.log(JSON.stringify(verifyAdmission(revision)));
}
