import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
export const publicFinalizationStream = 'sales/http/public/v5/pos-sale-finalization-v5.yaml';
export const privateFinalizationStream = 'sales/http/private/v6/pos-sale-finalization-entry-v6.yaml';
export const finalizationStreamSchema = 'sales/http/shared/v5/sales-finalization-stream-v5.schema.json';
export const finalizationStreamFixture = 'sales/fixtures/finalization-stream/v1/cases.json';
const fixturePath = resolve(root, finalizationStreamFixture);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const finalizationLocation = operationId => '/api/v1/sales/finalizations/' + operationId;

function fixtureReference(reference, expected) {
  const path = resolve(dirname(fixturePath), reference);
  assert.equal(path, resolve(root, expected), 'FINALIZATION_STREAM_FIXTURE_REFERENCE');
  return read(path);
}

function examples() {
  const fixture = read(fixturePath);
  const { body: legacy } = fixtureReference(fixture.canonicalFinalize,
    'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json');
  const receipt = fixtureReference(fixture.acceptedReceipt, 'sales/fixtures/validation/v2/accepted.json');
  assert.equal(receipt.organization_id, legacy.context.organization_id);
  assert.equal(receipt.operation_id, legacy.operation_id);
  assert.equal(receipt.sale_id, legacy.sale_id);
  const { operation_id, sale_id, process_id } = receipt;
  const { challenge, otherChallenge, otherOperation } = fixture;
  const intention = { ...legacy, expected_branch_time_zone_version: fixture.expectedBranchTimeZoneVersion };
  const accepted = { kind: 'accepted', receipt };
  const ready = { kind: 'ready', operation_id };
  const reveal = { kind: 'reveal', operation_id, challenge };
  const result = { sale_id, process_id, version: receipt.version + 3 };
  const publicResult = { kind: 'result', operation_id,
    result: { ...result, status: 'completed', display_number: fixture.commercialNumber } };
  const privateResult = { ...publicResult, challenge, valid_for_ms: 2000 };
  const rejectedResult = { ...publicResult, result: { ...result, status: 'rejected' } };
  const attentionResult = { ...publicResult, result: { ...result, status: 'requires_attention' } };
  const frames = {
    legacy, intention, accepted, ready, reveal, publicResult, privateResult, rejectedResult, attentionResult,
    pending: { kind: 'pending' },
    unavailable: { kind: 'unavailable' },
    leakedUnavailable: { kind: 'unavailable', operation_id, challenge },
    badReveal: { ...reveal, challenge: challenge.slice(0, -1) + 'B' },
    timeReveal: { ...reveal, deadline: '2026-10-26T20:00:02.000Z' },
    numberedReady: { ...ready, display_number: fixture.commercialNumber },
    longResult: { ...privateResult, valid_for_ms: 2001 },
    expiredResult: { ...privateResult, valid_for_ms: 0 },
    delegatedResult: { ...privateResult, delegation_jwt: 'synthetic.invalid.for-delivery' },
    leakedAccepted: { ...accepted, receipt: { ...receipt, session_credential: 'synthetic-secret' } },
    numberlessResult: { ...publicResult, result: { ...result, status: 'completed' } },
    numberedRejection: { ...rejectedResult, result: { ...rejectedResult.result, display_number: fixture.commercialNumber } },
    cashResult: { ...publicResult, result: { ...publicResult.result, payment: { amount: '1.00' } } },
    otherReady: { ...ready, operation_id: otherOperation },
    otherReveal: { ...reveal, operation_id: otherOperation },
    otherOperationResult: { ...privateResult, operation_id: otherOperation },
    otherChallengeResult: { ...privateResult, challenge: otherChallenge },
    otherSaleResult: { ...privateResult, result: { ...privateResult.result, sale_id: otherOperation } },
    otherProcessResult: { ...privateResult, result: { ...privateResult.result, process_id: otherOperation } },
    shortResult: { ...privateResult, valid_for_ms: 1000 },
  };
  return { fixture, frames };
}

