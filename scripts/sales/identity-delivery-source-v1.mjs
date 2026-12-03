import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
const nativeDirectory = '.ci-artifacts/sales-v2-identity-delivery-ci';
export const prepareCommand = 'node scripts/sales/identity-delivery-source-v1.mjs prepare ' + nativeDirectory;
export const nativeCommand = 'sh scripts/sales/validate-identity-delivery-v1.sh ' + nativeDirectory;

export const publicSale = 'sales/http/public/v5/pos-sale-finalization-v5.yaml';
export const privateSale = 'sales/http/private/v6/pos-sale-finalization-entry-v6.yaml';
export const salesFrames = 'sales/http/shared/v5/sales-finalization-stream-v5.schema.json';
export const continuation = 'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml';
export const identityFrames = 'identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json';
export const oauth = 'identity/http/private/v6/identity-internal-auth-v6.yaml';
export const reuse = 'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.schema.json';

export const planned = [
  ['sales.finalization-stream.http-public.v5', publicSale, '5.0.0', ['finalizeOnlineSale']],
  ['sales.finalization-stream.http-private.v6', privateSale, '6.0.0', ['finalizeOnlineSaleWithEntryAuthority']],
  ['sales.finalization-stream.types.v5', salesFrames, 'v5', []],
  ['sales.finalization-stream.fixtures.v1', 'sales/fixtures/finalization-stream/v1/cases.json', 'v1', []],
  ['identity.sales-continuation-authority.http.v5', continuation, '5.0.0', ['checkSalesContinuationAuthority']],
  ['identity.sales-continuation-authority.types.v5', identityFrames, 'v5', []],
  ['identity.sales-continuation-authority.fixtures.v1', 'identity/fixtures/sales-continuation/v1/cases.json', 'v1', []],
  ['identity.internal-auth.v6', oauth, '6.0.0', ['issueInternalServiceToken', 'getInternalIdentityJwks']],
  ['identity.workload-token-reuse.policy.v6', reuse.replace('.schema.json', '.json'), 'v6', []],
  ['identity.workload-token-reuse.schema.v6', reuse, 'v6', []],
  ['identity.internal-auth.fixtures.v6', 'identity/fixtures/internal-auth/v6/policy-cases-v6.json', 'v6', []],
].map(([id, path, version, operations]) => {
  const domain = path.split('/')[0];
  return { id, domain, owner: domain === 'sales' ? 'sales-pos' : 'identity-tenancy', path, version, operations,
    materializeIn: 'F1-VENTA-IDENTITY-ENTREGA', status: 'planned',
    constraint: 'Joint delivery source candidate. Admission and full CI precede consumption.' };
});

function run(executable, args) {
  const result = spawnSync(executable, args, { cwd: root, windowsHide: true, encoding: 'utf8',
    env: { ...process.env, REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' } });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr + result.stdout);
  return result.stdout;
}

function redocly(args, offline) {
  const local = process.env.CONTRACTS_REDOCLY_CLI;
  if (local) return run(process.execPath, [resolve(local), ...args]);
  const windows = process.platform === 'win32';
  const npm = windows ? [join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')] : [];
  return run(windows ? process.execPath : 'npx', [
    ...npm, ...(offline ? ['--offline'] : []), '--yes', '@redocly/cli@2.53.3', ...args,
  ]);
}

function frameVectors(owner, schemaFile, cases, save) {
  const { $schema, $id, $defs } = JSON.parse(readFileSync(resolve(root, schemaFile), 'utf8'));
  const vectors = [];
  for (const [name, casesForSchema] of Map.groupBy(cases, row => row.schema)) {
    assert(Object.hasOwn($defs, name) && /^[A-Za-z][A-Za-z0-9]+$/.test(name), name);
    const target = owner + '-' + name + '.schema.json';
    save(target, { $schema, $ref: $id + '#/$defs/' + name });
    for (const { data, label, valid } of casesForSchema) {
      assert(/^[a-z0-9-]+$/.test(label) && typeof valid === 'boolean');
      const fixture = owner + '-' + name + '-' + label + '.json';
      save(fixture, data);
      vectors.push([valid ? 'accept' : 'reject', target, fixture].join('\t'));
    }
  }
  assert(cases.some(row => row.valid) && cases.some(row => !row.valid));
  return vectors;
}

async function prepare(output, offline) {
  assert.match(output, /^\.ci-artifacts\/sales-v2-identity-delivery-[a-zA-Z0-9-]+$/);
  mkdirSync(resolve(root, output), { recursive: true });
  for (const surface of [publicSale, privateSale, continuation, oauth]) {
    const { version, totals } = JSON.parse(redocly(['lint', surface, '--format', 'json'], offline));
    assert.equal(version, '2.53.3');
    assert.deepEqual([totals.errors, totals.warnings], [0, 0], surface);
  }
  const bundle = output + '/identity-internal-auth-v6.bundle.json';
  redocly(['bundle', oauth, '--dereferenced', '--ext', 'json', '--output', bundle], offline);
  run(process.execPath, ['test/identity/internal-auth-v6.test.mjs', '--native', bundle, output + '/policy.tests.json']);

  const { continuationAuthorityCases } = await import('../identity/sales-continuation-authority-v1.mjs');
  const { finalizationStreamCases } = await import('./finalization-stream-v1.mjs');
  const names = new Set();
  const save = (file, data) => {
    assert(!names.has(file), 'DUPLICATE_FRAME_FIXTURE:' + file);
    names.add(file);
    writeFileSync(resolve(root, output, file), JSON.stringify(data) + '\n');
  };
  const identity = frameVectors('identity', identityFrames, continuationAuthorityCases(), save);
  const sales = frameVectors('sales', salesFrames, finalizationStreamCases(), save);
  for (const [owner, vectors] of Object.entries({ identity, sales })) {
    writeFileSync(resolve(root, output, owner + '-cases.tsv'), vectors.join('\n') + '\n');
  }
  console.log(JSON.stringify({ openapi: 4, identityCases: identity.length, salesCases: sales.length, policy: 'H1A v6' }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, output, option] = process.argv.slice(2);
  assert(mode === 'prepare' && output && (option === undefined || option === '--offline') && process.argv.length <= 5);
  await prepare(output, option === '--offline');
}
