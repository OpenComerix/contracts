import {beforeResumption,resumptionScope} from './cash-resumption-history.mjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createGitReader } from './git-source.mjs';
import { sha256 } from './consumer-gate.mjs';

export const posConsumerBase = 'd394afe40d96ef188b847b38fff27e1b05a946f5';
const root = fileURLToPath(new URL('../../', import.meta.url));
const prior = createGitReader()(root, posConsumerBase);
const registry = 'registry/contracts.json';
const addition = 'registry/consumers/licensing.json';
// Raw Git blob digests, independently pinned after verification of each owner SHA and CI.
const approved = Object.freeze({
  "registry/consumers/index.json": "24f51e15657ceaef846140acabefe9ab11577eafdfc14340b0e625749049538a",
  "registry/contracts.json": "a5aa0b6ac234492bd770d11f9c7030c747db574ec78726ed12b6e6e590910cde",
  "registry/consumers/gateway-bff.json": "e8a9faf72adc9a8bc523905fe17cd74ca3d42471d304b3b944b77fbc057c7c2a",
  "registry/consumers/identity-tenancy.json": "84a2d2f44e6a70415b080d78943fd2e97fff48c41e89be92212ab00902fd59bb",
  "registry/consumers/web-pos.json": "5e366ddd6dee0f9c7826ab3cc4b49afb09e320da171d618bee9ae42aa3ddf62b",
  "registry/consumers/sales-pos.json": "799cb2df04b37dba68dcad037725cd4f6d6e217997beace83c5eab4cbe0f6ac4",
  "registry/consumers/inventory.json": "4a04e0477cd0e9d9908a214839380bf07e3b854c75404f89dc9349015bb1fda0",
  "registry/consumers/finance.json": "4b379a249f74f0abe96cc63649fe4a7982af392d35dde0c2bc9752de6fc617b5",
  "registry/consumers/licensing.json": "7ab9b081bd05e1eac4651812aafa29da9e1d8e7de31f4bd262d0c3b04deb8c8c"
});
export const posConsumerPaths = Object.freeze(Object.keys(approved));

function matches(path, bytes, options) {
  const local = options?.local && process.platform === 'win32' && bytes.includes('\r\n')
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
  return sha256(local) === approved[path];
}

// Only historical views may map this exact successor back to its original bytes.
// A single projection cannot certify the rest of the current tree.
export function beforePosConsumers(path, bytes, options) {
  bytes=beforeResumption(path,bytes,options);
  if (path === addition || !Object.hasOwn(approved, path)) return bytes;
  return matches(path, bytes, options) ? prior(path) : bytes;
}

export function checkPosConsumers(read, options) {
  for (const path of posConsumerPaths)
    assert(matches(path, beforeResumption(path,read(path),options), options), 'POS_CONSUMER_DRIFT:' + path);
}

export function posConsumerScope(allowed, bytes, read, options) {
  ({registry:bytes,read}=resumptionScope(allowed,bytes,read,options));
  if (!matches(registry, bytes, options)) return { registry: bytes, read };
  const live = new Map([[registry, bytes]]);
  checkPosConsumers(path => {
    if (!live.has(path)) live.set(path, read(path));
    return live.get(path);
  }, options);
  for (const path of posConsumerPaths) allowed.add(path);
  return { registry: prior(registry), read: path =>
    live.has(path) && path !== addition ? prior(path) : read(path) };
}
