import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {corpus} from './resolved-vectors-v1.mjs';
const out = process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/sales-v2-resolved-[a-z0-9-]+$/.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
const {definitions,tests} = corpus();
for (const [name,definition] of Object.entries(definitions)) {
  const target = 'https://contracts.opencomerix.example/tests/resolved-sale/'+name;
  const schema = {$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,...definition};
  const cases = tests.filter(t=>Object.hasOwn(t.data,name)).map(t=>({...t,data:t.data[name]}));
  for(const [file,value] of [['schema',schema],['tests',{target,tests:cases}]])
    writeFileSync(out+'/'+name+'.'+file+'.json',JSON.stringify(value)+'\n',{flag:'wx'});
}
console.log(JSON.stringify({suites:Object.keys(definitions).length,positive:tests.filter(t=>t.valid).length,
  negative:tests.filter(t=>!t.valid).length,runtime_demonstrated:false}));
