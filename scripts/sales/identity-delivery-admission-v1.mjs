import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { operationPointers, parseSource, resolveSelection, worktreeReader } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { beforeSaleOfferSource } from './identity-minimum-history-v1.mjs';
import { identityFrames, planned } from './identity-delivery-source-v1.mjs';

export const sourceCommit = 'f902593952fc9c74b66d92c2ed8c18e4fd150b4e';
export const admissionCommand = 'node scripts/sales/identity-delivery-admission-v1.mjs --revision "$GITHUB_SHA"';
const root = fileURLToPath(new URL('../../', import.meta.url));
const gitReader = createGitReader();
const registryPath = 'registry/contracts.json';
const fullSha = /^[a-f0-9]{40}$/u;
const salesMappings = [
  'catalog/http/shared/v1/catalog-common-v1.schema.json',
  'catalog/http/shared/v1/catalog-entities-v1.schema.json',
  'catalog/http/shared/v1/catalog-sale-capture-v1.schema.json',
  'sales/http/shared/v3/sales-types-v3.schema.json',
];
const versionedSale = 'sales/http/shared/v4/sales-finalize-types-v4.schema.json';
const streamMappings = [...salesMappings, versionedSale, identityFrames];
const deliveryTest = 'test/sales/identity-delivery-source-v1.test.mjs';
const cashPreparationDeliveryTestHash = '9857083face355cf1d406f0e0c85b336e4a6601bad7e728cdaa14fc465cec80c';
const continuationMappings = [
  ...salesMappings, versionedSale,
  'identity/http/shared/v1/identity-branch-time-zone-v1.schema.json',
  'identity/http/shared/v1/identity-sales-authority-v1.schema.json',
  'identity/http/shared/v1/identity-sales-temporal-authority-v1.schema.json',
  'identity/http/shared/v2/identity-sales-authority-v2.schema.json',
  'identity/http/shared/v3/identity-sales-authority-v3.schema.json',
];
const roots = [
  ['sales.finalization-stream.http-public.v5', 'http-public', salesMappings],
  ['sales.finalization-stream.http-private.v6', 'http-private', streamMappings],
  ['sales.finalization-stream.types.v5', 'schema', streamMappings],
  ['sales.finalization-stream.fixtures.v1', 'validation', []],
  ['identity.sales-continuation-authority.http.v5', 'http-private', continuationMappings],
  ['identity.sales-continuation-authority.types.v5', 'schema', continuationMappings],
  ['identity.sales-continuation-authority.fixtures.v1', 'validation', []],
  ['identity.internal-auth.v6', 'http-private', []],
  ['identity.workload-token-reuse.policy.v6', 'policy', []],
  ['identity.workload-token-reuse.schema.v6', 'schema', [
    'identity/http/shared/v4/identity-workload-token-reuse-policy-v4.schema.json',
    'identity/http/shared/v5/identity-workload-token-reuse-policy-v5.schema.json',
  ]],
  ['identity.internal-auth.fixtures.v6', 'validation', []],
];
export const admittedIds = Object.freeze(roots.map(([id]) => id));
const selected = new Set(admittedIds);

// Binding and recovery operations referenced by name rather than by $ref.
const semanticOperations = [
  ['identity.sales-entry-authority.http.v4', ['createSalesEntryAuthorization']],
  ['identity.sales-temporal-authority.http.v3', ['checkSalesTemporalAuthorization']],
  ['identity.internal-auth.v5', ['issueInternalServiceToken', 'getInternalIdentityJwks']],
  ['sales.f1-14e.iana.http-public.sales-browser-reads-v3', ['getSaleFinalization', 'getCompletedSale']],
];
const semanticPaths = [
  'common/errors/v11/error-catalog-v11.json',
  'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
  'identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
  'identity/http/shared/v5/identity-workload-token-reuse-policy-v5.json',
  'sales/http/shared/v1/sales-operating-date-policy-v1.json',
  'sales/http/shared/v2/sales-types-v2.schema.json',
  'sales/http/shared/v3/sales-protocol-policy-v3.json',
  'sales/fixtures/validation/v2/accepted.json',
  'sales/fixtures/validation/v2/authority-finalizeonlinesale.json',
  'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json',
  'scripts/identity/sales-continuation-authority-v1.mjs',
  'scripts/sales/decimal-v2.mjs',
  'scripts/sales/effects-v2.mjs',
  'scripts/sales/finalization-stream-v1.mjs',
  'scripts/sales/fiscal-v2.mjs',
  'scripts/sales/identity-delivery-source-v1.mjs',
  'scripts/sales/semantics-v2.mjs',
  'scripts/sales/validate-identity-delivery-v1.sh',
  'test/identity/internal-auth-v6.test.mjs',
  'test/identity/sales-continuation-authority-v1.test.mjs',
  'test/sales/finalization-stream-v1.test.mjs',
];

