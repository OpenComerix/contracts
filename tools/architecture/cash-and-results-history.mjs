import { beforeAssignment, assignmentScope } from './pos-assignment-history.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const cashResultsBase = 'ef2975dd4d722cdc71bf9645eea6baae1c1b2544';
const root = fileURLToPath(new URL('../../', import.meta.url));
const registry = 'registry/contracts.json';
const pinned = new Map();
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const normalized = (bytes, options) => options?.local && process.platform === 'win32'
  ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;

// Only exact reviewed successor metadata can stand for its predecessor in historical gates.
// The live admission runs independently against the unprojected Git blobs.
const source = new Map([
  [
    "registry/contracts.json",
    "1cbe52b908be9316b8d478d17e9e7dee5fcdae3fb7806f5ab08983d208486763"
  ],
  [
    "identity/index.json",
    "d84433e277a7e3b4e762b847c08d08ae7bb9ed0d728bf8424086eb01fe0d35e4"
  ],
  [
    "identity/README.md",
    "7a01688338711eaac5e5e0880c583eafc3a45efaf6aa12527ea61b321d69b1fb"
  ],
  [
    "inventory/index.json",
    "d2849b8761bf5380ed476aca6ec0e638cad96c4cc7f379ef4528d61d5d037d49"
  ],
  [
    "inventory/README.md",
    "6352de8fc68fdc2b28efc998dce1570870d5e5084f47e53a0f5325bf4be0266f"
  ],
  [
    "finance/index.json",
    "9f24b5c9637986b712c68505fbf864224e29a2ea0753e1d82e6683fef0dd690b"
  ],
  [
    "finance/README.md",
    "55dd3cedcc7ec2ac1d7042b4616cc4f27cbea066720e6e2f2a2113c6b3a13e19"
  ],
  [
    "test/sales/preparation-window-v1.test.mjs",
    "15019219e553679db8751c0d399509abe307d1ba77ad313a5cad279211eaf495"
  ]
]);
const admission = new Map([
  [
    "registry/contracts.json",
    "8423d50a5c10fddeac301548f9615f835070177496c1798968cd19c005c43b19"
  ],
  [
    "identity/index.json",
    "df475f4f5f55e9724e6ea8bd7ca955678374075dd32fd848efd14b2c897ae6b1"
  ],
  [
    "inventory/index.json",
    "75badd48371220d4b282c55ef995056361f601d26bf469c136afb48323afb609"
  ],
  [
    "finance/index.json",
    "9d564743f258bccebaa660f9419ca238fad798351cf3cdc7640e3d04e6fb7ee3"
  ],
  [
    ".github/workflows/ci.yml",
    "10aa6739aac859b89594e3732c0cfc99d6efee46d167182d232477d4d9a2e92a"
  ]
]);
const additions = [
  "identity/http/private/v8/identity-internal-auth-v8.yaml",
  "identity/http/shared/v1/identity-cash-workloads-policy-v1.json",
  "identity/http/shared/v1/identity-cash-workloads-v1.schema.json",
  "identity/fixtures/cash-workloads/v1/cases.json",
  "inventory/commands/v1/inventory.signed-sale-result.v1.schema.json",
  "inventory/fixtures/signed-sale-result/v1/cases.json",
  "finance/commands/v1/finance.signed-sale-result.v1.schema.json",
  "finance/fixtures/signed-sale-result/v1/cases.json"
];

export function beforeCashResults(path, bytes, options) {
  bytes = beforeAssignment(path, bytes, options);
  if (!source.has(path) && !admission.has(path)) return bytes;
  const hash = digest(normalized(bytes, options));
  if (hash !== source.get(path) && hash !== admission.get(path)) return bytes;
  if (!pinned.has(path)) pinned.set(path, execFileSync('git',
    ['-C', root, '--no-replace-objects', 'show', cashResultsBase + ':' + path],
    { windowsHide: true, maxBuffer: 4194304 }));
  return Buffer.from(pinned.get(path));
}

export function cashResultsScope(allowed, bytes, read, options) {
  ({ registry: bytes, read } = assignmentScope(allowed, bytes, read, options));
  const prior = beforeCashResults(registry, bytes, options);
  if (prior === bytes) return { registry: bytes, read };
  const admitted = digest(normalized(bytes, options)) === admission.get(registry);
  const metadata = admitted ? new Map([...source, ...admission]) : source;
  const cache = new Map([[registry, bytes]]);
  const current = file => {
    if (!cache.has(file)) cache.set(file, read(file));
    return cache.get(file);
  };
  for (const [file, expected] of metadata) {
    assert.equal(digest(normalized(current(file), options)), expected,
      'SALE_OFFER_DELEGATION_SOURCE_DRIFT:' + file);
    allowed.add(file);
  }
  for (const file of additions) {
    assert(current(file).length > 0, 'CASH_RESULTS_SOURCE_MISSING:' + file);
    allowed.add(file);
  }
  return { registry: prior, read: file => beforeCashResults(file, current(file), options) };
}
