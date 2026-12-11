import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { operationPointers, parseSource, resolveSelection } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { beforeIdentityMinimumSource } from './identity-minimum-history-v1.mjs';

export const sourceCommit = '87917f64062b19c4135bac91bc41de45e2569c48';
const registryPath = 'registry/contracts.json';
const root = fileURLToPath(new URL('../../', import.meta.url));
const gitReader = createGitReader();
const fullSha = /^[a-f0-9]{40}$/u;
const salesMappings = [
  'catalog/http/shared/v1/catalog-common-v1.schema.json',
  'catalog/http/shared/v1/catalog-entities-v1.schema.json',
  'catalog/http/shared/v1/catalog-sale-capture-v1.schema.json',
  'sales/http/shared/v3/sales-types-v3.schema.json',
];
const identityMappings = [
  ...salesMappings,
  'sales/http/shared/v4/sales-finalize-types-v4.schema.json',
  'identity/http/shared/v2/identity-sales-authority-v2.schema.json',
];
const roots = [
  ['sales.checkout-context.http-public.v4', 'http-public', salesMappings],
  ['sales.checkout-context.http-private.v4', 'http-private', salesMappings],
  ['sales.checkout-context.types.v4', 'schema', salesMappings],
  ['sales.checkout-context.fixtures.v1', 'validation', []],
  ['identity.sales-authority.http.v3', 'http-private', identityMappings],
  ['identity.sales-temporal-authority.http.v3', 'http-private', [
    ...identityMappings,
    'identity/http/shared/v1/identity-sales-authority-v1.schema.json',
    'identity/http/shared/v1/identity-branch-time-zone-v1.schema.json',
  ]],
  ['identity.sales-authority.types.v3', 'schema', identityMappings],
];
export const admittedIds = Object.freeze(roots.map(([id]) => id));
const selected = new Set(admittedIds);

// These inputs appear as policies, descriptions, fixture source or validation commands.
const semanticPaths = [
  'common/errors/v11/error-catalog-v11.json',
  'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
  'identity/http/shared/v1/identity-sales-authority-policy-v1.json',
  'sales/http/shared/v1/sales-operating-date-policy-v1.json',
  'sales/http/shared/v3/sales-protocol-policy-v3.json',
  'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json',
  'scripts/sales/checkout-context-v1.mjs',
  'scripts/sales/validate-checkout-context-v1.sh',
];

export function expectedCheckoutContextRegistry(source) {
  const baseline = JSON.parse(source(registryPath));
  const planned = baseline.planned.filter(row => row.materializeIn === 'F1-VENTA-APERTURA-CAJA');
  assert.deepEqual(planned.map(row => row.id), admittedIds, 'CHECKOUT_ADMISSION_INTENTIONS');
  assert(!baseline.contracts.some(row => selected.has(row.id)), 'CHECKOUT_ALREADY_ADMITTED');
  const admissions = roots.map(([id, surface, paths], index) => {
    const { domain, owner, path, version, operations, status } = planned[index];
    assert.equal(status, 'planned', id);
    const bytes = source(path);
    const doc = parseSource(bytes, path);
    assert.deepEqual([...operationPointers(doc).keys()], operations, `CHECKOUT_OPERATIONS:${id}`);
    if (doc.openapi) assert.equal(doc.info.version, version, `CHECKOUT_VERSION:${id}`);
    const uriMappings = paths.map(path => {
      const uri = parseSource(source(path), path).$id;
      assert.equal(typeof uri, 'string', `CHECKOUT_SCHEMA_ID:${path}`);
      return { uri, path };
    });
    return {
      id, domain, surface, owner, status: 'active', capability: 'sales.checkout-context',
      purpose: 'Carry and verify the observed branch time-zone version for a sale while preserving legacy requests.',
      reasonForChange: 'Admit the audited opening-context source. Full CI of the admission revision precedes consumption.',
      retirement: 'Preserve predecessor bytes, existing pins and the identity of accepted operations.',
      version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(bytes), operations, uriMappings,
    };
  });
  return {
    ...baseline,
    contracts: [...baseline.contracts, ...admissions],
    planned: baseline.planned.filter(row => !selected.has(row.id)),
  };
}

export function verifyCheckoutContextAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  const source = gitReader(directory, sourceCommit);
  const registry = expectedCheckoutContextRegistry(source);
  const finance = registry.contracts.find(row => row.id === 'finance.sale-context.http.v2');
  assert.equal(finance?.status, 'active', 'CHECKOUT_FINANCE_CONTEXT');
  const financeClosure = resolveSelection(source, finance, {
    version: finance.version, operations: ['checkFinanceSaleContext'], pointers: [],
  }, registry);
  if (finalRevision !== null) {
    assert(fullSha.test(finalRevision), 'CHECKOUT_FINAL_REVISION');
    assert(!readCurrent, 'JOINT_MIXED_READERS');
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse', `${sourceCommit}..${finalRevision}`).split(/\r?\n/u);
    assert(fullSha.test(initial), 'CHECKOUT_ADMISSION_LINEAGE');
    assert.equal(git('rev-list', '--parents', '-n', '1', initial), `${initial} ${sourceCommit}`, 'CHECKOUT_ADMISSION_LINEAGE');
  }
  const localReader = readCurrent && (file => Buffer.from(readCurrent(file).toString('latin1').replaceAll('\r\n', '\n'), 'latin1'));
  return verifyJointDelivery({
    root: directory, sourceCommit, admittedIds, finalRevision, readCurrent: localReader,
    projectMetadata: beforeIdentityMinimumSource, projectConsumer: beforeIdentityMinimumSource,
    semanticPaths: [...semanticPaths, ...financeClosure.files.map(file => file.path)],
    registrySha256: sha256(JSON.stringify(registry, null, 2) + '\n'),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])));
  console.log(JSON.stringify(verifyCheckoutContextAdmission({ finalRevision: args[1] ?? null })));
}
