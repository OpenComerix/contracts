import { beforePosCheck, posCheckScope } from './pos-check-history.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGitReader } from './git-source.mjs';

export const assignmentBase = 'd2a68c8281441a61dfa5d93a8572e4f485a80a02';
const registry = 'registry/contracts.json';
const root = fileURLToPath(new URL('../../', import.meta.url));
const digest = (bytes, options) => createHash('sha256').update(
  options?.local && process.platform === 'win32'
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes,
).digest('hex');

// Project only reviewed metadata for previous consumers. The current gate reads raw Git.
const source = new Map([
  [
    "registry/contracts.json",
    "a7aaaed9a0729b254701776f4186b1d53e17daaae53cb29530d7bd56388e9fe8"
  ],
  [
    "licensing/index.json",
    "ae6125d8fdf699936d335f7f3c4b172c1c5c8fcb1a73bbc2c85e250123bacd6b"
  ]
]);
const admission = new Map([
  [
    "registry/contracts.json",
    "95818d6c8bc08aec75f17ee7985dbf5422392b7be8dc86df353200e5d5097b64"
  ],
  [
    "licensing/index.json",
    "64981d07d6a0c11afc7b2d4ea094b60c441a8f04d802705456e0122e29c58786"
  ],
  [
    ".github/workflows/ci.yml",
    "5b67c97f1af6efed40f3d963f5a583bb2f5504599b112f60fbde077c0039bc74"
  ]
]);
const shared = new Map([
  [
    "licensing/commands/v1/licensing.pos-assignment.v1.schema.json",
    "3858904dd8a90e003b6d952d9e8aa0de533552b632244cb1779ec90846b8ad3b"
  ],
  [
    "licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json",
    "2b3fcfeced903cfbd8402b357b425481c94478068c00af0431bb08c1b44b9b45"
  ],
  [
    "licensing/fixtures/pos-assignment/v1/cases.json",
    "40b9a402c170483b57ef3536344f2c856ce6686e0aedbaa3242703988cf35e80"
  ],
  [
    "licensing/README.md",
    "401a66f7548696c2b6203d642e00f0f557798b00406a545c682d30d3eec50a0c"
  ]
]);

export function beforeAssignment(path, bytes, options) {
  bytes = beforePosCheck(path, bytes, options);
  if (path !== registry && path !== '.github/workflows/ci.yml') return bytes;
  const hash = digest(bytes, options);
  if (hash !== source.get(path) && hash !== admission.get(path)) return bytes;
  return createGitReader()(root, assignmentBase)(path);
}

export function assignmentScope(allowed, bytes, read, options) {
  ({ registry: bytes, read } = posCheckScope(allowed, bytes, read, options));
  const previous = beforeAssignment(registry, bytes, options);
  if (previous === bytes) return { registry: bytes, read };
  const pins = digest(bytes, options) === source.get(registry) ? source : admission;
  const seen = new Map([[registry, bytes]]);
  const live = file => {
    if (!seen.has(file)) seen.set(file, read(file));
    return seen.get(file);
  };
  for (const [file, expected] of [...pins, ...shared]) {
    assert.equal(digest(live(file), options), expected, 'POS_ASSIGNMENT_SOURCE_DRIFT:' + file);
    allowed.add(file);
  }
  return { registry: previous, read: file => beforeAssignment(file, live(file), options) };
}
