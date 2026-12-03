import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';
import { operationPointers, parseSource } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { entrySurface, nativeCommand, planned, prepareCommand, salesSurface } from '../../scripts/sales/identity-minimum-source-v1.mjs';

const file = path => readFileSync(new URL('../../' + path, import.meta.url));
const json = path => JSON.parse(file(path));
const entryRoute = '/sales/finalizations/with-entry-authority';
const publishedRoute = '/sales/finalizations';

test('every entry and workload intention matches its exact source with the derived indexes', () => {
  const registry = json('registry/contracts.json');
  const ids = new Set(planned.map(row => row.id));
  const waiting = registry.planned.filter(row => ids.has(row.id));
  const admitted = registry.contracts.filter(row => ids.has(row.id));
  assert(waiting.length === planned.length || admitted.length === planned.length);
  for (const [index, row] of planned.entries()) {
    if (waiting.length) assert.deepEqual(waiting[index], row);
    else {
      const entry = admitted.find(item => item.id === row.id);
      for (const key of ['owner', 'domain', 'path', 'version', 'operations']) assert.deepEqual(entry[key], row[key]);
      assert.equal(entry.status, 'active');
    }
    const source = parseSource(file(row.path), row.path);
    assert.deepEqual([...operationPointers(source).keys()], row.operations);
    if (source.openapi) assert.equal(source.info.version, row.version);
  }
  for (const domain of ['identity', 'sales']) assert.deepEqual(json(domain + '/index.json'), domainIndex(registry, domain));
});

test('the Sales entry route binds the versioned request and preserves the existing response shapes', () => {
  const current = json(salesSurface);
  const entry = parse(file(entrySurface).toString());
  const previous = json('sales/http/private/v4/pos-sale-finalization-internal-v4.yaml').paths[publishedRoute].post;
  const post = current.paths[entryRoute].post;
  assert.deepEqual(Object.keys(current.paths), [entryRoute]);
  assert.deepEqual(current.security, [{ workload: [], gatewaySessionEnvelope: [] }]);
  assert.equal(current.components.securitySchemes.gatewaySessionEnvelope.name, 'X-OpenComerix-Sales-Entry-Envelope');
  assert.equal(post['x-workload-profile'], 'gateway-bff.sales');
  assert.equal(post['x-permission'], previous['x-permission']);
  assert.equal(post['x-canonicalization'], previous['x-canonicalization']);
  assert.equal(post.requestBody.content['application/json'].schema.$ref,
    '../../shared/v4/sales-finalize-types-v4.schema.json#/$defs/FinalizeWithBranchZoneVersion');
  for (const status of Object.keys(previous.responses)) assert.equal(post.responses[status].$ref,
    '../v4/pos-sale-finalization-internal-v4.yaml#/paths/~1sales~1finalizations/post/responses/' + status);
  assert.deepEqual(Object.keys(post.responses), Object.keys(previous.responses));
  for (const rule of [
    /before reading, preparing or accessing an exact replay/, /exact authorized cash shift with Finance/,
    /durable stock, cash and number workflow/, /original idempotency key and requires a new envelope/,
  ]) assert.match(post.description, rule);
  assert.equal(entry.paths['/internal/identity/sales-entry-authorizations'].post.operationId, 'createSalesEntryAuthorization');
});

test('the private entry declares one required Gateway signal and binds its exact value before any lookup', () => {
  const { post } = json(salesSurface).paths[entryRoute];
  const signals = post.parameters.filter(parameter => parameter.name?.toLowerCase() === 'x-oc-client-signal');
  assert.equal(signals.length, 1);
  const [signal] = signals;
  assert.equal(signal.in, 'header');
  assert.equal(signal.required, true);
  assert.deepEqual(signal.schema, {
    $ref: '../../../../identity/http/shared/v2/identity-sales-authority-v2.schema.json#/$defs/ClientSignal',
  });
  for (const rule of [
    /Gateway discards any browser-supplied value and sends exactly one occurrence/,
    /case-insensitively and rejects duplicates with 400 sales_online_invalid_request/,
    /Absence or a malformed value returns 401 sales_delegation_invalid/,
    /before replay or resource lookup and before calling Identity/,
    /exact value to Identity as client_signal and keep it out of logs and telemetry/,
  ]) assert.match(signal.description, rule);
  assert.match(post.description, /validates X-OC-Client-Signal before calling Identity or looking up any replay or resource/);
  assert.match(post.description, /exact header value as client_signal to Identity createSalesEntryAuthorization/);
  assert.match(post.description, /Identity verifies the SHA-256 of those exact UTF-8 bytes against the signed client_signal_hash/);
});

test('a new acceptance uses Sales ingress time and the second Identity decision with the published v4 conflicts', () => {
  const { description } = json(salesSurface).paths[entryRoute].post;
  const previous = json('sales/http/private/v4/pos-sale-finalization-internal-v4.yaml').paths[publishedRoute].post;
  assert.match(description, /derive the operating date from the first instant at which Sales receives the request and the authoritative branch zone and zone version from the second, fresh Identity decision via checkSalesTemporalAuthorization before commit/);
  assert.match(description, /Capture that instant at Sales ingress before authority checks and dependency waits\. Use the same instant through preparation and acceptance/);
  for (const rule of [
    /Return 409 sales_state_conflict when Identity confirms the branch zone is unconfigured or Finance confirms that the requested authorized cash shift is closed, including when a replacement is open\./,
    /Return 409 sales_version_conflict for a mismatch in the observed date, zone or zone version\./,
    /These confirmed pre-acceptance rejections create no acceptance, stock or payment effects\./,
    /Preserve existing authorization and resource concealment for missing, foreign or unauthorized references\./,
  ]) {
    assert.match(previous.description, rule);
    assert.match(description, rule);
  }
});

function checkCI(workflow) {
  const preparation = workflow.jobs.validate_sales_contracts;
  const native = workflow.jobs.validate_sales_schema;
  assert(native.needs.includes('validate_sales_contracts'));
  assert.equal(native.if, "needs.validation_scope.outputs.mode == 'full'");
  assert.equal(preparation.if, native.if + " || needs.validation_scope.outputs.mode == 'sales-only'");
  const prepareSteps = preparation.steps.filter(step => step.run?.split('\n').includes(prepareCommand));
  const nativeSteps = native.steps.filter(step => step.run?.includes(nativeCommand));
  assert.equal(prepareSteps.length, 1, prepareCommand);
  assert.equal(nativeSteps.length, 1, nativeCommand);
  assert(nativeSteps[0].run.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
  for (const item of [preparation, native, ...prepareSteps, ...nativeSteps]) assert.equal(item['continue-on-error'], undefined);
  for (const step of [...prepareSteps, ...nativeSteps]) assert.equal(step.if, undefined);
}

test('CI uses both the exact transport sources and native schema validation', () => {
  const text = file('.github/workflows/ci.yml').toString();
  checkCI(parse(text));
  for (const command of [prepareCommand, nativeCommand]) assert.throws(() => checkCI(parse(text.replace(command, 'true'))));
  assert.throws(() => checkCI(parse(text.replace(nativeCommand,
    nativeCommand.replace('sales-v2-identity-minimum-ci', 'unrelated-fixtures')))));
});