// This test also reads the growing registry. Check every byte against A, allowing
// the exact test revisions for the Offer and cash preparation successors.
function checkDeliveryTest(source, current) {
  const original = source(deliveryTest);
  const actual = current(deliveryTest);
  if (original.equals(actual)) return;
  const expected = original.toString('utf8')
    .replace("import { domainIndex } from '../../tools/architecture/registry.mjs';",
      "$&\nimport { beforeSaleOfferSource } from '../../scripts/sales/identity-minimum-history-v1.mjs';")
    .replace('const json = file => JSON.parse(read(file));',
      'const json = file => JSON.parse(beforeSaleOfferSource(file, read(file)));');
  assert(Buffer.from(expected).equals(actual) || sha256(actual) === cashPreparationDeliveryTestHash,
    'JOINT_CLOSURE:' + deliveryTest);
}

export function expectedIdentityDeliveryRegistry(source) {
  const registry = JSON.parse(source(registryPath));
  const intentions = registry.planned.filter(row =>
    row.materializeIn === 'F1-VENTA-IDENTITY-ENTREGA' || selected.has(row.id));
  assert.deepEqual(intentions.map(row => row.id), admittedIds, 'IDENTITY_DELIVERY_ADMISSION_IDS');
  assert.deepEqual(intentions, planned, 'IDENTITY_DELIVERY_ADMISSION_INTENTIONS');
  assert(!registry.contracts.some(row => selected.has(row.id)), 'IDENTITY_DELIVERY_ALREADY_ADMITTED');

  const uris = new Map();
  const contracts = roots.map(([id, surface, mappings], index) => {
    const { domain, owner, path, version, operations } = intentions[index];
    const bytes = source(path);
    const doc = parseSource(bytes, path);
    assert.deepEqual([...operationPointers(doc).keys()], operations, 'IDENTITY_DELIVERY_OPERATIONS:' + id);
    if (doc.openapi) assert.equal(doc.info.version, version, 'IDENTITY_DELIVERY_VERSION:' + id);
    const uriMappings = mappings.map(path => {
      if (!uris.has(path)) uris.set(path, parseSource(source(path), path).$id);
      const uri = uris.get(path);
      assert.equal(typeof uri, 'string', 'IDENTITY_DELIVERY_SCHEMA_ID:' + path);
      return { uri, path };
    });
    return {
      id, domain, surface, owner, status: 'active', capability: 'sales.identity-delivery',
      purpose: 'Deliver the online sale result using a fresh bound read decision and bounded reuse of the Sales workload.',
      reasonForChange: 'Admit the audited delivery source. Full CI of the admission revision precedes consumption.',
      retirement: 'Preserve the prior JSON paths, contracts and existing consumer pins.',
      version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(bytes), operations, uriMappings,
    };
  });
  return {
    ...registry,
    contracts: [...registry.contracts, ...contracts],
    planned: registry.planned.filter(row => !selected.has(row.id)),
  };
}

export function verifyIdentityDeliveryAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || (typeof finalRevision === 'string' && fullSha.test(finalRevision)),
    'IDENTITY_DELIVERY_FINAL_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');
  const source = gitReader(directory, sourceCommit);
  const registry = expectedIdentityDeliveryRegistry(source);
  const registrySha256 = sha256(JSON.stringify(registry, null, 2) + '\n');
  if (finalRevision !== null) {
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial), 'IDENTITY_DELIVERY_ADMISSION_LINEAGE');
    assert.equal(git('rev-list', '--parents', '-n', '1', initial),
      initial + ' ' + sourceCommit, 'IDENTITY_DELIVERY_ADMISSION_LINEAGE');
    if (initial !== finalRevision) assert.equal(sha256(gitReader(directory, initial)(registryPath)),
      registrySha256, 'IDENTITY_DELIVERY_INITIAL_ADMISSION');
  }

  const files = new Set(semanticPaths);
  for (const [id, operations] of semanticOperations) {
    const contract = registry.contracts.find(row => row.id === id);
    assert.equal(contract?.status, 'active', 'IDENTITY_DELIVERY_SEMANTIC_CONTRACT:' + id);
    const selection = { version: contract.version, operations, pointers: [] };
    for (const { path } of resolveSelection(source, contract, selection, registry).files) files.add(path);
  }
  const localReader = readCurrent && (file =>
    Buffer.from(readCurrent(file).toString('latin1').replaceAll('\r\n', '\n'), 'latin1'));
  const current = finalRevision === null ? localReader ?? worktreeReader(directory) : gitReader(directory, finalRevision);
  checkDeliveryTest(source, current);
  const proof = verifyJointDelivery({
    root: directory, sourceCommit, admittedIds, finalRevision, readCurrent: localReader,
    semanticPaths: [...files], registrySha256, projectMetadata: beforeSaleOfferSource, projectConsumer: beforeSaleOfferSource,
  });
  return { ...proof, closureFiles: proof.closureFiles + 1, currentReads: proof.currentReads + 1 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifyIdentityDeliveryAdmission({ finalRevision: args[1] ?? null })));
}
