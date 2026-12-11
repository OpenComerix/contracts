import assert from 'node:assert/strict';
import { parse } from 'yaml';
import { authorityApi, authorityFixtures, canonicalRequest, json, operation, profile, read } from '../catalog/sale-offer-source-v1.mjs';

const required = ['catalog.read', 'pricing.read'];
const records = ['account', 'session', 'organization', 'membership', 'device', 'approval'];
const kinds = ['DelegationRequest', 'DelegationResponse', 'DelegatedClaims', 'AuthorizationRequest', 'AuthorizationResponse'];
const v1 = 'identity/fixtures/catalog-authority/v1/';
const policy = json('catalog/http/shared/v1/catalog-security-policy-v1.json');

function checkPorts() {
  const old = '../v1/identity-catalog-authority-v1.yaml#';
  const current = parse(read(authorityApi));
  const original = parse(read('identity/http/private/v1/identity-catalog-authority-v1.yaml'));
  assert.deepEqual(current.servers.map(s => s.url), original.servers.map(s => s.url));
  assert.deepEqual(Object.keys(current.paths).sort(), Object.keys(original.paths).sort());
  for (const [group, names] of Object.entries({
    securitySchemes: Object.keys(original.components.securitySchemes), parameters: ['ClientSignal'], headers: ['NoStore'],
  })) {
    for (const name of names)
      assert.deepEqual(current.components[group][name], { $ref: old + '/components/' + group + '/' + name });
  }
  for (const { path, request_schema, response_schema } of policy.ports) {
    const prior = original.paths[path].post;
    const { post } = current.paths[path];
    for (const key of ['operationId', 'x-internal', 'x-workload', 'security', 'parameters'])
      assert.deepEqual(post[key], prior[key], 'CATALOG_AUTHORITY_PORT_' + key);
    assert.equal(post.requestBody.required, true);
    assert.deepEqual(Object.keys(post.responses), Object.keys(prior.responses));
    assert.deepEqual(post.responses[200].headers, prior.responses[200].headers);
    for (const code of Object.keys(prior.responses).filter(code => code !== '200'))
      assert.deepEqual(post.responses[code], { $ref: old + '/paths/' + path.replaceAll('/', '~1') + '/post/responses/' + code });
    for (const [message, name] of [[post.requestBody, request_schema], [post.responses[200], response_schema]]) {
      assert.equal(message.content['application/json'].schema.$ref,
        '../../shared/v2/identity-catalog-authority-v2.schema.json#/$defs/' + name);
    }
  }
}

