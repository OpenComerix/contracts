import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {ingressHash,checkIngressMetadata} from '../../tools/architecture/electronic-history.mjs';
import {sourceGraph} from './cae-source-v1.mjs';
import {base,domains,files,intentions,map,registry,semanticPaths,sourceTest,workflow} from './cae-ingress-source-v1.mjs';

export const sourceCommit='055a3a883e8ac7d69de5315b70d3601b40558c8e';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Reviewed scope, in source order. No caller-defined identifiers or paths.
const approved=[
  ['fiscal.cae-flow.v5','flow','documentation','fiscal.cae','Describe the original command and terminal notices on the private CAE ingress channels.'],
  ['fiscal.cae-policy.v5','policy','policy','fiscal.cae','Bind delivery, durable receipt, local acknowledgement and recovery to each original obligation.'],
  ['fiscal.cae-ingress.schema.v1','receipt','schema','fiscal.cae','Prove durable receipt without asserting the consumer effect or fiscal outcome.'],
  ['fiscal.cae-command-ingress.v1','command','http-private','fiscal.cae','Accept an authenticated electronic command into the durable Fiscal queue.'],
  ['sales.cae-notice-ingress.v1','notice','http-private','fiscal.cae','Accept an authenticated terminal notice for independent corroboration by Sales.'],
  ['identity.electronic-workload.schema.v20','claims','schema','fiscal.cae','Verify a fresh service identity for exactly one CAE delivery purpose and environment.'],
  ['identity.internal-auth.v20','auth','http-private','fiscal.cae','Issue isolated one-use service credentials for the two directions of private CAE delivery.']
];
const admittedIds=approved.map(([id])=>id);
assert.equal(new Set(admittedIds).size,7);
assert.deepEqual(approved.map(([,key])=>key),Object.keys(files));
const metadata=[registry,...domains.map(d=>d+'/index.json'),workflow,map];
const initial=[...metadata,'scripts/fiscal/cae-ingress-admission-v1.mjs','test/sales/cae-ingress-admission-v1.test.mjs',
  sourceTest,'tools/architecture/electronic-history.mjs','tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json'];

// Review-time derivation only. The verifier checks the reviewed metadata pins
// and a single union of the immutable source files and semantic dependencies.
export function expectedMetadata(read){
  const before=JSON.parse(read(registry));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04F-C'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(p=>p.id),admittedIds,'CAE_INGRESS_INTENTIONS');
  assert.deepEqual(plans,intentions(read),'CAE_INGRESS_INTENTIONS');
  assert.equal(plans.flatMap(p=>p.operations).length,4,'CAE_INGRESS_OPERATIONS');
  const added=plans.map(({id,path,domain,owner,version,operations},index)=>{
    const [,key,surface,capability,purpose]=approved[index];
    assert.equal(path,files[key]);
    const {uriMappings}=sourceGraph(plans[index],before,read);
    return {id,domain,surface,owner,status:'active',capability,purpose,
      reasonForChange:'F2-04F-C. Deliver existing electronic CAE messages privately after commit without polling or activation.',
      retirement:'Stop new selections. Drain existing obligations on the bound transport and preserve evidence, receipts and uncertain outcomes.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registry,encode(after)],...domains.map(d=>[d+'/index.json',encode(domainIndex(after,d))])]);
}

export function checkInitial(parents,changes){
  assert.deepEqual(parents,[sourceCommit],'CAE_INGRESS_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'CAE_INGRESS_INITIAL_SCOPE');
}

function lineage(finalRevision){
  assert.deepEqual(git('rev-list','--parents','-n','1',sourceCommit).split(' '),[sourceCommit,base],
    'CAE_INGRESS_SOURCE_PARENT');
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'CAE_INGRESS_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of metadata)checkIngressMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null){
  assert(finalRevision===null||full(finalRevision),'CAE_INGRESS_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of [workflow,map])checkIngressMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:ingressHash,projectMetadata:checkIngressMetadata,
  });
  assert.deepEqual([verified.closureFiles,verified.currentReads,verified.sourceReads],[93,118,105],'CAE_INGRESS_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false){
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'CAE_INGRESS_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  const result=verifyAdmission(revision);
  console.log('CAE ingress',result.evidence,result.sourceCommit,result.checkedCommit??'uncommitted',
    'publication',result.publication,'roots',result.admittedIds.length,'closure',result.closureFiles,
    'current',result.currentReads,'source',result.sourceReads);
}
