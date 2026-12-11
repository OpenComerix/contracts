import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { barcodeKey } from './http-v1-common.mjs';
import { hash, jcs, query } from './security-v1-common.mjs';

export const publicApi = 'catalog/http/public/v2/catalog-sale-offers-v2.yaml';
export const privateApi = 'catalog/http/private/v2/catalog-sale-offers-internal-v2.yaml';
export const authorityApi = 'identity/http/private/v2/identity-catalog-authority-v2.yaml';
export const authorityTypes = 'identity/http/shared/v2/identity-catalog-authority-v2.schema.json';
export const authorityFixtures = 'identity/fixtures/catalog-authority/v2/identity-catalog-authority-v2-fixtures.json';
export const request = 'catalog/http/shared/v2/catalog-sale-offer-request-v2.schema.json';
export const response = 'catalog/http/shared/v2/catalog-sale-offer-v2.schema.json';
export const policy = 'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json';
export const vectors = 'catalog/fixtures/request/v2/sale-offer-request-v2.json';
export const examples = ['text', 'barcode', 'empty', 'ambiguous', 'presentations', 'invalid-offer'];
export const examplePath = name => 'catalog/fixtures/sale-offers/v2/' + name + '.json';
export const operation = 'getCatalogSaleOffer';
export const profile = 'catalog-sale-offer-request-v1';
export const path = '/api/v1/catalog/sale-offers';
export const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
export const json = file => JSON.parse(read(file));

export const planned = [
  ['catalog.sale-offer.http-public.v2', publicApi, '2.0.0', [operation]],
  ['catalog.sale-offer.http-private.v2', privateApi, '2.0.0', [operation]],
  ['catalog.sale-offer.request.v2', request, 'v2', []],
  ['catalog.sale-offer.response.v2', response, 'v2', []],
  ['catalog.sale-offer.policy.v2', policy, 'v2', []],
  ['catalog.sale-offer.vectors.v2', vectors, 'v2', []],
  ...examples.map(name => ['catalog.sale-offer.fixture.' + name + '.v2', examplePath(name), 'v2', []]),
  ['identity.catalog-authority.v2', authorityApi, '2.0.0', ['createCatalogDelegation', 'checkCatalogAuthorization']],
  ['identity.catalog-authority.types.v2', authorityTypes, 'v2', []],
  ['identity.catalog-authority.fixtures.v2', authorityFixtures, 'v2', []],
].map(([id, path, version, operations]) => {
  const domain = path.split('/')[0];
  return { id, domain, owner: domain === 'catalog' ? 'catalog-pricing' : 'identity-tenancy',
    path, version, operations, materializeIn: 'F1-OPT-02', status: 'planned',
    constraint: 'Joint delivery source candidate. Admission and full CI precede consumption.' };
});

// Keep duplicate names until validation. Search folding and GTIN lookup occur
// after binding the actual selector supplied by the caller.
export function canonicalRequest(pairs) {
  assert(Array.isArray(pairs) && pairs.length === 1 && Array.isArray(pairs[0]) && pairs[0].length === 2,
    'SALE_OFFER_SINGLE_SELECTOR');
  const selector = query(pairs, { query: ['q', 'barcode'] });
  if (Object.hasOwn(selector, 'barcode')) {
    barcodeKey(selector.barcode.startsWith('OC:') ? 'INTERNAL' : 'GTIN_' + selector.barcode.length, selector.barcode);
  }
  const value = { canonicalization_version: profile, operation_id: operation, method: 'GET',
    path, query: selector, body: null, idempotency_key: null };
  return { value, request_hash: hash(jcs(value)) };
}
