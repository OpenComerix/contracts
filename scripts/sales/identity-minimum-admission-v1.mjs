import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { operationPointers, parseSource, resolveSelection } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { planned } from './identity-minimum-source-v1.mjs';
import { beforeIdentityDeliverySource } from './identity-minimum-history-v1.mjs';

export const sourceCommit = 'fd7667ad872422eb84a6c1bf8e4e5de6fa2dd30f';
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
const entryMappings = [
  ...salesMappings,
  'sales/http/shared/v4/sales-finalize-types-v4.schema.json',
  'identity/http/shared/v2/identity-sales-authority-v2.schema.json',
  'identity/http/shared/v3/identity-sales-authority-v3.schema.json',
];
const roots = [
  ['sales.finalization-entry.http.v5', 'http-private', salesMappings],
  ['identity.sales-entry-authority.http.v4', 'http-private', entryMappings],
  ['identity.sales-entry-authority.types.v4', 'schema', entryMappings],
  ['identity.sales-entry-authority.fixtures.v1', 'validation', []],
  ['identity.internal-auth.v5', 'http-private', []],
  ['identity.workload-token-reuse.policy.v5', 'policy', []],
  ['identity.workload-token-reuse.schema.v5', 'schema', [
    'identity/http/shared/v4/identity-workload-token-reuse-policy-v4.schema.json',
  ]],
  ['identity.internal-auth.fixtures.v5', 'validation', []],
];
export const admittedIds = Object.freeze(roots.map(([id]) => id));
const selected = new Set(admittedIds);

// Named operations and supporting policy, fixture and validation inputs that the
// new OpenAPI and schemas do not reference through a resolvable $ref.
const semanticOperations = [
  ['sales.checkout-context.http-public.v4', ['finalizeOnlineSale']],
  ['sales.f1-14e.iana.http-public.sales-browser-reads-v3', ['getSaleFinalization', 'getCompletedSale']],
  ['identity.sales-authority.http.v3', ['createSalesDelegation', 'checkSalesAuthorization']],
  ['identity.sales-temporal-authority.http.v3', ['checkSalesTemporalAuthorization']],
  ['finance.sale-context.http.v2', ['checkFinanceSaleContext']],
  ['sales.context-check-authority.http.v2', ['authorizeSaleContextCheck']],
  ['sales.finance-step-authority.http.v1', ['authorizeSaleProcessStep']],
  ['finance.record-sale-cash.v1', []],
  ['finance.http.private.v1', ['getSaleCashResult']],
  ['identity.internal-auth.v4', ['issueInternalServiceToken', 'getInternalIdentityJwks']],
];
const semanticPaths = [
  'common/errors/v10/error-catalog-v10.json',
  'common/errors/v11/error-catalog-v11.json',
  'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
  'identity/http/shared/v1/identity-finance-authority-policy-v1.json',
  'identity/http/shared/v1/identity-sales-authority-policy-v1.json',
  'identity/http/shared/v2/identity-sale-preparation-workloads-v2.json',
  'identity/http/shared/v4/identity-workload-token-reuse-policy-v4.json',
  'sales/http/shared/v1/sales-operating-date-policy-v1.json',
  'sales/http/shared/v3/sales-protocol-policy-v3.json',
  'sales/fixtures/validation/v2/authority-finalizeonlinesale.json',
  'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json',
  'scripts/identity/sales-entry-authority-v1.mjs',
  'scripts/sales/decimal-v2.mjs',
  'scripts/sales/effects-v2.mjs',
  'scripts/sales/fiscal-v2.mjs',
  'scripts/sales/identity-minimum-source-v1.mjs',
  'scripts/sales/semantics-v2.mjs',
  'scripts/sales/validate-identity-minimum-v1.sh',
  'test/identity/internal-auth-v5.test.mjs',
  'test/identity/sales-entry-authority-v1.test.mjs',
  'test/sales/identity-minimum-source-v1.test.mjs',
];

