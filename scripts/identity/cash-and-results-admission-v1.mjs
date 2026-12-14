import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import { beforeAssignment } from '../../tools/architecture/pos-assignment-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

export const sourceCommit = '0d35d1220c726fe65be9aa2e2fd92af81438a271';
export const registryPath = 'registry/contracts.json';
export const indexes = ['identity/index.json', 'inventory/index.json', 'finance/index.json'];
export const workflowPath = '.github/workflows/ci.yml';
export const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

const root = fileURLToPath(new URL('../../', import.meta.url));
const reader = createGitReader();
const fullSha = /^[a-f0-9]{40}$/u;
const specifications = [
  ['identity.internal-auth.v8', 'identity/http/private/v8/identity-internal-auth-v8.yaml', 'http-private'],
  ['identity.cash-workloads.policy.v1', 'identity/http/shared/v1/identity-cash-workloads-policy-v1.json', 'policy'],
  ['identity.cash-workloads.claims.v1', 'identity/http/shared/v1/identity-cash-workloads-v1.schema.json', 'schema'],
  ['identity.cash-workloads.fixtures.v1', 'identity/fixtures/cash-workloads/v1/cases.json', 'validation'],
  ['inventory.signed-sale-result.v1', 'inventory/commands/v1/inventory.signed-sale-result.v1.schema.json', 'commands'],
  ['inventory.signed-sale-result.fixtures.v1', 'inventory/fixtures/signed-sale-result/v1/cases.json', 'validation'],
  ['finance.signed-sale-result.v1', 'finance/commands/v1/finance.signed-sale-result.v1.schema.json', 'commands'],
  ['finance.signed-sale-result.fixtures.v1', 'finance/fixtures/signed-sale-result/v1/cases.json', 'validation'],
];
const ids = specifications.map(([id]) => id);
const selected = new Set(ids);
const semanticPaths = [
  'identity/http/private/v7/identity-internal-auth-v7.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'identity/http/private/v1/identity-finance-authority-v1.yaml',
  'identity/http/shared/v1/identity-finance-authority-v1.schema.json',
  'identity/http/private/v1/identity-finance-operational-authority-v1.yaml',
  'identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json',
  'identity/http/private/v1/identity-cash-preparation-authority-v1.yaml',
  'identity/http/shared/v1/identity-cash-preparation-authority-v1.schema.json',
  'identity/http/shared/v1/identity-finance-authority-policy-v1.json',
  'inventory/commands/v1/inventory.compensate-sale-stock.result.v1.consumer.schema.json',
  'inventory/http/private/v1/inventory-internal-v1.yaml',
  'identity/http/shared/v1/identity-inventory-authority-policy-v1.json',
  'sales/http/private/v1/sales-inventory-step-authority-v1.yaml',
  'sales/http/shared/v1/sales-inventory-step-authority-v1.schema.json',
  'sales/http/private/v1/sales-finance-step-authority-v1.yaml',
  'sales/http/shared/v1/sales-finance-step-authority-v1.schema.json',
  'finance/http/private/v1/finance-internal-v1.yaml',
  'finance/http/private/v1/finance-open-shift-v1.yaml',
  'finance/http/private/v1/finance-cash-preparation-v1.yaml',
  'finance/http/shared/v1/finance-cash-preparation-policy-v1.json',
  'finance/events/v1/finance-flow-v1.asyncapi.yaml',
  'inventory/events/v1/inventory-flow-v1.asyncapi.yaml',
  'sales/fixtures/integration/v1/normal.json',
  'inventory/commands/v1/inventory.post-sale-stock.v1.schema.json',
  'inventory/commands/v1/inventory.post-sale-stock.v1.consumer.schema.json',
  'inventory/commands/v1/inventory.post-sale-stock.result.v1.schema.json',
  'inventory/commands/v1/inventory.post-sale-stock.result.v1.consumer.schema.json',
  'finance/commands/v1/finance.record-sale-cash.v1.schema.json',
  'finance/commands/v1/finance.record-sale-cash.v1.consumer.schema.json',
  'finance/commands/v1/finance.record-sale-cash.result.v1.schema.json',
  'finance/commands/v1/finance.record-sale-cash.result.v1.consumer.schema.json',
  'scripts/identity/prepare-cash-and-results-v1.mjs',
  'scripts/identity/validate-cash-and-results-v1.sh',
  'scripts/catalog/security-v1-common.mjs',
];
const admissionPaths = new Set([
  '.github/workflows/ci.yml',
  'registry/contracts.json',
  'identity/index.json',
  'inventory/index.json',
  'finance/index.json',
  'scripts/identity/cash-and-results-admission-v1.mjs',
  'test/identity/cash-and-results-admission-v1.test.mjs',
  'test/identity/cash-and-results-v1.test.mjs',
  'tools/architecture/cash-and-results-history.mjs',
  'tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json',
]);

