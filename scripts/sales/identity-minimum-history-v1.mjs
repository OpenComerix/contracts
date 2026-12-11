import assert from 'node:assert/strict';
import { projectSaleOfferConsumerFile } from '../../tools/architecture/sale-offer-consumer-exports.mjs';
import { includeCashPreparationPaths, projectCashPreparationFile } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGitReader } from '../../tools/architecture/git-source.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = createGitReader()(root, '168cac71e15846e0b54d0600de4a6cc25ca130e5');
const registryPath = 'registry/contracts.json';
const deliveryBase = createGitReader()(root, '18d1117372acc0ccef9999151fdd6f122f2f0859');
const deliveryScope = 'F1-VENTA-IDENTITY-ENTREGA';
const deliverySourceCommit = 'f902593952fc9c74b66d92c2ed8c18e4fd150b4e';
const deliverySource = createGitReader()(root, deliverySourceCommit);
let deliveryIds;
const deliverySourceMetadata = new Map([
  ['registry/contracts.json', 'b595b48ac108d77819e4baba58df5469a5420778e9d5fb66f53156fd78e9b730'],
  ['identity/index.json', '84131f6ecf0d41d11d73a6fdaa4d5f3054950151511c25d7b0f93dc41993d8ff'],
  ['sales/index.json', 'c9868a2efb2cb1b1c7e80afb964068960a7c5e35c2d5584e5d46881781b81c31'],
  ['identity/README.md', '5042f9dde7b5290fc4b515205841ba5863375391e5e47bdee3257a21a64c4e10'],
  ['sales/README.md', '2889419dc9adf17322ab0098bd75b8241e98024432d77668488665fdb4d3db71'],
  ['.github/workflows/ci.yml', 'dde4fb9eafc0ede92fd57d8c74e47d51583d88cd62d4cd47d8e46ca9981ef78f'],
]);
const deliveryAdmissionMetadata = new Map([
  ['registry/contracts.json', '36becfac632bb8ae31d352c5008c8a90d453573d25d04709a5adc50b9907a715'],
  ['identity/index.json', '832a9c3327a26b2859e8da388260eb95048b18729e2e1f80d027c845ac21aa2b'],
  ['sales/index.json', 'f52dce72e51a378e47fdd7039d74b948ca150970fb1de6ef98d0c37d1b4ff52e'],
  ['identity/README.md', '711478f3d0566b9df3bc863101b7a6e3b87cebad411defa16164ed3b5d1ef086'],
  ['sales/README.md', 'd9ab8f27a876e198f6be40d742862b711a21ac355b63680da809de24eef8d35c'],
  ['.github/workflows/ci.yml', '8ade65846b32533ce0cebee0895a4b4be24a14368bac6652ca4e66b93bc7fd92'],
]);
const deliveryTooling = [
  'scripts/sales/identity-delivery-source-v1.mjs',
  'scripts/sales/validate-identity-delivery-v1.sh',
  'test/sales/identity-delivery-source-v1.test.mjs',
  'scripts/identity/sales-continuation-authority-v1.mjs',
  'test/identity/sales-continuation-authority-v1.test.mjs',
  'scripts/sales/finalization-stream-v1.mjs',
  'test/sales/finalization-stream-v1.test.mjs',
  'test/identity/internal-auth-v6.test.mjs',
];
const deliveryAdmissionTooling = [
  'scripts/sales/identity-delivery-admission-v1.mjs',
  'test/sales/identity-delivery-admission-v1.test.mjs',
];
const scope = 'F1-VENTA-IDENTITY-MINIMO';
const sourceCommit = 'fd7667ad872422eb84a6c1bf8e4e5de6fa2dd30f';
const sourceMetadata = new Map([
  ['registry/contracts.json', '71cb294225462a59e15901072a56a8a5d2abc461dfefd5aa6c48fa79b861e979'],
  ['identity/index.json', '64b7c985a0142b4bf4dca40df9f50379e7caeb162ccd24db50e3a723a4d71d95'],
  ['sales/index.json', 'e54429a1f3ba370b27c246a84a04fe40caa2af9d686666f93fbb5a1f6bb0b965'],
  ['identity/README.md', 'e0a09bc9f9e5c2414d62af4fc83ba3c3c687ea0c44900c94b1e67328c9d3927d'],
  ['sales/README.md', '37a111cc4c448bcc4d1aef7dce09302a3d80270fafa9a0343d84aeb47fb255ae'],
  ['.github/workflows/ci.yml', '114f9f9bcfedf1ab4351d5103e0d5ea0e5645daf4e8c188161092d73dbc41d6b'],
]);
const admissionMetadata = new Map([
  ...sourceMetadata,
  ['registry/contracts.json', 'a100be3c5156a56cd91524bbaf0415693eed6a38747504d31bbe010edbb7eaa6'],
  ['identity/index.json', '93a0846250badda7683cb7209edb86e2db096b0af108bd2cc1182fa14977836b'],
  ['sales/index.json', '8104711e34a59296ec98ad40d24026699f09916f430c1f9b82f50b2a9ef37157'],
  ['identity/README.md', '60ac8d1814f463a671da9b7ed1ded8092bf1a955a739ee39d7068737881ee87e'],
  ['sales/README.md', '462e536377bc4addae9e5a79e1398b35e122f9f67203fb7d0e6b1c0b7d184951'],
  ['.github/workflows/ci.yml', 'ee065b7722c9e0139db069ca61c21596cb271f6ea21bb01219c0ca43d2ad5ae5'],
]);
const tooling = [
  'scripts/sales/identity-minimum-history-v1.mjs',
  'scripts/sales/identity-minimum-source-v1.mjs',
  'scripts/sales/validate-identity-minimum-v1.sh',
  'test/sales/identity-minimum-source-v1.test.mjs',
  'scripts/identity/sales-entry-authority-v1.mjs',
  'test/identity/sales-entry-authority-v1.test.mjs',
  'test/identity/internal-auth-v5.test.mjs',
];
const admissionTooling = [
  'scripts/sales/identity-minimum-admission-v1.mjs',
  'test/sales/identity-minimum-admission-v1.test.mjs',
];
const digest = bytes => createHash('sha256')
  .update(Buffer.from(bytes).toString('latin1').replaceAll('\r\n', '\n'), 'latin1').digest('hex');

