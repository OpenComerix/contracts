import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  finalizationStreamCases,
  finalizationStreamDeliveryCases,
  finalizationStreamSchema,
  privateFinalizationStream,
  publicFinalizationStream,
} from '../../scripts/sales/finalization-stream-v1.mjs';

const json = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const publicRoute = '/sales/finalizations';
const privateRoute = publicRoute + '/with-entry-authority';
const seq = 'application/json-seq';
const publicPointer = '#/paths/~1sales~1finalizations/post';
const privatePointer = '#/paths/~1sales~1finalizations~1with-entry-authority/post';
const schemaPointer = '../../shared/v5/sales-finalization-stream-v5.schema.json#/$defs/';
const publicV4 = 'sales/http/public/v4/pos-sale-finalization-v4.yaml';
const privateV5 = 'sales/http/private/v5/pos-sale-finalization-entry-v5.yaml';

test('the public opt-in keeps the same POST, authorization and published JSON', () => {
  const previous = json(publicV4);
  const current = json(publicFinalizationStream);
  const prior = previous.paths[publicRoute].post;
  const { post } = current.paths[publicRoute];
  const response = json('sales/http/public/v3/pos-sales-v3.yaml').paths[publicRoute].post.responses['202'];
  assert.deepEqual(Object.keys(current.paths), [publicRoute]);
  for (const key of ['operationId', 'x-canonicalization', 'x-permission']) assert.equal(post[key], prior[key]);
  assert.deepEqual(current.security, previous.security);
  assert.deepEqual(current.components.securitySchemes, previous.components.securitySchemes);
  const base = '../v4/pos-sale-finalization-v4.yaml' + publicPointer;
  assert.deepEqual(post.requestBody, { $ref: base + '/requestBody' });
  assert.deepEqual(post.parameters, prior.parameters.map((_, index) => ({ $ref: base + '/parameters/' + index })));
  assert.deepEqual(post.responses['202'].content['application/json'], response.content['application/json']);
  assert.deepEqual(Object.keys(post.responses), Object.keys(prior.responses));
  for (const status of Object.keys(prior.responses).filter(code => code !== '202'))
    assert.equal(post.responses[status].$ref, base + '/responses/' + status);
  const { headers, content } = post.responses['202'];
  for (const name of Object.keys(response.headers))
    assert.equal(headers[name].$ref, '../v3/pos-sales-v3.yaml' + publicPointer + '/responses/202/headers/' + name);
  assert.equal(headers.Vary.schema.const, 'Accept');
  assert.equal(content[seq]['x-record-schema'].$ref, schemaPointer + 'PublicResponseRecord');
  assert.equal(content[seq]['x-ordered-records-schema'].$ref, schemaPointer + 'PublicResponseSequence');
  for (const rule of [
    /exactly one Accept header with the exact value application\/json-seq/,
    /legacy intention returns 400 sales_online_invalid_request/,
    /status, headers, exact replay bytes and recovery operations are unchanged/,
    /first sequence record is accepted and contains the exact published durable 202 receipt/,
    /operator has current sales\.read authority/,
    /only after its complete frame and clean end/,
    /Do not poll, fall back to a GET or resubmit the POST automatically/,
  ]) assert.match(post.description, rule);
});

test('the private successor preserves v5 JSON and binds bytes, authority and clean finish in duplex mode', () => {
  const previous = json(privateV5);
  const current = json(privateFinalizationStream);
  const prior = previous.paths[privateRoute].post;
  const { post } = current.paths[privateRoute];
  const response = json('sales/http/private/v3/pos-sales-internal-v3.yaml').paths[publicRoute].post.responses['202'];
  assert.deepEqual(Object.keys(current.paths), [privateRoute]);
  assert.deepEqual(current.security, previous.security);
  assert.deepEqual(current.components.securitySchemes, previous.components.securitySchemes);
  for (const key of ['operationId', 'x-canonicalization', 'x-permission', 'x-caller', 'x-audience', 'x-workload-profile'])
    assert.equal(post[key], prior[key]);
  const base = '../v5/pos-sale-finalization-entry-v5.yaml' + privatePointer;
  assert.deepEqual(post.parameters.slice(0, -1), prior.parameters.map((_, index) => ({ $ref: base + '/parameters/' + index })));
  const length = post.parameters.at(-1);
  assert.equal(length.name, 'X-OpenComerix-Original-Body-Bytes');
  assert.deepEqual(length.schema, { type: 'integer', minimum: 1, maximum: 1048576 });
  assert.match(length.description, /required in duplex mode and forbidden in JSON mode/);
  assert.deepEqual(post.requestBody.content['application/json'], prior.requestBody.content['application/json']);
  assert.deepEqual(post.responses['202'].content['application/json'], response.content['application/json']);
  assert.deepEqual(Object.keys(post.responses), Object.keys(prior.responses));
  for (const status of Object.keys(prior.responses).filter(code => code !== '202'))
    assert.equal(post.responses[status].$ref, base + '/responses/' + status);
  assert.equal(post.requestBody.content[seq]['x-record-schema'].$ref, schemaPointer + 'PrivateRequestRecord');
  assert.equal(post.requestBody.content[seq]['x-ordered-records-schema'].$ref, schemaPointer + 'PrivateRequestSequence');
  assert.equal(post.responses['202'].content[seq]['x-record-schema'].$ref, schemaPointer + 'PrivateResponseRecord');
  assert.equal(post.responses['202'].content[seq]['x-ordered-records-schema'].$ref, schemaPointer + 'PrivateResponseSequence');
  assert.equal(post['x-reveal-authority'].operationId, 'checkSalesContinuationAuthority');
  assert.equal(post['x-reveal-authority'].path, '/api/v1/internal/identity/sales-continuation-authorities');
  for (const rule of [
    /exact original UTF-8 body bytes, excluding the framing RS/,
    /the original validated v5 JSON intention, with no wrapper or re-serialization/,
    /exact Finance cash shift, and 409 sales_state_conflict or sales_version_conflict/,
    /outbox notice can wake Sales but cannot provide public data or prove completion/,
    /finish the request body immediately/,
    /clean end of the request HTTP entity with no extra record or bytes before calling Identity reveal/,
    /Identity freshly authorizes sales\.read/,
    /Only after verifying the accepted frame and Location against the original intention and receiving ready with that original operation_id may Gateway send/,
    /monotonic reveal timer before sending its challenge/,
    /complete result frame and clean end of the response entity/,
    /remaining reveal budget before writing the public result/,
    /at most 2000 ms measured monotonically/,
    /at most 8000 ms from request start/,
  ]) assert.match(post.description, rule);
});

