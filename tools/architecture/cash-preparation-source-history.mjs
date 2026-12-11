import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

export const cashPreparationBase = 'c1667645665724def377ca94ff91b6325687899d';
const root = fileURLToPath(new URL('../../', import.meta.url));
const files = new Map([
  ['registry/contracts.json', '171c3b87ab97e0b2b9a9f1cb60c59f749aae0ff49a170daf1a1d5a528c0379bd'],
  ['finance/index.json', 'dc49c7ee27acf6728bb96e4eb8b4352ee10ae1c5f1877af7eed8116a85706194'],
  ['identity/index.json', 'c3f792802e33a4db9c22a5b83cd8cedae11198f66d2337cd481c6f09c45aa61c'],
  ['finance/README.md', '53a2dde9ba979da4bf3ade464e0a44c9cc05676093753d33b73b51d20f9f8850'],
  ['identity/README.md', 'b8528310a747e7f5e22310be390f1812eb0359359c7941ef94439e5078f83014'],
  ['scripts/finance/run-gate-v1.mjs', 'eba80ccff61410832cc106c2aada3840f4c250288418b8d7d7617ef8b871f76a'],
  ['scripts/finance/schema-v1.mjs', '0cd26e1eaace4e751119e6877e816b64a34b9646a96858d360a1c7c7209ae29b'],
  ['test/catalog/sale-offer-source-v1.test.mjs', '5673548f135a441a4ee1a56984b0197de04615598ea6fda44892b1cc043edf4b'],
]);
const historical = new Map();

export function normalizeCashPreparationCheckout(file, bytes) {
  if (process.platform !== 'win32' || !files.has(file) || !bytes.includes('\r\n')) return bytes;
  return Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
}

// Only the supplied source-A value is eligible. Git callers compare exact
// bytes. Local readers may allow Windows line endings explicitly.
export function projectCashPreparationFile(file, bytes, { local = false } = {}) {
  const expected = files.get(file);
  if (!expected) return bytes;
  const input = local ? normalizeCashPreparationCheckout(file, bytes) : bytes;
  if (createHash('sha256').update(input).digest('hex') !== expected) return bytes;
  if (!historical.has(file)) {
    historical.set(file, execFileSync('git', ['-C', root, '--no-replace-objects', 'show', cashPreparationBase + ':' + file],
      { windowsHide: true, maxBuffer: 4 * 1024 * 1024 }));
  }
  return Buffer.from(historical.get(file));
}

export function projectCashPreparationDocument(file, value) {
  if (!file.endsWith('.json') || !files.has(file)) return value;
  try {
    const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n');
    if (!isDeepStrictEqual(value, JSON.parse(bytes))) return value;
    const prior = projectCashPreparationFile(file, bytes);
    return prior === bytes ? value : JSON.parse(prior);
  } catch {
    return value;
  }
}

// Historical path inventories account for this source only when its exact
// registry is present. Current source tests still read all candidate files.
export function includeCashPreparationPaths(allowed, registry, read, options) {
  const prior = projectCashPreparationFile('registry/contracts.json', registry, options);
  if (prior === registry) return registry;
  const roots = JSON.parse(registry).planned.filter(row => row.materializeIn === 'F1-OPT-04');
  for (const file of [
    ...files.keys(), ...roots.map(row => row.path),
    'scripts/catalog/sale-offer-admission-v1.mjs',
    'test/catalog/sale-offer-admission-v1.test.mjs',
    'scripts/finance/cash-preparation-source-v1.mjs',
    'test/finance/cash-preparation-source-v1.test.mjs',
    'tools/architecture/cash-preparation-source-history.mjs',
  ]) {
    const bytes = file === 'registry/contracts.json' ? registry : read(file);
    assert(bytes.length > 0, 'CASH_PREPARATION_SCOPE_MISSING:' + file);
    if (files.has(file)) {
      assert(projectCashPreparationFile(file, bytes, options) !== bytes, 'CASH_PREPARATION_SCOPE_DRIFT:' + file);
    }
    allowed.add(file);
  }
  return prior;
}
