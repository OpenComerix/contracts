import {resumptionScope} from '../../tools/architecture/cash-resumption-history.mjs';
import {beforeTaxConsumers} from '../../tools/architecture/tax-profile-consumers.mjs';
import { beforePosConsumers, posConsumerPaths } from '../../tools/architecture/pos-consumers.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import { jcs } from '../../scripts/catalog/security-v1-common.mjs';
import {
  authorityApi, authorityOperations, authorityTypes, fixtures, mappingPaths, operation, planned, policy, privateApi, publicApi, route, types, validation,
} from '../../scripts/finance/cash-preparation-source-v1.mjs';
import { cases, resolveSchema } from '../../scripts/finance/schema-v1.mjs';
import { admissionCommand, sourceCommit } from '../../scripts/finance/cash-preparation-admission-v1.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { includePreparationWindowPaths } from '../../scripts/sales/preparation-window-history-v1.mjs';
import { withRepositoryValidationScope } from '../../tools/architecture/validation-history.mjs';
import { includeCashPreparationPaths, projectCashPreparationDocument, projectCashPreparationFile, projectSaleOfferDelegationSource } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { operationPointers, resolveSelection } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const json = file => JSON.parse(projectSaleOfferDelegationSource(file, read(file), { local: true }));
const prior = createGitReader()(fileURLToPath(root), 'c1667645665724def377ca94ff91b6325687899d');
const registryPath = 'registry/contracts.json';
const families = ['finance', 'identity'];

test('historical metadata accepts exact Git bytes and limits line-ending tolerance to local input', () => {
  for (const file of [registryPath, ...families.map(domain => domain + '/index.json')]) {
    const bytes = read(file);
    const previous = projectCashPreparationFile(file, bytes);
    assert(previous.equals(prior(file)), file);
    assert.deepEqual(projectCashPreparationDocument(file, JSON.parse(bytes)), JSON.parse(previous));
    const windows = Buffer.from(bytes.toString('utf8').replaceAll('\n', '\r\n'));
    assert.strictEqual(projectCashPreparationFile(file, windows), windows, file);
    const local = projectCashPreparationFile(file, windows, { local: true });
    if (process.platform === 'win32') assert(local.equals(previous), file);
    else assert.strictEqual(local, windows, file);
    const drift = Buffer.concat([bytes, Buffer.from(' ')]);
    assert.strictEqual(projectCashPreparationFile(file, drift, { local: true }), drift, file);
  }
  const allowed = new Set();
  const registry = read(registryPath);
  assert(includeCashPreparationPaths(allowed, registry, read, { local: true }).equals(prior(registryPath)));
  for (const row of planned) assert(allowed.has(row.path), row.path);
  // Preparation alone still grants no consumer export. The POS successor must verify all of them.
  const historical = new Set();
  const earlier = file => beforePosConsumers(file, read(file), { local: true });
  assert(includeCashPreparationPaths(historical, earlier(registryPath), earlier, { local: true }).equals(prior(registryPath)));
  const finance = 'registry/consumers/finance.json';
  assert(!historical.has(finance));
  const extra=new Set();
  resumptionScope(extra,registry,read,{local:true});
  assert.deepEqual(allowed, new Set([...historical, ...posConsumerPaths,...extra]));
  assert.throws(() => includeCashPreparationPaths(new Set(), registry,
    file => file === finance ? earlier(file) : read(file), { local: true }),
    /TAX_CONSUMER_DRIFT:registry\/consumers\/finance\.json/);
  const pos = file => beforeTaxConsumers(file, read(file), { local: true });
  assert.throws(() => includeCashPreparationPaths(new Set(), pos(registryPath),
    file => file === finance ? earlier(file) : pos(file), { local: true }),
    /POS_CONSUMER_DRIFT:registry\/consumers\/finance\.json/);
  const drift = Buffer.concat([registry, Buffer.from(' ')]);
  const rejected = new Set();
  assert.strictEqual(includeCashPreparationPaths(rejected, drift, read), drift);
  assert.equal(rejected.size, 0);
});

test('the verified registry alone grants the eight historical contract paths', t => {
  const registry = read(registryPath);
  const roots = JSON.parse(registry).contracts.filter(row => row.commit === sourceCommit).map(row => row.path);
  assert.equal(roots.length, 8);
  const foreign = 'finance/fixtures/unrelated.json';
  planned.push({ path: foreign });
  t.after(() => planned.pop());
  const allowed = new Set();
  includeCashPreparationPaths(allowed, registry, file => {
    assert.notEqual(file, foreign);
    return read(file);
  }, { local: true });
  for (const file of roots) assert(allowed.has(file), file);
  assert(!allowed.has(foreign));
  assert(allowed.has('scripts/finance/cash-preparation-admission-v1.mjs'));
  assert.throws(() => includeCashPreparationPaths(new Set(), registry,
    file => file === roots[0] ? Buffer.alloc(0) : read(file), { local: true }), /CASH_PREPARATION_SCOPE_MISSING/);
});