export function finalizationStreamCases() {
  const { fixture, frames } = examples();
  const { $defs } = read(resolve(root, finalizationStreamSchema));
  const labels = new Set();
  const cases = fixture.cases.map(({ schema, records, label, valid }) => {
    assert(Object.hasOwn($defs, schema) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(label) &&
      !labels.has(label) && typeof valid === 'boolean' && Array.isArray(records) &&
      records.every(name => Object.hasOwn(frames, name)), 'FINALIZATION_STREAM_SCHEMA_FIXTURE');
    labels.add(label);
    const ordered = schema.endsWith('Sequence');
    assert(ordered || records.length === 1, 'FINALIZATION_STREAM_RECORD_FIXTURE');
    const data = structuredClone(ordered ? records.map(name => frames[name]) : frames[records[0]]);
    return { schema, data, label, valid };
  });
  for (const [schema, rows] of Map.groupBy(cases, entry => entry.schema)) {
    assert(rows.some(row => row.valid) && rows.some(row => !row.valid), 'FINALIZATION_STREAM_COVERAGE:' + schema);
  }
  return cases;
}

// Cross-record checks model the protocol requirements that individual JSON schemas cannot express.
export function finalizationStreamDeliveryCases() {
  const { fixture, frames } = examples();
  const { intention, accepted } = frames;
  const defaults = {
    ready: 'ready', reveal: 'reveal', privateResult: 'privateResult', receiptChanges: {},
    locations: [finalizationLocation(accepted.receipt.operation_id)],
    requestEnd: 'clean', privateEnd: 'clean', publicEnd: 'clean', currentReadAuthority: true,
    credentialsCurrent: true, salesRevealElapsedMs: 400, gatewayRevealElapsedMs: 1200, totalElapsedMs: 4700,
  };
  return fixture.deliveryCases.map(({ label, change, valid, validReceipt = true }) => {
    assert(Object.keys(change ?? {}).every(key => Object.hasOwn(defaults, key)), 'FINALIZATION_STREAM_DELIVERY_FIXTURE');
    const { ready: readyName, reveal: revealName, privateResult: resultName, receiptChanges, locations,
      requestEnd, privateEnd, publicEnd,
      currentReadAuthority, credentialsCurrent, salesRevealElapsedMs, gatewayRevealElapsedMs, totalElapsedMs
    } = { ...defaults, ...change };
    const ready = frames[readyName];
    const reveal = frames[revealName];
    const terminal = frames[resultName];
    const receipt = { ...accepted.receipt, ...receiptChanges };
    const receiptForwarded = receipt.organization_id === intention.context.organization_id &&
      receipt.operation_id === intention.operation_id && receipt.sale_id === intention.sale_id &&
      locations.length === 1 && locations[0] === finalizationLocation(intention.operation_id);
    const canChallenge = receiptForwarded && ready.operation_id === intention.operation_id;
    const budget = terminal?.valid_for_ms;
    const delivered = canChallenge && !!reveal && !!terminal &&
      requestEnd === 'clean' && privateEnd === 'clean' && publicEnd === 'clean' &&
      currentReadAuthority && credentialsCurrent &&
      reveal.operation_id === receipt.operation_id && terminal.operation_id === receipt.operation_id &&
      terminal.challenge === reveal.challenge && terminal.result.sale_id === receipt.sale_id &&
      terminal.result.process_id === receipt.process_id && terminal.result.version >= receipt.version &&
      0 <= salesRevealElapsedMs && salesRevealElapsedMs < budget &&
      0 <= gatewayRevealElapsedMs && gatewayRevealElapsedMs < budget &&
      0 <= totalElapsedMs && totalElapsedMs < 8000;
    return { label, valid, validReceipt, receiptForwarded, canChallenge, delivered };
  });
}