export function expectedRegistry(source = reader(root, sourceCommit)) {
  const before = JSON.parse(source(registryPath));
  const plans = before.planned.filter(row => row.materializeIn === 'F1-OPT-14B' || selected.has(row.id));
  assert.deepEqual(plans.map(row => [row.id, row.path]), specifications.map(row => row.slice(0, 2)), 'CASH_RESULTS_INTENTIONS');
  const previous = before.contracts.find(row => row.id === 'identity.internal-auth.v7');
  const contracts = plans.map(({ id, domain, owner, path, version, operations }, index) => ({
    id, domain, surface: specifications[index][2], owner, status: 'active',
    capability: domain === 'identity' ? 'identity.cash-workloads' : domain + '.signed-sale-result',
    purpose: domain === 'identity'
      ? 'Reuse an operation-specific technical credential while preserving each fresh authorization.'
      : 'Authenticate a durable owner result for a matching local Sales command with independent recovery.',
    reasonForChange: 'Admit the reviewed source for integration only after full CI at the final revision.',
    retirement: 'Preserve OAuth v7, original result contracts, all prior consumers and authenticated reconciliation.',
    version, path, commit: sourceCommit, tag: null, tagObject: null,
    sha256: sha256(source(path)), operations,
    uriMappings: index === 0 ? previous.uriMappings : [],
  }));
  return { ...before, contracts: [...before.contracts, ...contracts],
    planned: before.planned.filter(row => !selected.has(row.id)) };
}

function dependencies(source, registry) {
  const files = new Set(semanticPaths);
  for (const row of registry.contracts) {
    if (!semanticPaths.includes(row.path)) continue;
    const closure = resolveSelection(source, row, { version: row.version, operations: [], pointers: [''] }, registry);
    for (const file of closure.files) files.add(file.path);
  }
  return [...files];
}

export function verifyAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || (typeof finalRevision === 'string' && fullSha.test(finalRevision)),
    'CASH_RESULTS_ADMISSION_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');
  const source = reader(directory, sourceCommit);
  const registry = expectedRegistry(source);
  const metadata = new Map([[registryPath, encode(registry)],
    ...indexes.map(path => [path, encode(domainIndex(registry, path.split('/')[0]))])]);
  if (finalRevision !== null) {
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial) && git('rev-list', '--parents', '-n', '1', initial) === initial + ' ' + sourceCommit,
      'CASH_RESULTS_ADMISSION_LINEAGE');
    const paths = git('diff', '--no-renames', '--name-only', '-z', sourceCommit, initial).split('\0').filter(Boolean);
    assert(paths.length === admissionPaths.size && paths.every(path => admissionPaths.has(path)), 'CASH_RESULTS_INITIAL_PATHS');
    if (initial !== finalRevision) {
      const readInitial = reader(directory, initial);
      for (const [path, bytes] of metadata) {
        assert(readInitial(path).equals(bytes), 'CASH_RESULTS_INITIAL_METADATA:' + path);
      }
    }
  }

  const local = path => {
    const bytes = readFileSync(resolve(directory, path));
    return process.platform === 'win32'
      ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
  };
  return verifyJointDelivery({ root: directory,
    projectConsumer: (file, bytes) => beforePosConsumers(file, bytes, {local: finalRevision === null}), sourceCommit, finalRevision, admittedIds: ids,
    readCurrent: finalRevision === null ? readCurrent ?? local : undefined,
    semanticPaths: dependencies(source, registry), registrySha256: sha256(metadata.get(registryPath)),
    projectMetadata(path, bytes) {
      bytes = beforeAssignment(path, bytes, { local: finalRevision === null });
      if (metadata.has(path)) assert(bytes.equals(metadata.get(path)), 'CASH_RESULTS_ADMISSION_METADATA:' + path);
      return bytes;
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifyAdmission({ finalRevision: args[1] ?? null })));
}
