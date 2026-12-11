import assert from 'node:assert/strict';
import test from 'node:test';
import { assertSaleOffer, verifySaleOfferFixtures } from '../../scripts/catalog/sale-offer-v2-semantics.mjs';

const cases = new Map(verifySaleOfferFixtures().map(row => [row.name, row]));
const copy = name => structuredClone(cases.get(name));
const check = row => assertSaleOffer(row.response, row);
const other = '01998d00-0000-7000-8000-000000000999';

function rejectChanges(name, changes) {
  for (const [reason, mutate] of Object.entries(changes)) {
    const row = copy(name);
    mutate(row.response, row);
    assert.throws(() => check(row), reason);
  }
}

test('sale lookup preserves distinct outcomes for selection, absence, text and barcode', () => {
  assert.equal(cases.get('empty').response.products.items.length, 0);
  assert.equal(cases.get('ambiguous').response.products.items.length, 2);
  assert.equal(cases.get('presentations').response.presentations.items.length, 2);
  assert(cases.get('text').response.offer);
  assert(cases.get('barcode').response.offer.barcode);
  const row = copy('text');
  row.query.q = 'Fe\u0301';
  check(row);
  rejectChanges('text', {
    unrelatedName: (_, row) => { row.query.q = 'Té'; },
    twoSelectors: (_, row) => { row.query.barcode = 'OC:CAFE'; },
    missingSelector: (_, row) => { row.query = {}; },
    wrongMatchType: r => { r.products.items[0].matched_presentation_id = other; },
    unrequestedBarcode: r => { r.offer.barcode = copy('barcode').response.offer.barcode; },
    inactiveProduct: r => { r.products.items[0].status = 'inactive'; },
    missingClassification: r => { r.products.items[0].tax_classification = null; },
    classificationVersion: r => { r.products.items[0].tax_classification.version = 0; },
    inactivePresentation: r => { r.offer.presentation.status = 'discontinued'; },
    wrongVariant: r => { r.offer.presentation.variant_id = other; },
    quantityMismatch: r => { r.offer.presentation.quantity_increment = '2'; },
    unrelatedPresentation: r => { r.offer.presentation.product_id = other; },
    bothSelectionAndOffer: r => { r.presentations = copy('presentations').response.presentations; },
  });
});

test('every returned record is bound to the organization and read instant', () => {
  for (const pick of [r => r.products.items[0], r => r.offer.presentation,
    r => r.offer.price, r => r.offer.price_list, r => r.offer.barcode]) {
    const row = copy('barcode');
    pick(row.response).organization_id = 'other';
    assert.throws(() => check(row));
  }
  rejectChanges('text', {
    priceForAnotherProduct: r => { r.offer.price.product_id = other; },
    priceForAnotherPresentation: r => { r.offer.price.presentation_id = other; },
    wrongList: r => { r.offer.price.price_list_id = other; },
    staleListVersion: r => { r.offer.price_list.version = 0; },
    invalidVersion: r => { r.offer.price.version = Number.MAX_SAFE_INTEGER + 1; },
    futureProduct: r => { r.products.items[0].updated_at = '2030-01-01T00:00:00Z'; },
    oneMicrosecondEarly: r => { r.observed_at = '2026-10-15T10:00:01.000001Z'; },
    closedPrice: r => { r.offer.price.valid_to = '2026-10-15T10:00:01.000003Z'; },
    zero: r => { r.offer.price.amount = '0'; },
    rounded: r => { r.offer.price.amount = '12.456'; },
    floatingPoint: r => { r.offer.price.amount = 12.5; },
    wrongCurrency: r => { r.offer.price.currency = 'USD'; },
    missingTax: r => { r.offer.price_list.tax_included = false; },
  });
});

test('barcode must be active, linked and equivalent to the scanned value including GTIN width rules', () => {
  const row = copy('barcode');
  row.query = { barcode: '4006381333931' };
  Object.assign(row.response.offer.barcode, { type: 'GTIN_14', value: '04006381333931' });
  check(row);
  row.query.barcode = '4006381333932';
  assert.throws(() => check(row), /GTIN_CHECKSUM/);
  rejectChanges('barcode', {
    retired: r => { r.offer.barcode.status = 'retired'; },
    retiredTime: r => { r.offer.barcode.retired_at = r.observed_at; },
    wrongMatch: r => { r.products.items[0].matched_presentation_id = other; },
    wrongLink: r => { r.offer.barcode.presentation_id = other; },
    wrongCode: r => { r.offer.barcode.value = 'OC:OTHER'; },
    missingCode: r => { r.offer.barcode = null; },
    missingOffer: r => { r.offer = null; },
  });
  const absent = copy('empty');
  absent.query = { barcode: 'OC:RETIRED' };
  check(absent);
});

test('base unit and exact decimal factor apply to both offers and selection pages', () => {
  for (const name of ['text', 'presentations']) {
    const row = copy(name);
    const { products, presentations, offer } = row.response;
    const product = products.items[0];
    const base = offer ? offer.presentation : presentations.items[0];
    assert.equal(base.presentation_id, product.base_presentation_id);
    product.default_variant.base_unit = 'kg';
    Object.assign(base, { unit_code: 'kg', conversion_factor: '1.000000' });
    if (presentations) {
      Object.assign(presentations.items[1], { unit_code: 'g', conversion_factor: '0.001' });
    }
    check(row);
    base.conversion_factor = '1.000001';
    assert.throws(() => check(row), /BASE_CONTEXT_FACTOR/);
    base.conversion_factor = '1.0';
    base.unit_code = 'g';
    assert.throws(() => check(row), /BASE_CONTEXT_UNIT/);
  }
});

test('an offer can select an alternative presentation with its own compatible unit and factor', () => {
  const row = copy('text');
  const { products, offer } = row.response;
  products.items[0].default_variant.base_unit = 'kg';
  Object.assign(offer.presentation, {
    presentation_id: other, unit_code: 'g', conversion_factor: '0.001',
  });
  offer.price.presentation_id = other;
  check(row);
});

test('neither a base presentation nor an incomplete page can resolve ambiguity', () => {
  rejectChanges('ambiguous', {
    duplicateProduct: r => { r.products.items[1] = r.products.items[0]; },
    misorderedProducts: r => { r.products.items.reverse(); },
    danglingCursor: r => { r.products.page.next_cursor = 'opaque'; },
    missingCursor: r => { r.products.page.has_more = true; },
    arbitraryChoice: r => { r.offer = copy('text').response.offer; },
    changedLimit: r => { r.products.page.limit = 2; },
  });
  rejectChanges('presentations', {
    anotherOrganization: r => { r.presentations.items[1].organization_id = 'other'; },
    wrongProduct: r => { r.presentations.items[1].product_id = other; },
    duplicateId: r => { r.presentations.items[1] = r.presentations.items[0]; },
    hiddenUnique: r => { r.presentations.items[1].status = 'inactive'; },
  });
  const row = copy('presentations');
  const { presentations } = row.response;
  for (const item of presentations.items) item.status = 'inactive';
  check(row);
  const [base, alternative] = presentations.items;
  base.status = 'active';
  for (let index = 10; presentations.items.length < 50; index++) {
    presentations.items.push({
      ...alternative, presentation_id: other.slice(0, -3) + String(index).padStart(3, '0'),
    });
  }
  Object.assign(presentations.page, { has_more: true, next_cursor: 'opaque-v1' });
  check(row);
  presentations.items.pop();
  assert.throws(() => check(row));
});
