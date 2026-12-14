import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import assert from 'node:assert/strict';
import { projectSaleOfferConsumerFile, saleOfferConsumerBase, saleOfferConsumerPaths, verifySaleOfferConsumerExports } from '../../tools/architecture/sale-offer-consumer-exports.mjs';
import { cashPreparationBase, cashPreparationSourceCommit, projectCashPreparationFile } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource, resolveSelection, worktreeReader } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { authorityApi, authorityTypes, planned, privateApi, publicApi, request, response } from './sale-offer-source-v1.mjs';

export const sourceCommit = 'f30111af84d65783020367739480421566f7e595';
export const admissionCommand = 'node scripts/catalog/sale-offer-admission-v1.mjs --revision "$GITHUB_SHA"';
export const registryPath = 'registry/contracts.json';
export const encode = value => JSON.stringify(value, null, 2) + '\n';
const root = fileURLToPath(new URL('../../', import.meta.url));
const reader = createGitReader();
const fullSha = /^[a-f0-9]{40}$/u;
const ids = Object.freeze(planned.map(row => row.id));
const selected = new Set(ids);
const catalogCommon = 'catalog/http/shared/v1/catalog-common-v1.schema.json';
const catalogEntities = 'catalog/http/shared/v1/catalog-entities-v1.schema.json';
const catalogPrices = 'catalog/http/shared/v1/catalog-prices-v1.schema.json';
const problem = 'common/http/shared/v3/problem-details-v3.schema.json';
const legacyAuthority = 'identity/http/private/v1/identity-catalog-authority-v1.schema.json';
const catalogMappings = [catalogCommon, catalogEntities, catalogPrices];
const mappings = new Map([
  [publicApi, [...catalogMappings, problem]],
  [privateApi, [...catalogMappings, problem]],
  [request, [catalogEntities]],
  [response, catalogMappings],
  [authorityApi, [legacyAuthority, catalogCommon, problem]],
  [authorityTypes, [legacyAuthority, catalogCommon]],
]);
const surfaces = new Map([
  [publicApi, 'http-public'], [privateApi, 'http-private'], [authorityApi, 'http-private'],
  [request, 'schema'], [response, 'schema'], [authorityTypes, 'schema'],
  ['catalog/http/shared/v2/catalog-sale-offer-policy-v2.json', 'policy'],
]);

const continuationSurfaces = ['catalog.http.public.v1', 'catalog.http.private.v1'];
const continuationOperations = ['listCatalogProducts', 'listCatalogProductPresentations'];
const sourceTest = 'test/catalog/sale-offer-source-v1.test.mjs';
const admissionMetadata = [registryPath, 'catalog/index.json', 'identity/index.json', 'finance/index.json'];

// The transport closure does not name the tools or positive v1 authority vectors.
const semanticPaths = [
  'catalog/http/shared/v1/catalog-security-policy-v1.json',
  'identity/fixtures/catalog-authority/v1/examples/delegation-request.json',
  'identity/fixtures/catalog-authority/v1/examples/delegation-response.json',
  'identity/fixtures/catalog-authority/v1/examples/authorization-request.json',
  'identity/fixtures/catalog-authority/v1/examples/authorization-response.json',
  'identity/fixtures/catalog-authority/v1/structure/schema-claims.json',
  'scripts/catalog/http-v1-common.mjs',
  'scripts/catalog/pricing-http-v1-common.mjs',
  'scripts/catalog/security-v1-common.mjs',
  'scripts/catalog/sale-offer-source-v1.mjs',
  'scripts/catalog/sale-offer-v2-semantics.mjs',
  'scripts/catalog/prepare-sale-offer-v1.mjs',
  'scripts/catalog/validate-sale-offer-v1.sh',
  'scripts/identity/catalog-authority-v2.mjs',
  'test/catalog/sale-offer-v2.test.mjs',
  'test/identity/catalog-authority-v2.test.mjs',
];

export function expectedSaleOfferRegistry(source = reader(root, sourceCommit)) {
  const registry = JSON.parse(source(registryPath));
  assert.deepEqual(registry.planned.filter(row => row.materializeIn === 'F1-OPT-02' || selected.has(row.id)),
    planned, 'SALE_OFFER_ADMISSION_INTENTIONS');
  assert(!registry.contracts.some(row => selected.has(row.id)), 'SALE_OFFER_ALREADY_ADMITTED');
  const schemaIds = new Map();
  const contracts = planned.map(({ id, domain, owner, path, version, operations }) => ({
    id, domain, surface: surfaces.get(path) ?? 'validation', owner, status: 'active',
    capability: domain === 'catalog' ? 'catalog.sale-offer' : 'identity.catalog-authority',
    purpose: domain === 'catalog'
      ? 'Select a sale offer or continue an explicit catalog selection.'
      : 'Bind sale offer delegation and authorization to both catalog and pricing read permissions.',
    reasonForChange: 'Admit the audited source for cart lookup. Full CI of the admission revision precedes consumption.',
    retirement: 'Preserve existing catalog, pricing, Identity and Sales contracts and consumer pins.',
    version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(source(path)), operations,
    uriMappings: (mappings.get(path) ?? []).map(path => {
      if (!schemaIds.has(path)) schemaIds.set(path, parseSource(source(path), path).$id);
      const uri = schemaIds.get(path);
      assert.equal(typeof uri, 'string', 'SALE_OFFER_SCHEMA_ID:' + path);
      return { uri, path };
    }),
  }));
  return {
    ...registry,
    contracts: [...registry.contracts, ...contracts],
    planned: registry.planned.filter(row => !selected.has(row.id)),
  };
}

