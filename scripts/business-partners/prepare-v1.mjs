import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {files,noticeSchema,problem,read,resolve,surfaces} from './parties-v1.mjs';

const out = process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/parties-[a-z0-9-]+$/.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);

function prepare(suite,definitions,cases) {
  const target = 'https://contracts.opencomerix.example/tests/parties/'+suite;
  // Dispatch by a single required tag instead of testing every schema for each case.
  const tests = [], properties = {};
  for(const [kind,vectors] of Object.entries(cases)) {
    assert(definitions[kind] && vectors.some(v=>v.valid) && vectors.some(v=>!v.valid),kind);
    properties[kind] = {$ref:'#/$defs/'+kind};
    for(const {description,valid,data} of vectors)
      tests.push({description:kind+' '+description,valid,data:{[kind]:data}});
  }
  const save = (suffix,value) => writeFileSync(out+'/'+suite+suffix,JSON.stringify(value)+'\n',{flag:'wx'});
  save('.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,$defs:definitions,
    type:'object',additionalProperties:false,minProperties:1,maxProperties:1,properties});
  save('.tests.json',{target,tests});
  console.log(suite==='errors'?'Problem Details':suite,tests.length);
}

const {Notice,...samples} = read(files.fixtures);
const definitions = read(files.types).$defs;
// Exercise both directions of a hypothetical additive change. No extension is activated.
const reader = structuredClone(definitions.Receipt);
for(const branch of reader.oneOf)branch.properties.label = {type:'string',maxLength:32};
const original = samples.Receipt[0].data;
const minor = {...original,label:'compatible'};
const compatibility = [
  ...samples.Receipt.map(v=>({...v,data:{...v.data,label:'compatible'}})),
  {description:'previous producer',valid:true,data:original},
  {description:'unsupported critical action',valid:false,data:{...minor,action:'replace'}},
  {description:'unknown field',valid:false,data:{...minor,extra:true}},
  {description:'invalid optional type',valid:false,data:{...minor,label:0}},
];
for(const key of reader.oneOf[1].required) {
  const data = {...minor};
  delete data[key];
  compatibility.push({description:'missing '+key,valid:false,data});
}
samples.Receipt.push({description:'closed producer',valid:false,data:minor});
prepare('parties',{...definitions,ReceiptReader:reader},{...samples,ReceiptReader:compatibility});
prepare('authority',read(files.authorityTypes).$defs,read(files.proofs));
const {$schema,$id,...notice} = noticeSchema();
prepare('notice',{Notice:notice},{Notice});

const {$schema:dialect,$id:uri,...Problem} = read(problem);
const errors = {Problem}, vectors = {}, seen = new Set();
const catalog = new Map(read(files.errors).errors.map(e=>[e.code,e]));
for(const file of surfaces.slice(0,3)) {
  for(const response of Object.values(read(file).components.responses)) {
    const {schema,example} = response.content['application/problem+json'];
    const [base,restriction] = schema.allOf;
    assert.equal(resolve(file,base.$ref),problem);
    const key = JSON.stringify(restriction);
    if(seen.has(key))continue;
    seen.add(key);
    const name = 'Problem'+seen.size;
    errors[name] = {allOf:[{$ref:'#/$defs/Problem'},restriction]};
    vectors[name] = [];
    for(const {properties} of restriction.oneOf??[restriction]) {
      const row = catalog.get(properties.code.const);
      assert(!row.deprecated && row.statuses.includes(example.status));
      const data = {...example,code:row.code,title:row.description,type:'urn:opencomerix:problem:'+row.code,
        retryable:row.retryable_by_default};
      vectors[name].push({description:row.code,valid:true,data},
        {description:'retry inversion',valid:false,data:{...data,retryable:!data.retryable}},
        {description:'free title',valid:false,data:{...data,title:'arbitrary'}},
        {description:'detail disclosure',valid:false,data:{...data,detail:'arbitrary'}});
    }
  }
}
prepare('errors',errors,vectors);
