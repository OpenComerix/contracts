import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {read,resolveSchema} from '../finance/schema-v1.mjs';

const output = process.argv[2];
assert(process.argv.length === 3 && /^\.ci-artifacts\/cash-resumption-[a-z0-9-]+$/u.test(output));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(output);
const cases = read('licensing/fixtures/cash-resumption/v1/cases.json');
const authority = 'identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json';
const api = read('licensing/http/private/v2/licensing-pos-check-v2.yaml');
const schemas = {
  body: resolveSchema('finance/http/shared/v1/finance-cash-resumption-v1.schema.json'),
  request: resolveSchema(authority,'/$defs/CanonicalRequest'),
  decision: resolveSchema(authority,'/$defs/Authorization'),
  command: api.components.schemas.ResumptionRequest,
  proof: read('identity/http/shared/v2/identity-pos-check-v2.schema.json').$defs.proof,
  confirmation: resolveSchema(authority,'/$defs/ConfirmationRequest'),
};
assert.deepEqual(Object.keys(cases),Object.keys(schemas));
for (const [name,schema] of Object.entries(schemas)) {
  const target = 'https://contracts.opencomerix.example/test/resumption/' + name;
  const tests = cases[name];
  assert(tests.some(t=>t.valid) && tests.some(t=>!t.valid));
  const save = (suffix, value) => writeFileSync(output+'/'+name+suffix,JSON.stringify(value)+'\n',{flag:'wx'});
  save('.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,...schema});
  save('.tests.json',{target,tests});
  console.log(name,tests.length);
}
