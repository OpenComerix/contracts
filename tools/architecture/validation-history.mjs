import {projectOperationalFile,projectOperationalDocument,withOperationalScope} from '../../scripts/identity/operational-context-history-v1.mjs';
import assert from 'node:assert/strict';
import { projectSaleOfferConsumerDocument, projectSaleOfferConsumerFile, saleOfferConsumerBase, saleOfferConsumerPaths } from './sale-offer-consumer-exports.mjs';
import { normalizeCashPreparationCheckout } from './cash-preparation-source-history.mjs';
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {execFileSync} from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { createGitReader, gitSourceIdentity } from './git-source.mjs';
import reviewedTooling from './validation-tooling.json' with { type: 'json' };
import {cashConsumerBase,projectCashConsumerFile,projectCashConsumerDocument,withCashConsumerScope} from '../../scripts/finance/cash-consumer-v1.mjs';
import {withPreparationScope} from '../../scripts/sales/preparation-history-v1.mjs';
import {withRecoveryScope} from '../../scripts/sales/recovery-consumer-v1.mjs';
import {projectPwaTelemetryFile,projectPwaTelemetryDocument,pwaTelemetryHistoricalPaths,includeLaterAdmissionPaths} from '../../scripts/observability/pwa-telemetry-history-v1.mjs';
import {includeCompletedTypesPaths,projectCompletedTypesFile} from '../../scripts/sales/completed-v3-types-history.mjs';
import {beforeInternalAuthV3,includeInternalAuthV3Paths,projectExtendedIdentityIndex} from '../../scripts/identity/internal-auth-v3-history.mjs';
import {consumerExportBase,consumerExportHashes,projectPreparationWindowConsumerDocument,projectPreparationWindowConsumerFile} from '../../scripts/sales/preparation-window-consumer-exports.mjs';

const root = path.resolve(import.meta.dirname, '../..');
// Reviewed inputs, independent of the mutable checkout and future commits.
export const reviewedValidationRevision = '8dd4306d1142abf34bb43ed6db7c99473f1c5c5b';
export const reviewedCandidateRevision = '062453a717bc49d08b4816fa8e630ea63fcdd64d';
const reviewedInputs = Object.freeze([reviewedValidationRevision,
  '0bff3a242784599c400875f37e1c2d3ef64f4538',
  'fcfbeba3f99c10b292ece4db2452ace71e66d093',
  '7cd2b548fb909c5eff47d0319c162c498ee68e92',
  'a4919ed4ed90fe478b88c43a418cb4d6500a6948',
  '67cb6f9e45904f5a142912c60aafe08cda851c55', reviewedCandidateRevision]);
const reader = createGitReader(), readers = new Map();
const ancestry = new Map();
function canProject(from,revision) {
  if(from===revision)return true;
  const key=from+':'+revision;
  if(!ancestry.has(key)) {
    let result=true;
    try {execFileSync('git',['-C',root,'merge-base','--is-ancestor',revision,from],
      {windowsHide:true,stdio:['ignore','pipe','pipe']});}
    catch(error){if(error.status!==1)throw error;result=false;}
    if(ancestry.size>=128)ancestry.delete(ancestry.keys().next().value);
    ancestry.set(key,result);
  }
  return ancestry.get(key);
}
const source = revision => {
  if (!readers.has(revision)) readers.set(revision, reader(root, revision));
  return readers.get(revision);
};
const text = bytes => new TextDecoder('utf-8', { fatal: true }).decode(bytes).replaceAll('\r\n', '\n');
// One closed candidate delta; this is not a registry admission. Each supplied
// value is hashed afresh, without reading or approving another live input.
export const reuseCandidateBase = 'e80e760d0ba9f4194beb38a6c385ee35b9675e53';
export const reuseCandidateFiles = Object.freeze([
  '.github/workflows/ci.yml', 'identity/README.md', 'identity/index.json',
  'registry/README.md', 'registry/contracts.json', 'test/ci/github-v1.test.mjs',
  'scripts/inventory/capture-authority-v2.mjs',
  'scripts/inventory/capture-authority-v2-admission.mjs',
  'test/sales/inventory-step-consumer-v1.test.mjs',
  'test/inventory/capture-authority-v2-admission.test.mjs',
  'identity/http/private/v2/identity-internal-auth-v2.yaml',
  'identity/http/shared/v2/identity-workload-token-reuse-policy-v2.json',
  'identity/http/shared/v2/identity-workload-token-reuse-policy-v2.schema.json',
  'identity/fixtures/internal-auth/v2/policy-cases-v2.json',
  'scripts/identity/validate-internal-auth-v2.mjs',
  'scripts/identity/validate-internal-auth-v2.sh',
  'test/identity/internal-auth-v2.test.mjs',
  'test/architecture/internal-auth-v2-history.test.mjs',
  'scripts/identity/internal-auth-v2-admission.mjs',
  'test/identity/internal-auth-v2-admission.test.mjs',
  'registry/consumers/identity-tenancy.json',
  'registry/consumers/inventory.json',
  'registry/consumers/sales-pos.json',
  'scripts/identity/workload-reuse-consumers-v2.mjs',
  'test/identity/workload-reuse-consumers-v2.test.mjs',
]);
const reuseProjectionFiles = new Set([...reuseCandidateFiles.slice(0, 10),
  'registry/consumers/identity-tenancy.json','registry/consumers/inventory.json','registry/consumers/sales-pos.json']);
const reuseAdmissionIds=new Set(['identity.internal-auth.v2','identity.workload-token-reuse.policy.v2',
  'identity.workload-token-reuse.schema.v2','identity.internal-auth.fixtures.v2']);
