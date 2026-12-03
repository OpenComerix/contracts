import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { continuationAuthorityCases, continuationSequenceCases } from '../../scripts/identity/sales-continuation-authority-v1.mjs';
import { requestHash } from '../../scripts/sales/semantics-v2.mjs';

const root = new URL('../../', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));
const surface = 'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml';
const schemaPath = 'identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json';
const route = '/internal/identity/sales-continuation-authorities';
const media = 'application/json-seq';

test('Identity continuation uses only one direct authenticated exchange with separate record directions', () => {
  const contract = read(surface);
  assert.deepEqual(Object.keys(contract.paths), [route]);
  const { post } = contract.paths[route];
  assert.equal(post.operationId, 'checkSalesContinuationAuthority');
  assert.equal(post['x-caller'], 'sales-pos');
  assert.equal(post['x-audience'], 'identity-tenancy.sales-authority');
  assert.equal(post['x-workload-profile'], 'sales-pos.sales-authority');
  assert.deepEqual(contract.security, [{ workload: [] }]);
  assert.equal(contract['x-runtime-demonstrated'], false);
  assert.deepEqual(post['x-streaming'], { rfc: 7464, httpVersion: '1.1', phaseBudgetMs: 2000, exchangeBudgetMs: 8000 });
  assert.equal(post.responses['200'].headers['Cache-Control'].schema.const, 'no-store');
  for (const [content, definition] of [
    [post.requestBody.content, 'RequestFrame'],
    [post.responses['200'].content, 'ResponseFrame'],
  ]) {
    assert.deepEqual(Object.keys(content), [media]);
    assert.equal(content[media].schema.type, 'string');
    assert.equal(new URL(content[media]['x-record-schema'].$ref, new URL(surface, root)).href,
      new URL(schemaPath + '#/$defs/' + definition, root).href);
  }
  for (const status of ['400', '401', '403', '406', '413', '415', '429', '500', '503']) {
    const ref = post.responses[status].$ref;
    assert.equal(ref, '../v3/identity-sales-temporal-authority-v3.yaml#/paths/~1internal~1identity~1sales-temporal-authorizations/post/responses/' + status);
  }
});

test('commit retains the full temporal result and reveal is bound to the exact operation and challenge', () => {
  const { $defs } = read(schemaPath);
  assert.equal($defs.CommitRequest.properties.request.$ref,
    '../v3/identity-sales-authority-v3.schema.json#/$defs/FinalizeCanonicalRequest');
  assert.equal($defs.CommitResponse.properties.authorization.allOf[0].$ref,
    '../v1/identity-sales-temporal-authority-v1.schema.json#/$defs/Result');
  const native = continuationAuthorityCases();
  const fixtures = Object.fromEntries(native.filter(row => row.valid).map(row => [row.label, row.data]));
  const { request } = fixtures['commit-request'];
  const { authorization, branch_time_zone } = fixtures['commit-response'].authorization;
  assert.equal(authorization.request_hash, requestHash(request));
  assert.equal(authorization.stock_difference.request_hash, authorization.request_hash);
  assert.equal(branch_time_zone.organization_id, request.body.context.organization_id);
  assert.equal(branch_time_zone.branch_id, request.body.context.branch_id);
  assert.equal(branch_time_zone.version, request.body.expected_branch_time_zone_version);
  assert.equal(fixtures['commit-zone-unconfigured'].authorization.branch_time_zone, null);
  assert.equal(fixtures['reveal-request'].operation_id, request.body.operation_id);
  assert.deepEqual(fixtures['reveal-response'], { ...fixtures['reveal-request'], valid_for_ms: 2000 });
  const challenge = Buffer.from(fixtures['reveal-challenge'], 'base64url');
  assert.equal(challenge.length, 32);
  assert.equal(challenge.toString('base64url'), fixtures['reveal-request'].challenge);
  assert.equal(native.length, 27);
});

test('only a complete ordered two-phase sequence may authorize disclosure', () => {
  const ordered = [
    'request:commit', 'response:commit', 'sale:accepted', 'sale:result-ready',
    'gateway:challenge', 'request:reveal', 'request:end', 'identity:read-check', 'response:reveal', 'response:end',
  ];
  const sequences = continuationSequenceCases();
  for (const { label, events, valid } of sequences) {
    const eligible = events.length === ordered.length && events.every((event, index) => event === ordered[index]);
    assert.equal(eligible, valid, label);
  }
  const rejected = new Set(sequences.filter(row => !row.valid).map(row => row.label));
  for (const label of [
    'exchange-expired-without-first-record', 'exchange-expired-during-first-record',
    'first-record-after-exchange-deadline',
    'check-before-challenge', 'request-duplicate', 'response-duplicate', 'request-truncated-reveal',
    'response-truncated-reveal', 'premature-request-eof', 'premature-response-eof', 'missing-response-end',
    'unbound-challenge', 'unbound-operation', 'revoked-read', 'expired-delegation', 'expired-workload',
    'late-reveal', 'expired-exchange', 'cancellation',
  ]) assert(rejected.has(label), label);
  const { description } = read(surface).paths[route].post;
  for (const rule of [
    /release its SQL connection, transaction and locks before waiting/,
    /normal end of that body before initiating any reveal authority lookup/,
    /new current decision for sales\.read on the bound sale and branch\/POS scope/,
    /Current sales\.finalize and validity of the earlier commit decision are not conditions for reveal/,
    /original delegate and outer workload must still be valid/,
    /separate monotonic budget of at most 2000 ms/,
    /Identity starts a local monotonic exchange deadline of at most 8000 ms at HTTP request ingress, before waiting for or parsing the first record/,
    /covers the entire exchange, including an absent, delayed or incomplete first record, and does not restart on receiving any frame/,
    /Abort the exchange at the deadline and end earlier on expired workload or delegate/,
    /Once the stream is open, reject by terminating the exchange/,
    /complete reveal response followed by a normal end of its body is required for success/,
    /failed exchange neither undoes durable acceptance nor prevents independent completion/,
  ]) assert.match(description, rule);
});
