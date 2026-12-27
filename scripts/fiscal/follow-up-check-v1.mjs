import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join,posix} from 'node:path';
import {parse} from 'yaml';
import {compile} from 'json-schema-to-typescript';
import {hash} from '../catalog/security-v1-common.mjs';
import {pointer} from '../sales/schema-v2.mjs';
import {resolver} from './cae-vectors-v1.mjs';
import {files,schemas,surfaces,types} from './follow-up-source-v1.mjs';
import {suites} from './follow-up-vectors-v1.mjs';

const require=createRequire(import.meta.url);
const read=file=>JSON.parse(readFileSync(file));
const out=process.argv[2],generate=out==='--generate-types';
assert(process.argv.length===3&&(generate||/^\.ci-artifacts\/sales-v2-follow-up-[a-z0-9-]+$/u.test(out)));
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
const corpus=suites(),expand=resolver(),fingerprints={},declarations=new Map(),checks=[];
for(const [i,file] of schemas.entries()){
  for(const key of Object.keys(read(file).$defs)){
    const name='Wire'+i+key;
    const schema=expand(file,'/$defs/'+key);
    const source=await compile({...schema,title:name},name,{format:false,bannerComment:'',
      $refOptions:{resolve:{http:false,file:false}}});
    fingerprints[file+'#'+key]=hash(source);
    declarations.set(name+'.d.ts',source);
    checks.push('import type {'+name+'} from "./'+name+'.js";');
    if(!corpus[key]){
      assert.equal(file,files.fiscal);
      assert(key==='ProtectedImport'||read(file).$defs[key].$ref);
      continue;
    }
    const wire=corpus[key];
    assert.equal(wire.file,file);
    checks.push('export const valid'+name+': '+name+' = '+JSON.stringify(wire.tests[0].data)+';',
      '// @ts-expect-error null cannot cross this boundary','export const invalid'+name+': '+name+' = null;');
  }
}
if(generate){
  writeFileSync(types,JSON.stringify(fingerprints,null,2)+'\n',{flag:'wx'});
  console.log('Generated declaration fingerprints',declarations.size);
}else{
  assert.deepEqual(fingerprints,read(types),'FOLLOW_UP_TYPE_DRIFT');
  mkdirSync('.ci-artifacts',{recursive:true});
  mkdirSync(out);
  const save=(name,content)=>writeFileSync(join(out,name),content,{flag:'wx'});
  for(const [file,source] of declarations)save(file,source);
  save('checks.ts',checks.join('\n')+'\n');
  execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
    '--pretty','false','checks.ts'],{cwd:out,windowsHide:true,stdio:'inherit'});
  let valid=0,invalid=0;
  for(const [key,{schema,tests}]of Object.entries(corpus)){
    const target='https://contracts.opencomerix.example/tests/follow-up/'+key;
    save(key+'.schema.json',JSON.stringify({$schema:read(files.sales).$schema,$id:target,...schema}));
    save(key+'.tests.json',JSON.stringify({target,tests}));
    const good=tests.filter(t=>t.valid).length;
    assert(good>0&&good<tests.length,key);
    valid+=good;
    invalid+=tests.length-good;
  }
  console.log('Declarations',declarations.size,'suites',Object.keys(corpus).length,'positive',valid,'negative',invalid);
  validateHttp();
}

function redocly(...args){
  const windows=process.platform==='win32';
  const local='.npm-cache/_npx/bb2feb53a3653ae1/node_modules/@redocly/cli';
  if(windows)assert.equal(read(local+'/package.json').version,'2.53.3');
  return execFileSync(windows?process.execPath:'npx',[
    ...(windows?[local+'/bin/cli.js']:['--yes','@redocly/cli@2.53.3']),...args
  ],{windowsHide:true,encoding:'utf8',maxBuffer:16*1024*1024,stdio:['ignore','pipe','inherit'],
    env:{...process.env,NODE_DISABLE_COMPILE_CACHE:'1',REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'}});
}

function validateHttp(){
  const reports=redocly('lint',...surfaces,'--format','json').trim().split(/(?<=\})\s*(?=\{\s*"totals")/u);
  assert.equal(reports.length,surfaces.length);
  for(const [i,report]of reports.entries()){
    const {version,totals,problems}=JSON.parse(report);
    for(const p of problems)console.warn(surfaces[i],p.severity,p.ruleId,p.location[0].pointer);
    assert.deepEqual([version,totals.errors,totals.warnings,totals.ignored],['2.53.3',0,0,0],surfaces[i]);
  }
  const sources=new Map();
  function compare(source,actual,file,extension=false){
    if(!source||typeof source!=='object')return assert.equal(actual,source,file);
    if(source.externalValue){
      const {externalValue,...siblings}=source;
      return assert.deepEqual(actual,{...siblings,value:read(posix.join(posix.dirname(file),externalValue))});
    }
    if(source.$ref){
      if(actual?.$ref){
        assert(extension);
        return assert.deepEqual(actual,source);
      }
      const {$ref,...rest}=source;
      const [relative,fragment='']=$ref.split('#');
      assert(!relative.includes(':')&&!relative.startsWith('/'));
      const target=relative?posix.join(posix.dirname(file),relative):file;
      assert(!target.startsWith('../'));
      if(!sources.has(target))sources.set(target,parse(readFileSync(target,'utf8')));
      return compare({...pointer(sources.get(target),fragment),...rest},actual,target,extension);
    }
    assert.equal(Array.isArray(actual),Array.isArray(source),file);
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(source).sort(),file);
    for(const [key,value]of Object.entries(source))compare(value,actual[key],file,extension||key.startsWith('x-'));
  }
  for(const [i,path]of surfaces.entries()){
    const bundle=join(out,'api-'+i+'.bundle.json');
    redocly('bundle',path,'--dereferenced','--ext','json','--output',bundle);
    compare(read(path).paths,read(bundle).paths,path);
    console.log('Verified OpenAPI',path);
  }
}
