import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
assert(process.argv.length === 3 && /^\.ci-artifacts\/cash-and-results-[a-z0-9-]+$/u.test(dir));
const read = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url)));
mkdirSync('.ci-artifacts', { recursive: true });
mkdirSync(dir);
for (const [suite, schema, cases] of [
  ['cash', 'identity/http/shared/v1/identity-cash-workloads-v1.schema.json', 'identity/fixtures/cash-workloads/v1/cases.json'],
  ...['inventory', 'finance'].map(owner => [owner,
    owner + '/commands/v1/' + owner + '.signed-sale-result.v1.schema.json',
    owner + '/fixtures/signed-sale-result/v1/cases.json']),
]) {
  const { target, tests } = read(cases);
  assert.equal(target, read(schema).$id);
  assert(tests.some(t => t.valid === true) && tests.some(t => t.valid === false));
  writeFileSync(join(dir, suite + '.tests.json'), JSON.stringify({ target, tests }, null, 2) + '\n', { flag: 'wx' });
}
console.log(JSON.stringify({ suites: 3, runtime_demonstrated: false }));
