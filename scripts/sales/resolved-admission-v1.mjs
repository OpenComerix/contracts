import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {resolveSelection,worktreeReader} from '../../tools/architecture/graph.mjs';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {checkResolvedCommunication} from '../../tools/architecture/resolved-sale-history.mjs';
import {verifyJointDelivery} from '../../tools/architecture/joint-delivery.mjs';
import {files,sourceGraph,declaration,registryFile,domains} from './resolved-source-v1.mjs';

export const sourceCommit='5fc642acc40d10ce4284065e4f66337776c7a71b';
const root=fileURLToPath(new URL('../../',import.meta.url));
const gitReader=createGitReader();
const git=(...args)=>execFileSync('git',['-C',root,'--no-replace-objects',...args],
  {encoding:'utf8',windowsHide:true}).trimEnd();
const full=value=>typeof value==='string' && /^[0-9a-f]{40}$/.test(value);
const paths=output=>output.split('\0').filter(Boolean);
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');

// Fixed inventory in source order. No caller, branch or candidate can add an id.
const approved=[
  ['sales.resolved-sale.intent.v6',files.intent,'schema','Separate local proposal, review and explicit confirmation.'],
  ['sales.resolved-sale.read.v6',files.read,'schema','Separate commercial recovery from restricted history.'],
  ['sales.resolved-sale.fact.v6',files.fact,'schema','Freeze commercial allocation and resolved fiscal evidence.'],
  ['sales.resolved-sale.policy.v6',files.policy,'policy','Bind authority, calculation, replay, privacy and recovery rules.'],
  ['sales.resolved-sale.public.v6',files.public,'http-public','Confirm a reviewed cash sale through Gateway.'],
  ['sales.resolved-sale.private.v7',files.private,'http-private','Verify entry and final authority before accepting one intention.'],
  ['sales.resolved-sale.history.v6',files.history,'http-public','Recover commercial results and authorize restricted reads separately.'],
  ['sales.resolved-sale.internal.v7',files.internal,'http-private','Serve scoped projections, resumptions and retained originals.'],
  ['sales.resolved-sale.event.v4',files.event,'events','Publish a single immutable resolved completion.'],
  ['sales.resolved-sale.consumer.v4',files.consumer,'schema','Read v4 with only the declared noncritical extension.'],
  ['sales.resolved-sale.async.v4',files.async,'documentation','Describe completion delivery without activating readers.'],
  ['identity.resolved-sale.identity.v6',files.identity,'schema','Bind the attempt, canonical request, captures, discount and approval.'],
  ['identity.internal-auth.v13',files.auth,'http-private','Preserve v12 and isolate four fresh workload combinations.'],
  ['identity.resolved-sale.authority.v6',files.authority,'http-private','Authorize entry, owner reads and final commitment separately.'],
  ['catalog.resolved-sale.cat.v3',files.cat,'schema','Freeze versioned effective commercial conditions for one capture.'],
  ['catalog.resolved-sale.catalog.v3',files.catalog,'http-private','Resolve grouped catalog terms on an authorized preparation.'],
  ['tax-compliance.resolved-sale.tax.v2',files.tax,'schema','Preserve the effective issuer and civil validity boundaries.'],
  ['tax-compliance.resolved-sale.issuer.v2',files.issuer,'http-private','Capture the issuer for one private Sales attempt.'],
  ['business-partners.resolved-sale.party.v2',files.party,'schema','Bind minimal recipient evidence to the selected customer and total.'],
  ['business-partners.resolved-sale.recipient.v2',files.recipient,'http-private','Capture the recipient for one private Sales attempt.'],
  ['sales.resolved-sale.fixtures.v1',files.fixtures,'validation','Exercise review, decisions, allocations and fiscal boundaries.'],
  ['sales.resolved-sale.sample.v1',files.sample,'validation','Exercise a synthetic resolved completion and recovery.'],
  ['catalog.resolved-sale.offer.v3',files.offer,'schema','Expose observable sale terms without private discount limits.'],
  ['catalog.resolved-sale.search.v3',files.search,'http-public','Read the sale offer through Gateway without accepting a sale.'],
  ['catalog.resolved-sale.lookup.v3',files.lookup,'http-private','Return the delegated sale offer with observable conditions.'],
];
const ids=approved.map(([id])=>id);
const metadataPaths=[registryFile,...domains.map(domain=>domain+'/index.json')];
const communication=['sales/README.md','.github/workflows/ci.yml'];
const initialPaths=[...metadataPaths,...communication,
  'scripts/sales/resolved-admission-v1.mjs','test/sales/resolved-admission-v1.test.mjs',
  'test/sales/resolved-sale-v1.test.mjs','tools/architecture/resolved-sale-history.mjs',
  'tools/architecture/validation-history.mjs','tools/architecture/validation-tooling.json'];

