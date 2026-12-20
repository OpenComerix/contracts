import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {admittedHash,checkDeliveryMetadata} from '../../tools/architecture/delivery-history.mjs';
import {ids,domains,registryFile,intentions,sourceGraph,dependencyFiles} from './delivery-source-v1.mjs';

export const sourceCommit='e530f9ca8f1ac1daa772f60a4690d2c6e33798fe';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Fixed source keys, never a branch inventory or caller-supplied selection.
const approved=[
  ['identity','schema','Bind authority, current decisions and final release to one fiscal delivery.'],
  ['auth','http-private','Separate six delivery workloads and preserve the v15 profiles.'],
  ['authority','http-private','Authorize status, preparation and access, then check release before disclosure.'],
  ['original','schema','Bind original evidence, manifest and independent A4 digests to the retained result.'],
  ['dto','schema','Describe output status, exclusive preparation and the exact registered access.'],
  ['public','http-public','Expose laboratory fiscal delivery through the authenticated Gateway.'],
  ['delegated','http-private','Check delegated authority before returning metadata or PDF bytes.'],
  ['errors','errors','Define delivery failures without exposing protected facts.'],
  ['policy','policy','Bind retention, replay, authorization budgets and audited copy rules.'],
  ['cases','validation','Exercise synthetic A4 delivery, expiry and successive copies.']
];
const admittedIds=approved.map(([key])=>ids[key]);
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json')];
const communication=['.github/workflows/ci.yml','fiscal/README.md'];
const initial=[...metadata,...communication,
  'scripts/fiscal/delivery-admission-v1.mjs','test/sales/delivery-admission-v1.test.mjs',
  'test/sales/delivery-v1.test.mjs','tools/architecture/delivery-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

// Build the exact admission for review. The live verifier below checks pinned
// bytes and invokes the common closure resolver only once per delivery.
export function expectedMetadata(source) {
  const before=JSON.parse(source(registryFile));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04E'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(row=>row.id),admittedIds,'DELIVERY_INTENTIONS');
  assert.deepEqual(plans,intentions(source),'DELIVERY_INTENTIONS');
  const added=plans.map((plan,index)=>{
    const {id,path,domain,owner,version,operations}=plan;
    const [,surface,purpose]=approved[index];
    const {uriMappings}=sourceGraph(plan,before,source);
    return {id,domain,surface,owner,status:'active',capability:'fiscal.delivery',purpose,
      reasonForChange:'F2-04E. Add controlled A4 delivery and audited reprints for laboratory CAE only.',
      retirement:'Stop new preparations. Preserve originals, representations, recorded accesses and copy history.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registryFile,encode(after)],...domains.map(d=>[d+'/index.json',encode(domainIndex(after,d))])]);
}

export function semanticPaths(source) {
  const registry=JSON.parse(source(registryFile));
  return [...new Set([...dependencyFiles(source,registry),'package.json','pnpm-lock.yaml',
    'scripts/fiscal/delivery-source-v1.mjs','scripts/fiscal/delivery-vectors-v1.mjs',
    'scripts/fiscal/delivery-check-v1.mjs','scripts/fiscal/validate-delivery-v1.sh',
    'scripts/fiscal/cae-source-v1.mjs','scripts/fiscal/cae-vectors-v1.mjs',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs'])];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'DELIVERY_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'DELIVERY_INITIAL_SCOPE');
}

function lineage(finalRevision) {
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'DELIVERY_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [...metadata,...communication])checkDeliveryMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'DELIVERY_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkDeliveryMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:admittedHash,projectMetadata:checkDeliveryMetadata,
  });
  assert.equal(verified.closureFiles,75,'DELIVERY_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'DELIVERY_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