test('the record scopes expose neither private phases nor credential proofs', () => {
  const schemas = json(finalizationStreamSchema).$defs;
  const identity = '../../../../identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json#/$defs/';
  assert.equal(schemas.AcceptedFrame.properties.receipt.$ref, '../v3/sales-types-v3.schema.json#/$defs/Accepted');
  assert.equal(schemas.RevealRequest.$ref, identity + 'RevealRequest');
  assert.equal(schemas.PrivateResultFrame.properties.challenge.$ref, identity + 'RevealChallenge');
  assert.deepEqual(schemas.PrivateResultFrame.properties.valid_for_ms, { type: 'integer', minimum: 1, maximum: 2000 });
  assert.deepEqual(Object.keys(schemas.ReadyFrame.properties), ['kind', 'operation_id']);
  assert.deepEqual(Object.keys(schemas.PublicResultFrame.properties), ['kind', 'operation_id', 'result']);
  assert.deepEqual(Object.keys(schemas.PublicNoResultFrame.properties), ['kind']);
  assert.deepEqual(Object.keys(schemas.Result.properties), ['sale_id', 'process_id', 'version', 'status', 'display_number']);
  assert.deepEqual(schemas.PublicResponseRecord.oneOf.map(row => row.$ref), [
    '#/$defs/AcceptedFrame', '#/$defs/PublicResultFrame', '#/$defs/PublicNoResultFrame',
  ]);
});

test('Gateway binds the accepted receipt and Location to the original POST before public 202 and reveal', () => {
  for (const description of [
    json(publicFinalizationStream).paths[publicRoute].post.description,
    json(privateFinalizationStream).paths[privateRoute].post.description,
  ]) {
    for (const rule of [
      /complete accepted frame against the original authorized POST before emitting public 202 headers or the accepted record and before sending a reveal challenge/,
      /receipt organization_id must equal the original intention context\.organization_id, and its operation_id and sale_id must equal those of that intention/,
      /exactly one Location with the exact relative value \/api\/v1\/sales\/finalizations\/\{operation_id\} formed from the original intention operation_id/,
      /abort delivery using the published pre-202 failure semantics without forwarding the receipt or its Location, or issuing a reveal challenge/,
    ]) assert.match(description, rule);
  }
  const blocked = finalizationStreamDeliveryCases().filter(row => !row.validReceipt);
  assert.deepEqual(blocked.map(row => row.label), [
    'wrong-accepted-organization', 'wrong-accepted-sale-with-matching-result',
    'wrong-accepted-operation-with-matching-followup', 'wrong-accepted-location',
    'missing-accepted-location', 'repeated-accepted-location',
  ]);
  for (const { label, receiptForwarded, canChallenge } of blocked) {
    assert.equal(receiptForwarded, false, label);
    assert.equal(canChallenge, false, label);
  }
});

test('the first record byte count distinguishes original final whitespace from framing', () => {
  const { data: intention } = finalizationStreamCases().find(row => row.label === 'request-intention');
  const raw = Buffer.from(JSON.stringify(intention, null, 2) + '\r\n  \n', 'utf8');
  const record = Buffer.concat([Buffer.from([0x1e]), raw, Buffer.from([0x0a])]);
  assert.equal(record[0], 0x1e);
  assert.equal(record[1 + raw.byteLength], 0x0a);
  assert.deepEqual(record.subarray(1, 1 + raw.byteLength), raw);
  assert.deepEqual(JSON.parse(record.subarray(1, 1 + raw.byteLength)), intention);
  assert.notDeepEqual(record.subarray(1, record.indexOf(0x0a, 1)), raw);
});

test('the native schema corpus exercises ordered records and private-data rejection', () => {
  const cases = new Map(finalizationStreamCases().map(row => [row.label, row]));
  for (const label of [
    'request-intention-only', 'request-clean-reveal', 'private-reveal-result', 'public-authorized-result', 'public-accepted-only',
  ]) assert.equal(cases.get(label)?.valid, true, label);
  for (const label of [
    'request-legacy-intention', 'request-reveal-before-intention', 'request-no-extra-after-reveal',
    'private-result-requires-ready', 'private-no-extra-after-result', 'public-no-result-before-acceptance',
    'public-only-one-terminal-frame', 'public-no-private-ready', 'public-no-private-result', 'public-result-no-cash-detail',
  ]) assert.equal(cases.get(label)?.valid, false, label);
});

test('transcripts require identity binding, current authority, bounded clocks and clean ends', () => {
  const cases = finalizationStreamDeliveryCases();
  assert.deepEqual(cases.filter(row => row.valid).map(row => row.label), ['bound-fresh-clean-delivery']);
  for (const { label, valid, validReceipt, receiptForwarded, delivered } of cases) {
    assert.equal(receiptForwarded, validReceipt, label);
    assert.equal(delivered, valid, label);
  }
});