// BEGIN H1A V2 CANDIDATE HASHES
const reuseCandidateHashes = Object.freeze({
  ".github/workflows/ci.yml": "4580859c505a8e486651aa589d1485cb9bcf51344a622cf31509d0b5191f30e5",
  "identity/README.md": "8f1bf2be9032334d2c00370adeb51ea101ac7a4466874731764b879dc977eeef",
  "identity/index.json": "ebb11a8f79e6197134e1c0c5a757e7833890296b39a5742d7861dbac21e3d67a",
  "registry/README.md": "4cb61988f4610010869f9239c7e78720629eda66ebee2d8291adec39e7915b61",
  "registry/contracts.json": "fd1bde22796faf19eea46b65bc60ffa33004748960efb73c804fd7106d600c09",
  "test/ci/github-v1.test.mjs": "cebe67c658a9297ba9061505eda49ef4a94b92e7afb78e02a9645893e7b2a9f1",
  "scripts/inventory/capture-authority-v2.mjs": "bc3425cea375e780f2704d335925b6bac966bfd42f602426f9f0dfe2c33f19e6",
  "scripts/inventory/capture-authority-v2-admission.mjs": "c14a57b6c1f5dbbbc8e1fda75cda5251b75a6be1618449b14092f6b3bad61914",
  "test/sales/inventory-step-consumer-v1.test.mjs": "992f29d61f49fb6d32739aed84747836a11046c02e7a0cc3689c005144cde5d5",
  "test/inventory/capture-authority-v2-admission.test.mjs": "5ee18c7625b4abceca4b76a330c02f890f84910afa8a2a4372ed27a824e713f6",
  "identity/http/private/v2/identity-internal-auth-v2.yaml": "9afcacee5d576d7cec1cfd94fb39d3eb29f4ce6a2a64301dc93cf8ef16229cf3",
  "identity/http/shared/v2/identity-workload-token-reuse-policy-v2.json": "efd4ed4579316272c372f8ee96e0986db35ce1c11724b3407589d51017efd411",
  "identity/http/shared/v2/identity-workload-token-reuse-policy-v2.schema.json": "8b2bcf34265b72513fd8d9b2aaceb93d76c8de1ac784f0601711e7cc7a689338",
  "identity/fixtures/internal-auth/v2/policy-cases-v2.json": "e74e406b8235ab1238ceb72edb7e7d509b5f151977dc42c8580360ff0225adb6",
  "scripts/identity/validate-internal-auth-v2.mjs": "0d78b1af7392c66a74928529a1a7728936a1d9fdb06580f040f24a948d261ea3",
  "scripts/identity/validate-internal-auth-v2.sh": "04e39db4307136278ecc90bc897a3b2b0704f9425726ef27551cb3e06997a0db",
  "test/identity/internal-auth-v2.test.mjs": "f1f9100ed85d6a62b45c2c5128cee48275297a0af189be772eba78c535baa6a3",
  "test/architecture/internal-auth-v2-history.test.mjs": "038096bf4073804623774b87649fa875019738a0bc7f1ae3b269a29a76e08344",
  "scripts/identity/internal-auth-v2-admission.mjs": "fdd19db5a25aa256cce93a64356e1da10adc0fb2354e9a2167b995453c194dde",
  "test/identity/internal-auth-v2-admission.test.mjs": "bc34acaf35b84db78e6995ecc8a4324c0478864d40c0576cb1c9861be9edba6f",
  "registry/consumers/identity-tenancy.json": "d93e3973865ea284cd7563f7956c2cef00d820cca62ab2576b268f919627177e",
  "registry/consumers/inventory.json": "5e4de1647a8f2783161fd4391691c03dcf7c76abfc7334c6e7ce2ebb351de072",
  "registry/consumers/sales-pos.json": "bf8c21a4c511ea04beede911cf04d912d7ec301bc582cae768508dd45665223d",
  "scripts/identity/workload-reuse-consumers-v2.mjs": "51e4e2e230078d27bd1b43f2784826d3ccf3ee992bdd6447256f85cf53c371ea",
  "test/identity/workload-reuse-consumers-v2.test.mjs": "6a561f1597375cdc99e11f920753c602e2a033da4713f352a65f36764cdd2a43"
});
// END H1A V2 CANDIDATE HASHES
const textHash = bytes => createHash('sha256').update(text(bytes)).digest('hex');
// These tests already belong to the capture and H1A scopes. Keep both
// historical guards intact and require the current pair in the live gate.
const workflowTest = 'test/ci/github-v1.test.mjs';
const captureTest = 'test/inventory/capture-authority-v2.test.mjs';
const matrixHashes = Object.freeze({
  [workflowTest]: '866a6ed56d16aa7251950bf8c65b0d4e51731165394226de9393277f96fbed0f',
  [captureTest]: '85639c5d61795bcca1c9431558241ffe49467dcf5063106fbb11e0bfeb64d8e8',
});
function projectMatrixTest(file, bytes) {
  if (!Object.hasOwn(matrixHashes, file) || textHash(bytes) !== matrixHashes[file]) return bytes;
  return source('e6ea3d4176a9c518d80f8eaa46e2a1f9c69c80a9')(file);
}
// Adapt only this reviewed test; frozen H1A expectations remain unchanged.
const admissionTest = 'test/inventory/capture-authority-v2-admission.test.mjs';
function projectAdmissionTest(file, bytes) {
  if (file !== admissionTest || textHash(bytes) !== toolingHashes[file]) return bytes;
  return source('00ab063c7772901036d16856000c2a055c385786')(file);
}
export function projectReuseCandidateFile(file, bytes) {
  bytes = projectMatrixTest(file, bytes);
  bytes=projectPwaTelemetryFile(file,bytes);
  bytes=projectAdmissionTest(file,bytes);
  bytes=projectOperationalFile(file,bytes);
  bytes=projectCashConsumerFile(file,bytes);
  if (!reuseProjectionFiles.has(file) || textHash(bytes) !== reuseCandidateHashes[file]) return bytes;
  return Buffer.from(source(reuseCandidateBase)(file));
}
// A native reader proves the entire immutable revision. A wrapped reader
// must instead prove one coherent tooling set for the reviewed Identity cut.
const matrixBase = '5fb024edb0e12dbbf85d9eacb7d473abcf2048d2';
const id02Admission = 'c6739731d8f94916014039bc98f3b736af79a594';
const identityCuts = [
  '1b39f102ba453b2040dffccf030096fb8679d705', id02Admission,
  '56b861d13c483eafdfa69a08b5f7b58a9dd788eb', 'b0c742ca4cebdf70afffd2bf8b6dbb485c059186',
];
const id02Test = 'test/identity/internal-auth-v3-admission.test.mjs';
function repositoryWorkflow(read, registry, admission, extendedId02, local) {
  const identity = !local && gitSourceIdentity(read);
  if (identity) {
    assert.equal(identity.root, realpathSync(root), 'H1A_V2_REPOSITORY_ROOT');
    try {
      execFileSync('git', ['-C', root, '--no-replace-objects', 'merge-base', '--is-ancestor',
        identity.revision, matrixBase], { windowsHide: true, stdio: 'pipe' });
    } catch (error) {
      if (error.status === 1) return;
      throw error;
    }
    return source(matrixBase)(workflowTest);
  }
  const cut = !local && identityCuts.find(revision => source(revision)('registry/contracts.json').equals(registry));
  if (!cut && !extendedId02) return;
  const initial = source(cut || id02Admission);
  const helper = 'tools/architecture/validation-history.mjs';
  const fixture = 'test/ci/pwa-telemetry-admission-v1.test.mjs';
  const verifier = read(helper);
  if (!local && initial(helper).equals(verifier)) {
    if (admission) assert(admission.equals(initial(id02Test)), 'ID02_TOOLING:' + id02Test);
    for (const file of [captureTest, toolingReference, fixture])
      assert(Buffer.from(read(file)).equals(initial(file)), 'ID02_TOOLING:' + file);
    return initial(workflowTest);
  }
  if (admission) assert.equal(textHash(admission), textHash(source(matrixBase)(id02Test)), 'ID02_TOOLING:' + id02Test);
  assert.equal(textHash(read(captureTest)), matrixHashes[captureTest], 'ID02_TOOLING:' + captureTest);
  assert.equal(text(read(toolingReference)), toolingReferenceText, 'ID02_TOOLING:' + toolingReference);
  assert.equal(toolingFingerprint(helper, verifier), toolingHashes[helper], 'ID02_TOOLING:' + helper);
  assert.equal(toolingFingerprint(fixture, read(fixture)), toolingHashes[fixture], 'ID02_TOOLING:' + fixture);
}
// Only callers checking repository paths need the additions to the live tree.
export function withRepositoryValidationScope(paths, readSource, { local = false } = {}) {
  const read = local ? file => normalizeCashPreparationCheckout(file, readSource(file)) : readSource;
  const registryFile = 'registry/contracts.json';
  const registry = read(registryFile);
  const pwaPaths = pwaTelemetryHistoricalPaths(registry);
  const candidates = new Set([...paths, ...pwaPaths]);
  let admission;
  const extendedRegistry = includeInternalAuthV3Paths(candidates, registry, file => {
    const bytes = read(file);
    if (file === id02Test) admission = Buffer.from(bytes);
    return bytes;
  });
  const id03 = extendedRegistry && (extendedRegistry.planned.some(row => row.materializeIn === 'ID-03') ||
    extendedRegistry.contracts.some(row => row.id === 'identity.internal-auth.v4'));
  const historicalWorkflow = repositoryWorkflow(read, registry, admission, extendedRegistry && !id03, local);
  const allowed = checkReuseCandidateScope(candidates, file => {
    if (file === registryFile) return registry;
    const bytes = read(file);
    if (id03 && file === 'identity/README.md') return beforeInternalAuthV3(file, bytes);
    return file === 'identity/index.json' && extendedRegistry
      ? projectExtendedIdentityIndex(bytes, extendedRegistry) : bytes;
  }, historicalWorkflow);
  if (pwaPaths.length) includeLaterAdmissionPaths(allowed, registry);
  includeCompletedTypesPaths(allowed, read);
  return allowed;
}
export function withReuseCandidateScope(paths, read) {
  return checkReuseCandidateScope(paths, read);
}
function checkReuseCandidateScope(paths, read, historicalWorkflow) {
  return withOperationalScope(paths,read,(paths,read)=>{
  // A synchronous invocation reads each current input once. Neither these
  // bytes nor successful checks survive this call or become cached approval.
  const suppliedRead=read,live=new Map();
  const rawRead=file=>{
    if(!live.has(file))live.set(file,suppliedRead(file));
    return live.get(file);
  };
  paths=[...withPreparationScope(paths,rawRead)];
  const currentRegistry=rawRead('registry/contracts.json');
  const cashApplied=projectCashConsumerFile('registry/contracts.json',currentRegistry)!==currentRegistry;
  paths=[...withCashConsumerScope(paths,rawRead)];
  if(cashApplied)for(const file of ['scripts/finance/cash-consumer-v1.mjs','test/finance/cash-consumer-v1.test.mjs'])
    assert.equal(toolingFingerprint(file,rawRead(file)),toolingHashes[file],'CASH_SCOPE_TOOLING:'+file);
  read=file=>projectAdmissionTest(file,projectCashConsumerFile(file,rawRead(file)));
  const registry = read('registry/contracts.json');
  if (textHash(registry) !== reuseCandidateHashes['registry/contracts.json']) {
    const value = JSON.parse(text(registry));
    assert(!value.planned?.some(row => row.materializeIn === 'F1-ECO-M6')&&
      !value.contracts?.some(row=>reuseAdmissionIds.has(row.id)), 'H1A_V2_SCOPE_REGISTRY');
    return new Set(paths);
  }
  paths=[...withRecoveryScope(paths,rawRead)];
  assert.deepEqual(Object.keys(reuseCandidateHashes), reuseCandidateFiles, 'H1A_V2_SCOPE_INVENTORY');
  for (const file of reuseCandidateFiles) {
    const bytes = file === 'registry/contracts.json' ? registry : read(file);
    if (file === workflowTest) {
      if (historicalWorkflow) assert(Buffer.from(bytes).equals(historicalWorkflow), 'H1A_V2_SCOPE_BYTES:' + file);
      else assert.equal(textHash(bytes), matrixHashes[file], 'H1A_V2_SCOPE_BYTES:' + file);
    }
    assert.equal(textHash(projectMatrixTest(file, bytes)), reuseCandidateHashes[file], 'H1A_V2_SCOPE_BYTES:' + file);
  }
  return new Set([...paths, ...reuseCandidateFiles]);
  });
}
function isReuseCandidateDocument(file, value) {
  value=projectCashConsumerDocument(file,value);
  if (!reuseProjectionFiles.has(file) || !file.endsWith('.json')) return false;
  try {
    const encoded = JSON.stringify(value, null, 2) + '\n';
    return isDeepStrictEqual(value, JSON.parse(encoded)) &&
      createHash('sha256').update(encoded).digest('hex') === reuseCandidateHashes[file];
  } catch { return false; }
}
export function projectReuseCandidateDocument(file, value) {
  value=projectPwaTelemetryDocument(file,value);
  value=projectOperationalDocument(file,value);
  value=projectCashConsumerDocument(file,value);
  return isReuseCandidateDocument(file, value) ? JSON.parse(source(reuseCandidateBase)(file)) : value;
}
const metadata = new Set([
  'scripts/finance/run-gate-v1.mjs',
  'registry/contracts.json', 'registry/consumers/index.json',
  ...['gateway-bff', 'identity-tenancy', 'notifications', 'web-pos', 'catalog-pricing', 'sales-pos', 'inventory']
    .map(service => 'registry/consumers/' + service + '.json'),
  ...['inventory', 'identity', 'catalog', 'sales', 'finance', 'common'].flatMap(domain => [domain + '/index.json', domain + '/README.md']),
  'registry/README.md',
  '.gitignore', 'README.md', '.gitlab-ci.yml',
  'scripts/catalog/catalog-consumption-v1-registry.mjs', 'scripts/catalog/catalog-delivery-v1-registry.mjs',
  'scripts/catalog/catalog-foundation-v1-registry.mjs', 'scripts/catalog/catalog-lifecycle-v1-registry.mjs',
  'scripts/catalog/catalog-operational-recovery-v1-registry.mjs', 'scripts/catalog/catalog-runtime-v1-registry.mjs',
  'scripts/identity/catalog-workload-consumers-v2-registry.mjs', 'scripts/identity/catalog-workload-profiles-v2-registry.mjs',
  'scripts/validate-gateway-identity-policy-v2.mjs', 'scripts/validate-gateway-identity-policy.mjs',
  'test/architecture/asyncapi-admission-v1.test.mjs', 'test/architecture/catalog-consumption.test.mjs',
  'test/architecture/catalog-delivery.test.mjs', 'test/architecture/catalog-lifecycle.test.mjs',
  'test/architecture/catalog-operational-recovery.test.mjs', 'test/architecture/catalog-workload-consumers-v2.test.mjs',
  'test/architecture/identity-producer-admission.test.mjs', 'test/catalog/asyncapi-preservation-v1.test.mjs',
  'test/catalog/history-protection-v1.test.mjs', 'test/identity/candidate-preservation.test.mjs',
  'test/identity/catalog-workload-profiles-admission-v2.test.mjs', 'test/support/f1-10a-scope.mjs',
  'tools/architecture/graph.mjs', 'tools/architecture/layout.mjs',
  'scripts/inventory/candidate-v1.mjs', 'test/inventory/package-v1.test.mjs',
  'scripts/finance/reviewed-package-v1.mjs', 'scripts/sales/reviewed-package-v2.mjs',
  'scripts/sales/release-v1.mjs', 'scripts/identity/inventory-authority-v1-1.mjs',
]);
function optional(read, file) {
  try { return read(file); }
  catch (error) {
    if (error.message === 'GIT_SOURCE_NOT_BLOB:' + file) return undefined;
    throw error;
  }
}
// A metadata projection proves this one supplied value, never another file or
// the state of the checkout. Unchanged historical bytes need no adaptation.
export function projectReviewedFile(revision, file, bytes) {
  if (saleOfferConsumerPaths.includes(file) && canProject(saleOfferConsumerBase, revision))
    bytes = projectSaleOfferConsumerFile(file, bytes);
  if (Object.hasOwn(consumerExportHashes,file)&&canProject(consumerExportBase,revision)) bytes=projectPreparationWindowConsumerFile(file,bytes);
  const previous = optional(source(revision), file);
  if (previous && text(bytes) === text(previous)) return bytes;
  if (!previous) return undefined;
  const beforeTypes = projectCompletedTypesFile(file, bytes);
  if (beforeTypes !== bytes && text(beforeTypes) === text(previous)) return previous;
  bytes = beforeTypes;
  if(metadata.has(file)&&projectCashConsumerFile(file,bytes)!==bytes&&canProject(cashConsumerBase,revision))return previous;
  if (metadata.has(file) && projectReuseCandidateFile(file, bytes) !== bytes &&
      canProject(reuseCandidateBase, revision)) return previous;
  for(const from of file === '.gitlab-ci.yml'
    ? ['4ebc146e7be83713f39a72384bd0dfb7a1575616',...reviewedInputs] : reviewedInputs) {
    const expected=optional(source(from),file);
    if(expected&&text(bytes)===text(expected)&&canProject(from,revision))return metadata.has(file)?previous:undefined;
  }
  return undefined;
}
export function projectReviewedSnapshot(revision, snapshot) {
  const service = snapshot?.manifest?.service;
  if (typeof service !== 'string' || !/^[a-z-]+$/.test(service)) return snapshot;
  const file = 'registry/consumers/' + service + '.json';
  if (!metadata.has(file)) return snapshot;
  if (saleOfferConsumerPaths.includes(file) && canProject(saleOfferConsumerBase, revision))
    snapshot = projectSaleOfferConsumerDocument(file, snapshot);
  if (Object.hasOwn(consumerExportHashes,file)&&canProject(consumerExportBase,revision) &&
      projectPreparationWindowConsumerDocument(file,snapshot)!==snapshot) {
    const previous=optional(source(revision),file);
    if (previous) return JSON.parse(previous);
  }
  if (isReuseCandidateDocument(file,snapshot) && canProject(reuseCandidateBase,revision))
    return JSON.parse(source(revision)(file));
  for (const from of reviewedInputs) {
    const bytes = optional(source(from), file);
    if (!bytes || !isDeepStrictEqual(snapshot, JSON.parse(bytes)) || !canProject(from,revision)) continue;
    const previous = optional(source(revision), file);
    if (!previous) return snapshot;
    const result = JSON.parse(previous);
    return isDeepStrictEqual(snapshot, result) ? snapshot : result;
  }
  return snapshot;
}
export function projectReviewedRegistry(revision, registry) {
  return projectReviewedDocument(revision,'registry/contracts.json',registry);
}
export function isReviewedDocument(revision,file,value) {
  return metadata.has(file)&&file.endsWith('.json')&&isDeepStrictEqual(value,JSON.parse(source(revision)(file)));
}
export function projectReviewedDocument(revision,file,value) {
  if (saleOfferConsumerPaths.includes(file) && canProject(saleOfferConsumerBase, revision))
    value = projectSaleOfferConsumerDocument(file, value);
  if (Object.hasOwn(consumerExportHashes,file)&&canProject(consumerExportBase,revision)) value=projectPreparationWindowConsumerDocument(file,value);
  value=projectPwaTelemetryDocument(file,value);
  value=projectOperationalDocument(file,value);
  const cash=projectCashConsumerDocument(file,value);
  if(cash!==value&&metadata.has(file)&&canProject(cashConsumerBase,revision))return JSON.parse(source(revision)(file));
  if (!metadata.has(file) || !file.endsWith('.json')) return value;
  const previous = JSON.parse(source(revision)(file));
  if (isDeepStrictEqual(value, previous)) return value;
  if (isReuseCandidateDocument(file, value) && canProject(reuseCandidateBase, revision)) return previous;
  for (const from of reviewedInputs)
    if (isDeepStrictEqual(value, JSON.parse(source(from)(file)))&&canProject(from,revision)) return previous;
  return value;
}