export function expectedIdentityMinimumRegistry(source) {
  const registry = JSON.parse(source(registryPath));
  const intentions = registry.planned.filter(row =>
    row.materializeIn === 'F1-VENTA-IDENTITY-MINIMO' || selected.has(row.id));
  assert.deepEqual(intentions.map(row => row.id), admittedIds, 'IDENTITY_MINIMUM_ADMISSION_IDS');
  assert.deepEqual(intentions, planned, 'IDENTITY_MINIMUM_ADMISSION_INTENTIONS');
  assert(!registry.contracts.some(row => selected.has(row.id)), 'IDENTITY_MINIMUM_ALREADY_ADMITTED');

  const uris = new Map();
  const admissions = roots.map(([id, surface, paths], index) => {
    const { domain, owner, path, version, operations } = intentions[index];
    const bytes = source(path);
    const doc = parseSource(bytes, path);
    assert.deepEqual([...operationPointers(doc).keys()], operations, 'IDENTITY_MINIMUM_OPERATIONS:' + id);
    if (doc.openapi) assert.equal(doc.info.version, version, 'IDENTITY_MINIMUM_VERSION:' + id);
    const uriMappings = paths.map(path => {
      if (!uris.has(path)) uris.set(path, parseSource(source(path), path).$id);
      const uri = uris.get(path);
      assert.equal(typeof uri, 'string', 'IDENTITY_MINIMUM_SCHEMA_ID:' + path);
      return { uri, path };
    });
    return {
      id, domain, surface, owner, status: 'active', capability: 'sales.identity-minimum',
      purpose: 'Verify entry authority for online sales and permit bounded reuse of the four specified workload bindings.',
      reasonForChange: 'Admit the audited entry and workload source. Full CI of the admission revision precedes consumption.',
      retirement: 'Preserve the predecessor contracts, profile purposes and existing consumer pins.',
      version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(bytes), operations, uriMappings,
    };
  });
  return {
    ...registry,
    contracts: [...registry.contracts, ...admissions],
    planned: registry.planned.filter(row => !selected.has(row.id)),
  };
}

export function verifyIdentityMinimumAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  const source = gitReader(directory, sourceCommit);
  const registry = expectedIdentityMinimumRegistry(source);
  const registrySha256 = sha256(JSON.stringify(registry, null, 2) + '\n');

  if (finalRevision !== null) {
    assert(fullSha.test(finalRevision), 'IDENTITY_MINIMUM_FINAL_REVISION');
    assert(!readCurrent, 'JOINT_MIXED_READERS');
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial), 'IDENTITY_MINIMUM_ADMISSION_LINEAGE');
    assert.equal(git('rev-list', '--parents', '-n', '1', initial),
      initial + ' ' + sourceCommit, 'IDENTITY_MINIMUM_ADMISSION_LINEAGE');
    if (initial !== finalRevision) assert.equal(sha256(gitReader(directory, initial)(registryPath)),
      registrySha256, 'IDENTITY_MINIMUM_INITIAL_ADMISSION');
  }

  const files = new Set(semanticPaths);
  for (const [id, operations] of semanticOperations) {
    const contract = registry.contracts.find(row => row.id === id);
    assert.equal(contract?.status, 'active', 'IDENTITY_MINIMUM_SEMANTIC_CONTRACT:' + id);
    const selection = { version: contract.version, operations, pointers: operations.length ? [] : [''] };
    for (const { path } of resolveSelection(source, contract, selection, registry).files) files.add(path);
  }
  const localReader = readCurrent && (file =>
    Buffer.from(readCurrent(file).toString('latin1').replaceAll('\r\n', '\n'), 'latin1'));
  return verifyJointDelivery({
    root: directory, sourceCommit, admittedIds, finalRevision, readCurrent: localReader,
    semanticPaths: [...files], registrySha256, projectMetadata: beforeIdentityDeliverySource, projectConsumer: beforeIdentityDeliverySource,
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifyIdentityMinimumAdmission({ finalRevision: args[1] ?? null })));
}
