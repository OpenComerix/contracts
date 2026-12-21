import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,posix} from 'node:path';
import {Parser} from '@asyncapi/parser';
import {compile} from 'json-schema-to-typescript';
import {hash} from '../catalog/security-v1-common.mjs';
import {resolver} from './cae-vectors-v1.mjs';
import {corpus} from './homologation-vectors-v1.mjs';
import {validateHttp} from './homologation-http-v1.mjs';
import {declaration,files,read,schemas} from './homologation-source-v1.mjs';

const out=process.argv[2];
const generate=process.argv[3]==='--generate' && process.argv.length===4;
assert((generate||process.argv.length===3) && /^\.ci-artifacts\/sales-v2-homologation-[a-z0-9-]+$/u.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
const save=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
const expand=resolver(),suites=corpus(expand);
const draft='https://json-schema.org/draft/2020-12/schema';
let positive=0,negative=0;
for(const [name,{schema,tests}] of Object.entries(suites)){
  const target='https://contracts.opencomerix.example/tests/homologation/'+name;
  save(name+'.schema.json',JSON.stringify({$schema:draft,$id:target,...schema}));
  save(name+'.tests.json',JSON.stringify({target,tests}));
  const good=tests.filter(t=>t.valid).length;
  assert(good>0 && good<tests.length,name);
  positive+=good;
  negative+=tests.length-good;
}
console.log(JSON.stringify({suites:Object.keys(suites).length,positive,negative,runtime_demonstrated:false}));

for(const [file,wire] of [[files.s_async,[files.s_event]],[files.c_async,[files.c_command,files.c_authorized,files.c_rejected]]]){
  const flow=read(file),messages=flow.components.messages;
  assert.deepEqual(Object.keys(messages),wire.map(p=>read(p).title));
  for(const source of wire){
    const {payload}=messages[read(source).title];
    assert.equal(payload.schema.$ref,posix.relative(posix.dirname(file),source));
    assert.equal(payload.schemaFormat,'application/schema+json;version=draft-2020-12');
    payload.schema={$schema:draft,...expand(source)};
  }
  const {document,diagnostics}=await new Parser().parse(flow,{source:file});
  console.log(file,JSON.stringify(diagnostics.map(({code,severity})=>({code,severity}))));
  assert(document&&diagnostics.every(d=>d.severity>1),'HOMOLOGATION_ASYNCAPI');
}

const require=createRequire(import.meta.url);
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
const fingerprints={},checks=[];
const wires=new Map(Object.entries(suites).map(([suite,{file,definition,tests}])=>[file+'#'+definition,{suite,tests}]));
for(const [index,file] of schemas.entries()){
  const doc=read(file);
  // Validate every definition, including standalone observations, not just the
  // HTTP or asynchronous entry points exercised by the assignment checks.
  const names=doc.$defs?Object.keys(doc.$defs):[];
  if(!names.length||doc.oneOf||doc.allOf)names.push('');
  for(const key of names){
    const source=file+'#'+key,wire=wires.get(source);
    const name=file===files.s_event?'SalesSaleCompletedV5':'Root'+index+(key||'Message').replace(/(?:^|_)([a-z])/gu,(_,letter)=>letter.toUpperCase());
    const schema=expand(file,key?'/$defs/'+key:'');
    const text=await compile({...schema,title:name},name,{format:false,bannerComment:'',
      $refOptions:{resolve:{http:false,file:false}}});
    save(name+'.d.ts',text);
    fingerprints[source]=hash(Buffer.from(text));
    if(file===files.s_event&&generate){
      mkdirSync(posix.dirname(declaration),{recursive:true});
      writeFileSync(declaration,text);
    }
    if(file===files.s_event)assert.equal(text,readFileSync(declaration,'utf8'),'HOMOLOGATION_EVENT_TYPES');
    checks.push('import type {'+name+'} from "./'+name+'.js";');
    if(!wire)continue;
    checks.push('export const valid'+name+': '+name+' = '+JSON.stringify(wire.tests[0].data)+';');
    checks.push('// @ts-expect-error invalid null wire value','export const invalid'+name+': '+name+' = null;');
    if(file===files.s_event){
      for(const [label,edit] of Object.entries({legacy:x=>x.event_type='sales.sale.completed.v4',
        missing:x=>delete x.payload.fiscal_context.issuer,numeric:x=>x.payload.totals.commercial_total=1})){
        const value=structuredClone(wire.tests[0].data);edit(value);
        checks.push('// @ts-expect-error '+label,'export const '+label+': '+name+' = '+JSON.stringify(value)+';');
      }
    }
  }
}
save('checks.ts',checks.join('\n')+'\n');
save('fingerprints.json',JSON.stringify(fingerprints,null,2)+'\n');
execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
  '--pretty','false','checks.ts'],{cwd:out,windowsHide:true,stdio:'inherit'});
if(generate)writeFileSync('tools/architecture/homologation-types.json',JSON.stringify(fingerprints,null,2)+'\n');
assert.deepEqual(fingerprints,read('tools/architecture/homologation-types.json'),'HOMOLOGATION_TYPE_DRIFT');
console.log('Strict TypeScript declarations',Object.keys(fingerprints).length,'roots',schemas.length);
validateHttp(out);
