import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { operationPointers, parseSource, worktreeReader } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { beforeSaleOfferSource } from '../../scripts/sales/identity-minimum-history-v1.mjs';
import { beforeIdentityDeliverySource, includeIdentityMinimumSourcePaths } from '../../scripts/sales/identity-minimum-history-v1.mjs';
import {
  continuation, identityFrames, nativeCommand, planned, prepareCommand, privateSale, publicSale, salesFrames,
} from '../../scripts/sales/identity-delivery-source-v1.mjs';

const root = new URL('../../', import.meta.url);
const base = createGitReader()(fileURLToPath(root), '18d1117372acc0ccef9999151fdd6f122f2f0859');
const read = file => readFileSync(new URL(file, root));
const json = file => JSON.parse(beforeSaleOfferSource(file, read(file)));
const registryPath = 'registry/contracts.json';
const jsonSeq = 'application/json-seq';

test('the delivery source declares eleven exact roots and preserves the admitted registry', () => {
  const registry = json(registryPath);
  const before = JSON.parse(base(registryPath));
  const ids = new Set(planned.map(row => row.id));
  const waiting = registry.planned.filter(row => ids.has(row.id));
  const admitted = registry.contracts.filter(row => ids.has(row.id));
  assert((waiting.length === planned.length && admitted.length === 0) ||
    (admitted.length === planned.length && waiting.length === 0));
  assert.deepEqual(registry.planned.filter(row => !ids.has(row.id)), before.planned);
  assert.deepEqual(registry.contracts.filter(row => !ids.has(row.id)), before.contracts);
  for (const [index, row] of planned.entries()) {
    if (waiting.length) assert.deepEqual(waiting[index], row);
    else {
      const entry = admitted.find(other => other.id === row.id);
      for (const key of ['path', 'owner', 'domain', 'version', 'operations']) assert.deepEqual(entry[key], row[key]);
      assert.equal(entry.status, 'active');
    }
    const doc = parseSource(read(row.path), row.path);
    assert.deepEqual([...operationPointers(doc).keys()], row.operations);
    if (doc.openapi) assert.equal(doc.info.version, row.version);
  }
  for (const domain of ['identity', 'sales']) assert.deepEqual(json(domain + '/index.json'), domainIndex(registry, domain));
});

test('older validators accept only exact delivery metadata and keep prior guardrails', () => {
  const checkout = worktreeReader(fileURLToPath(root));
  const registry = checkout(registryPath);
  const allowed = new Set();
  includeIdentityMinimumSourcePaths(allowed, registry, checkout);
  for (const { path } of planned) assert(allowed.has(path), path);
  assert.deepEqual(beforeIdentityDeliverySource(registryPath, registry), base(registryPath));
  const delivery = file => beforeSaleOfferSource(file, checkout(file));
  const deliveryRegistry = delivery(registryPath);
  for (const file of ['registry/contracts.json', 'identity/index.json', '.github/workflows/ci.yml']) {
    const drift = Buffer.concat([checkout(file), Buffer.from(' ')]);
    assert.strictEqual(beforeIdentityDeliverySource(file, drift), drift);
    const deliveryDrift = Buffer.concat([delivery(file), Buffer.from(' ')]);
    assert.throws(() => includeIdentityMinimumSourcePaths(new Set(), file === registryPath ? deliveryDrift : deliveryRegistry,
      name => name === file ? deliveryDrift : delivery(name)),
      error => error instanceof assert.AssertionError && error.message.split('\n')[0] === 'IDENTITY_DELIVERY_METADATA:' + file);
  }
});

