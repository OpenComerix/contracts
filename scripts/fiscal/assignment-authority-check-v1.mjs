import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join,posix} from 'node:path';
import {compile} from 'json-schema-to-typescript';
import {hash} from '../catalog/security-v1-common.mjs';
import {pointer} from '../sales/schema-v2.mjs';
import {api,schema,suites,types} from './assignment-authority-v1.mjs';

const require=createRequire(import.meta.url);
const read=path=>JSON.parse(readFileSync(path));
const out=process.argv[2],generate=out==='--generate-types';
assert(process.argv.length===3&&(generate||/^\.ci-artifacts\/sales-v2-assignment-authority-[a-z0-9-]+$/u.test(out)));
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
const data=suites(),fingerprints={},declarations=new Map(),checks=[];
for(const key of Object.keys(read(schema).$defs)){
  const {schema:expanded,tests}=data[key];
  const source=await compile({...expanded,title:key},key,{format:false,bannerComment:'',
    $refOptions:{resolve:{http:false,file:false}}});
  fingerprints[key]=hash(source);
  declarations.set(key+'.d.ts',source);
  checks.push('import type {'+key+'} from "./'+key+'.js";');
  for(const [i,test]of tests.filter(t=>t.valid).entries())
    checks.push('export const example'+key+i+': '+key+' = '+JSON.stringify(test.data)+';');
  checks.push('// @ts-expect-error a legacy message is not a checked message',
    'export const legacy'+key+': '+key+' = '+JSON.stringify(tests[0].data.authorization)+';');
}
if(generate){
  writeFileSync(types,JSON.stringify(fingerprints,null,2)+'\n',{flag:'wx'});
  console.log('Generated private authority declaration hashes',declarations.size);
}else{
  assert.deepEqual(fingerprints,read(types),'ASSIGNMENT_AUTHORITY_TYPE_DRIFT');
  mkdirSync('.ci-artifacts',{recursive:true});
  mkdirSync(out);
  const save=(file,content)=>writeFileSync(join(out,file),content,{flag:'wx'});
  for(const [file,source]of declarations)save(file,source);
  save('checks.ts',checks.join('\n')+'\n');
  execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
    '--pretty','false','checks.ts'],{cwd:out,windowsHide:true,stdio:'inherit'});
  for(const [key,{schema:expanded,tests}]of Object.entries(data)){
    const target='https://contracts.opencomerix.example/tests/assignment-authority/'+key;
    save(key+'.schema.json',JSON.stringify({$schema:read(schema).$schema,$id:target,...expanded}));
    save(key+'.tests.json',JSON.stringify({target,tests}));
    const good=tests.filter(t=>t.valid).length;
    assert(good>0&&good<tests.length);
    console.log(key,'valid',good,'invalid',tests.length-good);
  }
  const redocly=(...args)=>{
    const windows=process.platform==='win32';
    return execFileSync(windows?process.execPath:'npx',[
      ...(windows?[join(dirname(process.execPath),'node_modules/npm/bin/npx-cli.js')]:[]),
      '--yes','@redocly/cli@2.53.3',...args
    ],{windowsHide:true,encoding:'utf8',stdio:['ignore','pipe','inherit'],
      env:{...process.env,REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'}});
  };
  const {version,totals}=JSON.parse(redocly('lint',api,'--format','json'));
  assert.deepEqual([version,totals.errors,totals.warnings,totals.ignored],['2.53.3',0,0,0]);
  const bundle=join(out,'authority.bundle.json');
  redocly('bundle',api,'--dereferenced','--ext','json','--output',bundle);
  // Preserve $schema, $id and siblings as OpenAPI does. Schema test
  // expansion intentionally strips bases when resolving fragments.
  const sources=new Map();
  function dereference(value,file){
    if(Array.isArray(value))return value.map(item=>dereference(item,file));
    if(!value||typeof value!=='object')return value;
    const {$ref,...rest}=value;
    const fields=Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,dereference(v,file)]));
    if(!$ref)return fields;
    const [relative,fragment='']=$ref.split('#');
    assert(!relative.includes(':')&&!relative.startsWith('/'));
    const target=relative?posix.join(posix.dirname(file),relative):file;
    assert(!target.startsWith('../'));
    if(!sources.has(target))sources.set(target,read(target));
    return {...dereference(pointer(sources.get(target),fragment),target),...fields};
  }
  assert.deepEqual(read(bundle).paths,dereference(read(api).paths,api),'ASSIGNMENT_AUTHORITY_BUNDLE');
  console.log('Verified private authority types, lint and bundle');
}
