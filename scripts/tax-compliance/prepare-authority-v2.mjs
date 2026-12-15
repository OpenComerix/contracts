import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {read} from './profile-v1.mjs';

const out = process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/tax-profile-[a-z0-9-]+$/.test(out));
const schema = read('identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json');
const vectors = read('identity/fixtures/tax-profile/v2/cases.json');
assert.deepEqual(Object.keys(vectors),Object.keys(schema.$defs));
const oneOf = [], tests = [];
for(const [kind,entries] of Object.entries(vectors)){
  assert(entries.some(v=>v.valid) && entries.some(v=>!v.valid),kind);
  oneOf.push({type:'object',additionalProperties:false,required:['kind','body'],
    properties:{kind:{const:kind},body:{$ref:'#/$defs/'+kind}}});
  for(const {description,valid,data} of entries)
    tests.push({description:kind+' '+description,valid,data:{kind,body:data}});
}
const target = 'https://contracts.opencomerix.example/tests/tax-profile/authority-v2';
mkdirSync(out,{recursive:true});
const save = (name,body)=>writeFileSync(out+'/authority-v2.'+name+'.json',JSON.stringify(body)+'\n',{flag:'wx'});
save('schema',{$schema:schema.$schema,$id:target,$defs:schema.$defs,oneOf});
save('tests',{target,tests});
console.log('authority v2',tests.length);
