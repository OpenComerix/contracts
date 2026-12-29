import {beforeIngress,beforeFollowUp,beforeAssignmentAuthority,beforeElectronic} from '../../tools/architecture/electronic-history.mjs';
import {beforeHomologation} from '../../tools/architecture/homologation-history.mjs';
import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';
import {beforeCae} from '../../tools/architecture/cae-history.mjs';
import { beforeParties } from '../../tools/architecture/parties-history.mjs';
import { beforeTaxProfile } from '../../tools/architecture/tax-profile-history.mjs';
import { beforeManagement } from '../../tools/architecture/pos-management-history.mjs';
import { beforeResumption } from '../../tools/architecture/cash-resumption-history.mjs';
import { beforePosCheck } from '../../tools/architecture/pos-check-history.mjs';
import {beforeResolved} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {beforeDelivery} from '../../tools/architecture/delivery-history.mjs';
import { readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';
import { fixtures, read, surfaces } from '../../scripts/sales/checkout-context-v1.mjs';
import { checkoutContextHistoricalFile, includeCheckoutContextPaths } from '../../scripts/sales/checkout-context-history-v1.mjs';
import { beforeIdentityMinimumSource } from '../../scripts/sales/identity-minimum-history-v1.mjs';
import { projectSaleOfferDelegationSource } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { beforeCashResults } from '../../tools/architecture/cash-and-results-history.mjs';
import { beforeAssignment } from '../../tools/architecture/pos-assignment-history.mjs';

const priorSales = 'sales/http/shared/v3/sales-types-v3.schema.json';
const nextSales = 'sales/http/shared/v4/sales-finalize-types-v4.schema.json';
const priorIdentity = 'identity/http/shared/v2/identity-sales-authority-v2.schema.json';
const nextIdentity = 'identity/http/shared/v3/identity-sales-authority-v3.schema.json';
const field = 'expected_branch_time_zone_version';

test('the new intent extends only the closed finalize request', () => {
  const original = read(priorSales).$defs.Finalize;
  const { Finalize, FinalizeWithBranchZoneVersion: versioned } = read(nextSales).$defs;
  assert.deepEqual(Finalize.oneOf.map(x => x.$ref), [
    '../v3/sales-types-v3.schema.json#/$defs/Finalize', '#/$defs/FinalizeWithBranchZoneVersion',
  ]);
  assert(versioned.required.includes(field));
  const { type, minimum, maximum } = versioned.properties[field];
  assert.deepEqual({ type, minimum, maximum }, { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER });
  versioned.required = versioned.required.filter(key => key !== field);
  delete versioned.properties[field];
  assert.deepEqual(versioned, JSON.parse(JSON.stringify(original).replaceAll('"#/$defs/', '"../v3/sales-types-v3.schema.json#/$defs/')));
});

test('Identity validates and binds both versions with the same canonical request envelope', () => {
  const before = read(priorIdentity).$defs;
  const after = read(nextIdentity).$defs;
  assert.deepEqual(after.CanonicalRequest.oneOf.map(x => x.$ref), [
    '../v2/identity-sales-authority-v2.schema.json#/$defs/CanonicalRequest', '#/$defs/FinalizeCanonicalRequest',
  ]);
  const finalization = before.CanonicalRequest.oneOf.find(x => x.properties.operation_id.const === 'finalizeOnlineSale');
  assert.equal(after.FinalizeCanonicalRequest.properties.body.$ref, '../../../../sales/http/shared/v4/sales-finalize-types-v4.schema.json#/$defs/FinalizeWithBranchZoneVersion');
  after.FinalizeCanonicalRequest.properties.body.$ref = finalization.properties.body.$ref;
  assert.deepEqual(after.FinalizeCanonicalRequest, finalization);
  for (const name of ['DelegationRequest', 'AuthorizationRequest']) {
    assert.equal(after[name].properties.request.$ref, '#/$defs/CanonicalRequest');
    after[name].properties.client_signal.$ref = before[name].properties.client_signal.$ref;
    assert.deepEqual(after[name], before[name]);
  }
  const variant = fixtures('checkSalesTemporalAuthorization').find(([key]) => key === 'valid-1')[2];
  assert.equal(variant.request.body[field], 91);
});

test('the scoped OpenAPIs preserve exact operation controls and response references', () => {
  const priorSurfaces = [
    'sales/http/public/v3/pos-sales-v3.yaml', 'sales/http/private/v3/pos-sales-internal-v3.yaml',
    'identity/http/private/v2/identity-sales-authority-v2.yaml', 'identity/http/private/v2/identity-sales-temporal-authority-v2.yaml',
  ];
  const expectedCounts = [1, 1, 2, 1];
  for (const [index, path] of surfaces.entries()) {
    const previous = read(priorSurfaces[index]);
    const candidate = read(path);
    assert.deepEqual(candidate.servers, previous.servers);
    assert.deepEqual(candidate.security, previous.security);
    assert.deepEqual(candidate.components, previous.components);
    assert.equal(Object.keys(candidate.paths).length, expectedCounts[index]);
    for (const [route, {post}] of Object.entries(candidate.paths)) {
      const original = previous.paths[route].post;
      for (const key of ['operationId','parameters','x-permission','x-canonicalization','x-caller','x-audience','security']) {
        assert.deepEqual(post[key], original[key], `${route}:${key}`);
      }
      const priorRef = posix.relative(dirname(path), priorSurfaces[index]);
      const routePointer = route.replaceAll('~', '~0').replaceAll('/', '~1');
      assert.deepEqual(post.responses, Object.fromEntries(Object.keys(original.responses).map(status => [
        status, { $ref: `${priorRef}#/paths/${routePointer}/post/responses/${status}` },
      ])));
      const target = index < 2 ? nextSales : nextIdentity;
      const ref = post.requestBody.content['application/json'].schema.$ref;
      assert.equal(posix.normalize(posix.join(dirname(path), ref.split('#')[0])), target);
    }
  }
});

test('a definitive checkout-context rejection is distinct from an uncertain sale', () => {
  const descriptions = surfaces.slice(0, 2).map(file => read(file).paths['/sales/finalizations'].post.description);
  assert.equal(descriptions[0], descriptions[1]);
  const [description] = descriptions;
  for (const rule of [
    /409 sales_state_conflict.*zone is unconfigured.*requested authorized cash shift is closed.*replacement is open/,
    /409 sales_version_conflict.*mismatch in the observed date, zone or zone version/,
    /confirmed pre-acceptance rejections create no acceptance, stock or payment effects/,
    /Preserve existing authorization and resource concealment/,
    /503, transport failure or timeout requires recovery by operation reference/,
    /initial submission, retain the cart, refresh the context and require explicit confirmation/,
    /Never switch shifts automatically or change an unresolved intention/,
  ]) assert.match(description, rule);
});

const prepare = 'node scripts/sales/checkout-context-v1.mjs prepare .ci-artifacts/sales-v2-checkout-context-ci';
const validation = 'sh scripts/sales/validate-checkout-context-v1.sh .ci-artifacts/sales-v2-checkout-context-ci';
const full = "needs.validation_scope.outputs.mode == 'full'";

function verifyCoverage(workflow) {
  const producer = workflow.jobs.validate_sales_contracts;
  const consumer = workflow.jobs.validate_sales_schema;
  assert.equal(producer.if, `${full} || needs.validation_scope.outputs.mode == 'sales-only'`);
  assert.equal(consumer.if, full);
  assert(consumer.needs.includes('validate_sales_contracts'));
  const preparations = producer.steps.filter(step => step.run?.split('\n').includes(prepare));
  const validations = consumer.steps.filter(step => step.run?.includes(validation) && step.run.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
  assert.equal(preparations.length, 1);
  assert.equal(validations.length, 1);
  for (const job of [producer, consumer]) assert.equal(job['continue-on-error'], undefined);
  for (const step of [...preparations, ...validations]) {
    assert.equal(step.if, undefined);
    assert.equal(step['continue-on-error'], undefined);
  }
}

test('CI executes Redocly and native fixture validation in the Sales gates', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  verifyCoverage(parse(workflow));
  for (const command of [prepare, validation]) assert.throws(() => verifyCoverage(parse(workflow.replace(command, 'true'))));
  for (const key of ['if', 'continue-on-error']) {
    const changed = parse(workflow);
    const native = changed.jobs.validate_sales_schema.steps.find(step => step.run?.includes(validation));
    native[key] = key === 'if' ? false : true;
    assert.throws(() => verifyCoverage(changed));
  }
});

test('historical consumers see their exact prior metadata only for the declared delta', () => {
  const bytes = file => readFileSync(new URL(`../../${file}`, import.meta.url));
  const registry = 'registry/contracts.json';
  const workflow = '.github/workflows/ci.yml';
  const live = bytes(registry);
  const allowed = new Set();
  includeCheckoutContextPaths(allowed, live, bytes);
  assert(surfaces.every(file => allowed.has(file)));
  const prior = JSON.parse(checkoutContextHistoricalFile(registry, live));
  const checkoutRegistry = beforeIdentityMinimumSource(registry, live);
  const actual = JSON.parse(checkoutRegistry);
  assert.deepEqual(actual.contracts.slice(0, prior.contracts.length), prior.contracts);
  assert.equal(actual.planned.length + actual.contracts.length - prior.planned.length - prior.contracts.length, 7);
  assert.deepEqual(actual.planned.slice(0, prior.planned.length), prior.planned);
  assert(!checkoutContextHistoricalFile(workflow, bytes(workflow)).includes(prepare));
  // Each successor checks its own workflow before projecting to the older controls.
  const view = project => file => project(file, bytes(file), { local: true });
  const revisions = [
    [view(projectSaleOfferDelegationSource), 'CASH_PREPARATION_SCOPE_DRIFT:'],
    [view(beforeCashResults), 'SALE_OFFER_DELEGATION_SOURCE_DRIFT:'],
    [view(beforeAssignment), 'SALE_OFFER_DELEGATION_SOURCE_DRIFT:'],
    [view(beforePosCheck), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [view(beforeResumption), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [view(beforeManagement), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [view(beforeTaxProfile), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [view(beforeParties), 'TAX_PROFILE_SOURCE_DRIFT:'],
    [view(beforeResolved), 'TAX_PROFILE_SOURCE_DRIFT:PARTIES:'],
    [view(beforeDiscount), 'TAX_PROFILE_SOURCE_DRIFT:RESOLVED:'],
    [view(beforeCae), 'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'],
    [view(beforeDelivery), 'TAX_PROFILE_SOURCE_DRIFT:CAE:'],
    [view(beforeHomologation), 'TAX_PROFILE_SOURCE_DRIFT:DELIVERY:'],
    [view(beforeElectronic), 'TAX_PROFILE_SOURCE_DRIFT:HOMOLOGATION:'],
    [view(beforeAssignmentAuthority), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [view(beforeFollowUp), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [view(beforeIngress), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [bytes, 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:']
  ];
  const workflows = new Set();
  for (const [reader, expected] of revisions) {
    const original = reader(workflow);
    workflows.add(original.toString('latin1').replaceAll('\r\n', '\n'));
    const drift = Buffer.concat([original, Buffer.from(' ')]);
    assert.strictEqual(checkoutContextHistoricalFile(workflow, drift), drift);
    assert.throws(() => includeCheckoutContextPaths(new Set(), reader(registry), file =>
      file === workflow ? drift : reader(file)), error => error.message.split('\n', 1)[0] === expected + workflow);
  }
  assert.equal(workflows.size, revisions.length);
  actual.contracts[0].purpose += ' unreviewed change';
  const changed = Buffer.from(JSON.stringify(actual, null, 2) + '\n');
  assert.strictEqual(checkoutContextHistoricalFile(registry, changed), changed);
  assert.throws(() => includeCheckoutContextPaths(new Set(), changed, bytes), /CHECKOUT_CONTEXT_PRIOR_REGISTRY/);
});
