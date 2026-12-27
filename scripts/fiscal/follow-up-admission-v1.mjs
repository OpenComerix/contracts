import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {followUpHash,checkFollowUpMetadata} from '../../tools/architecture/electronic-history.mjs';
import {sourceGraph} from './cae-source-v1.mjs';
import {base,domains,files,intentions,map,registry,semanticPaths,sourceTest,workflow} from './follow-up-source-v1.mjs';

export const sourceCommit='4be32bbba0e7b4942121428695af5d9636de6aa2';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Reviewed scope, in source order. No caller-defined identifiers or paths.
const approved=[
  ['fiscal.operations.v4','fiscal','schema','fiscal.cae','Expose the proven device generation and bind the protected import context.'],
  ['fiscal.cae-policy.v4','policy','policy','fiscal.cae','Define exact outcomes, committed problems and import checks for each fiscal action.'],
  ['fiscal.public.v4','public','http-public','fiscal.cae','Expose only authorized fiscal actions and safe released responses.'],
  ['fiscal.delegated.v4','delegated','http-private','fiscal.cae','Commit each delegated fiscal result to the final authorization decision.'],
  ['fiscal.delivery.public.v4','output','http-public','fiscal.delivery','Protect delivery, copies and exact errors at the public boundary.'],
  ['fiscal.delivery.delegated.v4','privateOutput','http-private','fiscal.delivery','Bind delivery bytes and denials to the exact request and authority.'],
  ['identity.cae-authority.schema.v5','authority','schema','fiscal.cae','Separate prior authority, successful preparation and committed problems.'],
  ['identity.cae-authority.v5','decisions','http-private','fiscal.cae','Verify current fiscal authority before effect, replay and disclosure.'],
  ['identity.internal-auth.v19','auth','http-private','fiscal.cae','Issue isolated credentials for each fiscal, delivery and personal follow-up purpose.'],
  ['identity.electronic-workload.schema.v19','workloads','schema','fiscal.cae','Check one-use claims for the exact caller, recipient and origin.'],
  ['identity.sale-follow-up.schema.v1','own','schema','sales.follow-up','Bind a private lookup and its purpose to current authority and the released response.'],
  ['identity.sale-follow-up.v1','controls','http-private','sales.follow-up','Resolve one own origin and authorize each page or explicit acknowledgement.'],
  ['sales.follow-up.schema.v1','sales','schema','sales.follow-up','Separate accepted operation locators from exact terminal acknowledgements.'],
  ['sales.follow-up.policy.v1','tracking','policy','sales.follow-up','Define authorization, pagination, retention and idempotent personal acknowledgement.'],
  ['sales.follow-up.public.v1','list','http-public','sales.follow-up','List own accepted operations and explicitly acknowledge a corroborated terminal version.'],
  ['sales.follow-up.delegated.v1','exact','http-private','sales.follow-up','Read or acknowledge only the current actor’s operation at its proven origin.']
];
const admittedIds=approved.map(([id])=>id);
assert.equal(new Set(admittedIds).size,16);
assert.deepEqual(approved.map(([,key])=>key),Object.keys(files));
const metadata=[registry,...domains.map(d=>d+'/index.json'),workflow,map];
const initial=[...metadata,'scripts/fiscal/follow-up-admission-v1.mjs','test/sales/follow-up-admission-v1.test.mjs',
  sourceTest,'tools/architecture/electronic-history.mjs','tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json'];

// Review-time derivation only. The verifier checks the reviewed metadata pins
// and a single union of the immutable source files and semantic dependencies.
export function expectedMetadata(read){
  const before=JSON.parse(read(registry));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04F'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(p=>p.id),admittedIds,'FOLLOW_UP_INTENTIONS');
  assert.deepEqual(plans,intentions(read),'FOLLOW_UP_INTENTIONS');
  assert.equal(plans.flatMap(p=>p.operations).length,65,'FOLLOW_UP_OPERATIONS');
  const added=plans.map(({id,path,domain,owner,version,operations},index)=>{
    const [,key,surface,capability,purpose]=approved[index];
    assert.equal(path,files[key]);
    const {uriMappings}=sourceGraph(plans[index],before,read);
    return {id,domain,surface,owner,status:'active',capability,purpose,
      reasonForChange:'F2-04F. Require exact response authorization and recover accepted operations by proven origin without activating either destination.',
      retirement:'Stop new uses. Preserve earlier readers, accepted operations, original evidence, personal receipts and unresolved outcomes.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registry,encode(after)],...domains.map(d=>[d+'/index.json',encode(domainIndex(after,d))])]);
}

export function checkInitial(parents,changes){
  assert.deepEqual(parents,[sourceCommit],'FOLLOW_UP_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'FOLLOW_UP_INITIAL_SCOPE');
}

function lineage(finalRevision){
  assert.deepEqual(git('rev-list','--parents','-n','1',sourceCommit).split(' '),[sourceCommit,base],
    'FOLLOW_UP_SOURCE_PARENT');
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'FOLLOW_UP_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of metadata)checkFollowUpMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null){
  assert(finalRevision===null||full(finalRevision),'FOLLOW_UP_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of [workflow,map])checkFollowUpMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:followUpHash,projectMetadata:checkFollowUpMetadata,
  });
  assert.deepEqual([verified.closureFiles,verified.currentReads,verified.sourceReads],[134,159,146],'FOLLOW_UP_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false){
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'FOLLOW_UP_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  const result=verifyAdmission(revision);
  console.log('H5',result.evidence,result.sourceCommit,result.checkedCommit??'uncommitted',
    'publication',result.publication,'roots',result.admittedIds.length,'closure',result.closureFiles,
    'current',result.currentReads,'source',result.sourceReads);
}
