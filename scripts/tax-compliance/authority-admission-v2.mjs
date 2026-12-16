import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {beforeTaxConsumers,checkTaxConsumers,taxConsumerBase} from '../../tools/architecture/tax-profile-consumers.mjs';
import {files} from './profile-v1.mjs';

export const sourceCommit = 'ca8bde7f87e675cef88199c9139340c4c6f0b71c';
const root = fileURLToPath(new URL('../../',import.meta.url));
const gitReader = createGitReader();
const registry = 'registry/contracts.json';
const domains = ['identity','tax-compliance'];
const map = 'tax-compliance/README.md';
const workflow = '.github/workflows/ci.yml';
const git = (...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trim();
const encode = value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
const paths = output=>output.split('\0').filter(Boolean);
const full = value=>typeof value==='string' && /^[0-9a-f]{40}$/.test(value);

const selection = [
  ['identity.tax-profile.authority.v2','identity/http/private/v2/identity-tax-profile-authority-v2.yaml',
    'http-private','Confirm one bound request to schedule or correct a future tax revision.'],
  ['identity.tax-profile.authority.schema.v2','identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json',
    'schema','Bind the inclusive civil limit to a fresh authorization decision.'],
  ['tax-compliance.profile.policy.v2','tax-compliance/http/shared/v2/tax-profile-policy-v2.json',
    'policy','Preserve effective revisions across branch changes and civil transitions.'],
  ['identity.tax-profile.fixtures.v2','identity/fixtures/tax-profile/v2/cases.json',
    'validation','Check the closed request and decision for both future writes.'],
];
const ids = selection.map(([id])=>id);
const initialPaths = [
  registry,...domains.map(domain=>domain+'/index.json'),map,workflow,
  'scripts/tax-compliance/authority-admission-v2.mjs','test/tax-compliance/authority-admission-v2.test.mjs',
  'test/tax-compliance/authority-v2.test.mjs','tools/architecture/tax-profile-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json',
];

export function expectedMetadata(source){
  const before = JSON.parse(source(registry));
  const planned = before.planned.filter(row=>row.materializeIn==='F2-01C'||ids.includes(row.id));
  assert.deepEqual(planned.map(({id,path,status})=>[id,path,status]),
    selection.map(([id,path])=>[id,path,'planned']),'AUTHORITY_V2_INTENTIONS');
  const additions = planned.map(({id,domain,owner,version,path,operations},i)=>({
    id,domain,surface:selection[i][2],owner,status:'active',capability:'tax-compliance.profile',
    purpose:selection[i][3],
    reasonForChange:'F2-01C. Protect every civil day already reached by the organization.',
    retirement:'Stop incompatible future writes and preserve the civil limit, revisions and operation recovery.',
    version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings:[],
  }));
  const after = {...before,contracts:[...before.contracts,...additions],
    planned:before.planned.filter(row=>!ids.includes(row.id))};
  return new Map([[registry,encode(after)],
    ...domains.map(domain=>[domain+'/index.json',encode(domainIndex(after,domain))])]);
}

export function semanticPaths(source){
  const before = JSON.parse(source(registry));
  const inputs = new Set([
    files.policy,files.errors,files.errorSchema,files.fixtures,files.proofs,
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
    'scripts/catalog/security-v1-common.mjs','scripts/validate-redocly-no-warnings.mjs',
    'scripts/tax-compliance/profile-v1.mjs','scripts/tax-compliance/prepare-authority-v2.mjs',
    'scripts/tax-compliance/validate-authority-v2.sh',
  ]);
  for(const path of [files.privateApi,files.authority,files.auth]){
    const row = before.contracts.find(item=>item.path===path);
    assert.equal(row?.status,'active','AUTHORITY_V2_DEPENDENCY:'+path);
    const all = {version:row.version,operations:[],pointers:['']};
    for(const file of resolveSelection(source,row,all,before).files)inputs.add(file.path);
  }
  return [...inputs];
}

export function checkInitial(parents,changes){
  assert.deepEqual(parents,[sourceCommit],'AUTHORITY_V2_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initialPaths].sort(),'AUTHORITY_V2_INITIAL_SCOPE');
}

export function checkMetadata(metadata,path,bytes){
  if(metadata.has(path))assert(metadata.get(path).equals(bytes),'AUTHORITY_V2_METADATA:'+path);
  return bytes;
}

export function checkCommunication(read){
  assert.equal(sha256(read(map)),'2e5c127d535581cc130483117f3c35f4d7b830544d528c9e5d14317ca99a5564','AUTHORITY_V2_MAP');
  assert.equal(sha256(read(workflow)),'f143c9b9ab41029eab9abbcfbda800861f6e24e96fe555e6c8e6fd42335ac723','AUTHORITY_V2_WORKFLOW');
}

function verifyLineage(finalRevision,metadata){
  if(finalRevision===null){
    const changed = paths(git('diff','--no-renames','--name-only','-z','HEAD','--'));
    const untracked = paths(git('ls-files','--others','--exclude-standard','-z'));
    checkInitial([git('rev-parse','HEAD')],[...changed,...untracked]);
    return;
  }
  const [initial] = git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/);
  assert(full(initial),'AUTHORITY_V2_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',initial).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,initial)));
  if(initial!==finalRevision){
    const first = gitReader(root,initial);
    checkCommunication(first);
    for(const path of metadata.keys())checkMetadata(metadata,path,first(path));
  }
}

export function verifyAdmission(finalRevision=null){
  assert(finalRevision===null||full(finalRevision),'AUTHORITY_V2_REVISION');
  const source = gitReader(root,sourceCommit);
  const metadata = expectedMetadata(source);
  verifyLineage(finalRevision,metadata);
  const candidate = finalRevision===null ? worktreeReader(root) : undefined;
  const raw = candidate ?? gitReader(root,finalRevision);
  checkCommunication(path=>beforeTaxConsumers(path,raw(path)));
  if(finalRevision!==null && finalRevision!==taxConsumerBase)checkTaxConsumers(raw);
  return verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds:ids,semanticPaths:semanticPaths(source),
    registrySha256:sha256(metadata.get(registry)),readCurrent:candidate,
    projectConsumer:beforeTaxConsumers,
    projectMetadata:(path,bytes)=>checkMetadata(metadata,path,beforeTaxConsumers(path,bytes)),
  });
}

export function revisionArgument(args,head,ciSha){
  if(args.length===0 && ciSha===undefined)return null;
  assert(args.length===2 && args[0]==='--revision' && full(args[1]) && args[1]===head &&
    (ciSha===undefined||args[1]===ciSha),'AUTHORITY_V2_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),process.env.GITHUB_SHA);
  console.log(JSON.stringify(verifyAdmission(revision)));
}
