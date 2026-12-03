import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import { entryAuthorityCases } from '../../scripts/identity/sales-entry-authority-v1.mjs';
import { checksum, requestHash } from '../../scripts/sales/semantics-v2.mjs';

const root = resolve(import.meta.dirname, '../..');
const read = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
const schemaPath = 'identity/http/shared/v4/identity-sales-entry-authority-v4.schema.json';
const contractPath = 'identity/http/private/v4/identity-sales-entry-authority-v4.yaml';

test('entry has only the Sales caller on the wire and the dedicated Gateway workload inside the signed envelope', () => {
  const contract = read(contractPath);
  const route = '/internal/identity/sales-entry-authorizations';
  assert.deepEqual(Object.keys(contract.paths), [route]);
  const { post } = contract.paths[route];
  assert.equal(post.operationId, 'createSalesEntryAuthorization');
  assert.deepEqual(contract.security, [{ workload: [] }]);
  assert.equal(post['x-caller'], 'sales-pos');
  assert.equal(post['x-audience'], 'identity-tenancy.sales-authority');
  assert.deepEqual(post['x-gateway-origin'], { clientId: 'gateway-bff.sales-entry', caller: 'gateway-bff',
    audience: 'identity-tenancy.sales-entry', proofLocation: 'inside-signed-and-encrypted-gateway-session-envelope' });
  assert.match(post.requestBody.content['application/json'].schema.$ref, /#\/\$defs\/EntryRequest$/u);
  assert.match(post.responses['200'].content['application/json'].schema.$ref, /#\/\$defs\/EntryResponse$/u);
  assert.equal(post.responses['200'].headers['Cache-Control'].schema.const, 'no-store');
  const definitions = read(schemaPath).$defs;
  assert.deepEqual(definitions.EntryRequest.required, ['request', 'client_signal', 'gateway_session_envelope']);
  assert.match(definitions.FinalizeEntryIntention.$ref, /\/v3\/identity-sales-authority-v3\.schema\.json#\/\$defs\/FinalizeCanonicalRequest$/u);
  assert.match(definitions.FinalizeEntryIntention.description, /the required expected_branch_time_zone_version for the IANA branch time zone/u);
  for (const header of [definitions.JweProtectedHeader, definitions.GatewaySignatureHeader])
    assert.equal(header.additionalProperties, false);
});

test('entry fixtures bind the same versioned request and signal across the signed claims and both returned grants', () => {
  const cases = entryAuthorityCases();
  const positives = Object.fromEntries(cases.filter(row => row.valid).map(row => [row.schema, row.data]));
  const negatives = new Set(cases.filter(row => !row.valid).map(row => row.label));
  const { request, client_signal, gateway_session_envelope } = positives.EntryRequest;
  const digest = requestHash(request);
  assert.equal(request.path, '/api/v1/sales/finalizations');
  assert.equal(request.body.expected_branch_time_zone_version, 91);
  assert.equal(positives.EnvelopeClaims.request_hash, digest);
  assert.equal(positives.EnvelopeClaims.client_signal_hash, checksum(client_signal));
  assert.equal(positives.EntryResponse.delegation.request_hash, digest);
  assert.equal(positives.EntryResponse.authorization.request_hash, digest);
  assert.equal(gateway_session_envelope.split('.').length, 5);
  assert.equal(positives.GatewaySignedEnvelope.split('.').length, 3);
  for (const label of ['legacy-body', 'wrong-canonical-path', 'plaintext-cookie', 'no-jwe-compression', 'unsecured-origin',
    'missing-independent-origin-proof', 'missing-request-binding', 'missing-signal-binding', 'wrong-read-permission'])
    assert(negatives.has(label), label);
});