// The code owns the inventory and the reference pin; current JSON data can
// neither extend the allowed paths nor replace the reviewed expectations.
const salesAuthorityBridge = 'scripts/sales/inventory-step-consumer-v1.mjs';
const toolingPaths = Object.freeze([
  "scripts/fiscal/cae-ingress-admission-v1.mjs",
  "test/sales/cae-ingress-admission-v1.test.mjs",
  "scripts/fiscal/cae-ingress-check-v1.mjs",
  "scripts/fiscal/validate-cae-ingress-v1.sh",
  "tools/architecture/cae-ingress-types.json",
  "scripts/fiscal/cae-ingress-source-v1.mjs",
  "scripts/fiscal/cae-ingress-vectors-v1.mjs",
  "test/sales/cae-ingress-v1.test.mjs",
  "scripts/fiscal/follow-up-admission-v1.mjs",
  "test/sales/follow-up-admission-v1.test.mjs",
  "scripts/fiscal/follow-up-check-v1.mjs",
  "scripts/fiscal/validate-follow-up-v1.sh",
  "tools/architecture/follow-up-types.json",
  "scripts/fiscal/follow-up-source-v1.mjs",
  "scripts/fiscal/follow-up-vectors-v1.mjs",
  "scripts/fiscal/follow-up-exchange-v1.mjs",
  "test/sales/follow-up-v1.test.mjs",
  "scripts/fiscal/assignment-authority-admission-v1.mjs",
  "test/sales/assignment-authority-admission-v1.test.mjs",
  "scripts/fiscal/assignment-authority-check-v1.mjs",
  "scripts/fiscal/assignment-authority-v1.mjs",
  "scripts/fiscal/validate-assignment-authority-v1.sh",
  "test/sales/assignment-authority-v1.test.mjs",
  "tools/architecture/assignment-authority-types.json",
  "scripts/fiscal/electronic-admission-v1.mjs",
  "test/sales/electronic-admission-v1.test.mjs",
  "tools/architecture/electronic-history.mjs",
  "tools/architecture/electronic-types.json",
  "scripts/fiscal/electronic-source-v1.mjs",
  "scripts/fiscal/electronic-check-v1.mjs",
  "scripts/fiscal/electronic-http-v1.mjs",
  "scripts/fiscal/electronic-vectors-v1.mjs",
  "scripts/fiscal/validate-electronic-v1.sh",
  "test/sales/electronic-v1.test.mjs",
  "tools/architecture/homologation-history.mjs",
  "tools/architecture/homologation-types.json",
  "scripts/fiscal/homologation-admission-v1.mjs",
  "test/sales/homologation-admission-v1.test.mjs",
  "scripts/fiscal/homologation-source-v1.mjs",
  "scripts/fiscal/homologation-check-v1.mjs",
  "scripts/fiscal/homologation-http-v1.mjs",
  "scripts/fiscal/homologation-vectors-v1.mjs",
  "scripts/fiscal/validate-homologation-v1.sh",
  "test/sales/homologation-v1.test.mjs",
  "test/sales/homologation-evidence-v1.test.mjs",
  "scripts/fiscal/delivery-admission-v1.mjs",
  "test/sales/delivery-admission-v1.test.mjs",
  "tools/architecture/delivery-history.mjs",
  "scripts/fiscal/delivery-source-v1.mjs",
  "scripts/fiscal/delivery-vectors-v1.mjs",
  "scripts/fiscal/delivery-check-v1.mjs",
  "scripts/fiscal/validate-delivery-v1.sh",
  "test/sales/delivery-v1.test.mjs",
  "test/sales/cae-admission-v1.test.mjs",
  "scripts/fiscal/cae-admission-v1.mjs",
  "test/sales/cae-v1.test.mjs",
  "scripts/fiscal/validate-cae-v1.sh",
  "scripts/fiscal/cae-check-v1.mjs",
  "scripts/fiscal/cae-vectors-v1.mjs",
  "scripts/fiscal/cae-source-v1.mjs",
  "tools/architecture/cae-history.mjs",
  "test/sales/manual-discount-admission-v1.test.mjs",
  "scripts/sales/manual-discount-admission-v1.mjs",
  "test/sales/manual-discount-v1.test.mjs",
  "tools/architecture/manual-discount-history.mjs",
  "scripts/sales/validate-manual-discount-v1.sh",
  "scripts/sales/manual-discount-prepare-v1.mjs",
  "scripts/sales/manual-discount-types-v1.mjs",
  "scripts/sales/manual-discount-vectors-v1.mjs",
  "scripts/sales/manual-discount-source-v1.mjs",
  "scripts/sales/manual-discount-lint-v1.mjs",
  'test/sales/resolved-admission-v1.test.mjs',
  'scripts/sales/resolved-admission-v1.mjs',
  'test/identity/inventory-authority-consumer-v1.test.mjs',
  'test/identity/inventory-authority-v1-1-admission.test.mjs',
  'scripts/sales/resolved-lint-v1.mjs',
  'scripts/sales/resolved-prepare-v1.mjs',
  'scripts/sales/resolved-source-v1.mjs',
  'scripts/sales/resolved-types-v1.mjs',
  'scripts/sales/resolved-vectors-v1.mjs',
  'scripts/sales/validate-resolved-v1.sh',
  'test/sales/resolved-sale-v1.test.mjs',
  'tools/architecture/resolved-sale-history.mjs',
  'test/architecture/git-source.test.mjs',
  'test/ci/pipeline-v1.test.mjs',
  'test/ci/pwa-telemetry-admission-v1.test.mjs',
  'scripts/identity/online-temporal-consumer-v1.mjs',
  'test/identity/online-temporal-consumer-v1.test.mjs',
  'tools/architecture/joint-delivery.mjs',
  'test/architecture/joint-delivery.test.mjs',
  'scripts/identity/branch-time-zone-private-v2-admission.mjs',
  'test/identity/branch-time-zone-private-v2-admission.test.mjs',
  'scripts/identity/branch-time-zone-private-v2.mjs',
  'test/identity/branch-time-zone-private-v2.test.mjs',
  'scripts/sales/online-admission-v1.mjs',
  'test/sales/online-admission-v1.test.mjs',
  'scripts/sales/online-source-v1.mjs',
  'scripts/sales/validate-online-source-v1.sh',
  'test/sales/online-source-v1.test.mjs',
  'test/identity/inventory-authority-v1-1.test.mjs',
  'scripts/identity/preparation-consumers-v1.mjs',
  'test/identity/preparation-consumers-v1.test.mjs',
  'scripts/finance/browser-reads-admission-v1.mjs',
  'test/finance/browser-reads-admission-v1.test.mjs',
  'test/inventory/capture-authority-v2-admission.test.mjs',
  'scripts/finance/browser-reads-v1.mjs',
  'test/finance/browser-reads-v1.test.mjs',
  'test/identity/operational-context-admission-v1.test.mjs',
  'scripts/identity/operational-context-consumers-v1.mjs',
  'scripts/identity/operational-context-admission-v1.mjs',
  'scripts/identity/operational-context-v1.mjs',
  'test/identity/operational-context-consumers-v1.test.mjs',
  'test/architecture/internal-auth-v2-history.test.mjs',
  'test/identity/operational-context-v1.test.mjs',
  'test/sales/inventory-step-consumer-v1.test.mjs',
  'scripts/identity/operational-context-history-v1.mjs',
  'tools/architecture/graph.mjs', 'tools/architecture/git-source.mjs', 'tools/architecture/README.md',
  'scripts/catalog/catalog-foundation-v1-registry.mjs', 'scripts/catalog/catalog-lifecycle-v1-registry.mjs',
  'scripts/catalog/catalog-runtime-v1-registry.mjs', 'scripts/inventory/candidate-v1.mjs',
  'scripts/identity/catalog-workload-consumers-v2-registry.mjs',
  'scripts/identity/catalog-workload-profiles-v2-registry.mjs', 'scripts/finance/authority-consumers-v1.mjs',
  'test/finance/authority-validation-context.test.mjs',
  salesAuthorityBridge,
  'scripts/finance/reviewed-package-v1.mjs', 'scripts/sales/reviewed-package-v2.mjs',
  'scripts/sales/release-v1.mjs', 'scripts/identity/inventory-authority-v1-1.mjs',
  'test/architecture/immutable-closure.test.mjs', 'test/architecture/validation-history.test.mjs',
  'tools/architecture/validation-history.mjs',
  'scripts/finance/cash-consumer-v1.mjs',
  'test/finance/cash-consumer-v1.test.mjs',
  'scripts/finance/payment-consumer-v1.mjs',
  'test/finance/payment-consumer-v1.test.mjs',
  'scripts/finance/delivery-consumer-v1.mjs',
  'test/finance/delivery-consumer-v1.test.mjs',
  'scripts/inventory/capture-consumers-v1.mjs',
  'test/inventory/capture-consumers-v1.test.mjs',
  'scripts/sales/preparation-history-v1.mjs',
  'scripts/sales/preparation-v1.mjs',
  'scripts/sales/validate-preparation-v1.sh',
  'test/sales/preparation-v1.test.mjs',
  'scripts/sales/preparation-admission-v1.mjs',
  'test/sales/preparation-admission-v1.test.mjs',
  'scripts/sales/acceptance-consumer-v1.mjs',
  'test/architecture/sales-acceptance-consumer.test.mjs',
  'scripts/sales/coordination-consumer-v1.mjs',
  'test/architecture/sales-coordination-consumer.test.mjs',
  'scripts/sales/recovery-consumer-v1.mjs',
  'test/architecture/sales-recovery-consumer.test.mjs',
  'scripts/sales/iana-source-v1.mjs',
  'scripts/sales/iana-admission-v1.mjs',
  'test/sales/iana-admission-v1.test.mjs',
  'test/sales/iana-consumer-exports.test.mjs',
  'scripts/sales/iana-consumer-exports.mjs',
  'scripts/sales/completed-v3-types-history.mjs',
  'scripts/identity/internal-auth-v3-history.mjs',
  'scripts/sales/preparation-window-history-v1.mjs',
  'scripts/sales/checkout-context-history-v1.mjs',
  'scripts/sales/identity-minimum-history-v1.mjs',
  'scripts/sales/identity-minimum-admission-v1.mjs',
  'test/sales/identity-minimum-admission-v1.test.mjs',
  'scripts/sales/identity-delivery-admission-v1.mjs',
  'test/sales/identity-delivery-admission-v1.test.mjs',
  'scripts/sales/checkout-context-admission-v1.mjs',
  'test/sales/checkout-context-admission-v1.test.mjs',
  'scripts/sales/preparation-window-consumer-exports.mjs',
  'tools/architecture/sale-offer-consumer-exports.mjs',
  'scripts/sales/iana-native-v1.mjs',
  'scripts/sales/validate-iana-v1.sh',
  'test/sales/iana-source-v1.test.mjs',
  'scripts/observability/pwa-telemetry-admission-v1.mjs',
  'scripts/observability/pwa-telemetry-history-v1.mjs',
  'tools/architecture/cash-preparation-source-history.mjs',
  'scripts/finance/cash-preparation-admission-v1.mjs',
  'test/finance/cash-preparation-admission-v1.test.mjs',
  'test/finance/cash-preparation-source-v1.test.mjs',
  'test/sales/checkout-context-v1.test.mjs',
  'scripts/identity/catalog-sale-offer-delegation-admission-v1.mjs',
  'scripts/identity/validate-catalog-sale-offer-delegation-v1.sh',
  'test/identity/catalog-sale-offer-delegation-admission-v1.test.mjs',
  'test/identity/catalog-sale-offer-delegation-v1.test.mjs',
  'scripts/identity/prepare-cash-and-results-v1.mjs',
  'scripts/identity/validate-cash-and-results-v1.sh',
  'test/identity/cash-and-results-v1.test.mjs',
  'tools/architecture/cash-and-results-history.mjs',
  'scripts/identity/cash-and-results-admission-v1.mjs',
  'test/identity/cash-and-results-admission-v1.test.mjs',
  'scripts/licensing/pos-assignment-admission-v1.mjs',
  'test/licensing/pos-assignment-admission-v1.test.mjs',
  'tools/architecture/pos-assignment-history.mjs',
  'test/licensing/pos-assignment-v1.test.mjs',
  'scripts/licensing/prepare-pos-assignment-v1.mjs',
  'scripts/licensing/validate-pos-assignment-v1.sh',
  'scripts/licensing/pos-check-admission-v1.mjs',
  'test/licensing/pos-check-admission-v1.test.mjs',
  'test/licensing/pos-check-v1.test.mjs',
  'tools/architecture/pos-check-history.mjs',
  'scripts/licensing/validate-pos-check-v1.sh',
  'tools/architecture/pos-consumers.mjs',
  'test/licensing/pos-consumers.test.mjs',
  'scripts/catalog/sale-offer-admission-v1.mjs',
  'scripts/business-partners/admission-v1.mjs',
  'test/business-partners/admission-v1.test.mjs',
  'scripts/business-partners/parties-v1.mjs',
  'scripts/business-partners/lint-v1.mjs',
  'scripts/business-partners/prepare-v1.mjs',
  'scripts/business-partners/validate-v1.sh',
  'test/business-partners/source-v1.test.mjs',
  'test/business-partners/parties-v1.test.mjs',
  'tools/architecture/parties-history.mjs',
  'scripts/tax-compliance/prepare-authority-v2.mjs',
  'scripts/tax-compliance/validate-authority-v2.sh',
  'test/tax-compliance/authority-v2.test.mjs',
  'scripts/tax-compliance/authority-admission-v2.mjs',
  'test/tax-compliance/authority-admission-v2.test.mjs',
  'scripts/tax-compliance/profile-admission-v1.mjs',
  'test/tax-compliance/profile-admission-v1.test.mjs',
  'scripts/tax-compliance/profile-v1.mjs',
  'scripts/tax-compliance/prepare-profile-v1.mjs',
  'scripts/tax-compliance/validate-profile-v1.sh',
  'scripts/tax-compliance/lint-profile-v1.mjs',
  'test/tax-compliance/profile-v1.test.mjs',
  'tools/architecture/tax-profile-history.mjs',
  'tools/architecture/tax-profile-consumers.mjs',
  'test/tax-compliance/profile-consumers.test.mjs',
  'scripts/licensing/pos-management-admission-v1.mjs',
  'test/licensing/pos-management-admission-v1.test.mjs',
  'tools/architecture/pos-management-history.mjs',
  'scripts/licensing/validate-pos-management-v1.sh',
  'scripts/licensing/prepare-pos-management-v1.mjs',
  'test/licensing/pos-management-v1.test.mjs',
  'scripts/licensing/cash-resumption-admission-v1.mjs',
  'test/licensing/cash-resumption-admission-v1.test.mjs',
  'tools/architecture/cash-resumption-history.mjs',
  'scripts/licensing/validate-cash-resumption-v1.sh',
  'scripts/licensing/prepare-cash-resumption-v1.mjs',
  'test/licensing/cash-resumption-v1.test.mjs',
]);
const toolingReferenceSha256 = '01bb48794c5bb97b264f1b7d579a589a6b6cc695c9735cefd7d0bc473ee06d81';
const toolingHashes = Object.freeze({ ...reviewedTooling });
const toolingReference = 'tools/architecture/validation-tooling.json';
const toolingReferenceText = JSON.stringify(toolingHashes, null, 2) + '\n';
const digest = value => createHash('sha256').update(value).digest('hex');
assert.equal(digest(toolingReferenceText), toolingReferenceSha256, 'VALIDATION_TOOLING_REFERENCE_DRIFT');
assert.deepEqual(Object.keys(toolingHashes).sort(), [...toolingPaths].sort(), 'VALIDATION_TOOLING_INVENTORY');
export const validationToolingFiles = Object.freeze([
  ...toolingPaths, toolingReference,
]);
function toolingFingerprint(file, bytes) {
  let value = text(bytes);
  if (file === 'tools/architecture/validation-history.mjs') {
    // The body hash covers all source except this one literal. The literal is
    // checked against the executing verifier's pin, so no byte is unchecked.
    const pin = /^const toolingReferenceSha256 = '([0-9a-f]{64})';$/gm;
    const matches = [...value.matchAll(pin)];
    if (matches.length !== 1 || matches[0][1] !== toolingReferenceSha256) return undefined;
    value = value.replace(pin, "const toolingReferenceSha256 = '<REFERENCE_SHA256>';");
  }
  return digest(value);
}
function projectPinnedTooling(file, bytes) {
  const expected = toolingHashes[file];
  if (!expected) return bytes;
  const actual = toolingFingerprint(file, bytes);
  return actual === expected ? optional(source(reviewedValidationRevision),file) ?? bytes : bytes;
}
export function projectValidationTooling(file, bytes) {
  // Finance validates this live bridge and owns its projection for earlier
  // readers. Only the repository scope below needs the reviewed snapshot.
  return file === salesAuthorityBridge ? bytes : projectPinnedTooling(file, bytes);
}
export function validateValidationTooling(read) {
  assert.equal(text(read(toolingReference)), toolingReferenceText, 'VALIDATION_TOOLING_REFERENCE_DRIFT');
  for (const file of [workflowTest, captureTest])
    assert.equal(textHash(read(file)), matrixHashes[file], 'VALIDATION_TOOLING_DRIFT:' + file);
  for (const file of toolingPaths) {
    const expected=toolingHashes[file], bytes=read(file), actual=toolingFingerprint(file,bytes);
    if(actual===expected)continue;
    const previous=optional(source(reviewedValidationRevision),file);
    assert(previous&&text(bytes)===text(previous),'VALIDATION_TOOLING_DRIFT:' + file);
  }
}
let scopeFiles;
export function withReviewedValidationScope(paths,read) {
  scopeFiles ??= execFileSync('git',['-C',root,'diff','--diff-filter=AM','--name-only','-z',
    reviewedCandidateRevision,reviewedValidationRevision],{windowsHide:true,maxBuffer:1024*1024})
    .toString('utf8').split('\0').filter(Boolean);
  validateValidationTooling(read);
  for(const file of scopeFiles)
    assert.equal(text(projectPinnedTooling(file,projectReuseCandidateFile(file,read(file)))),text(source(reviewedValidationRevision)(file)),
      'VALIDATION_SCOPE_DRIFT:'+file);
  assert.equal(text(read('.gitlab-ci.yml')),text(source('4ebc146e7be83713f39a72384bd0dfb7a1575616')('.gitlab-ci.yml')),
    'VALIDATION_RETIRED_CI_DRIFT');
  return withRepositoryValidationScope([...paths,...scopeFiles,...validationToolingFiles,'.gitlab-ci.yml'],read,{local:true});
}
