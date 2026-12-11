import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { projectCashPreparationDocument } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { operationPointers, parseSource, resolveSelection } from '../../tools/architecture/graph.mjs';
import { authorityFixtures, canonicalRequest, json, operation, path, planned, policy,
  privateApi, profile, publicApi, read, request, vectors } from '../../scripts/catalog/sale-offer-source-v1.mjs';

const base = createGitReader()(fileURLToPath(new URL('../../', import.meta.url)),
  'c736cb13a33eca81c923e9284aed912697024cde');

test('sale offer roots form one complete delivery alongside unchanged earlier entries', () => {
  const file = 'registry/contracts.json';
  const registry = json(file), prior = JSON.parse(base(file));
  const ids = new Set(planned.map(row => row.id));
  const waiting = registry.planned.filter(row => ids.has(row.id));
  const active = registry.contracts.filter(row => ids.has(row.id));
  assert.equal(ids.size, planned.length);
  if (waiting.length) {
    assert.deepEqual(waiting, planned);
    assert.deepEqual(active, []);
    // Exercise admission's local resolver before the source commit exists.
    // Once admitted, verifyJointDelivery uses each published descriptor's own mappings.
    const uriMappings = [
      'catalog/http/shared/v1/catalog-common-v1.schema.json',
      'catalog/http/shared/v1/catalog-entities-v1.schema.json',
      'catalog/http/shared/v1/catalog-prices-v1.schema.json',
      'identity/http/private/v1/identity-catalog-authority-v1.schema.json',
      'common/http/shared/v3/problem-details-v3.schema.json',
    ].map(path => ({ path, uri: json(path).$id }));
    for (const row of waiting) {
      resolveSelection(file => Buffer.from(read(file)), { ...row, uriMappings },
        { version: row.version, operations: [], pointers: [''] }, registry);
    }
  } else {
    assert.equal(active.length, planned.length);
    for (const item of planned) {
      const row = active.find(x => x.id === item.id);
      assert.equal(row.status, 'active');
      for (const key of ['path', 'owner', 'domain', 'version', 'operations']) assert.deepEqual(row[key], item[key]);
    }
  }
  for (const key of ['contracts', 'planned']) {
    const historical = projectCashPreparationDocument(file, registry);
    assert.deepEqual(historical[key].filter(row => !ids.has(row.id)), prior[key]);
  }
  for (const row of planned) {
    const doc = parseSource(Buffer.from(read(row.path)), row.path);
    assert.deepEqual([...operationPointers(doc).keys()], row.operations);
    if (doc.openapi) assert.equal(doc.info.version, row.version);
  }
  for (const domain of ['identity', 'catalog']) assert.deepEqual(json(domain + '/index.json'), domainIndex(registry, domain));
});

test('request and vectors are v2 artifacts carrying the v1 canonicalization profile', () => {
  for (const [kind, file] of [['request', request], ['vectors', vectors]]) {
    const row = planned.find(item => item.id === 'catalog.sale-offer.' + kind + '.v2');
    assert.equal(row.version, 'v2');
    assert.equal(row.path, file);
    assert.match(file, /\/v2\/(?:catalog-)?sale-offer-request-v2(?:\.schema)?\.json$/);
  }
  const schema = json(request);
  assert.equal(schema.$id, 'https://contracts.opencomerix.example/' + request);
  assert.equal(schema.title, 'catalog-sale-offer-request-v2');
  assert.equal(profile, 'catalog-sale-offer-request-v1');
  assert.equal(schema.properties.canonicalization_version.const, profile);
});

test('exact decoded selector is bound to the delegated request before any search folding', () => {
  const cases = json(vectors).vectors;
  assert.deepEqual(cases.map(x => x.label), ['text', 'nfc', 'barcode', 'gtin']);
  for (const { pairs, value, request_hash } of cases) assert.deepEqual(canonicalRequest(pairs), { value, request_hash });
  const authority = json(authorityFixtures);
  assert.deepEqual(authority.canonical, cases[0].value);
  assert.equal(authority.examples.DelegationRequest.request_hash, cases[0].request_hash);
  const digest = (key, value) => canonicalRequest([[key, value]]).request_hash;
  assert.equal(digest('q', 'Caf\u00e9'), digest('q', 'Cafe\u0301'));
  assert.notEqual(digest('q', 'Cafe'), digest('q', 'Caf\u00e9'));
  assert.notEqual(digest('q', '036000291452'), digest('barcode', '036000291452'));
  assert.notEqual(digest('barcode', '00036000291452'), digest('barcode', '036000291452'));
  for (const input of [[], [['q','a'],['q','a']], [['barcode','a'],['q','a']], [['q',' ']],
    [['q','x'.repeat(161)]], [['barcode','']], [['barcode','036000291453']], [['barcode','OC:lower']], [['barcode','1'.repeat(65)]], [['q','\ud800']],
    ...['tenant','permission','status','cursor','limit','__proto__'].map(key => [[key, 'value']])]) {
    assert.throws(() => canonicalRequest(input));
  }
});

