import { beforePosConsumers } from './pos-consumers.mjs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from './consumer-gate.mjs';
import { createGitReader } from './git-source.mjs';

export const saleOfferConsumerBase = '3bbf5dd090f09c20e243bac1c3957e55fe3a6bad';
const expected = Object.freeze({
  'registry/consumers/catalog-pricing.json': '71f9b4aee2abc2443b038801387bd0b5aa2bf82fa15b0597a4bbb4255005cca1',
  'registry/consumers/finance.json': '353626ed1e773c990f19c1438a4dbb4a823e765564a0c949488a620d4c57e7f4',
  'registry/consumers/gateway-bff.json': 'b3c11f18af9faa2680f1e42e47f401469efce17d4cce823968e8fb34accfce5f',
  'registry/consumers/identity-tenancy.json': 'f9b08bb5f61a7fa64d0b14c65e149cebfe679e4067cd7af120af6a1c20577c25',
  'registry/consumers/sales-pos.json': '10952c4a1f595a5d170866d5c18b1938bfcd69a66b5c0adc73a493e4acaaa206',
  'registry/consumers/web-pos.json': 'c9a950343ad4d60ca770618029ef40609fbf8af70ec6c92c45178e82909a225d',
});
export const saleOfferConsumerPaths = Object.freeze(Object.keys(expected));
const root = fileURLToPath(new URL('../../', import.meta.url));
const readGit = createGitReader();

// Only disk readers use this translation for the local checkout.
export function normalizeLocalSaleOfferExport(file, bytes) {
  if (!Object.hasOwn(expected, file) || !bytes.includes('\r\n')) return bytes;
  return Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
}

// Historical checks may translate an exact export to the same path at the
// admitted revision. Only the worktree reader may normalize checkout line endings.
export function projectSaleOfferConsumerFile(file, bytes) {
  bytes = beforePosConsumers(file, bytes);
  if (!Object.hasOwn(expected, file) || sha256(bytes) !== expected[file]) return bytes;
  return readGit(root, saleOfferConsumerBase)(file);
}

export function projectSaleOfferConsumerDocument(file, snapshot) {
  // Licensing also extends the index used by the earlier Finance and Catalog views.
  if (file !== 'registry/consumers/index.json' &&
      (!Object.hasOwn(expected, file) || snapshot?.publication !== 'published')) return snapshot;
  try {
    const bytes = Buffer.from(JSON.stringify(snapshot, null, 2) + '\n');
    const previous = projectSaleOfferConsumerFile(file, bytes);
    return previous !== bytes && isDeepStrictEqual(snapshot, JSON.parse(bytes))
      ? JSON.parse(previous) : snapshot;
  } catch {
    return snapshot;
  }
}

export function verifySaleOfferConsumerExports(read) {
  let successor;
  for (const file of saleOfferConsumerPaths) {
    const bytes = read(file);
    const prior = beforePosConsumers(file, bytes);
    // Catalog itself did not change. The other five snapshots move as a set.
    if (file !== 'registry/consumers/catalog-pricing.json') {
      successor ??= prior !== bytes;
      assert((prior !== bytes) === successor, 'SALE_OFFER_CONSUMER_EXPORT:' + file);
    }
    assert(sha256(prior) === expected[file], 'SALE_OFFER_CONSUMER_EXPORT:' + file);
  }
}