test('ID-04 and its repository gate accept checkout line endings and reject changed metadata', () => {
  const file = 'identity/README.md';
  const lf = Buffer.from(read(file).toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
  const crlf = Buffer.from(lf.toString('latin1').replaceAll('\n', '\r\n'), 'latin1');
  assert.strictEqual(projectCashPreparationFile(file, crlf), crlf);
  const inspect = [
    (input, options) => includePreparationWindowPaths(new Set(), input(registryPath), input, options),
    (input, options) => withRepositoryValidationScope([], input, options),
  ];
  for (const check of inspect) {
    for (const bytes of [lf, ...(process.platform === 'win32' ? [crlf] : [])]) {
      check(path => path === file ? bytes : read(path), { local: true });
    }
    assert.throws(() => check(path => path === file ? crlf : read(path), { local: false }), /(?:CASH_PREPARATION_SCOPE_DRIFT|SALE_OFFER_DELEGATION_SOURCE_DRIFT)/);
    const changed = Buffer.concat([crlf, Buffer.from(' ')]);
    assert.throws(() => check(path => path === file ? changed : read(path), { local: true }), /(?:CASH_PREPARATION_SCOPE_DRIFT|SALE_OFFER_DELEGATION_SOURCE_DRIFT):identity\/README.md/);
  }
});

test('registers the complete source with exact prior descriptors and consumer locks', () => {
  const registry = json(registryPath);
  const base = JSON.parse(prior(registryPath));
  const ids = new Set(planned.map(row => row.id));
  const waiting = registry.planned.filter(row => ids.has(row.id));
  const active = registry.contracts.filter(row => ids.has(row.id));
  if (waiting.length) {
    assert.deepEqual(waiting, planned);
    assert.deepEqual(active, []);
  } else {
    assert.equal(active.length, planned.length);
    for (const row of planned) {
      const current = active.find(item => item.id === row.id);
      assert.equal(current?.status, 'active');
      for (const key of ['owner', 'domain', 'path', 'version', 'operations']) assert.deepEqual(current[key], row[key]);
    }
  }
  assert.deepEqual({ ...registry,
    planned: registry.planned.filter(row => !ids.has(row.id)),
    contracts: registry.contracts.filter(row => !ids.has(row.id)),
  }, base);
  for (const domain of families) assert.deepEqual(json(domain + '/index.json'), domainIndex(registry, domain));
  for (const row of planned) {
    const doc = json(row.path);
    assert.deepEqual([...operationPointers(doc).keys()], row.operations);
    const uriMappings = (mappingPaths[row.path] ?? []).map(path => ({ path, uri: json(path).$id }));
    const descriptor = active.find(item => item.id === row.id) ?? { ...row, uriMappings };
    resolveSelection(read, descriptor, { version: row.version, operations: [], pointers: [''] }, registry);
  }
  for (const file of [
    'registry/consumers/index.json', ...base.requiredConsumers.map(owner => 'registry/consumers/' + owner + '.json'),
    'finance/http/public/v1/finance-browser-reads-v1.yaml',
    'finance/http/private/v1/finance-open-shift-v1.yaml',
    'finance/http/shared/v1/finance-types-v1.schema.json',
    'identity/http/private/v1/identity-finance-operational-authority-v1.yaml',
    'identity/http/shared/v1/identity-operational-context-policy-v1.json',
  ]) {
    const bytes = read(file);
    const historical = file.startsWith('registry/consumers/')
      ? beforePosConsumers(file, bytes, { local: true })
      : Buffer.from(bytes.toString('utf8').replaceAll('\r\n', '\n'));
    assert(historical.equals(prior(file)), file);
  }
});

const casebook = json(fixtures);
const digest = request => createHash('sha256').update(jcs(request)).digest('hex');

test('binds authority to the exact cash register and the new read operation', () => {
  const { request, decision, delegation, delegation_request, authorization_request } = casebook;
  assert.equal(request.path, '/api/v1' + route.replace('{cash_register_id}', casebook.open.cash_register_id));
  assert.equal(digest(request), decision.request_hash);
  assert.equal(digest(request), delegation.request_hash);
  assert.deepEqual(request, delegation_request.request);
  assert.deepEqual(request, authorization_request.request);
  assert.equal(delegation_request.client_signal, authorization_request.client_signal);
  assert.equal(delegation.delegation_jwt, authorization_request.delegation_jwt);
  assert.notEqual(digest({ ...request, path: request.path.replace('90ab/', '90ad/') }), decision.request_hash);
  assert.notEqual(digest(casebook.prior_operation), decision.request_hash);
  assert.deepEqual(decision.scope, {
    organization_id: casebook.open.organization_id, branch_ids: [casebook.open.branch_id], pos_ids: [casebook.open.pos_id],
  });
  const current = json(policy);
  const old = json('identity/http/shared/v1/identity-operational-context-policy-v1.json');
  assert.deepEqual(current.limits, old.limits);
  for (const [key, profile] of Object.entries(current.identity.profiles)) assert.deepEqual(profile, old.profiles[key]);
  assert.equal(current.identity.delegated_token.maximum_seconds, 60);
  assert.equal(current.identity.delegated_token.audience, 'finance.user-api');
  assert.equal(current.permission, 'finance.cash.read');
  assert.match(current.read, /from the verified Identity decision as the transaction-local row-level security \(RLS\) context/);
  assert.match(current.read, /exactly one data query with RLS enforced under that context/);
});

test('delivers the stored balance only within the authority budget including the credential wait', () => {
  const { delivery_timing: timing, decision, delegation, open } = casebook;
  const { decision_ms, authority_call_ms } = json(policy).limits;
  const start = Date.parse(timing.before_credential_wait_at);
  const checked = Date.parse(decision.checked_at) - start;
  const cutoff = Date.parse(open.cash_shift.expected.as_of) - start;
  assert(Date.parse(delegation.issued_at) <= start);
  assert(timing.authority_sent_after_ms > 0 && timing.authority_sent_after_ms <= checked);
  assert(checked <= timing.authority_received_after_ms);
  assert(timing.authority_received_after_ms - timing.authority_sent_after_ms < authority_call_ms);
  assert(timing.authority_received_after_ms <= timing.sql_read_after_ms);
  assert(cutoff <= timing.sql_read_after_ms, 'the balance must already exist at the database cut');

  const deadline = Math.min(decision.valid_for_ms, decision_ms, timing.enclosing_deadline_after_ms,
    Date.parse(delegation.expires_at) - start, Date.parse(timing.workload_expires_at) - start);
  assert(timing.sql_read_after_ms < deadline);
  assert(timing.releases.some(row => row.deliver));
  assert(timing.releases.some(row => !row.deliver && row.release_after_ms === deadline));
  assert(timing.releases.some(row => !row.deliver && row.release_after_ms > deadline &&
    row.release_after_ms < timing.authority_sent_after_ms + decision.valid_for_ms),
  'starting the timer after the credential wait would release an expired result');
  for (const { release_after_ms, deliver } of timing.releases) {
    assert(timing.sql_read_after_ms <= release_after_ms);
    assert.equal(release_after_ms < deadline, deliver);
  }
});

test('exposes an authenticated read at Gateway and a fixed private handoff', () => {
  for (const file of [publicApi, privateApi]) {
    const doc = json(file);
    assert.deepEqual(Object.keys(doc.paths), [route]);
    const get = doc.paths[route].get;
    assert.equal(get.operationId, operation);
    assert.equal(get['x-permission'], 'finance.cash.read');
    assert.equal(get['x-canonicalization'], 'finance-request-v1');
    assert.deepEqual(get.parameters.map(parameter => parameter.in), ['path', 'header']);
    assert(!get.requestBody);
    assert.equal(get.responses[200].headers['Cache-Control'].schema.const, 'no-store');
    assert.equal(get.responses[200].headers.ETag, undefined);
    assert.match(get.responses[200].content['application/json'].schema.$ref, /#\/\$defs\/HttpPreparation$/);
    if (file === publicApi) {
      assert.deepEqual(doc.security, [{ session: [] }]);
      assert.equal(get.parameters[1].name, 'Origin');
      assert.equal(get.parameters[1].required, false);
      assert(!get.security);
    } else {
      assert.deepEqual(get.security, [{ workload: [], delegation: [] }]);
      assert.equal(get['x-caller'], 'gateway-bff');
      assert.equal(get['x-audience'], 'finance.user-api');
      assert.equal(get.parameters[1].name, 'X-OC-Client-Signal');
      assert.equal(get.parameters[1].required, true);
    }
  }
  const identity = json(authorityApi);
  const ports = Object.values(identity.paths).map(path => path.post);
  assert.deepEqual(ports.map(port => port.operationId), authorityOperations);
  assert.deepEqual(ports.map(port => port.security), [[{ workload: [], originSession: [] }], [{ workload: [] }]]);
  assert.deepEqual(ports.map(port => port['x-audience']), ['identity-tenancy.gateway', 'identity-tenancy.finance-authority']);
  assert.deepEqual(ports.map(port => port['x-caller']), ['gateway-bff', 'finance']);
});

test('requires a complete view and puts all shape fixtures in the native validation pack', () => {
  const rows = json(validation).cases;
  assert.deepEqual(cases().filter(row => row.id.startsWith('cash-preparation-')), rows);
  const shapeKeys = Object.keys(casebook).filter(key => key !== 'delivery_timing');
  assert.deepEqual(new Set(rows.map(row => row.pointer)), new Set(shapeKeys.map(key => '/' + key)));
  for (const row of rows) assert(resolveSchema(row.schema, row.fragment));
  const response = resolveSchema(types, '/$defs/Preparation');
  assert.deepEqual(response.required, ['organization_id', 'branch_id', 'pos_id', 'cash_register_id', 'cash_shift']);
  const [open, absent] = response.properties.cash_shift.oneOf;
  assert.deepEqual(absent, { type: 'null' });
  assert.deepEqual(open.properties.expected.required, ['amount', 'as_of']);
  assert.equal(open.properties.status.const, 'open');
  assert(!open.properties.responsible_account_ref);
  const producerDate = open.properties.operating_date;
  const reader = resolveSchema(types, '/$defs/HttpPreparation');
  const readerDate = reader.properties.cash_shift.oneOf[0].properties.operating_date;
  assert.deepEqual(readerDate.required, producerDate.required);
  assert.deepEqual(readerDate.properties, producerDate.properties);
  assert.equal(producerDate.additionalProperties, false);
  assert.notEqual(readerDate.additionalProperties, false);
  assert.equal(resolveSchema(authorityTypes, '/$defs/Authorization').properties.valid_for_ms.maximum, 2000);
});

function checkWorkflow(workflow, openApiRunner, schemaRunner) {
  const { validate_finance_contracts: producer, validate_finance_schema: native } = workflow.jobs;
  for (const job of [producer, native]) {
    assert.equal(job.if, "needs.validation_scope.outputs.mode == 'full'");
    assert.equal(job['continue-on-error'], undefined);
  }
  assert(native.needs.includes('validate_finance_contracts'));
  const requireCommand = (job, command) => {
    const steps = job.steps.filter(step => step.run?.includes(command));
    assert.equal(steps.length, 1, command);
    assert.equal(steps[0].if, undefined);
    assert.equal(steps[0]['continue-on-error'], undefined);
  };
  const checkout = producer.steps.find(step => step.uses?.startsWith('actions/checkout@'));
  assert.equal(checkout?.with?.['fetch-depth'], 0);
  assert.equal(checkout?.if, undefined);
  const admission = producer.steps.filter(step => step.run?.split('\n').includes(admissionCommand));
  assert.equal(admission.length, 1);
  requireCommand(producer, admissionCommand);
  requireCommand(producer, 'node --test --test-reporter=tap test/finance/*.test.mjs');
  requireCommand(producer, 'node scripts/finance/run-gate-v1.mjs openapi');
  requireCommand(producer, 'node scripts/finance/schema-v1.mjs .ci-artifacts/finance-v1-ci');
  requireCommand(native, 'tar -xzf "$RUNNER_TEMP/validate_finance_contracts/artifacts.tgz"');
  requireCommand(native, 'sh scripts/finance/validate-v1.sh .ci-artifacts/finance-v1-ci');
  for (const file of [publicApi, privateApi, authorityApi]) assert(openApiRunner.includes("'" + file + "'"), file);
  for (const file of [validation, authorityTypes]) assert(schemaRunner.includes("'" + file + "'"), file);
}

test('existing full Finance jobs cover source, Redocly and Sourcemeta', () => {
  const workflow = read('.github/workflows/ci.yml').toString();
  const openApiRunner = read('scripts/finance/run-gate-v1.mjs').toString();
  const schemaRunner = read('scripts/finance/schema-v1.mjs').toString();
  checkWorkflow(parse(workflow), openApiRunner, schemaRunner);
  for (const line of [
    'test/finance/*.test.mjs', 'node scripts/finance/run-gate-v1.mjs openapi',
    'node scripts/finance/schema-v1.mjs .ci-artifacts/finance-v1-ci',
    'sh scripts/finance/validate-v1.sh .ci-artifacts/finance-v1-ci',
    admissionCommand,
  ]) assert.throws(() => checkWorkflow(parse(workflow.replace(line, 'true')), openApiRunner, schemaRunner));
  assert.throws(() => checkWorkflow(parse(workflow.replace(admissionCommand,
    admissionCommand.replace(' --revision "$GITHUB_SHA"', ''))), openApiRunner, schemaRunner));
  for (const file of [publicApi, privateApi, authorityApi]) {
    assert.throws(() => checkWorkflow(parse(workflow), openApiRunner.replace(file, 'missing'), schemaRunner));
  }
  assert.throws(() => checkWorkflow(parse(workflow), openApiRunner, schemaRunner.replace(validation, 'missing')));
});