// Model already authenticated owner state. Parsing a synthetic payload here
// checks fixture consistency only. Real endpoints must verify the ES256 signature.
export function checkOfferAuthority(fixture) {
  const { canonical, issued, current, elapsedMs, configuredIssuer, nowSeconds, examples } = fixture;
  const { DelegationRequest: request, DelegationResponse: token, DelegatedClaims: claims,
    AuthorizationRequest: check, AuthorizationResponse: decision } = examples;
  const { value, request_hash } = canonicalRequest(Object.entries(canonical.query));
  assert.deepEqual(canonical, value, 'OFFER_CANONICAL');
  const binding = { operation_id: operation, canonicalization_version: profile, request_hash };
  assert.deepEqual(request, binding, 'OFFER_DELEGATION');
  assert.deepEqual(check, { delegated_token: token.access_token, ...binding }, 'OFFER_CHECK');
  for (const [key, expected] of Object.entries(binding))
    assert(claims[key] === expected && decision[key] === expected, 'OFFER_REQUEST_BINDING');
  const parts = token.access_token.split('.');
  const decode = part => JSON.parse(Buffer.from(part, 'base64url'));
  assert.equal(parts.length, 3);
  assert.deepEqual(decode(parts[0]), { alg: 'ES256', kid: 'synthetic' });
  assert.deepEqual(decode(parts[1]), claims, 'OFFER_SYNTHETIC_PAYLOAD');
  assert.equal(parts[2], Buffer.alloc(64).toString('base64url'));
  assert(claims.iss === configuredIssuer && claims.aud === 'catalog-pricing.user-api' &&
    claims.caller === 'gateway-bff' && claims.type === 'delegated' && claims.jti === decision.delegation_id,
  'OFFER_DELEGATE');
  assert([claims.iat, claims.exp, nowSeconds].every(Number.isSafeInteger) &&
    claims.iat <= nowSeconds && nowSeconds < claims.exp && claims.exp - claims.iat <= 60 &&
    token.expires_in === claims.exp - claims.iat && token.expires_in * 1000 <= issued.remainingMs, 'OFFER_LIFETIME');
  assert(new RegExp(policy.private_security.client_signal_pattern).test(issued.signal) &&
    current.signal === issued.signal, 'OFFER_SIGNAL');
  for (const authority of [issued, current]) {
    for (const key of ['account_active', 'session_active', 'organization_active', 'membership_active', 'device_approved', 'mfa_valid'])
      assert.equal(authority[key], true, 'OFFER_INACTIVE');
    assert(Array.isArray(authority.permissions) && required.every(p => authority.permissions.includes(p)),
      'OFFER_MISSING_PERMISSION');
    assert(claims.sub === authority.account.account_id && claims.security_version === authority.account.security_version &&
      ['session', 'organization', 'membership', 'device'].every(key => claims[key + '_id'] === authority[key][key + '_id']),
    'OFFER_AUTHORITY_BINDING');
  }
  assert.equal(issued.session.credential_version, current.session.credential_version, 'OFFER_CREDENTIAL');
  for (const key of records) assert.deepEqual(decision[key], current[key], 'OFFER_CURRENT_VERSION');
  assert.equal(decision.decision, 'authorized');
  assert(!Object.hasOwn(decision, 'permission'), 'OFFER_SINGULAR_PERMISSION');
  assert.deepEqual(decision.permissions, required, 'OFFER_PERMISSION_PAIR');
  assert.deepEqual(decision.scope, { kind: 'organization', organization_id: claims.organization_id }, 'OFFER_SCOPE');
  assert(Number.isInteger(decision.valid_for_ms) && decision.valid_for_ms >= 1 &&
    decision.valid_for_ms <= Math.min(2000, current.remainingMs, (claims.exp - nowSeconds) * 1000) &&
    Number.isInteger(decision.step_up_valid_for_ms) && decision.step_up_valid_for_ms >= 0 &&
    decision.step_up_valid_for_ms <= decision.valid_for_ms &&
    Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs < decision.valid_for_ms, 'OFFER_FRESHNESS');
}

export function catalogAuthorityCases() {
  checkPorts();
  const fixture = json(authorityFixtures);
  checkOfferAuthority(fixture);
  const legacy = {
    DelegationRequest: json(v1 + 'examples/delegation-request.json'),
    DelegationResponse: json(v1 + 'examples/delegation-response.json'),
    DelegatedClaims: json(v1 + 'structure/schema-claims.json'),
    AuthorizationRequest: json(v1 + 'examples/authorization-request.json'),
    AuthorizationResponse: json(v1 + 'examples/authorization-response.json'),
  };
  const cases = [];
  for (const schema of kinds) {
    for (const [prefix, base] of [['legacy', legacy], ['offer', fixture.examples]])
      cases.push({ schema, label: prefix + '-' + schema.toLowerCase(), data: base[schema], valid: true });
  }
  for (const row of fixture.negatives) {
    assert(kinds.includes(row.schema) && /^[a-z][a-z0-9-]+$/.test(row.label), 'OFFER_NEGATIVE');
    const original = (row.legacy ? legacy : fixture.examples)[row.schema];
    const data = { ...original, ...row.set };
    assert.notDeepEqual(data, original, 'OFFER_NO_OP');
    cases.push({ schema: row.schema, label: row.label, data, valid: false });
  }
  assert.equal(new Set(cases.map(row => row.label)).size, cases.length, 'OFFER_DUPLICATE_CASE');
  return cases;
}

if (import.meta.main) {
  const cases = catalogAuthorityCases();
  console.log(JSON.stringify({ semantics: 'passed', schemaCases: cases.length }));
}
