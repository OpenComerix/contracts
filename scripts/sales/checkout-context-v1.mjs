import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '../..');
export const read = file => JSON.parse(readFileSync(resolve(root, file), 'utf8'));
export const surfaces = [
  'sales/http/public/v4/pos-sale-finalization-v4.yaml',
  'sales/http/private/v4/pos-sale-finalization-internal-v4.yaml',
  'identity/http/private/v3/identity-sales-authority-v3.yaml',
  'identity/http/private/v3/identity-sales-temporal-authority-v3.yaml',
];
const fixturePath = 'sales/fixtures/checkout-context/v1/requests.json';

export function fixtures(operation) {
  const { field, versions, source } = read(fixturePath);
  const canonical = read(resolve(root, dirname(fixturePath), source));
  const wrap = request => {
    if (operation === 'finalizeOnlineSale') return request.body;
    const envelope = { request, client_signal: `v1.${'A'.repeat(43)}` };
    if (operation !== 'createSalesDelegation') envelope.delegation_jwt = 'synthetic-delegation';
    return envelope;
  };
  const withVersion = version => ({ ...canonical, body: { ...canonical.body, [field]: version } });
  return [
    ['legacy', 'accept', wrap(canonical)],
    ...versions.valid.map((version, index) => [`valid-${index}`, 'accept', wrap(withVersion(version))]),
    ...versions.invalid.map((version, index) => [`invalid-${index}`, 'reject', wrap(withVersion(version))]),
    ['unknown-field', 'reject', wrap({ ...canonical, body: { ...withVersion(1).body, other: true } })],
  ];
}

function redocly(args, offline) {
  const windows = process.platform === 'win32';
  const npm = windows ? [join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js')] : [];
  const result = spawnSync(windows ? process.execPath : 'npx', [
    ...npm, ...(offline ? ['--offline'] : []), '--yes', '@redocly/cli@2.53.3', ...args,
  ], {
    cwd: root, encoding: 'utf8', windowsHide: true,
    env: { ...process.env, REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.stdout.write(result.stdout);
  }
  assert.equal(result.status, 0, `Redocly ${args[0]}`);
  return result.stdout;
}

function prepare(output, offline) {
  assert.match(output, /^\.ci-artifacts\/sales-v2-checkout-context-[a-zA-Z0-9-]+$/u);
  const outputReports = redocly(['lint', ...surfaces, '--format', 'json'], offline);
  const reports = outputReports.trim().split(/(?<=\})\s*(?=\{\s*"totals")/u).map(line => JSON.parse(line));
  assert.equal(reports.length, surfaces.length);
  for (const lint of reports) {
    assert.equal(lint.version, '2.53.3');
    assert.deepEqual([lint.totals.errors, lint.totals.warnings], [0, 0], JSON.stringify(lint));
  }
  mkdirSync(resolve(root, output), { recursive: true });
  const save = (name, contents) => writeFileSync(resolve(root, output, name), contents);
  const cases = [];
  for (const [index, surface] of surfaces.entries()) {
    const bundle = `${output}/surface-${index}.json`;
    redocly(['bundle', surface, '--dereferenced', '--ext', 'json', '--output', bundle], offline);
    for (const { post } of Object.values(read(bundle).paths)) {
      const name = `${index}-${post.operationId}`;
      const schema = post.requestBody.content['application/json'].schema;
      save(`${name}.schema.json`, JSON.stringify({ $schema: 'https://json-schema.org/draft/2020-12/schema', ...schema }));
      for (const [id, expected, value] of fixtures(post.operationId)) {
        const file = `${name}-${id}.json`;
        save(file, JSON.stringify(value));
        cases.push([expected, `${name}.schema.json`, file].join('\t'));
      }
    }
  }
  save('cases.tsv', `${cases.join('\n')}\n`);
  console.log(JSON.stringify({ openapis: surfaces.length, cases: cases.length }));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode, output, option] = process.argv.slice(2);
  assert.equal(mode, 'prepare');
  assert(process.argv.length <= 5 && (option === undefined || option === '--offline'));
  prepare(output, option === '--offline');
}
