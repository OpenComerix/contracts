import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import { beforeCashResults } from '../../tools/architecture/cash-and-results-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

export const sourceCommit = 'c1415840b569b7b2d5cbb8128a6490b193896a47';
export const registryPath = 'registry/contracts.json';
export const indexPath = 'identity/index.json';
export const workflowPath = '.github/workflows/ci.yml';
export const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');

const root = fileURLToPath(new URL('../../', import.meta.url));
const reader = createGitReader();
const fullSha = /^[a-f0-9]{40}$/u;
const specifications = [
  ['identity.catalog-sale-offer-delegation.http-private.v1', 'http-private'],
  ['identity.catalog-sale-offer-delegation.types.v1', 'schema'],
  ['identity.catalog-sale-offer-delegation.policy.v1', 'policy'],
  ['identity.catalog-sale-offer-delegation.fixtures.v1', 'validation'],
  ['identity.internal-auth.v7', 'http-private'],
];
const ids = specifications.map(([id]) => id);
const selected = new Set(ids);
const legacyAuthority = 'identity/http/private/v1/identity-catalog-authority-v1.schema.json';
const authorityTypes = 'identity/http/shared/v2/identity-catalog-authority-v2.schema.json';
const catalogCommon = 'catalog/http/shared/v1/catalog-common-v1.schema.json';
const mappingPaths = new Map([
  [ids[0], [legacyAuthority, authorityTypes, catalogCommon]],
  [ids[1], [legacyAuthority, catalogCommon]],
  [ids[4], [legacyAuthority, catalogCommon]],
]);
const semanticPaths = [
  'identity/http/private/v2/identity-catalog-authority-v2.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json',
  'scripts/catalog/sale-offer-v2-semantics.mjs',
  'scripts/identity/catalog-authority-v2.mjs',
  'scripts/identity/prepare-catalog-sale-offer-delegation-v1.mjs',
];
const admissionPaths = new Set([
  workflowPath, registryPath, indexPath,
  'scripts/identity/catalog-sale-offer-delegation-admission-v1.mjs',
  'scripts/identity/validate-catalog-sale-offer-delegation-v1.sh',
  'test/identity/catalog-sale-offer-delegation-admission-v1.test.mjs',
  'test/identity/catalog-sale-offer-delegation-v1.test.mjs',
  'test/sales/checkout-context-v1.test.mjs',
  'tools/architecture/cash-preparation-source-history.mjs',
  'tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json',
]);

export function expectedDelegationRegistry(source = reader(root, sourceCommit)) {
  const before = JSON.parse(source(registryPath));
  const plans = before.planned.filter(row => row.materializeIn === 'F1-OPT-05' || selected.has(row.id));
  assert.deepEqual(plans.map(row => row.id), ids, 'SALE_OFFER_DELEGATION_INTENTIONS');
  const schemaIds = new Map();
  const contracts = plans.map(({ id, domain, owner, path, version, operations }, index) => ({
    id, domain, surface: specifications[index][1], owner, status: 'active',
    capability: 'identity.catalog-sale-offer-delegation',
    purpose: id === 'identity.internal-auth.v7'
      ? 'Add the dedicated offer-delegation workload to OAuth while preserving the existing wire contract.'
      : 'Bind a dedicated technical credential to fresh sale offer delegation with both human permissions.',
    reasonForChange: 'Admit the audited source. Full CI at the final revision precedes consumption.',
    retirement: 'Preserve OAuth v6, Catalog authority v2 and all existing consumer pins.',
    version, path, commit: sourceCommit, tag: null, tagObject: null,
    sha256: sha256(source(path)), operations,
    uriMappings: (mappingPaths.get(id) ?? []).map(path => {
      if (!schemaIds.has(path)) schemaIds.set(path, parseSource(source(path), path).$id);
      const uri = schemaIds.get(path);
      assert.equal(typeof uri, 'string', 'SALE_OFFER_DELEGATION_SCHEMA_ID:' + path);
      return { uri, path };
    }),
  }));
  return { ...before, contracts: [...before.contracts, ...contracts],
    planned: before.planned.filter(row => !selected.has(row.id)) };
}

export function verifyDelegationAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || (typeof finalRevision === 'string' && fullSha.test(finalRevision)),
    'SALE_OFFER_DELEGATION_ADMISSION_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');

  const registry = expectedDelegationRegistry(reader(directory, sourceCommit));
  const metadata = new Map([[registryPath, encode(registry)], [indexPath, encode(domainIndex(registry, 'identity'))]]);
  if (finalRevision !== null) {
    const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
      { encoding: 'utf8', windowsHide: true }).trim();
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial) && git('rev-list', '--parents', '-n', '1', initial) === initial + ' ' + sourceCommit,
      'SALE_OFFER_DELEGATION_ADMISSION_LINEAGE');
    const paths = git('diff', '--no-renames', '--name-only', '-z', sourceCommit, initial).split('\0').filter(Boolean);
    assert(paths.every(path => admissionPaths.has(path)), 'SALE_OFFER_DELEGATION_INITIAL_PATHS');
    if (initial !== finalRevision) {
      const readInitial = reader(directory, initial);
      for (const [path, bytes] of metadata) {
        assert(readInitial(path).equals(bytes), 'SALE_OFFER_DELEGATION_INITIAL_METADATA:' + path);
      }
    }
  }

  return verifyJointDelivery({ root: directory,
    projectConsumer: (file, bytes) => beforePosConsumers(file, bytes, {local: finalRevision === null}), sourceCommit, finalRevision, readCurrent, admittedIds: ids,
    semanticPaths, registrySha256: sha256(metadata.get(registryPath)),
    projectMetadata(path, bytes) {
      bytes = beforeCashResults(path, bytes, { local: finalRevision === null });
      if (!metadata.has(path)) return bytes;
      const local = finalRevision === null && process.platform === 'win32';
      const actual = local ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
      assert(actual.equals(metadata.get(path)), 'SALE_OFFER_DELEGATION_ADMISSION_METADATA:' + path);
      return actual;
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifyDelegationAdmission({ finalRevision: args[1] ?? null })));
}
