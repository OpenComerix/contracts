import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { barcodeKey, quantities } from './http-v1-common.mjs';
import { id, instant, listRecord, priceRecord, version } from './pricing-http-v1-common.mjs';
import { loadJSON, text } from './security-v1-common.mjs';

const fold = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const lookupKey = value =>
  barcodeKey(value.startsWith('OC:') ? 'INTERNAL' : 'GTIN_' + value.length, value);

function owned(row, organizationId, at) {
  assert.equal(row.organization_id, organizationId, 'sale_offer_organization');
  version(row.version);
  const created = instant(row.created_at);
  const updated = instant(row.updated_at);
  assert(created <= updated && updated <= at, 'sale_offer_snapshot_time');
}

function page({ items, page }, key) {
  assert.equal(page.limit, 50);
  assert(items.length <= page.limit);
  assert.equal(page.has_more, page.next_cursor !== null);
  if (page.has_more) {
    assert.equal(items.length, page.limit);
    assert(typeof page.next_cursor === 'string' && page.next_cursor.length);
  }
  const seen = new Set();
  let previous;
  for (const row of items) {
    id(row[key]);
    assert(!seen.has(row[key]), 'sale_offer_duplicate');
    seen.add(row[key]);
    const created = instant(row.created_at);
    if (previous) {
      assert(created > previous.created || (created === previous.created && row[key] > previous.id),
        'sale_offer_order');
    }
    previous = { created, id: row[key] };
  }
}

function presentation(item, product, at) {
  owned(item, product.organization_id, at);
  id(item.presentation_id);
  assert.equal(item.product_id, product.product_id, 'sale_offer_product');
  assert.equal(item.variant_id, product.default_variant.variant_id, 'sale_offer_variant');
  const baseUnit = product.default_variant.base_unit;
  const normalized = quantities(item, baseUnit);
  if (item.presentation_id === product.base_presentation_id) {
    assert.equal(item.unit_code, baseUnit, 'BASE_CONTEXT_UNIT');
    assert.equal(normalized.conversion_factor, '1', 'BASE_CONTEXT_FACTOR');
  }
}

// Run after structural validation. The owner must additionally establish the snapshot,
// full cardinality, signed cursor binding and live authority in the connected implementation.
export function assertSaleOffer(response, { organizationId, query }) {
  assert(typeof organizationId === 'string' && organizationId.length);
  const scanned = Object.hasOwn(query, 'barcode');
  assert.deepEqual(Object.keys(query), [scanned ? 'barcode' : 'q']);
  const key = scanned ? lookupKey(query.barcode) : fold(text(query.q, 160));
  const { products, presentations, offer } = response;
  const at = instant(response.observed_at);
  page(products, 'product_id');
  for (const p of products.items) {
    owned(p, organizationId, at);
    assert.equal(p.status, 'active');
    id(p.default_variant.variant_id);
    assert(p.tax_classification?.code);
    version(p.tax_classification.version);
    assert.equal(Object.hasOwn(p, 'matched_presentation_id'), scanned);
    if (!scanned) assert(fold(p.name).includes(key), 'sale_offer_name');
  }
  if (products.items.length !== 1 || products.page.has_more) {
    assert(!scanned || products.items.length === 0, 'sale_offer_barcode_ambiguous');
    assert.equal(offer, null);
    assert.equal(presentations, null);
    return;
  }
  const [product] = products.items;
  if (offer === null) {
    assert(!scanned, 'sale_offer_missing_barcode_offer');
    page(presentations, 'presentation_id');
    for (const item of presentations.items) presentation(item, product, at);
    if (!presentations.page.has_more) {
      assert.notEqual(presentations.items.filter(p => p.status === 'active').length, 1,
        'sale_offer_missing_unique_offer');
    }
    return;
  }
  assert.equal(presentations, null);
  const { presentation: item, price_list: list, price, barcode } = offer;
  presentation(item, product, at);
  assert.equal(item.status, 'active');
  if (scanned) {
    assert.equal(product.matched_presentation_id, item.presentation_id);
    id(barcode.barcode_id);
    assert.equal(barcode.organization_id, organizationId);
    assert.equal(barcode.presentation_id, item.presentation_id);
    assert.equal(barcode.status, 'active');
    assert.equal(barcode.retired_at, null);
    assert(instant(barcode.created_at) <= at);
    assert.equal(barcodeKey(barcode.type, barcode.value), key, 'sale_offer_barcode_binding');
  } else {
    assert.equal(barcode, null);
  }
  listRecord(list);
  owned(list, organizationId, at);
  priceRecord(price);
  assert.equal(price.organization_id, organizationId);
  assert.equal(price.product_id, product.product_id);
  assert.equal(price.presentation_id, item.presentation_id);
  assert.equal(price.price_list_id, list.price_list_id);
  assert(instant(price.valid_from) <= at && price.valid_to === null, 'sale_offer_current_price');
}

const examples = new URL('../../catalog/fixtures/sale-offers/v2/', import.meta.url);
function fixture(name) {
  return loadJSON(readFileSync(new URL(name + '.json', examples), 'utf8'));
}

export function verifySaleOfferFixtures() {
  const organizationId = 'organization-fixture';
  const positive = ['text', 'barcode', 'empty', 'ambiguous', 'presentations'].map(name => {
    const query = name === 'barcode' ? { barcode: 'OC:UNIDAD-001' } : { q: 'Cafe' };
    const response = fixture(name);
    assertSaleOffer(response, { organizationId, query });
    return { name, query, organizationId, response };
  });
  assert.throws(() => assertSaleOffer(fixture('invalid-offer'), { organizationId, query: { q: 'Cafe' } }));
  return positive;
}
