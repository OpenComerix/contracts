import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cashPreparationSourceCommit, projectSaleOfferDelegationSource } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { authorityApi, authorityTypes, fixtures, mappingPaths, planned, policy, privateApi, publicApi, types, validation } from './cash-preparation-source-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
export const sourceCommit = cashPreparationSourceCommit;
export const admissionCommand = 'node scripts/finance/cash-preparation-admission-v1.mjs --revision "$GITHUB_SHA"';
export const registryPath = 'registry/contracts.json';
const domains = ['finance', 'identity'];
const indexDomains = new Map(domains.map(domain => [domain + '/index.json', domain]));
const admissionFiles = [
  registryPath, ...indexDomains.keys(), '.github/workflows/ci.yml',
  'scripts/catalog/sale-offer-admission-v1.mjs',
  'test/catalog/sale-offer-admission-v1.test.mjs',
  'scripts/finance/cash-preparation-admission-v1.mjs',
  'test/finance/cash-preparation-admission-v1.test.mjs',
  'test/finance/cash-preparation-source-v1.test.mjs',
  'test/sales/checkout-context-v1.test.mjs',
  'tools/architecture/cash-preparation-source-history.mjs',
  'tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json',
];
const ids = Object.freeze(planned.map(row => row.id));
const selected = new Set(ids);
const surfaces = new Map([
  [publicApi, 'http-public'], [privateApi, 'http-private'], [authorityApi, 'http-private'],
  [types, 'schema'], [authorityTypes, 'schema'], [policy, 'policy'],
  [fixtures, 'validation'], [validation, 'validation'],
]);
const semanticPaths = [
  'identity/http/shared/v1/identity-operational-context-policy-v1.json',
  'identity/http/private/v1/identity-finance-operational-authority-v1.yaml',
  'finance/http/public/v1/finance-browser-reads-v1.yaml',
  'finance/http/private/v1/finance-open-shift-v1.yaml',
  'scripts/catalog/security-v1-common.mjs',
  'scripts/finance/cash-preparation-source-v1.mjs',
  'scripts/finance/run-gate-v1.mjs',
  'scripts/finance/schema-v1.mjs',
  'scripts/finance/validate-v1.sh',
];
const fullSha = /^[a-f0-9]{40}$/u;
const reader = createGitReader();
export const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

export function expectedCashPreparationRegistry(source = reader(root, sourceCommit)) {
  const registry = JSON.parse(source(registryPath));
  assert.deepEqual(registry.planned.filter(row => row.materializeIn === 'F1-OPT-04' || selected.has(row.id)),
    planned, 'CASH_PREPARATION_ADMISSION_INTENTIONS');
  const schemaIds = new Map();
  const descriptors = planned.map(({ id, domain, owner, path, version, operations }) => ({
    id, domain, surface: surfaces.get(path), owner, status: 'active', capability: 'finance.cash-preparation',
    purpose: domain === 'finance'
      ? 'Read the authorized current cash shift, details and expected cash from one database snapshot.'
      : 'Bind fresh Finance authority to the exact cash preparation read.',
    reasonForChange: 'Admit the reviewed cash preparation source. Complete CI of the admission revision precedes consumption.',
    retirement: 'Preserve existing Finance, Identity and sales contracts and consumer pins.',
    version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(source(path)), operations,
    uriMappings: (mappingPaths[path] ?? []).map(mapping => {
      if (!schemaIds.has(mapping)) schemaIds.set(mapping, parseSource(source(mapping), mapping).$id);
      const uri = schemaIds.get(mapping);
      assert.equal(typeof uri, 'string', 'CASH_PREPARATION_SCHEMA_ID:' + mapping);
      return { uri, path: mapping };
    }),
  }));
  return {
    ...registry,
    contracts: [...registry.contracts, ...descriptors],
    planned: registry.planned.filter(row => !selected.has(row.id)),
  };
}

export function verifyCashPreparationAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || (typeof finalRevision === 'string' && fullSha.test(finalRevision)),
    'CASH_PREPARATION_ADMISSION_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');
  const registry = expectedCashPreparationRegistry(reader(directory, sourceCommit));
  const registrySha256 = sha256(encode(registry));
  let validateFinalMetadata;
  if (finalRevision !== null) {
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial) && git('rev-list', '--parents', '-n', '1', initial) === initial + ' ' + sourceCommit,
      'CASH_PREPARATION_ADMISSION_LINEAGE');
    const initialFiles = git('diff', '--no-renames', '--name-only', '-z', sourceCommit, initial)
      .split('\0').filter(Boolean);
    assert(initialFiles.every(file => admissionFiles.includes(file)), 'CASH_PREPARATION_INITIAL_PATHS');
    const readInitial = reader(directory, initial);
    assert.equal(sha256(readInitial(registryPath)), registrySha256, 'CASH_PREPARATION_INITIAL_REGISTRY');
    const expectedIndexes = new Map([...indexDomains].map(([file, domain]) => [file, encode(domainIndex(registry, domain))]));
    if (initial !== finalRevision) {
      for (const [file, expected] of expectedIndexes)
        assert(readInitial(file).equals(expected), 'CASH_PREPARATION_INITIAL_INDEX:' + indexDomains.get(file));
    }
    const indexError = initial === finalRevision ? 'CASH_PREPARATION_INITIAL_INDEX:' : 'CASH_PREPARATION_FINAL_INDEX:';
    validateFinalMetadata = (file, bytes) => {
      if (expectedIndexes.has(file))
        assert(bytes.equals(expectedIndexes.get(file)), indexError + indexDomains.get(file));
      return bytes;
    };
  }
  const projectMetadata = (file, bytes) => {
    const historical = projectSaleOfferDelegationSource(file, bytes, { local: finalRevision === null });
    return validateFinalMetadata ? validateFinalMetadata(file, historical) : historical;
  };
  return verifyJointDelivery({ root: directory,
    projectConsumer: (file, bytes) => beforePosConsumers(file, bytes, {local: finalRevision === null}), sourceCommit, finalRevision, readCurrent,
    admittedIds: ids, semanticPaths, registrySha256, projectMetadata });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifyCashPreparationAdmission({ finalRevision: args[1] ?? null })));
}
