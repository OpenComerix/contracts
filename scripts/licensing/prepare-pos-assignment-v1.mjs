import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
assert(process.argv.length === 3 && /^\.ci-artifacts\/pos-assignment-[a-z0-9-]+$/u.test(dir));
const read = path => JSON.parse(readFileSync(new URL('../../licensing/' + path, import.meta.url)));
const cases = read('fixtures/pos-assignment/v1/cases.json');
mkdirSync('.ci-artifacts', { recursive: true });
mkdirSync(dir);
for (const [suite, suffix] of [['command', ''], ['result', '.result']]) {
  const { target, tests } = cases[suite];
  assert.equal(target, read('commands/v1/licensing.pos-assignment' + suffix + '.v1.schema.json').$id);
  assert(tests.some(t => t.valid === true) && tests.some(t => t.valid === false));
  writeFileSync(join(dir, suite + '.tests.json'), JSON.stringify({ target, tests }, null, 2) + '\n', { flag: 'wx' });
  console.log(suite, tests.length);
}
