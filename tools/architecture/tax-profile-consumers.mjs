import {beforeParties} from './parties-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {sha256} from './consumer-gate.mjs';
import {createGitReader} from './git-source.mjs';

export const taxConsumerBase = '1cfe15db1d358fb7f0376f4ff54477b2e91a840e';
const prior = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),taxConsumerBase);
const registry = 'registry/contracts.json';
const addition = 'registry/consumers/tax-compliance.json';
// Exact blobs after importing the six published revisions. No live file supplies a pin.
const approved = new Map([
  [registry,'a546a3853bad13956d29d563f15643ba4a099e2142432f06570fd04edacd0d8b'],
  ['registry/consumers/index.json','e9d5d05176703d2be1a80afe5e6fa0453ace558e63a1d71f240ebdf7fa0b755d'],
  [addition,'e2993b0910a82e8e17b8f9dfae75800f715f7a1460963ccbc7d2b6d0970556ec'],
  ['registry/consumers/identity-tenancy.json','ea5b3912b105a80664af21a85a63547ab9f721c20d4790ac10a162ccfdc6c989'],
  ['registry/consumers/gateway-bff.json','aec0a0857cc45dbbcc6f32388d1de13affc7c8fc34d77698d328d29294418679'],
  ['registry/consumers/web-pos.json','207318836d4f11236c9bc71c6e5f8d80ab68c9f8237c77e5aa5ed26240cb293a'],
  ['registry/consumers/finance.json','6e521bad70c4689a36258d9ba79b7ca9b60b637662c3d3f9eccd46aed4296791'],
  ['registry/consumers/licensing.json','96fcd01fb3c1da5b62186757d37bf2af415b40a929684e9ba5a46d6916fc0983'],
]);
export const taxConsumerPaths = Object.freeze([...approved.keys()]);

function matches(path,bytes,options) {
  if (!Buffer.isBuffer(bytes)) return false;
  const raw = options?.local && process.platform==='win32' && bytes.includes('\r\n')
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes;
  return sha256(raw)===approved.get(path);
}

// Pure projection for earlier admissions. The new owner has no prior snapshot.
export function beforeTaxConsumers(path,bytes,options) {
  bytes = beforeParties(path,bytes,options);
  return path!==addition && approved.has(path) && matches(path,bytes,options) ? prior(path) : bytes;
}

function checkSnapshots(read,options) {
  let added;
  for (const path of taxConsumerPaths) {
    if (path===registry) continue;
    const bytes = read(path);
    assert(matches(path,bytes,options),'TAX_CONSUMER_DRIFT:'+path);
    if (path===addition) added = bytes;
  }
  return added;
}

export function checkTaxConsumers(read,options) {
  assert(matches(registry,beforeParties(registry,read(registry),options),options),'TAX_CONSUMER_DRIFT:'+registry);
  checkSnapshots(read,options);
}

// Read the delta once per invocation, and expose the earlier view only after all checks.
export function taxConsumerScope(bytes,read,options) {
  const earlier = beforeTaxConsumers(registry,bytes,options);
  if (earlier===bytes) return {registry:bytes,read,paths:[]};
  const added = checkSnapshots(read,options);
  return {registry:earlier,paths:taxConsumerPaths,read:path=>
    path===addition ? added : approved.has(path) ? prior(path) : read(path)};
}