const saleOfferBase = createGitReader()(root, 'c736cb13a33eca81c923e9284aed912697024cde');
const saleOfferSourceCommit = 'f30111af84d65783020367739480421566f7e595';
const saleOfferMetadata = new Map([
  ['registry/contracts.json', '37f4d0fd1e9f4ed404576ff4ac93ea8da84cd1c5794da7a94364ca0c1c35a678'],
  ['catalog/index.json', 'baa0d41950b47313e0552516c7823ef83c904a0c23805b9d54d761b50098dcfb'],
  ['identity/index.json', 'e9e3d6e908972c164d0c9ba6f01b8f60d44a798890c12018fecdc377a8830fd4'],
  ['catalog/README.md', '0e40750adcc8bcacc1bc616c52db7a9e026065daa405021231b52839d28b2b78'],
  ['identity/README.md', 'f2a47730e7a7d55913bfcdccb9facecd6f0f41c3f04bea5c393a7ac694518c65'],
  ['.github/workflows/ci.yml', '76e9a5c3bef409c1df79f54d30ed250142ef36e7e02b785f674b27adc2d8ae4a'],
]);
const saleOfferTooling = [
  'scripts/catalog/sale-offer-source-v1.mjs',
  'scripts/catalog/prepare-sale-offer-v1.mjs',
  'scripts/catalog/sale-offer-v2-semantics.mjs',
  'scripts/catalog/validate-sale-offer-v1.sh',
  'scripts/identity/catalog-authority-v2.mjs',
  'test/catalog/sale-offer-v2.test.mjs',
  'test/catalog/sale-offer-source-v1.test.mjs',
  'test/identity/catalog-authority-v2.test.mjs',
];
const saleOfferAdmissionMetadata = new Map([
  ...saleOfferMetadata,
  ['registry/contracts.json', 'e9f221e14f4ecba06c78ca8bbb56692e579378d1148cbafc35334a449ebcbd28'],
  ['catalog/index.json', '6c0e168ff424622bc2b88635f7a134b67b817ffbccf6fbe3f275db55d1910a6c'],
  ['identity/index.json', '4700e52398d9771aee305502a39f29eb48acc6bc3c3fe88d93e6a71d0eb913c2'],
  ['.github/workflows/ci.yml', 'a07139c74f1c093ec94977ea599b978c26b9ebdd58db4f8510a9f3f5df1ac00f'],
]);
const saleOfferAdmissionTooling = [
  'scripts/catalog/sale-offer-admission-v1.mjs',
  'test/catalog/sale-offer-admission-v1.test.mjs',
];

