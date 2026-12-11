import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { catalogAuthorityCases } from '../identity/catalog-authority-v2.mjs';
import { authorityApi, authorityTypes, examplePath, examples, json, privateApi, publicApi,
  request, response, vectors } from './sale-offer-source-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const [directory] = process.argv.slice(2);
assert(process.argv.length === 3 && /^\.ci-artifacts\/catalog-sale-offer-[a-z0-9-]+$/.test(directory));
const output = resolve(root, directory);
mkdirSync(output, { recursive: true });
const windows = process.platform === 'win32';
const prefix = windows ? [resolve(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')] : [];
for (const surface of [publicApi, privateApi, authorityApi]) {
  const result = spawnSync(windows ? process.execPath : 'npx',
    [...prefix, '--yes', '@redocly/cli@2.53.3', 'lint', surface, '--format', 'json'],
    { cwd: root, encoding: 'utf8', windowsHide: true });
  if (result.error) throw result.error;
  const { version, totals, problems } = JSON.parse(result.stdout);
  console.log(JSON.stringify({ surface, version, totals, rules: problems.map(p => p.ruleId) }));
  assert.equal(result.status, 0, surface);
  assert.equal(version, '2.53.3');
  assert.deepEqual([totals.errors, totals.warnings, totals.ignored], [0, 0, 0]);
  assert.deepEqual(problems, []);
}

const sets = new Map();
function add(name, target, description, data, valid) {
  assert(/^[A-Za-z0-9-]+$/.test(name) && description && typeof valid === 'boolean' && data !== undefined);
  if (!sets.has(name)) sets.set(name, { target, tests: [] });
  const group = sets.get(name);
  assert.equal(group.target, target);
  assert(!group.tests.some(row => row.description === description));
  group.tests.push({ description, data, valid });
}

const canonical = json(request).$id;
const requests = json(vectors).vectors;
for (const { label, value } of requests) add('request', canonical, label, value, true);
const base = requests[0].value;
for (const [label, delta] of Object.entries({
  missing: { query: {} }, extra: { query: { q: 'Cafe', organization_id: 'other' } },
  mixed: { query: { q: 'Cafe', barcode: '001' } }, empty: { query: { barcode: '' } },
  long: { query: { q: 'a'.repeat(161) } }, wrongProfile: { canonicalization_version: 'catalog-request-v1' },
  wrongOperation: { operation_id: 'listCatalogProducts' }, wrongPath: { path: '/api/v1/catalog/products' },
  method: { method: 'POST' }, body: { body: {} }, key: { idempotency_key: 'key' }, tenant: { tenant: 'other' },
})) add('request', canonical, label, { ...base, ...delta }, false);

const offer = json(response).$id;
for (const name of examples) add('response', offer, name, json(examplePath(name)), name !== 'invalid-offer');
add('response', offer, 'impossible calendar date',
  { ...json(examplePath('empty')), observed_at: '2026-02-30T10:00:00Z' }, false);
const authority = json(authorityTypes);
for (const { schema, data, label, valid } of catalogAuthorityCases()) {
  assert(Object.hasOwn(authority.$defs, schema));
  add(schema, authority.$id + '#/$defs/' + schema, label, data, valid);
}
assert.deepEqual([...sets.keys()].sort(), ['request', 'response', ...Object.keys(authority.$defs)].sort());
for (const [name, suite] of sets) {
  assert(suite.tests.some(row => row.valid) && suite.tests.some(row => !row.valid), name);
  writeFileSync(resolve(output, name + '.tests.json'), JSON.stringify(suite) + '\n');
}
const cases = [...sets.values()].flatMap(suite => suite.tests);
console.log(JSON.stringify({ suites: sets.size, positive: cases.filter(c => c.valid).length,
  negative: cases.filter(c => !c.valid).length }));
