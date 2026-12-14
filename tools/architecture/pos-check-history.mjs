import { beforePosConsumers, posConsumerScope } from './pos-consumers.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createGitReader } from './git-source.mjs';

export const posCheckBase = 'de18c8de119be3a9cf17d6ffb3999375c89a406e';
const root = fileURLToPath(new URL('../../', import.meta.url));
const previous = createGitReader()(root, posCheckBase);
const registry = 'registry/contracts.json';
const source = new Map([
  [
    "registry/contracts.json",
    "9a277b6456299d8d277208d37bdd067be4652af355ef5ca6d4c3fb9f3c5530e8"
  ],
  [
    "licensing/index.json",
    "f933e24f9a3f0ef143d22756ca9271dd1395d54d7c01be281b611cf70d24d7c2"
  ],
  [
    "identity/index.json",
    "35d07f45291d8aae83ac32b6da822f082bd1c77224f1b0ff6d49901343864f63"
  ]
]);
const admission = new Map([
  [
    "registry/contracts.json",
    "a4868bae5d75654181ef19e329c21e477a2a6089c054f54ede6f3ea2ecf377ce"
  ],
  [
    "licensing/index.json",
    "6eb7c9ff853e9499437de7fdef90cb3165727f76f354650013a0ae5e14cd331e"
  ],
  [
    "identity/index.json",
    "5bb52d704699e168f620c184b75799b02353456836151eb702894ba09a12f5c1"
  ],
  [
    ".github/workflows/ci.yml",
    "a3f1edae8c5aafca5fc6bcaab542c1ad6c05053f2155cf698d883feaf03ea547"
  ]
]);
const shared = new Map([
  [
    "identity/http/private/v9/identity-internal-auth-v9.yaml",
    "e91059b2e7f92a78bd7658213abc06eb3d352d8cf1ff6fb36867413e0555ffce"
  ],
  [
    "identity/http/shared/v1/identity-pos-check-v1.schema.json",
    "331664776d7a235e60ee33d1b4e576c52892367bc491b81b772c0a2773e99f10"
  ],
  [
    "licensing/http/private/v1/licensing-pos-check-v1.yaml",
    "3f945a25ff7bd9f8153885c841dded0f9f863f0fb66612734ea451da8a29c0ac"
  ],
  [
    "licensing/fixtures/pos-check/v1/cases.json",
    "37727bfffa32435862ced5a4445cd17ab0b60ab1df8f6b936f4c09c162bec6d8"
  ]
]);
const digest = (bytes, options) => createHash('sha256').update(
  options?.local && process.platform === 'win32'
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes,
).digest('hex');

export function beforePosCheck(path, bytes, options) {
  bytes = beforePosConsumers(path, bytes, options);
  if (!source.has(path) && !admission.has(path)) return bytes;
  const value = digest(bytes, options);
  return value === source.get(path) || value === admission.get(path) ? previous(path) : bytes;
}
export function posCheckScope(allowed, bytes, read, options) {
  ({ registry: bytes, read } = posConsumerScope(allowed, bytes, read, options));
  const earlier = beforePosCheck(registry, bytes, options);
  if (earlier === bytes) return { registry: bytes, read };
  const pins = digest(bytes, options) === source.get(registry) ? source : admission;
  const live = new Map([[registry, bytes]]);
  for (const [path, expected] of [...pins, ...shared]) {
    if (!live.has(path)) live.set(path, read(path));
    assert.equal(digest(live.get(path), options), expected, 'POS_ASSIGNMENT_SOURCE_DRIFT:' + path);
    allowed.add(path);
  }
  return { registry: earlier, read: path => pins.has(path) ? previous(path) : live.has(path) ? live.get(path) : read(path) };
}
