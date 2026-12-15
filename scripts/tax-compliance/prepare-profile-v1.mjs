import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {files,read,noticeSchema,problem,validateProblem} from './profile-v1.mjs';

const out = process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/tax-profile-[a-z0-9-]+$/.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);

function prepare(suite,definitions,cases) {
  const target = 'https://contracts.opencomerix.example/tests/tax-profile/'+suite;
  const tests = [], oneOf = [];
  for(const [kind,vectors] of Object.entries(cases)) {
    assert(definitions[kind] && vectors.some(v=>v.valid) && vectors.some(v=>!v.valid),kind);
    oneOf.push({type:'object',additionalProperties:false,required:['kind','body'],
      properties:{kind:{const:kind},body:{$ref:'#/$defs/'+kind}}});
    for(const {description,valid,data} of vectors)
      tests.push({description:kind+' '+description,valid,data:{kind,body:data}});
  }
  const save = (suffix,value) => writeFileSync(out+'/'+suite+suffix,JSON.stringify(value)+'\n',{flag:'wx'});
  save('.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,$defs:definitions,oneOf});
  save('.tests.json',{target,tests});
  console.log(suite==='errors'?'Problem Details':suite,tests.length);
}

const {Notice,...profile} = read(files.fixtures);
const definitionsTax = read(files.types).$defs;
// CAF-09. Model a reader that knows exactly one hypothetical minor extension.
// Reuse the full producer schema, including required fields, formats and allOf.
const receipt = definitionsTax.Receipt;
const reader = structuredClone(receipt);
assert(!Object.hasOwn(receipt.properties,'label'));
reader.properties.label = {type:'string',maxLength:32};
const minor = {...profile.Receipt[0].data,label:'optional'};
const compatible = [
  ...profile.Receipt.map(v=>({...v,data:{...v.data,label:'optional'}})),
  {description:'original',valid:true,data:profile.Receipt[0].data},
  {description:'unknown critical enum',valid:false,data:{...minor,change:'void'}},
  {description:'invalid timestamp',valid:false,data:{...minor,recorded_at:'invalid'}},
  {description:'invalid UUID',valid:false,data:{...minor,operation_id:'invalid'}},
  {description:'unknown extension',valid:false,data:{...minor,other:true}},
];
for(const key of receipt.required) {
  const data = {...minor};
  delete data[key];
  compatible.push({description:'missing '+key,valid:false,data});
}
profile.Receipt.push({description:'strict producer',valid:false,data:minor});
prepare('profile',{...definitionsTax,ReceiptReader:reader},{...profile,ReceiptReader:compatible});
prepare('authority',read(files.authorityTypes).$defs,read(files.proofs));
const {$id,$schema,...notice} = noticeSchema();
prepare('event',{Notice:notice},{Notice});

const {$id:uri,$schema:dialect,...Problem} = read(problem);
const catalog = new Map(read(files.errors).errors.map(row=>[row.code,row]));
const definitions = {Problem}, cases = {}, seen = new Map();
for(const file of [files.publicApi,files.privateApi,files.authority]) {
  for(const response of Object.values(read(file).components.responses)) {
    const media = response.content['application/problem+json'];
    const schema = validateProblem(file,media,catalog);
    const fingerprint = JSON.stringify(media);
    if(seen.has(fingerprint)) continue;
    const name = 'Status'+media.example.status+'_'+seen.size;
    seen.set(fingerprint,name);
    definitions[name] = schema;
    cases[name] = [
      {description:'example',valid:true,data:media.example},
      {description:'invalid',valid:false,data:media['x-invalid-example']},
      {description:'wrong retry',valid:false,data:{...media.example,retryable:!media.example.retryable}},
    ];
    if(media.example.code==='tax_validation_failed') {
      const field = media.example.errors[0];
      const change = patch=>({...media.example,errors:[{...field,...patch}]});
      const {errors,...missing} = media.example;
      for(const [description,valid,data] of [
        ['nested field',true,change({path:'/declaration/registrations/127/status/number'})],
        ['missing fields',false,missing],
        ['empty fields',false,{...missing,errors:[]}],
        ['index outside contract',false,change({path:'/declaration/activities/128/code'})],
        ['free text',false,change({message:'30000000007'})],
        ['value disclosure',false,change({value:'30000000007'})],
        ['unknown field code',false,change({code:'tax_unknown'})],
        ['free title',false,{...media.example,title:'30000000007'}],
        ['free detail',false,{...media.example,detail:'30000000007'}],
      ])cases[name].push({description,valid,data});
    }
  }
}
prepare('errors',definitions,cases);
