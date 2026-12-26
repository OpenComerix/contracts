import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {assignmentHash,checkAssignmentMetadata} from '../../tools/architecture/electronic-history.mjs';
import {sourceGraph} from './cae-source-v1.mjs';
import {api,base,intentions,registry,schema,semanticPaths} from './assignment-authority-v1.mjs';

export const sourceCommit='84ab30653e9ae7ca1883380e56707461cb523577';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[0-9a-f]{40}$/u.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

const approved=[
  ['identity.cae-authority.schema.v4',schema,'schema','Bind the full assignment set, invocation and effective origin generation to the private decision.'],
  ['identity.cae-authority.v4',api,'http-private','Recheck the initiating device and each affected fiscal assignment before effect, disclosure and replay.'],
];
const admittedIds=approved.map(([id])=>id);
const communication=['.github/workflows/ci.yml','fiscal/README.md'];
const initial=[registry,'identity/index.json',...communication,
  'scripts/fiscal/assignment-authority-admission-v1.mjs','test/sales/assignment-authority-admission-v1.test.mjs',
  'test/sales/assignment-authority-v1.test.mjs','tools/architecture/electronic-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

// Derive the metadata at review time. The verifier checks the reviewed pins
// and the one shared closure directly, without invoking older admissions.
export function expectedMetadata(read){
  const before=JSON.parse(read(registry));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-04UF'||admittedIds.includes(row.id));
  assert.deepEqual(plans.map(p=>p.id),admittedIds,'ASSIGNMENT_INTENTIONS');
  assert.deepEqual(plans,intentions(read),'ASSIGNMENT_INTENTIONS');
  assert.deepEqual(plans.map(p=>p.operations),[[],['checkFiscalAuthorization']],'ASSIGNMENT_OPERATIONS');
  const added=plans.map(({id,path,domain,owner,version,operations},index)=>{
    const [,file,surface,purpose]=approved[index];
    assert.equal(path,file);
    const {uriMappings}=sourceGraph(plans[index],before,read);
    return {id,domain,surface,owner,status:'active',capability:'fiscal.cae',purpose,
      reasonForChange:'F2-04UF. Verify the current membership and commercial device generation across branches. Retain v3 and v18.',
      retirement:'Stop new checks. Preserve prior readers, protected evidence, decisions and original scopes through release and recovery.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(read(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!admittedIds.includes(row.id))};
  return new Map([[registry,encode(after)],['identity/index.json',encode(domainIndex(after,'identity'))]]);
}

export function checkInitial(parents,changes){
  assert.deepEqual(parents,[sourceCommit],'ASSIGNMENT_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'ASSIGNMENT_INITIAL_SCOPE');
}

function lineage(finalRevision){
  assert.deepEqual(git('rev-list','--parents','-n','1',sourceCommit).split(' '),[sourceCommit,base],
    'ASSIGNMENT_SOURCE_PARENT');
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/u);
  assert(full(first),'ASSIGNMENT_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [registry,'identity/index.json',...communication])checkAssignmentMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null){
  assert(finalRevision===null||full(finalRevision),'ASSIGNMENT_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkAssignmentMetadata(path,read(path));
  const verified=verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds,semanticPaths,
    registrySha256:assignmentHash,projectMetadata:checkAssignmentMetadata,
  });
  assert.deepEqual([verified.closureFiles,verified.currentReads,verified.sourceReads],[70,95,82],'ASSIGNMENT_CLOSURE');
  return verified;
}

export function revisionArgument(args,head,ciSha,actions=false){
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'ASSIGNMENT_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