test('the private challenge crosses both transports and only the private response carries an authority budget', () => {
  const identity = json(identityFrames).$defs;
  const sales = json(salesFrames).$defs;
  const identityRef = '../../../../identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json#/$defs/';
  assert.equal(sales.RevealRequest.$ref, identityRef + 'RevealRequest');
  assert.equal(sales.PrivateResultFrame.properties.challenge.$ref, identityRef + 'RevealChallenge');
  assert.equal(sales.PrivateResultFrame.properties.valid_for_ms.maximum, 2000);
  assert.equal(identity.RevealResponse.properties.valid_for_ms.maximum, 2000);
  for (const type of [sales.PublicNoResultFrame, sales.PublicResultFrame]) {
    assert.equal(type.additionalProperties, false);
    for (const field of ['challenge','valid_for_ms','delegation_jwt','client_signal']) assert(!Object.hasOwn(type.properties, field));
  }
  const post = parse(read(continuation).toString()).paths['/internal/identity/sales-continuation-authorities'].post;
  assert.equal(post['x-workload-profile'], 'sales-pos.sales-authority');
  assert.deepEqual(post['x-streaming'], { rfc: 7464, httpVersion: '1.1', phaseBudgetMs: 2000, exchangeBudgetMs: 8000 });
  assert.match(post.description, /new current decision for sales\.read/);
  assert.match(post.description, /Current sales\.finalize and validity of the earlier commit decision are not conditions for reveal/);
  assert.match(post.description, /release its SQL connection, transaction and locks before waiting/);
  assert.match(post.description, /normal end of that body before initiating any reveal authority lookup/);
});

test('the streaming surfaces are opt-in on the same operations and keep the regular JSON wire path', () => {
  const publicPath = '/sales/finalizations';
  const privatePath = '/sales/finalizations/with-entry-authority';
  const publicApi = parse(read(publicSale).toString());
  const privateApi = parse(read(privateSale).toString());
  assert.deepEqual(Object.keys(publicApi.paths), [publicPath]);
  assert.deepEqual(Object.keys(privateApi.paths), [privatePath]);
  const browser = publicApi.paths[publicPath].post;
  const upstream = privateApi.paths[privatePath].post;
  assert.equal(browser.operationId, 'finalizeOnlineSale');
  assert.equal(upstream.operationId, 'finalizeOnlineSaleWithEntryAuthority');
  for (const operation of [browser, upstream]) {
    assert(Object.hasOwn(operation.responses['202'].content, 'application/json'));
    assert(Object.hasOwn(operation.responses['202'].content, jsonSeq));
  }
  assert(Object.hasOwn(upstream.requestBody.content, 'application/json'));
  assert(Object.hasOwn(upstream.requestBody.content, jsonSeq));
});

const full = "needs.validation_scope.outputs.mode == 'full'";

function checkCI(workflow) {
  const producer = workflow.jobs.validate_sales_contracts;
  const consumer = workflow.jobs.validate_sales_schema;
  assert.equal(producer.if, full + " || needs.validation_scope.outputs.mode == 'sales-only'");
  assert.equal(consumer.if, full);
  assert(consumer.needs.includes('validate_sales_contracts'));
  assert(producer.steps.some(step => step.run?.includes('for path in .ci-artifacts/sales-v2-*/; do')));
  assert(consumer.steps.some(step => step.uses?.startsWith('actions/download-artifact@') &&
    step.with?.name === 'validate_sales_contracts'));
  for (const [job, predicate] of [
    [producer, step => step.run?.split('\n').includes(prepareCommand)],
    [consumer, step => step.run?.includes(nativeCommand) && step.run.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0')],
  ]) {
    const stages = job.steps.filter(predicate);
    assert.equal(stages.length, 1);
    assert.equal(stages[0].if, undefined);
    assert.equal(job['continue-on-error'], undefined);
    assert.equal(stages[0]['continue-on-error'], undefined);
  }
}

test('CI prepares source vectors and checks native inputs under full scope', () => {
  const file = read('.github/workflows/ci.yml').toString();
  checkCI(parse(file));
  for (const command of [prepareCommand, nativeCommand]) {
    assert.throws(() => checkCI(parse(file.replace(command, 'true'))));
  }
  const broken = parse(file);
  broken.jobs.validate_sales_schema.steps = broken.jobs.validate_sales_schema.steps.filter(step =>
    !step.uses?.startsWith('actions/download-artifact@'));
  assert.throws(() => checkCI(broken));
});
