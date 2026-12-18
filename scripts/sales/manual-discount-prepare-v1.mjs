import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {corpus} from './manual-discount-vectors-v1.mjs';

const out=process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/sales-v2-manual-discount-[a-z0-9-]+$/.test(out));
const suites=corpus();
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
for(const [name,{schema,cases}] of Object.entries(suites)) {
  for (const [file,value] of [['schema',schema],['tests',cases]])
    writeFileSync(out+'/'+name+'.'+file+'.json',JSON.stringify(value)+'\n',{flag:'wx'});
}
const tests=Object.values(suites).flatMap(s=>s.cases.tests);
console.log(JSON.stringify({suites:Object.keys(suites).length,positive:tests.filter(t=>t.valid).length,
  negative:tests.filter(t=>!t.valid).length,runtime_demonstrated:false}));
