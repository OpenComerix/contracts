import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGitReader } from '../../tools/architecture/git-source.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = createGitReader()(root, '168cac71e15846e0b54d0600de4a6cc25ca130e5');
const registryPath = 'registry/contracts.json';
const scope = 'F1-VENTA-IDENTITY-MINIMO';
const sourceMetadata = new Map([
  ['registry/contracts.json', '71cb294225462a59e15901072a56a8a5d2abc461dfefd5aa6c48fa79b861e979'],
  ['identity/index.json', '64b7c985a0142b4bf4dca40df9f50379e7caeb162ccd24db50e3a723a4d71d95'],
  ['sales/index.json', 'e54429a1f3ba370b27c246a84a04fe40caa2af9d686666f93fbb5a1f6bb0b965'],
  ['identity/README.md', 'e0a09bc9f9e5c2414d62af4fc83ba3c3c687ea0c44900c94b1e67328c9d3927d'],
  ['sales/README.md', '37a111cc4c448bcc4d1aef7dce09302a3d80270fafa9a0343d84aeb47fb255ae'],
  ['.github/workflows/ci.yml', '114f9f9bcfedf1ab4351d5103e0d5ea0e5645daf4e8c188161092d73dbc41d6b'],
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
const digest = bytes => createHash('sha256')
  .update(Buffer.from(bytes).toString('latin1').replaceAll('\r\n', '\n'), 'latin1').digest('hex');

// Historical gates get the exact input from the previous admitted checkout.
// Any other value, including a mutation of today's metadata, remains visible.
export function beforeIdentityMinimumSource(file, bytes) {
  if (!sourceMetadata.has(file) || digest(bytes) !== sourceMetadata.get(file)) return bytes;
  return base(file);
}

export function includeIdentityMinimumSourcePaths(allowed, registry, read) {
  const current = JSON.parse(registry);
  const intentions = current.planned.filter(row => row.materializeIn === scope);
  if (!intentions.length) return;
  for (const [file, hash] of sourceMetadata) {
    assert.equal(digest(file === registryPath ? registry : read(file)), hash, 'IDENTITY_MINIMUM_METADATA:' + file);
  }
  for (const file of [...intentions.map(row => row.path), ...tooling]) {
    assert(read(file).length > 0, 'IDENTITY_MINIMUM_MISSING:' + file);
    allowed.add(file);
  }
}
