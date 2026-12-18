import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {admittedHash,checkDiscountMetadata} from '../../tools/architecture/manual-discount-history.mjs';
import {files,registry,domains} from './manual-discount-source-v1.mjs';
import {files as resolved,sourceGraph,declaration} from './resolved-source-v1.mjs';

export const sourceCommit='c3f8745d9f587a94e5ea28651fb7de2ddea036ae';
const root=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value);
const paths=bytes=>bytes.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// The owner inventory is closed. Neither branch contents nor a caller
// supply new paths, IDs or permitted revisions.
const inventory=[
  ['catalog.manual-discount.policy.v1',files.policy,'schema','Define versioned organization policy, scope and restricted changes.'],
  ['catalog.manual-discount.catalog.v1',files.catalog,'schema','Separate the POS observation from private terms and captures.'],
  ['catalog.manual-discount.admin.v1',files.admin,'http-public','Manage policy and observe the required approval through Gateway.'],
  ['catalog.manual-discount.owner.v1',files.owner,'http-private','Check delegated access and obtain one consistent pricing bundle.'],
  ['catalog.manual-discount.change.v1',files.change,'events','Keep the original policy change without dispatch.'],
  ['catalog.manual-discount.consumer.v1',files.consumer,'schema','Accept only the bounded noncritical event extension.'],
  ['catalog.manual-discount.async.v1',files.async,'documentation','Describe the restricted policy event without a live subscriber.'],
  ['catalog.manual-discount.examples.v1',files.examples,'validation','Exercise initial configuration and explicit deactivation.'],
  ['identity.manual-discount.authorization.v1',files.authorization,'schema','Bind the actors, purpose and one final attempt to the pricing terms.'],
  ['identity.manual-discount.authority.v1',files.authority,'http-private','Check delegation, current access and a pending commit binding.'],
  ['identity.internal-auth.v14',files.auth,'http-private','Isolate manual discount workloads and preserve v13 purposes.'],
  ['sales.manual-discount.actions.v1',files.actions,'schema','Define exact approval requests, decisions and private evidence.'],
  ['sales.manual-discount.approvals.v1',files.approvals,'http-public','Request, inspect or decide the complete discount set through Gateway.'],
  ['sales.manual-discount.private.v1',files.private,'http-private','Authorize the discount actions and bind the matching v3 capture.'],
  ['sales.manual-discount.rules.v1',files.rules,'policy','Define commercial limits, authority, evidence and retention.'],
  ['sales.manual-discount.vectors.v1',files.vectors,'validation','Exercise exact authority, allocation and final commitment examples.']
];
const ids=inventory.map(([id])=>id);
const metadata=[registry,...domains.map(domain=>domain+'/index.json')];
const communication=['sales/README.md','.github/workflows/ci.yml'];
const initial=[...metadata,...communication,
  'scripts/sales/manual-discount-admission-v1.mjs','test/sales/manual-discount-admission-v1.test.mjs',
  'test/sales/manual-discount-v1.test.mjs','tools/architecture/manual-discount-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json',
  'tools/architecture/joint-delivery.mjs','test/architecture/joint-delivery.test.mjs'];

export function expectedMetadata(source) {
  const before=JSON.parse(source(registry));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-03C'||ids.includes(row.id));
  assert.deepEqual(plans.map(({id,path,status,materializeIn})=>[id,path,status,materializeIn]),
    inventory.map(([id,path])=>[id,path,'planned','F2-03C']),'DISCOUNT_INTENTIONS');
  const added=plans.map((plan,index)=>{
    const {id,path,version,domain,owner,operations}=plan;
    const [,,surface,purpose]=inventory[index];
    const {uriMappings}=sourceGraph(plan,before,source);
    return {id,domain,surface,owner,status:'active',capability:'sales.manual-discount',purpose,
      reasonForChange:'F2-03C. Define online manual discounts and one restricted policy without activating runtime.',
      retirement:'Deny incompatible discounts. Preserve decisions, accepted facts, policy history and audit evidence.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!ids.includes(row.id))};
  return new Map([[registry,encode(after)],...domains.map(domain=>[domain+'/index.json',encode(domainIndex(after,domain))])]);
}

export function semanticPaths(source) {
  const before=JSON.parse(source(registry));
  const inputs=new Set([
    'package.json','pnpm-lock.yaml',declaration,
    'scripts/sales/manual-discount-source-v1.mjs','scripts/sales/manual-discount-vectors-v1.mjs',
    'scripts/sales/manual-discount-lint-v1.mjs','scripts/sales/manual-discount-types-v1.mjs',
    'scripts/sales/manual-discount-prepare-v1.mjs','scripts/sales/validate-manual-discount-v1.sh',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/resolved-source-v1.mjs',
    'scripts/sales/schema-v2.mjs','scripts/sales/decimal-v2.mjs',
  ]);
  const dependencies=[
    ...Object.values(resolved),
    'common/errors/v13/error-catalog-v13.json','common/errors/v13/error-catalog-v13.schema.json',
    'events/event-envelope-v1.schema.json',
    'sales/http/shared/v2/sales-lifecycle-policy-v2.json','sales/http/shared/v3/sales-protocol-policy-v3.json',
    'sales/http/public/v5/pos-sale-finalization-v5.yaml','sales/http/private/v6/pos-sale-finalization-entry-v6.yaml',
    'sales/http/private/v3/sales-catalog-capture-authority-v3.yaml',
    'sales/events/v3/sales-flow-v3.asyncapi.yaml',
    'identity/http/shared/v1/identity-sales-authority-policy-v1.json',
    'identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
    'identity/http/private/v3/identity-sales-authority-v3.yaml',
    'identity/http/private/v3/identity-sales-temporal-authority-v3.yaml',
    'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'catalog/http/public/v2/catalog-sale-offers-v2.yaml','catalog/http/private/v2/catalog-sale-offers-internal-v2.yaml',
    'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json','catalog/http/shared/v2/catalog-sale-offer-request-v2.schema.json',
  ];
  for(const path of dependencies){
    const row=before.contracts.find(entry=>entry.path===path);
    assert.equal(row?.status,'active','DISCOUNT_DEPENDENCY:'+path);
    const selection={version:row.version,operations:[],pointers:['']};
    for(const file of resolveSelection(source,row,selection,before).files)inputs.add(file.path);
  }
  return [...inputs];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'DISCOUNT_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initial].sort(),'DISCOUNT_INITIAL_SCOPE');
}

function lineage(finalRevision) {
  if(finalRevision===null){
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/);
  assert(full(first),'DISCOUNT_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision){
    const original=createGitReader()(root,first);
    for(const path of [...metadata,...communication])checkDiscountMetadata(path,original(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'DISCOUNT_REVISION');
  lineage(finalRevision);
  const read=finalRevision===null?worktreeReader(root):createGitReader()(root,finalRevision);
  for(const path of communication)checkDiscountMetadata(path,read(path));
  return verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds:ids,semanticPaths,
    registrySha256:admittedHash,projectMetadata:checkDiscountMetadata,
  });
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length&&ciSha===undefined&&!actions)return null;
  assert(args.length===2&&args[0]==='--revision'&&full(args[1])&&args[1]===head&&
    (ciSha===undefined?!actions:args[1]===ciSha),'DISCOUNT_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