const saleOfferToolingHashes = new Map([
  ['scripts/sales/preparation-window-v1.mjs', '2eddae457198fc3e37a3b4d9986a17f839e984bf228c401be4a4d48a81482baa'],
  ['scripts/sales/preparation-window-admission-v1.mjs', '9328cf7d783d0338bf072c34be6a606916826654fa8fd9aa5e123cc624f98fe9'],
  ['scripts/sales/preparation-window-consumer-exports.mjs', '27080eb821ba0a9f004d98593548b7c814e99895d7eb3a192a3a99c40a5b013d'],
  ['test/sales/preparation-window-consumer-exports.test.mjs', 'a36312334fd8fff8e0361f359e0fafd2d6edee894b941a6188a4759c0f4050d5'],
]);

// Project only the exact successor metadata. Any drift reaches the original gate.
export function beforeSaleOfferSource(file, bytes) {
  bytes = projectCashPreparationFile(file, bytes);
  bytes = projectSaleOfferConsumerFile(file, bytes);
  const toolingHash = saleOfferToolingHashes.get(file);
  if (toolingHash) return digest(bytes) === toolingHash ? saleOfferBase(file) : bytes;
  if (!saleOfferMetadata.has(file)) return bytes;
  const hash = digest(bytes);
  return hash === saleOfferMetadata.get(file) || hash === saleOfferAdmissionMetadata.get(file)
    ? saleOfferBase(file) : bytes;
}

export function includeSaleOfferPaths(allowed, registry, current, read) {
  const intentions = current.planned.filter(row => row.materializeIn === 'F1-OPT-02');
  const admissions = current.contracts.filter(row => row.commit === saleOfferSourceCommit);
  assert(!intentions.length || !admissions.length, 'SALE_OFFER_MIXED_ADMISSION');
  const rows = admissions.length ? admissions : intentions;
  if (!rows.length) return;
  const metadata = admissions.length ? saleOfferAdmissionMetadata : saleOfferMetadata;
  for (const [file, expected] of metadata) {
    assert.equal(digest(file === registryPath ? registry : read(file)), expected, 'SALE_OFFER_METADATA:' + file);
    allowed.add(file);
  }
  const tooling = admissions.length ? [...saleOfferTooling, ...saleOfferAdmissionTooling] : saleOfferTooling;
  for (const file of [...rows.map(row => row.path), ...tooling]) {
    assert(read(file).length > 0, 'SALE_OFFER_MISSING:' + file);
    allowed.add(file);
  }
}

// Historical gates get the exact input from the previous admitted checkout.
// Any other value, including a mutation of today's metadata, remains visible.
export function beforeIdentityDeliverySource(file, bytes) {
  bytes = beforeSaleOfferSource(file, bytes);
  if (!deliverySourceMetadata.has(file)) return bytes;
  const hash = digest(bytes);
  return hash === deliverySourceMetadata.get(file) || hash === deliveryAdmissionMetadata.get(file)
    ? deliveryBase(file) : bytes;
}