export function expectedMetadata(source) {
  const before=JSON.parse(source(registryFile));
  const plans=before.planned.filter(row=>row.materializeIn==='F2-03A'||ids.includes(row.id));
  assert.deepEqual(plans.map(({id,path,status,materializeIn})=>[id,path,status,materializeIn]),
    approved.map(([id,path])=>[id,path,'planned','F2-03A']),'RESOLVED_INTENTIONS');
  const added=plans.map((plan,index)=>{
    const {id,path,version,domain,owner,operations}=plan;
    const [,,surface,purpose]=approved[index];
    const {uriMappings}=sourceGraph(plan,before,source);
    return {id,domain,surface,owner,status:'active',capability:'sales.resolved-sale',purpose,
      reasonForChange:'F2-03A. Prepare compatible cash sales with resolved captures without activating runtime.',
      retirement:'Stop incompatible confirmations. Preserve accepted receipts, effects, snapshots and restricted history.',
      version,path,commit:sourceCommit,tag:null,tagObject:null,sha256:sha256(source(path)),operations,uriMappings};
  });
  const after={...before,contracts:[...before.contracts,...added],
    planned:before.planned.filter(row=>!ids.includes(row.id))};
  return new Map([[registryFile,encode(after)],
    ...domains.map(domain=>[domain+'/index.json',encode(domainIndex(after,domain))])]);
}

// Dependencies outside the 25 reference closures, including vector inputs and owner rules.
export function semanticPaths(source) {
  const before=JSON.parse(source(registryFile));
  const inputs=new Set([declaration,'package.json','pnpm-lock.yaml',
    'scripts/sales/resolved-source-v1.mjs','scripts/sales/resolved-vectors-v1.mjs',
    'scripts/sales/resolved-lint-v1.mjs','scripts/sales/resolved-types-v1.mjs',
    'scripts/sales/resolved-prepare-v1.mjs','scripts/sales/validate-resolved-v1.sh',
    'scripts/sales/schema-v2.mjs','scripts/sales/decimal-v2.mjs','scripts/sales/fiscal-v2.mjs',
    'scripts/sales/finalization-stream-v1.mjs','sales/fixtures/finalization-stream/v1/cases.json',
    'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json','sales/fixtures/validation/v2/accepted.json',
    'business-partners/fixtures/parties/v1/cases.json','identity/fixtures/sales-authority/v1/human.json',
    'catalog/fixtures/sale-offers/v2/barcode.json','sales/fixtures/iana-time-zones/v1/cases.json',
    ...['pending','exempt','not_taxable','included-multi-cent','included-three-line-tie','multi','vat']
      .map(name=>'sales/fixtures/completion/v2/'+name+'.json'),
  ]);
  const dependencies=[
    'common/errors/v13/error-catalog-v13.json','common/errors/v13/error-catalog-v13.schema.json',
    'sales/http/shared/v2/sales-lifecycle-policy-v2.json','sales/http/shared/v3/sales-protocol-policy-v3.json',
    'sales/http/public/v5/pos-sale-finalization-v5.yaml','sales/http/private/v6/pos-sale-finalization-entry-v6.yaml',
    'sales/http/public/v3/sales-browser-reads-v3.yaml','sales/http/public/v3/pos-sales-v3.yaml',
    'sales/http/private/v3/pos-sales-internal-v3.yaml','sales/http/private/v3/sales-catalog-capture-authority-v3.yaml',
    'sales/events/v2/sales-flow-v2.asyncapi.yaml','sales/events/v3/sales-flow-v3.asyncapi.yaml',
    'sales/events/v2/sales.sale.completed.v2.consumer.schema.json',
    'identity/http/private/v12/identity-internal-auth-v12.yaml',
    'identity/http/private/v3/identity-sales-authority-v3.yaml',
    'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'identity/http/shared/v1/identity-sales-authority-policy-v1.json',
    'identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
    'identity/http/private/v1/identity-parties-authority-v1.yaml',
    'identity/http/private/v2/identity-tax-profile-authority-v2.yaml',
    'catalog/http/private/v2/catalog-sale-capture-v2.yaml','catalog/http/public/v2/catalog-sale-offers-v2.yaml',
    'catalog/http/private/v2/catalog-sale-offers-internal-v2.yaml',
    'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json','catalog/http/shared/v2/catalog-sale-offer-request-v2.schema.json',
    'tax-compliance/http/private/v1/tax-profile-v1.yaml','tax-compliance/http/shared/v1/tax-profile-policy-v1.json',
    'tax-compliance/http/shared/v2/tax-profile-policy-v2.json',
    'business-partners/http/private/v1/parties-v1.yaml','business-partners/http/shared/v1/parties-policy-v1.json',
    ...['inventory.post-sale-stock','inventory.compensate-sale-stock','finance.record-sale-cash']
      .flatMap(name=>['','.result'].map(suffix=>name.split('.')[0]+'/commands/v1/'+name+suffix+'.v1.schema.json')),
  ];
  for(const path of dependencies) {
    const row=before.contracts.find(r=>r.path===path);
    assert.equal(row?.status,'active','RESOLVED_DEPENDENCY:'+path);
    const selection={version:row.version,operations:[],pointers:['']};
    for(const file of resolveSelection(source,row,selection,before).files)inputs.add(file.path);
  }
  return [...inputs];
}

