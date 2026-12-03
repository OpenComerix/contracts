import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
const nativeDirectory = '.ci-artifacts/sales-v2-identity-minimum-ci';
export const prepareCommand = 'node scripts/sales/identity-minimum-source-v1.mjs prepare ' + nativeDirectory;
export const nativeCommand = 'sh scripts/sales/validate-identity-minimum-v1.sh ' + nativeDirectory;
export const salesSurface = 'sales/http/private/v5/pos-sale-finalization-entry-v5.yaml';
export const entrySurface = 'identity/http/private/v4/identity-sales-entry-authority-v4.yaml';
export const oauthSurface = 'identity/http/private/v5/identity-internal-auth-v5.yaml';
export const entrySchema = 'identity/http/shared/v4/identity-sales-entry-authority-v4.schema.json';
const oauthSchema = 'identity/http/shared/v5/identity-workload-token-reuse-policy-v5.schema.json';

export const planned = [
  ['sales.finalization-entry.http.v5', salesSurface, '5.0.0', ['finalizeOnlineSaleWithEntryAuthority']],
  ['identity.sales-entry-authority.http.v4', entrySurface, '4.0.0', ['createSalesEntryAuthorization']],
  ['identity.sales-entry-authority.types.v4', entrySchema, 'v4', []],
  ['identity.sales-entry-authority.fixtures.v1', 'identity/fixtures/sales-entry-authority/v1/cases.json', 'v1', []],
  ['identity.internal-auth.v5', oauthSurface, '5.0.0', ['issueInternalServiceToken', 'getInternalIdentityJwks']],
  ['identity.workload-token-reuse.policy.v5', oauthSchema.replace('.schema.json', '.json'), 'v5', []],
  ['identity.workload-token-reuse.schema.v5', oauthSchema, 'v5', []],
  ['identity.internal-auth.fixtures.v5', 'identity/fixtures/internal-auth/v5/policy-cases-v5.json', 'v5', []],
].map(([id, path, version, operations]) => {
  const domain = path.split('/')[0];
  return { id, domain, owner: domain === 'sales' ? 'sales-pos' : 'identity-tenancy', path, version, operations,
    materializeIn: 'F1-VENTA-IDENTITY-MINIMO', status: 'planned',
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

async function prepare(output, offline) {
  const { entryAuthorityCases } = await import('../identity/sales-entry-authority-v1.mjs');
  assert.match(output, /^\.ci-artifacts\/sales-v2-identity-minimum-[a-zA-Z0-9-]+$/);
  mkdirSync(resolve(root, output), { recursive: true });
  for (const surface of [salesSurface, entrySurface, oauthSurface]) {
    const { version, totals } = JSON.parse(redocly(['lint', surface, '--format', 'json'], offline));
    assert.equal(version, '2.53.3');
    assert.deepEqual([totals.errors, totals.warnings], [0, 0], surface);
  }
  const bundle = output + '/identity-internal-auth-v5.bundle.json';
  redocly(['bundle', oauthSurface, '--dereferenced', '--ext', 'json', '--output', bundle], offline);
  run(process.execPath, ['test/identity/internal-auth-v5.test.mjs', '--native', bundle, output + '/policy.tests.json']);
  const schema = JSON.parse(readFileSync(resolve(root, entrySchema), 'utf8'));
  const groups = Map.groupBy(entryAuthorityCases(), entry => entry.schema);
  const vectors = [];
  const save = (file, data) => writeFileSync(resolve(root, output, file), JSON.stringify(data) + '\n');
  for (const [name, cases] of groups) {
    assert(Object.hasOwn(schema.$defs, name), name);
    assert(cases.some(entry => entry.valid) && cases.some(entry => !entry.valid), name);
    const target = name + '.schema.json';
    save(target, { $schema: schema.$schema, $ref: schema.$id + '#/$defs/' + name });
    for (const { data, label, valid } of cases) {
      const fixture = name + '-' + label + '.json';
      save(fixture, data);
      vectors.push([valid ? 'accept' : 'reject', target, fixture].join('\t'));
    }
  }
  writeFileSync(resolve(root, output, 'cases.tsv'), vectors.join('\n') + '\n');
  console.log(JSON.stringify({ openapi: 3, entryCases: vectors.length, policy: 'H1A v5' }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, output, option] = process.argv.slice(2);
  assert(mode === 'prepare' && output && (option === undefined || option === '--offline') && process.argv.length <= 5);
  await prepare(output, option === '--offline');
}
