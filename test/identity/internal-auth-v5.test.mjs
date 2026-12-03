import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

const apiV4 = 'identity/http/private/v4/identity-internal-auth-v4.yaml';
const apiV5 = 'identity/http/private/v5/identity-internal-auth-v5.yaml';
const policyV4 = 'identity/http/shared/v4/identity-workload-token-reuse-policy-v4.json';
const policyV5 = 'identity/http/shared/v5/identity-workload-token-reuse-policy-v5.json';
const schemaV5 = policyV5.replace('.json', '.schema.json');
const fixturesV5 = 'identity/fixtures/internal-auth/v5/policy-cases-v5.json';
const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const json = file => JSON.parse(read(file));

function nativeCases(bundle) {
  const policy = json(policyV5);
  assert.equal(bundle.info.version, '5.0.0');
  assert.deepEqual(bundle['x-workload-token-reuse-policy'], policy);
  const vectors = json(fixturesV5);
  assert.equal(vectors.format_version, 1);
  assert.equal(vectors.positive, policyV5);
  assert.equal(vectors.runtime_demonstrated, false);
  const tests = [{ description: 'H1A v5 workload reuse policy', valid: true, data: policy }];
  for (const { id, pointer, value } of vectors.negative_mutations) {
    assert.match(pointer, /^(?:\/[a-zA-Z0-9_-]+)+$/);
    const data = structuredClone(policy);
    const fields = pointer.slice(1).split('/');
    const field = fields.pop();
    const parent = fields.reduce((entry, key) => {
      assert(Object.hasOwn(entry, key), pointer);
      return entry[key];
    }, data);
    assert(Object.hasOwn(parent, field), pointer);
    assert.notDeepEqual(parent[field], value, id);
    parent[field] = value;
    tests.push({ description: id, valid: false, data });
  }
  assert.equal(new Set(tests.map(row => row.description)).size, tests.length);
  return { target: json(schemaV5).$id, tests };
}

if (process.argv[2] === '--native') {
  assert.equal(process.argv.length, 5, 'Expected --native, dereferenced bundle and output file');
  const [bundle, output] = process.argv.slice(3);
  const cases = nativeCases(JSON.parse(readFileSync(bundle, 'utf8')));
  writeFileSync(output, JSON.stringify(cases) + '\n');
  console.log('Prepared ' + cases.tests.length + ' H1A v5 policy cases.');
} else {
  test('H1A v5 preserves the OAuth and JWKS transport and links its own policy', () => {
    const expected = parse(read(apiV4));
    const current = parse(read(apiV5));
    assert.equal(current.info.version, '5.0.0');
    assert.match(current.info.description, /cuatro combinaciones/);
    assert.match(current.info.description, /demas operaciones conservan emision por solicitud/);
    assert.match(current.info.description, /autentica a Gateway dentro de ese sobre/);
    assert.equal(current.components.headers.NoStore.description,
      expected.components.headers.NoStore.description.replace(
        'solo se permite para los perfiles de la politica H1A v4 referenciada.',
        'se limita a los usos permitidos por la politica H1A v5 referenciada.',
      ));
    expected.info = { ...expected.info, version: '5.0.0', description: current.info.description };
    expected.components.headers.NoStore.description = current.components.headers.NoStore.description;
    expected['x-workload-token-reuse-policy'] = {
      $ref: '../../shared/v5/identity-workload-token-reuse-policy-v5.json',
    };
    assert.deepEqual(current, expected);
  });

  test('H1A v5 retains every v4 profile and guard', () => {
    const previous = json(policyV4);
    const { online_sale_workload_reuse: reuse, ...current } = json(policyV5);
    assert.deepEqual(current, {
      ...previous, policy_version: 5, contract: apiV5, supersedes: apiV4,
    });
    assert.equal(reuse.scope, 'technical_authentication_only_for_online_sale');
    assert.equal(reuse.gateway_issuance_exception, 'only_the_listed_profile_and_operation_bindings');
    assert.equal(current.sale_preparation.gateway_issuance, 'fresh_per_request');
  });

  test('exactly four dedicated bindings qualify for the online sale exception', () => {
    const sale = json('identity/http/shared/v1/identity-sales-authority-policy-v1.json');
    const finance = json('identity/http/shared/v1/identity-finance-authority-policy-v1.json');
    const profile = id => {
      const { client_id, caller, audience } =
        [...sale.profiles, ...finance.profiles].find(row => row.client_id === id);
      return { client_id, caller, audience };
    };
    const step = parse(read('sales/http/private/v1/sales-finance-step-authority-v1.yaml'));
    const result = parse(read('finance/http/private/v1/finance-internal-v1.yaml'));
    const authorizationPath = '/internal/sales/process-step-authorizations';
    const resultPath = '/internal/finance/sale-cash-results/{operation_id}';
    assert.deepEqual(json(policyV5).online_sale_workload_reuse.profiles, [
      {
        client_id: 'gateway-bff.sales-entry',
        caller: 'gateway-bff',
        audience: 'identity-tenancy.sales-entry',
        credential_use: 'entry_envelope_origin',
        operation_id: 'createSalesEntryAuthorization',
        method: 'POST',
        path: '/api/v1/internal/identity/sales-entry-authorizations',
        intention_operation_id: 'finalizeOnlineSale',
      },
      {
        ...profile('gateway-bff.sales'),
        credential_use: 'http_workload',
        operation_id: 'finalizeOnlineSaleWithEntryAuthority',
        method: 'POST',
        path: '/api/v1/sales/finalizations/with-entry-authority',
        intention_operation_id: 'finalizeOnlineSale',
      },
      {
        ...profile('finance.sales-process-authority'),
        credential_use: 'http_workload',
        operation_id: step.paths[authorizationPath].post.operationId,
        method: 'POST',
        path: '/api/v1' + authorizationPath,
        step: 'finance.record-sale-cash.v1',
      },
      {
        ...profile('sales-pos.finance-results'),
        credential_use: 'http_workload',
        operation_id: result.paths[resultPath].get.operationId,
        method: 'GET',
        path: '/api/v1' + resultPath,
      },
    ]);
  });

  test('the schema references the unchanged v4 guard schemas and closes the v5 exception', () => {
    const policy = json(policyV5);
    const schema = json(schemaV5);
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(schema.required, Object.keys(policy));
    const { policy_version, contract, supersedes, online_sale_workload_reuse, ...inherited } =
      schema.properties;
    assert.deepEqual(policy_version, { const: 5 });
    assert.deepEqual(contract, { const: apiV5 });
    assert.deepEqual(supersedes, { const: apiV4 });
    for (const key of Object.keys(inherited)) {
      assert.deepEqual(inherited[key], {
        $ref: '../v4/identity-workload-token-reuse-policy-v4.schema.json#/properties/' + key,
      });
    }
    assert.deepEqual(Object.keys(inherited).sort(),
      Object.keys(json(policyV4)).filter((key) => !['policy_version', 'contract', 'supersedes'].includes(key)).sort());
    assert.deepEqual(online_sale_workload_reuse.const, policy.online_sale_workload_reuse);
  });

  test('the native batch includes one positive and closed-scope negative cases', () => {
    const cases = nativeCases({
      info: { version: '5.0.0' },
      'x-workload-token-reuse-policy': json(policyV5),
    });
    assert.equal(cases.target, json(schemaV5).$id);
    assert.equal(cases.tests.length, 21);
    assert.equal(cases.tests.filter(row => row.valid).length, 1);
  });
}
