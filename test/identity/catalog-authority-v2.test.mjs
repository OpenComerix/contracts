import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogAuthorityCases, checkOfferAuthority } from '../../scripts/identity/catalog-authority-v2.mjs';
import { authorityFixtures, json } from '../../scripts/catalog/sale-offer-source-v1.mjs';

const base = json(authorityFixtures);
const reject = (change, expected) => {
  const fixture = structuredClone(base);
  change(fixture);
  assert.throws(() => checkOfferAuthority(fixture), expected);
};

test('both versions keep positive and negative schema vectors for every message and delegated claims', () => {
  const cases = catalogAuthorityCases();
  const kinds = new Set(cases.map(row => row.schema));
  assert.equal(kinds.size, 5);
  for (const schema of kinds) {
    const rows = cases.filter(row => row.schema === schema);
    assert.equal(rows.filter(row => row.valid).length, 2);
    assert(rows.some(row => !row.valid));
  }
  const labels = new Set(cases.filter(row => !row.valid).map(row => row.label));
  for (const name of ['missing-price', 'missing-catalog', 'reversed', 'duplicate', 'extra-grant',
    'mixed-permissions', 'legacy-mixed-response', 'old-operation-new-version', 'new-operation-old-version',
    'embedded-permissions', 'client-permissions', 'mixed-claims', 'mixed-response-version', 'branch-scope'])
    assert(labels.has(name), name);
});

test('both grants are mandatory at issuance and again after a permission change', () => {
  for (const stage of ['issued', 'current']) {
    for (const grants of [[], ['catalog.read'], ['pricing.read'], ['catalog.manage', 'pricing.manage']])
      reject(f => { f[stage].permissions = grants; }, /OFFER_MISSING_PERMISSION/);
    for (const flag of ['account_active', 'session_active', 'organization_active', 'membership_active', 'device_approved', 'mfa_valid'])
      reject(f => { f[stage][flag] = false; }, /OFFER_INACTIVE/);
  }
  const additional = structuredClone(base);
  additional.current.permissions.push('catalog.manage');
  checkOfferAuthority(additional);
  reject(f => { f.examples.AuthorizationResponse.permissions.reverse(); }, /OFFER_PERMISSION_PAIR/);
  reject(f => { f.examples.AuthorizationResponse.permission = 'catalog.read'; }, /OFFER_SINGULAR_PERMISSION/);
});

test('same request, signal, live actor, credential, current versions and organization scope', () => {
  reject(f => { f.canonical.query.q = 'Otro'; }, /OFFER_DELEGATION/);
  reject(f => { f.examples.AuthorizationRequest.request_hash = '0'.repeat(64); }, /OFFER_CHECK/);
  reject(f => { f.examples.AuthorizationResponse.operation_id = 'listCatalogProducts'; }, /OFFER_REQUEST_BINDING/);
  reject(f => { f.current.signal = 'v1.' + 'B'.repeat(42) + 'A'; }, /OFFER_SIGNAL/);
  reject(f => { f.current.organization.organization_id = 'other'; }, /OFFER_AUTHORITY_BINDING/);
  reject(f => { f.issued.session.credential_version = '7'; }, /OFFER_CREDENTIAL/);
  reject(f => { f.current.membership.version = '8'; }, /OFFER_CURRENT_VERSION/);
  reject(f => { f.examples.AuthorizationResponse.scope.organization_id = 'other'; }, /OFFER_SCOPE/);
  reject(f => { f.examples.AuthorizationResponse.delegation_id = 'other'; }, /OFFER_DELEGATE/);
  reject(f => { f.configuredIssuer = 'https://other.invalid'; }, /OFFER_DELEGATE/);
});

test('decision lifetime includes transit and stays inside the delegation and human authority', () => {
  reject(f => { f.elapsedMs = 2000; }, /OFFER_FRESHNESS/);
  reject(f => { f.issued.remainingMs = 59999; }, /OFFER_LIFETIME/);
  reject(f => { f.current.remainingMs = 1999; }, /OFFER_FRESHNESS/);
  reject(f => { f.nowSeconds = f.examples.DelegatedClaims.exp - 1; }, /OFFER_FRESHNESS/);
  reject(f => { f.nowSeconds = f.examples.DelegatedClaims.exp; }, /OFFER_LIFETIME/);
  reject(f => { f.examples.AuthorizationResponse.step_up_valid_for_ms = 2001; }, /OFFER_FRESHNESS/);
});