export function beforeIdentityMinimumSource(file, bytes) {
  bytes = beforeIdentityDeliverySource(file, bytes);
  if (!sourceMetadata.has(file)) return bytes;
  const hash = digest(bytes);
  return hash === sourceMetadata.get(file) || hash === admissionMetadata.get(file) ? base(file) : bytes;
}

function includeIdentityDeliverySourcePaths(allowed, registry, current, read) {
  const ids = deliveryIds ??= JSON.parse(deliverySource(registryPath)).planned
    .filter(row => row.materializeIn === deliveryScope).map(row => row.id);
  const selected = new Set(ids);
  const intentions = current.planned.filter(row => row.materializeIn === deliveryScope || selected.has(row.id));
  const admissions = current.contracts.filter(row => selected.has(row.id) || row.commit === deliverySourceCommit);
  if (!intentions.length && !admissions.length) return;
  assert(!intentions.length || !admissions.length, 'IDENTITY_DELIVERY_MIXED_ADMISSION');
  const rows = admissions.length ? admissions : intentions;
  assert.deepEqual(rows.map(row => row.id), ids, 'IDENTITY_DELIVERY_IDS');
  if (admissions.length) {
    for (const row of admissions) {
      assert.equal(row.commit, deliverySourceCommit, 'IDENTITY_DELIVERY_SOURCE:' + row.id);
      assert.equal(row.status, 'active', 'IDENTITY_DELIVERY_STATUS:' + row.id);
    }
  }
  const metadata = admissions.length ? deliveryAdmissionMetadata : deliverySourceMetadata;
  for (const file of deliverySourceMetadata.keys()) {
    assert.equal(digest(file === registryPath ? registry : read(file)), metadata.get(file), 'IDENTITY_DELIVERY_METADATA:' + file);
  }
  const validators = admissions.length ? [...deliveryTooling, ...deliveryAdmissionTooling] : deliveryTooling;
  for (const file of [...rows.map(row => row.path), ...validators]) {
    assert(read(file).length > 0, 'IDENTITY_DELIVERY_MISSING:' + file);
    allowed.add(file);
  }
}

export function includeIdentityMinimumSourcePaths(allowed, registry, readCurrent, options = { local: true }) {
  registry = includeCashPreparationPaths(allowed, registry, readCurrent, options);
  const beforeCashPreparation = file => projectCashPreparationFile(file, readCurrent(file), options);
  const live = JSON.parse(registry);
  const delivery = beforeSaleOfferSource(registryPath, registry);
  includeIdentityDeliverySourcePaths(allowed, delivery, delivery === registry ? live : JSON.parse(delivery),
    file => beforeSaleOfferSource(file, beforeCashPreparation(file)));
  includeSaleOfferPaths(allowed, registry, live, beforeCashPreparation);
  const projected = beforeIdentityDeliverySource(registryPath, registry);
  const read = file => beforeIdentityDeliverySource(file, beforeCashPreparation(file));
  const current = projected === registry ? live : JSON.parse(projected);
  const intentions = current.planned.filter(row => row.materializeIn === scope);
  const admissions = current.contracts.filter(row => row.commit === sourceCommit);
  if (!intentions.length && !admissions.length) return;
  assert(!intentions.length || !admissions.length, 'IDENTITY_MINIMUM_MIXED_ADMISSION');
  const metadata = admissions.length ? admissionMetadata : sourceMetadata;
  for (const [file, hash] of metadata) {
    assert.equal(digest(file === registryPath ? projected : read(file)), hash, 'IDENTITY_MINIMUM_METADATA:' + file);
  }
  const paths = [...intentions, ...admissions].map(row => row.path);
  const validators = admissions.length ? [...tooling, ...admissionTooling] : tooling;
  for (const file of [...paths, ...validators]) {
    assert(read(file).length > 0, 'IDENTITY_MINIMUM_MISSING:' + file);
    allowed.add(file);
  }
}
