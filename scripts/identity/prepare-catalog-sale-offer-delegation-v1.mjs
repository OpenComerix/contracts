import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const output = process.argv[2];
assert(process.argv.length === 3 && /^\.ci-artifacts\/catalog-sale-offer-delegation-[a-z0-9-]+$/u.test(output),
  'Expected a fresh .ci-artifacts/catalog-sale-offer-delegation-* directory');
const read = file => JSON.parse(readFileSync(new URL('../../' + file, import.meta.url)));
const schema = read('identity/http/shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json');
const { schemaTests } = read('identity/fixtures/catalog-sale-offer-delegation/v1/cases.json');
assert.deepEqual(Object.keys(schemaTests), Object.keys(schema.$defs));
mkdirSync('.ci-artifacts', { recursive: true });
mkdirSync(output);
for (const [name, tests] of Object.entries(schemaTests)) {
  assert(tests.some(test => test.valid === true) && tests.some(test => test.valid === false), name);
  const suite = { target: schema.$id + '#/$defs/' + name, tests };
  writeFileSync(join(output, name + '.tests.json'), JSON.stringify(suite, null, 2) + '\n', { flag: 'wx' });
}
console.log(JSON.stringify({ suites: Object.keys(schemaTests).length, runtime_demonstrated: false }));

