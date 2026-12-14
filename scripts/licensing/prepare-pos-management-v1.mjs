import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';

const out=process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/pos-management-[a-z0-9-]+$/.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
const read=p=>JSON.parse(readFileSync(p));
const cases=read('licensing/fixtures/pos-management/v1/cases.json');
const covered=new Set();
for(const [owner,file] of [
  ['identity','identity/http/shared/v1/identity-pos-management-v1.schema.json'],
  ['licensing','licensing/http/shared/v1/licensing-pos-management-v1.schema.json'],
]){
  const {$schema,$defs}=read(file);
  const target='https://contracts.opencomerix.example/tests/pos-management/'+owner;
  const tests=[],oneOf=[];
  for(const name of Object.keys($defs)){
    assert(!covered.has(name));
    covered.add(name);
    const vectors=cases[name];
    assert(vectors.some(v=>v.valid)&&vectors.some(v=>!v.valid));
    oneOf.push({type:'object',additionalProperties:false,required:['kind','body'],
      properties:{kind:{const:name},body:{$ref:'#/$defs/'+name}}});
    for(const {description,valid,data} of vectors)
      tests.push({description:name+' '+description,valid,data:{kind:name,body:data}});
  }
  const save=(suffix,v)=>writeFileSync(out+'/'+owner+suffix,JSON.stringify(v)+'\n',{flag:'wx'});
  save('.schema.json',{$schema,$id:target,$defs,oneOf});
  save('.tests.json',{target,tests});
  console.log(owner,tests.length);
}
assert.deepEqual(new Set(Object.keys(cases)),covered);
