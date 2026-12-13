import { beforeCashResults, cashResultsScope } from './cash-and-results-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const cashPreparationBase = 'c1667645665724def377ca94ff91b6325687899d';
export const cashPreparationSourceCommit = 'f6afffe99051a800d5a6e799431894bc7f69de1d';
export const saleOfferDelegationBase = 'bcd67444b2fda0b3064eb2db046df3db0f0f045a';
const saleOfferDelegationSourceHashes = new Map([
  ['registry/contracts.json', 'bc588205fa6e9fbd25dcbf118d1e0d5fcbe062c6c0bcd76af1d50a8b715f23eb'],
  ['identity/index.json', '0f0c42b0fe271053290f83eef33c4cbb4507440534af7e4ca18bd9c6c0d1a8e0'],
  ['identity/README.md', 'b144ab3c862ae675d941ffb2c63c51747703b9da25f8dd9ace586690d1528407'],
]);
const saleOfferDelegationAdmissionHashes = new Map([
  ['registry/contracts.json', '67dca7c1cf377205f33f77118e3dfbc909387939a7a6b2e6e9ce6da33933caf4'],
  ['identity/index.json', 'b324b69411cbee3c18c48cf62203f780da66e58f1916195e747a80f0b8b7848f'],
  ['.github/workflows/ci.yml', '90df5a295aaedb337e8fd0f6acc0099666595f9df7c3cd9c3b70c8012acd3b02'],
]);
const saleOfferDelegationSourcePaths = [
  'identity/http/private/v1/identity-catalog-sale-offer-delegation-v1.yaml',
  'identity/http/private/v7/identity-internal-auth-v7.yaml',
  'identity/http/shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json',
  'identity/http/shared/v1/identity-catalog-sale-offer-delegation-policy-v1.json',
  'identity/fixtures/catalog-sale-offer-delegation/v1/cases.json',
  'test/identity/catalog-sale-offer-delegation-v1.test.mjs',
  'scripts/identity/prepare-catalog-sale-offer-delegation-v1.mjs',
];
const root = fileURLToPath(new URL('../../', import.meta.url));
const sourceHashes = new Map([
  ['registry/contracts.json', '171c3b87ab97e0b2b9a9f1cb60c59f749aae0ff49a170daf1a1d5a528c0379bd'],
  ['finance/index.json', 'dc49c7ee27acf6728bb96e4eb8b4352ee10ae1c5f1877af7eed8116a85706194'],
  ['identity/index.json', 'c3f792802e33a4db9c22a5b83cd8cedae11198f66d2337cd481c6f09c45aa61c'],
  ['finance/README.md', '53a2dde9ba979da4bf3ade464e0a44c9cc05676093753d33b73b51d20f9f8850'],
  ['identity/README.md', 'b8528310a747e7f5e22310be390f1812eb0359359c7941ef94439e5078f83014'],
  ['scripts/finance/run-gate-v1.mjs', 'eba80ccff61410832cc106c2aada3840f4c250288418b8d7d7617ef8b871f76a'],
  ['scripts/finance/schema-v1.mjs', '0cd26e1eaace4e751119e6877e816b64a34b9646a96858d360a1c7c7209ae29b'],
  ['test/catalog/sale-offer-source-v1.test.mjs', '5673548f135a441a4ee1a56984b0197de04615598ea6fda44892b1cc043edf4b'],
]);
const registryPath = 'registry/contracts.json';
const admissionHashes = new Map([
  [registryPath, '8e3b70aac0ba5b920511eaa4dde8fbd9792d1157898d339fbf2821de7f3473a1'],
  ['finance/index.json', '029b0163337092d4d9c06c9f4b5b947ded7b15c3b6bcfcbd167d031883f7ca12'],
  ['identity/index.json', 'c55663168502fb57347fff14de84f5f9741f3792cbaa2534a75ddfec6b111719'],
  ['.github/workflows/ci.yml', '84c82b8258af2e7a23600e905b90643af07b87f991bcc4bc9c6e9e1b145dc0f7'],
]);
const admissionTooling = [
  'scripts/finance/cash-preparation-admission-v1.mjs',
  'test/finance/cash-preparation-admission-v1.test.mjs',
];
const known = file => sourceHashes.has(file) || admissionHashes.has(file);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const historical = new Map();

function historicalBytes(commit, file) {
  const key = commit + ':' + file;
  if (!historical.has(key)) {
    historical.set(key, execFileSync('git', ['-C', root, '--no-replace-objects', 'show', key],
      { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }));
  }
  return Buffer.from(historical.get(key));
}

