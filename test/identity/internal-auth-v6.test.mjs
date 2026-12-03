import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'yaml';

const apiV5 = 'identity/http/private/v5/identity-internal-auth-v5.yaml';
const apiV6 = 'identity/http/private/v6/identity-internal-auth-v6.yaml';
const policyV5 = 'identity/http/shared/v5/identity-workload-token-reuse-policy-v5.json';
const policyV6 = 'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json';
const schemaV6 = policyV6.replace('.json', '.schema.json');
const fixturesV6 = 'identity/fixtures/internal-auth/v6/policy-cases-v6.json';
const root = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const json = (path) => JSON.parse(read(path));

const salesOperations = [
  {
    api: 'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    path: '/internal/identity/sales-entry-authorizations',
    operationId: 'createSalesEntryAuthorization',
  },
  {
    api: 'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    path: '/internal/identity/sales-continuation-authorities',
    operationId: 'checkSalesContinuationAuthority',
  },
];

function nativeCases(bundle) {
  const policy = json(policyV6);
  assert.equal(bundle.info.version, '6.0.0');
  assert.deepEqual(bundle['x-workload-token-reuse-policy'], policy);
  const vectors = json(fixturesV6);
  assert.equal(vectors.format_version, 1);
  assert.equal(vectors.positive, policyV6);
  assert.equal(vectors.runtime_demonstrated, false);

  const tests = [{ description: 'H1A v6 workload reuse policy', valid: true, data: policy }];
  for (const { id, pointer, value } of vectors.negative_mutations) {
    assert.match(pointer, /^(?:\/[a-zA-Z0-9_-]+)+$/);
    const data = structuredClone(policy);
    const fields = pointer.slice(1).split('/');
    const field = fields.pop();
    const target = fields.reduce((entry, name) => {
      assert(Object.hasOwn(entry, name), pointer);
      return entry[name];
    }, data);
    assert(Object.hasOwn(target, field), pointer);
    assert.notDeepEqual(target[field], value, id);
    target[field] = value;
    tests.push({ description: id, valid: false, data });
  }
  assert.equal(new Set(tests.map(({ description }) => description)).size, tests.length);
  return { target: json(schemaV6).$id, tests };
}

if (process.argv[2] === '--native') {
  assert.equal(process.argv.length, 5, 'Expected --native, dereferenced bundle and output file');
  const [bundle, output] = process.argv.slice(3);
  const cases = nativeCases(JSON.parse(readFileSync(bundle, 'utf8')));
  writeFileSync(output, JSON.stringify(cases) + '\n');
  console.log('Prepared ' + cases.tests.length + ' H1A v6 policy cases.');
} else {
  test('H1A v6 preserves OAuth and JWKS and links the scoped v6 policy', () => {
    const expected = parse(read(apiV5));
    const current = parse(read(apiV6));
    assert.equal(current.info.version, '6.0.0');
    assert.match(current.info.description, /las seis combinaciones adicionales/);
    assert.match(current.info.description, /demas operaciones conservan emision por solicitud/);
    assert.match(current.info.description, /sales-pos\.sales-authority con audiencia identity-tenancy\.sales-authority/);
    assert.match(current.info.description, /segunda evaluacion temporal para la aceptacion/);
    assert.match(current.info.description, /evaluacion independiente y vigente de sales\.read antes de revelar el numero/);
    assert.equal(current.components.headers.NoStore.description,
      expected.components.headers.NoStore.description.replace('H1A v5', 'H1A v6'));
    expected.info = { ...expected.info, version: '6.0.0', description: current.info.description };
    expected.components.headers.NoStore.description = current.components.headers.NoStore.description;
    expected['x-workload-token-reuse-policy'] = {
      $ref: '../../shared/v6/identity-workload-token-reuse-policy-v6.json',
    };
    assert.deepEqual(current, expected);
  });

  test('H1A v6 preserves all v5 guards, legacy operations and four previous bindings', () => {
    const previous = json(policyV5);
    const current = json(policyV6);
    const { profiles, ...scope } = current.online_sale_workload_reuse;
    assert.equal(profiles.length, 6);
    assert.deepEqual({
      ...current,
      online_sale_workload_reuse: { ...scope, profiles: profiles.slice(0, 4) },
    }, {
      ...previous,
      policy_version: 6,
      contract: apiV6,
      supersedes: apiV5,
    });
  });

  test('only the exact versioned Sales entry and continuation qualify for the two new bindings', () => {
    const legacyProfile = json(policyV5).profiles.find(({ client_id }) => client_id === 'sales-pos.sales-authority');
    assert.deepEqual(legacyProfile, {
      client_id: 'sales-pos.sales-authority',
      caller: 'sales-pos',
      audience: 'identity-tenancy.sales-authority',
    });
    const expected = salesOperations.map(({ api, path, operationId }) => {
      const operation = parse(read(api)).paths[path].post;
      assert.equal(operation.operationId, operationId);
      assert.equal(operation['x-caller'], legacyProfile.caller);
      assert.equal(operation['x-audience'], legacyProfile.audience);
      return {
        ...legacyProfile,
        credential_use: 'http_workload',
        operation_id: operationId,
        method: 'POST',
        path: '/api/v1' + path,
        intention_operation_id: 'finalizeOnlineSale',
        required_intention_field: 'expected_branch_time_zone_version',
      };
    });
    assert.deepEqual(json(policyV6).online_sale_workload_reuse.profiles.slice(4), expected);
  });

  test('the v6 policy schema keeps all v5 guard subschemas and closes the six bindings', () => {
    const policy = json(policyV6);
    const schema = json(schemaV6);
    assert.equal(schema.additionalProperties, false);
    assert.deepEqual(schema.required, Object.keys(policy));
    const { policy_version, contract, supersedes, online_sale_workload_reuse, ...guards } = schema.properties;
    assert.deepEqual(policy_version, { const: 6 });
    assert.deepEqual(contract, { const: apiV6 });
    assert.deepEqual(supersedes, { const: apiV5 });
    for (const key of Object.keys(guards)) {
      assert.deepEqual(guards[key], {
        $ref: '../v5/identity-workload-token-reuse-policy-v5.schema.json#/properties/' + key,
      });
    }
    assert.deepEqual(
      Object.keys(guards).sort(),
      Object.keys(json(policyV5))
        .filter((key) => !['policy_version', 'contract', 'supersedes', 'online_sale_workload_reuse'].includes(key))
        .sort(),
    );
    assert.deepEqual(online_sale_workload_reuse.const, policy.online_sale_workload_reuse);
  });

  test('the native batch includes the positive and exact-scope refusals', () => {
    const cases = nativeCases({
      info: { version: '6.0.0' },
      'x-workload-token-reuse-policy': json(policyV6),
    });
    assert.equal(cases.target, json(schemaV6).$id);
    assert.equal(cases.tests.length, 19);
    assert.equal(cases.tests.filter(({ valid }) => valid).length, 1);
  });
}
