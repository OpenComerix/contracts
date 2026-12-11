import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { projectCashPreparationFile } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { beforeIdentityMinimumSource, includeIdentityMinimumSourcePaths } from './identity-minimum-history-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const previous = createGitReader()(root, 'bd26da6ca0c4b571bc1006fbb95c0a9646ca3da6');
const registryPath = 'registry/contracts.json';
const draft = 'F1-VENTA-APERTURA-CAJA';
const hashes = new Map([
  [registryPath, '27ac1cbef9f63aae2f46348f8abe127e8a85987d211e42e015ca07efc1dadcdd'],
  ['identity/index.json', '19ed9163ac53c98a4e71ea22f424051300b5db3e4432877a479394f732f08921'],
  ['identity/README.md', '1d16506900ae9a4c98bb2b890b7efb895ba23ce527524920bdadab8e19d08f5d'],
  ['sales/index.json', 'cbd7ccbd36a983519cb05e245c5a99846569c2c8222e9bc7916bf9df815cd924'],
  ['sales/README.md', 'd5a7e5bc98bf86c0d9dec4c41ea599540db8beb883d987fa136bd487632c7cb4'],
  ['.github/workflows/ci.yml', 'f7cc893a303a3d047aa45e2192dcc1fa02da2eec4038df4829381ea7b81020e5'],
  ['scripts/sales/preparation-window-v1.mjs', 'b64cb26a45217b6a316a19285d6766cd7215b291b04a361522a80f05b849d6e6'],
  ['scripts/sales/preparation-window-admission-v1.mjs', 'a856d20416e70d6fc828b9f3192ec72bafd9d55e2ea262cbb727ac1e1243c9c5'],
  ['test/sales/preparation-window-admission-v1.test.mjs', '4ede61e9aa313d0a392281a903ef96ef772e5d437795467fdc1e6526dc96772c'],
]);
const admissionHashes = new Map([...hashes,
  [registryPath, 'd9689e39bfb1bc3f47218561f94d70c451301daaa960852f88242b546978dee9'],
  ['identity/index.json', 'cfc622539a36a496327849dcd7a48e5d66a102bb1726c89196877054ed4be499'],
  ['sales/index.json', 'dad5d1693f52eb63cf1f7ebc42624ae8f86401c409f6115160e369decd2abf86'],
  ['sales/README.md', 'cb8ba2f994299a821dd5ad03d71081106499a1afdb9956e5be3f35991fe54030'],
  ['.github/workflows/ci.yml', '25443f54eb34e36731c8d23bd497c1558254b5694823635510c244b4a8c884e2'],
]);
const sources = [
  'identity/http/private/v3/identity-sales-authority-v3.yaml',
  'identity/http/private/v3/identity-sales-temporal-authority-v3.yaml',
  'identity/http/shared/v3/identity-sales-authority-v3.schema.json',
  'sales/fixtures/checkout-context/v1/requests.json',
  'sales/http/private/v4/pos-sale-finalization-internal-v4.yaml',
  'sales/http/public/v4/pos-sale-finalization-v4.yaml',
  'sales/http/shared/v4/sales-finalize-types-v4.schema.json',
];
const tooling = [
  'scripts/sales/checkout-context-history-v1.mjs',
  'scripts/sales/checkout-context-v1.mjs',
  'scripts/sales/validate-checkout-context-v1.sh',
  'test/sales/checkout-context-v1.test.mjs',
];
const admissionTooling = [
  'scripts/sales/checkout-context-admission-v1.mjs',
  'test/sales/checkout-context-admission-v1.test.mjs',
];
const digest = bytes => createHash('sha256')
  .update(Buffer.from(bytes).toString('latin1').replaceAll('\r\n', '\n'), 'latin1').digest('hex');

export function checkoutContextHistoricalFile(file, bytes) {
  bytes = beforeIdentityMinimumSource(file, bytes);
  const expected = hashes.get(file);
  if (!expected) return bytes;
  const actual = digest(bytes);
  return actual === expected || actual === admissionHashes.get(file) ? previous(file) : bytes;
}

export function checkoutContextHistoricalDocument(file, value) {
  if (!hashes.has(file) || !file.endsWith('.json')) return value;
  let encoded;
  try { encoded = JSON.stringify(value, null, 2); } catch { return value; }
  if (encoded === undefined || !isDeepStrictEqual(value, JSON.parse(encoded))) return value;
  const bytes = Buffer.from(encoded + '\n');
  const historical = checkoutContextHistoricalFile(file, bytes);
  return historical === bytes ? value : JSON.parse(historical);
}

// Only for repository path scopes. The current validators use the real inputs.
export function includeCheckoutContextPaths(allowed, registry, readCurrent, options = { local: true }) {
  includeIdentityMinimumSourcePaths(allowed, registry, readCurrent, options);
  const historical = (file, bytes) => beforeIdentityMinimumSource(file, projectCashPreparationFile(file, bytes, options));
  registry = historical(registryPath, registry);
  const read = file => historical(file, readCurrent(file));
  const current = JSON.parse(registry);
  const inScope = row => row.materializeIn === draft || sources.includes(row.path);
  const planned = current.planned.filter(inScope);
  const admitted = current.contracts.filter(inScope);
  if (!planned.length && !admitted.length) return;
  assert(!planned.length || !admitted.length, 'CHECKOUT_CONTEXT_MIXED_ADMISSION');
  const baseline = JSON.parse(previous(registryPath));
  const additions = admitted.length ? admitted : planned;
  assert.deepEqual(additions.map(row => row.path).sort(), sources, 'CHECKOUT_CONTEXT_INTENTIONS');
  assert.deepEqual({
    ...current, planned: current.planned.filter(row => !inScope(row)), contracts: current.contracts.filter(row => !inScope(row)),
  }, baseline, 'CHECKOUT_CONTEXT_PRIOR_REGISTRY');
  const scope = admitted.length ? admissionHashes : hashes;
  const files = [...sources, ...tooling, ...(admitted.length ? admissionTooling : [])];
  for (const [file, hash] of scope) {
    assert.equal(digest(file === registryPath ? registry : read(file)), hash, `CHECKOUT_CONTEXT_METADATA:${file}`);
  }
  for (const file of files) assert(read(file).length > 0, `CHECKOUT_CONTEXT_MISSING:${file}`);
  for (const file of [...scope.keys(), ...files]) allowed.add(file);
}
