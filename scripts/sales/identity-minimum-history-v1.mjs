import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGitReader } from '../../tools/architecture/git-source.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = createGitReader()(root, '168cac71e15846e0b54d0600de4a6cc25ca130e5');
const registryPath = 'registry/contracts.json';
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

// Historical gates get the exact input from the previous admitted checkout.
// Any other value, including a mutation of today's metadata, remains visible.
export function beforeIdentityMinimumSource(file, bytes) {
  if (!sourceMetadata.has(file)) return bytes;
  const hash = digest(bytes);
  return hash === sourceMetadata.get(file) || hash === admissionMetadata.get(file) ? base(file) : bytes;
}

export function includeIdentityMinimumSourcePaths(allowed, registry, read) {
  const current = JSON.parse(registry);
  const intentions = current.planned.filter(row => row.materializeIn === scope);
  const admissions = current.contracts.filter(row => row.commit === sourceCommit);
  if (!intentions.length && !admissions.length) return;
  assert(!intentions.length || !admissions.length, 'IDENTITY_MINIMUM_MIXED_ADMISSION');
  const metadata = admissions.length ? admissionMetadata : sourceMetadata;
  for (const [file, hash] of metadata) {
    assert.equal(digest(file === registryPath ? registry : read(file)), hash, 'IDENTITY_MINIMUM_METADATA:' + file);
  }
  const paths = [...intentions, ...admissions].map(row => row.path);
  const validators = admissions.length ? [...tooling, ...admissionTooling] : tooling;
  for (const file of [...paths, ...validators]) {
    assert(read(file).length > 0, 'IDENTITY_MINIMUM_MISSING:' + file);
    allowed.add(file);
  }
}