export function checkInitial(parents,changes) {
  assert.deepEqual(parents,[sourceCommit],'RESOLVED_INITIAL_PARENT');
  assert.deepEqual([...changes].sort(),[...initialPaths].sort(),'RESOLVED_INITIAL_SCOPE');
}

export function checkMetadata(expected,path,bytes) {
  if(expected.has(path))assert(expected.get(path).equals(bytes),'RESOLVED_METADATA:'+path);
  return bytes;
}

function verifyLineage(finalRevision,metadata) {
  if(finalRevision===null) {
    checkInitial([git('rev-parse','HEAD')],[
      ...paths(git('diff','--no-renames','--name-only','-z','HEAD','--')),
      ...paths(git('ls-files','--others','--exclude-standard','-z'))]);
    return;
  }
  const [first]=git('rev-list','--first-parent','--ancestry-path','--reverse',
    sourceCommit+'..'+finalRevision).split(/\r?\n/);
  assert(full(first),'RESOLVED_INITIAL_REVISION');
  checkInitial(git('rev-list','--parents','-n','1',first).split(' ').slice(1),
    paths(git('diff','--no-renames','--name-only','-z',sourceCommit,first)));
  if(first!==finalRevision) {
    const initial=gitReader(root,first);
    for(const path of metadataPaths)checkMetadata(metadata,path,initial(path));
  }
}

export function verifyAdmission(finalRevision=null) {
  assert(finalRevision===null||full(finalRevision),'RESOLVED_REVISION');
  const source=gitReader(root,sourceCommit);
  const metadata=expectedMetadata(source);
  verifyLineage(finalRevision,metadata);
  const candidate=finalRevision===null?worktreeReader(root):undefined;
  const read=candidate??gitReader(root,finalRevision);
  checkResolvedCommunication(path=>beforeDiscount(path,read(path)));
  return verifyJointDelivery({
    root,sourceCommit,finalRevision,admittedIds:ids,readCurrent:candidate,semanticPaths:semanticPaths(source),
    registrySha256:sha256(metadata.get(registryFile)),
    projectMetadata:(path,bytes)=>checkMetadata(metadata,path,beforeDiscount(path,bytes)),
  });
}

export function revisionArgument(args,head,ciSha,actions=false) {
  if(!args.length && ciSha===undefined && !actions)return null;
  assert(args.length===2 && args[0]==='--revision' && full(args[1]) && args[1]===head &&
    (ciSha===undefined?!actions:args[1]===ciSha),'RESOLVED_CHECKOUT_SHA');
  return args[1];
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const revision=revisionArgument(process.argv.slice(2),git('rev-parse','HEAD'),
    process.env.GITHUB_SHA,process.env.GITHUB_ACTIONS==='true');
  console.log(JSON.stringify(verifyAdmission(revision)));
}