test('both transports require the same pair and retain all previous security budgets', () => {
  const old = json('catalog/http/shared/v1/catalog-security-policy-v1.json'), next = json(policy);
  const permissions = ['catalog.read', 'pricing.read'];
  assert.deepEqual(next.operations, [{ operation_id: operation, method: 'GET', path, permissions,
    success_status: 200, query: ['q','barcode'], exactly_one_selector: true }]);
  assert.equal(next.canonicalization_version, profile);
  for (const key of ['public_security','private_security','ports','budgets']) assert.deepEqual(next[key], old[key]);
  assert.deepEqual(next.authority, { ...old.authority, require_all_at_delegation: true,
    require_all_at_check: true, check_before_response: true, refuse_partial_or_extra_grants: true });
  assert.equal(next.public_limit.maximum_per_second, 5);
  assert.equal(next.public_limit.shared, true);
  assert.equal(next.cache_control, 'no-store');
  assert.equal(next.read.finalization_recaptures, true);
  assert.equal(next.runtime_demonstrated, false);
  for (const file of [publicApi, privateApi]) {
    const api = parse(read(file));
    const [[route, { get }]] = Object.entries(api.paths);
    assert.equal(new URL(api.servers[0].url).pathname + route, path);
    assert.deepEqual(get['x-permissions'], permissions);
    assert.equal(get['x-internal'], file === privateApi);
    assert.equal(get['x-canonicalization-version'], profile);
    assert.equal(get['x-canonical-request'], '../../shared/v2/' + request.split('/').at(-1));
    assert.deepEqual(get.parameters.filter(x => x.in === 'query').map(x => x.name), ['q','barcode']);
    assert.deepEqual(get.security, file === privateApi ? [{ delegatedBearer: [] }] : [{ sessionCookie: [] }]);
    assert.deepEqual(get.parameters.filter(x => x.in === 'header').map(x => [x.name, x.required, x.schema.$ref]),
      file === privateApi ? [['X-OC-Client-Signal', true, '../../shared/v1/catalog-common-v1.schema.json#/$defs/ClientSignal']] : []);
    assert.equal(get.responses[200].content['application/json'].schema.$ref, '../../shared/v2/catalog-sale-offer-v2.schema.json');
    for (const response of Object.values(get.responses)) {
      const control = response.headers['Cache-Control'];
      assert.equal(control.required, true);
      assert.equal(control.schema.$ref, '../../shared/v1/catalog-common-v1.schema.json#/$defs/CacheControl');
    }
  }
});

const prepare = 'node scripts/catalog/prepare-sale-offer-v1.mjs .ci-artifacts/catalog-sale-offer-ci';
const native = 'sh scripts/catalog/validate-sale-offer-v1.sh .ci-artifacts/catalog-sale-offer-ci';
function coverage(workflow) {
  const { validate_catalog_contracts: producer, validate_catalog_schema: consumer } = workflow.jobs;
  for (const job of [producer, consumer]) {
    assert.equal(job.if, "needs.validation_scope.outputs.mode == 'full'");
    assert.equal(job['continue-on-error'], undefined);
  }
  assert(consumer.needs.includes('validate_catalog_contracts'));
  function required(job, predicate) {
    const matches = job.steps.filter(predicate);
    assert.equal(matches.length, 1);
    assert.equal(matches[0]['continue-on-error'], undefined);
    return matches[0];
  }
  const command = (job, line) => {
    const step = required(job, s => s.run?.split('\n').includes(line));
    assert.equal(step.if, undefined);
    return step;
  };
  command(producer, 'node --test test/catalog/*.test.mjs');
  command(producer, prepare);
  assert.match(command(consumer, native).run, /ghcr\.io\/sourcemeta\/jsonschema:v16\.10\.0/);
  required(producer, s => s.run?.includes('.ci-artifacts/catalog-sale-offer-ci/ ') && s.run.includes('artifacts.tgz'));
  for (const [job, action] of [[producer, 'upload'], [consumer, 'download']]) {
    required(job, s => s.uses?.startsWith('actions/' + action + '-artifact@') && s.with.name === 'validate_catalog_contracts');
  }
  required(consumer, s => s.run?.includes('tar -xzf "$RUNNER_TEMP/validate_catalog_contracts/artifacts.tgz"'));
  const identity = Object.values(workflow.jobs).filter(job =>
    job.steps?.some(s => s.run?.includes('test/identity/*.test.mjs')));
  assert.equal(identity.length, 1);
  assert.equal(identity[0].if, "needs.validation_scope.outputs.mode == 'full'");
  assert.equal(identity[0]['continue-on-error'], undefined);
  assert.equal(required(identity[0], s => s.run?.includes('test/identity/*.test.mjs')).if, undefined);
}

test('full CI runs semantic and native checks with the prepared input', () => {
  const yaml = read('.github/workflows/ci.yml');
  coverage(parse(yaml));
  for (const token of [prepare, native, '.ci-artifacts/catalog-sale-offer-ci/ ', 'test/catalog/*.test.mjs',
    'test/identity/*.test.mjs', 'tar -xzf "$RUNNER_TEMP/validate_catalog_contracts/artifacts.tgz"']) {
    assert.throws(() => coverage(parse(yaml.replace(token, 'true'))), token);
  }
});