export function verifySaleOfferAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || (typeof finalRevision === 'string' && fullSha.test(finalRevision)),
    'SALE_OFFER_ADMISSION_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');
  const source = reader(directory, sourceCommit);
  const registry = expectedSaleOfferRegistry(source);
  const registrySha256 = sha256(encode(registry));
  const publishedAdmission = reader(root, saleOfferConsumerBase);
  const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
    { encoding: 'utf8', windowsHide: true }).trim();
  let allowLaterSnapshots = finalRevision === null;
  if (finalRevision !== null) {
    const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
      sourceCommit + '..' + finalRevision).split(/\r?\n/u);
    assert(fullSha.test(initial), 'SALE_OFFER_ADMISSION_LINEAGE');
    assert.equal(git('rev-list', '--parents', '-n', '1', initial),
      initial + ' ' + sourceCommit, 'SALE_OFFER_ADMISSION_LINEAGE');
    if (initial !== saleOfferConsumerBase) {
      const [initialTree, publishedTree] = git('rev-parse', initial + '^{tree}',
        saleOfferConsumerBase + '^{tree}').split(/\r?\n/u);
      assert(initialTree === publishedTree, 'SALE_OFFER_INITIAL_ADMISSION');
    }
    allowLaterSnapshots = initial === saleOfferConsumerBase && finalRevision !== initial;
  }
  // The preparation source is a direct child of its base. Active metadata requires the reviewed source.
  const preparationAncestor = allowLaterSnapshots && finalRevision !== cashPreparationBase
    ? git('merge-base', cashPreparationSourceCommit, finalRevision ?? 'HEAD')
    : null;
  const allowAdmission = preparationAncestor === cashPreparationSourceCommit;
  const projectPreparation = allowAdmission || preparationAncestor === cashPreparationBase;
  const historicalBytes = (file, bytes) => projectPreparation
    ? projectCashPreparationFile(file, bytes, { local: finalRevision === null, allowAdmission })
    : bytes;
  // The offer describes cursor continuation by operation name rather than by $ref.
  const files = new Set(semanticPaths);
  const current = finalRevision === null ? readCurrent ?? worktreeReader(directory) : reader(directory, finalRevision);
  const sourceTestBytes = historicalBytes(sourceTest, current(sourceTest));
  assert(sourceTestBytes.equals(source(sourceTest)), 'JOINT_CLOSURE:' + sourceTest);
  for (const id of continuationSurfaces) {
    const descriptor = registry.contracts.find(row => row.id === id);
    assert.equal(descriptor?.status, 'active', 'SALE_OFFER_CONTINUATION:' + id);
    const selection = { version: descriptor.version, operations: continuationOperations, pointers: [] };
    for (const { path } of resolveSelection(source, descriptor, selection, registry).files) files.add(path);
  }
  const snapshots = new Map();
  let usesNewExports = false;
  const projectConsumer = (file, bytes) => {
    if (!allowLaterSnapshots) return bytes;
    if (!saleOfferConsumerPaths.includes(file)) return beforePosConsumers(file, bytes, {local: finalRevision === null});
    snapshots.set(file, bytes);
    const previous = projectSaleOfferConsumerFile(file, bytes);
    usesNewExports ||= previous !== bytes;
    return previous;
  };
  const proof = verifyJointDelivery({
    root: directory, sourceCommit, admittedIds: ids, finalRevision, readCurrent,
    semanticPaths: [...files], registrySha256, projectConsumer,
    projectMetadata(file, bytes) {
      const historical = historicalBytes(file, bytes);
      if (finalRevision !== null && admissionMetadata.includes(file))
        assert(historical.equals(publishedAdmission(file)), 'SALE_OFFER_ADMISSION_METADATA:' + file);
      return historical;
    },
  });
  if (usesNewExports) {
    if (finalRevision === null)
      assert.equal(git('merge-base', saleOfferConsumerBase, 'HEAD'), saleOfferConsumerBase,
        'SALE_OFFER_EXPORT_LINEAGE');
    verifySaleOfferConsumerExports(file => snapshots.get(file));
  }
  return { ...proof, closureFiles: proof.closureFiles + 1, currentReads: proof.currentReads + 1 };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && fullSha.test(args[1])),
    'Expected --revision FULL_SHA or no arguments for the local candidate');
  console.log(JSON.stringify(verifySaleOfferAdmission({ finalRevision: args[1] ?? null })));
}
