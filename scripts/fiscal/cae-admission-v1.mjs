import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {admittedHash,checkCaeMetadata} from '../../tools/architecture/cae-history.mjs';
import {ids,domains,registryFile,intentions,sourceGraph,dependencyFiles} from './cae-source-v1.mjs';

export const sourceCommit='9446c1c3c184efec3f81a401775b00cf56d79057';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Fixed source keys, never a branch inventory or caller-supplied selection.
const approved=[
  ['binding','schema','Bind the frozen fiscal projection to a single outstanding sale obligation.'],
  ['sales','http-private','Read the retained intention and authorize only the exact pending step.'],
  ['issuer','schema','Describe the effective issuer and branch establishment at capture.'],
  ['tax','http-private','Capture effective issuer evidence under current preparation authority.'],
  ['identity','schema','Keep preparation, origin delegation and technical authority distinct.'],
  ['auth','http-private','Isolate CAE workload purposes and preserve the v14 profiles.'],
  ['authority','http-private','Authorize fiscal actions and bind commercial capture to the live attempt.'],
  ['command','commands','Request one laboratory CAE step for the immutable obligation.'],
  ['result','commands','Return its terminal result even when rejection has no document.'],
  ['authorized','events','Announce authorization for corroboration against the retained result.'],
  ['rejected','events','Announce official rejection independently of document identity.'],
  ['reader','schema','Read only the declared command, result and notice delivery profiles.'],
  ['async','documentation','Describe laboratory delivery without activating consumers.'],
  ['state','schema','Distinguish unresolved states from a corroborated terminal result.'],
  ['lookup','http-private','Recover the retained fiscal result without triggering issuance.'],
  ['human','schema','Define configuration, certificate custody and controlled document access.'],
  ['public','http-public','Expose fiscal actions through the authenticated Gateway boundary.'],
  ['delegated','http-private','Check current authority at Fiscal for each delegated action.'],
  ['errors','errors','Register precise fiscal problem codes and internal rejection.'],
  ['policy','policy','Bind authority, custody, deadlines, replay and reconciliation.'],
  ['cases','validation','Exercise synthetic CAE preparation, completion and rejection.']
];
const admittedIds=approved.map(([key])=>ids[key]);
const metadata=[registryFile,...domains.map(domain=>domain+'/index.json')];
const communication=['.github/workflows/ci.yml','fiscal/README.md'];
const initial=[...metadata,...communication,
  'scripts/fiscal/cae-admission-v1.mjs','test/sales/cae-admission-v1.test.mjs',
  'test/sales/cae-v1.test.mjs','tools/architecture/cae-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

// Build the exact admission for review. The live verifier below checks pinned
// bytes and invokes the common closure resolver only once per delivery.
export function expectedMetadata(source) {
  const before=JSON.parse(source(registryFile));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04A'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(row=>row.id),admittedIds,'CAE_INTENTIONS');
  assert.deepEqual(plans,intentions(source),'CAE_INTENTIONS');
  const added=plans.map((plan,index)=>{
    const {id,path,domain,owner,version,operations}=plan;
    const [,surface,purpose]=approved[index];
    const {uriMappings}=sourceGraph(plan,before,source);
    return {id,domain,surface,owner,status:'active',capability:'fiscal.cae',purpose,
      reasonForChange:'F2-04A. Prepare laboratory CAE contracts without activating runtime or production enrollment.',
      retirement:'Stop new requests. Preserve obligations, immutable results, original evidence and recovery.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registryFile,encode(after)],...domains.map(d=>[d+'/index.json',encode(domainIndex(after,d))])]);
}

export function semanticPaths(source) {
  const registry=JSON.parse(source(registryFile));
  return [...new Set([...dependencyFiles(source,registry),'package.json','pnpm-lock.yaml',
    'scripts/fiscal/cae-source-v1.mjs','scripts/fiscal/cae-vectors-v1.mjs',
    'scripts/fiscal/cae-check-v1.mjs','scripts/fiscal/validate-cae-v1.sh',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs'])];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'CAE_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'CAE_INITIAL_SCOPE');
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
  assert(full(first),'CAE_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [...metadata,...communication])checkCaeMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'CAE_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkCaeMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:admittedHash,projectMetadata:checkCaeMetadata,
  });
  assert.equal(verified.closureFiles,99,'CAE_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'CAE_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