export function projectSaleOfferDelegationSource(file, bytes, { local = false } = {}) {
  bytes = beforeCashResults(file, bytes, { local });
  const sourceHash = saleOfferDelegationSourceHashes.get(file);
  const admissionHash = saleOfferDelegationAdmissionHashes.get(file);
  if (!sourceHash && !admissionHash) return bytes;
  const input = local ? normalizeCashPreparationCheckout(file, bytes) : bytes;
  const actual = digest(input);
  return actual === sourceHash || actual === admissionHash
    ? historicalBytes(saleOfferDelegationBase, file) : bytes;
}

export function normalizeCashPreparationCheckout(file, bytes) {
  if (process.platform !== 'win32' || (!known(file) && !['inventory/index.json', 'inventory/README.md'].includes(file)) || !bytes.includes('\r\n')) return bytes;
  return Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
}

// Only the pinned source and admission values are eligible. Git callers compare exact
// bytes. Local readers may allow Windows line endings explicitly.
export function projectCashPreparationFile(file, bytes, { local = false, allowAdmission = true } = {}) {
  bytes = projectSaleOfferDelegationSource(file, bytes, { local });
  if (!known(file)) return bytes;
  const input = local ? normalizeCashPreparationCheckout(file, bytes) : bytes;
  const hash = digest(input);
  if (hash !== sourceHashes.get(file) && !(allowAdmission && hash === admissionHashes.get(file))) return bytes;
  return historicalBytes(cashPreparationBase, file);
}

export function projectCashPreparationDocument(file, value) {
  if (!file.endsWith('.json') || !known(file)) return value;
  try {
    const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n');
    if (!isDeepStrictEqual(value, JSON.parse(bytes))) return value;
    const prior = projectCashPreparationFile(file, bytes);
    return prior === bytes ? value : JSON.parse(prior);
  } catch {
    return value;
  }
}

// Historical inventories accept only the complete pinned source or admission
// metadata. The current verifier reads and validates the actual candidate.
export function includeCashPreparationPaths(allowed, registry, read, options) {
  ({ registry, read } = cashResultsScope(allowed, registry, read, options));
  const beforeDelegation = projectSaleOfferDelegationSource(registryPath, registry, options);
  if (beforeDelegation !== registry) {
    const readCurrent = read;
    const live = new Map([[registryPath, registry]]);
    const readLive = file => {
      if (!live.has(file)) live.set(file, readCurrent(file));
      return live.get(file);
    };
    const normalized = file => {
      const bytes = readLive(file);
      return options?.local ? normalizeCashPreparationCheckout(file, bytes) : bytes;
    };
    const isAdmission = digest(normalized(registryPath)) === saleOfferDelegationAdmissionHashes.get(registryPath);
    const metadata = isAdmission
      ? new Map([...saleOfferDelegationSourceHashes, ...saleOfferDelegationAdmissionHashes])
      : saleOfferDelegationSourceHashes;
    for (const [file, expected] of metadata) {
      assert.equal(digest(normalized(file)), expected, 'SALE_OFFER_DELEGATION_SOURCE_DRIFT:' + file);
      allowed.add(file);
    }
    for (const file of saleOfferDelegationSourcePaths)
      assert(readLive(file).length > 0, 'SALE_OFFER_DELEGATION_SOURCE_MISSING:' + file);
    for (const file of saleOfferDelegationSourcePaths) allowed.add(file);
    registry = beforeDelegation;
    read = file => projectSaleOfferDelegationSource(file, readLive(file), options);
  }
  const prior = projectCashPreparationFile(registryPath, registry, options);
  if (prior === registry) return registry;
  const { planned, contracts } = JSON.parse(registry);
  const admitted = contracts.filter(row => row.commit === cashPreparationSourceCommit);
  const roots = admitted.length ? admitted : planned.filter(row => row.materializeIn === 'F1-OPT-04');
  assert.equal(roots.length, 8, 'CASH_PREPARATION_SCOPE_ROOTS');
  const metadata = admitted.length ? new Map([...sourceHashes, ...admissionHashes]) : sourceHashes;
  for (const file of [
    ...metadata.keys(), ...roots.map(row => row.path),
    'scripts/catalog/sale-offer-admission-v1.mjs',
    'test/catalog/sale-offer-admission-v1.test.mjs',
    'scripts/finance/cash-preparation-source-v1.mjs',
    'test/finance/cash-preparation-source-v1.test.mjs',
    'tools/architecture/cash-preparation-source-history.mjs',
    ...(admitted.length ? admissionTooling : []),
  ]) {
    const bytes = file === registryPath ? registry : read(file);
    assert(bytes.length > 0, 'CASH_PREPARATION_SCOPE_MISSING:' + file);
    if (metadata.has(file)) {
      const input = options?.local ? normalizeCashPreparationCheckout(file, bytes) : bytes;
      assert.equal(digest(input), metadata.get(file), 'CASH_PREPARATION_SCOPE_DRIFT:' + file);
    }
    allowed.add(file);
  }
  return prior;
}
