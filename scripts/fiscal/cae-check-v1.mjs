import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {Parser} from '@asyncapi/parser';
import {compile} from 'json-schema-to-typescript';
import {files,read,surfaces} from './cae-source-v1.mjs';
import {corpus,resolver} from './cae-vectors-v1.mjs';

const out=process.argv[2];
assert(process.argv.length===3 && /^\.ci-artifacts\/sales-v2-cae-[a-z0-9-]+$/u.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
const save=(name,data)=>writeFileSync(join(out,name),data,{flag:'wx'});
const expand=resolver(),suites=corpus(expand);
let positives=0,negatives=0;
for(const [name,{schema,tests}] of Object.entries(suites)){
  const target='https://contracts.opencomerix.example/tests/cae/'+name;
  save(name+'.schema.json',JSON.stringify({$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,...schema}));
  save(name+'.tests.json',JSON.stringify({target,tests}));
  const good=tests.filter(t=>t.valid).length;
  assert(good>0&&good<tests.length,name);
  positives+=good;
  negatives+=tests.length-good;
}
console.log(JSON.stringify({suites:Object.keys(suites).length,positives,negatives,runtime_demonstrated:false}));

// AsyncAPI must describe exactly the wire resources validated by the native gate.
const flow=read(files.async);
const messages=flow.components.messages;
assert.equal(Object.keys(messages).length,3);
for(const [key,name] of [['command','Command'],['authorized','Authorized'],['rejected','Rejected']]){
  const file=files[key],doc=read(file),payload=messages[doc.title].payload;
  assert.equal(payload.schema.$ref,'../../../'+file);
  payload.schema={$schema:doc.$schema,...suites[name].schema};
}
const parsed=await new Parser().parse(flow,{source:files.async});
console.log(JSON.stringify({asyncapi:1,diagnostics:parsed.diagnostics.map(({code,severity})=>({code,severity}))}));
assert(parsed.document&&parsed.diagnostics.every(d=>d.severity>1),'CAE_ASYNCAPI');
const require=createRequire(import.meta.url);
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
const checks=[];
for(const name of ['Command','Rejected','Authorized','Result']){
  const {schema,tests}=suites[name];
  const decl=await compile({...schema,title:name},name,{format:false,bannerComment:'',$refOptions:{resolve:{http:false,file:false}}});
  save(name+'.d.ts',decl);
  checks.push('import type {'+name+'} from "./'+name+'.js";');
  const value=tests[0].data;
  checks.push('export const valid'+name+': '+name+' = '+JSON.stringify(value)+';');
  checks.push('// @ts-expect-error wrong producer');
  checks.push('export const invalid'+name+': '+name+' = '+JSON.stringify({...value,producer:'wrong'})+';');
}
save('checks.ts',checks.join('\n')+'\n');
execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
  '--pretty','false','checks.ts'],{cwd:out,windowsHide:true,stdio:'inherit'});
console.log('CAE types: 4 strict positive and 4 negative assignments');

const windows=process.platform==='win32';
const result=spawnSync(windows?process.execPath:'npx',[
  ...(windows?[join(dirname(process.execPath),'node_modules/npm/bin/npx-cli.js')]:[]),
  '--yes','@redocly/cli@2.53.3','lint',...surfaces,'--format','json',
],{windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,
  env:{...process.env,REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'}});
if(result.error)throw result.error;
assert.equal(result.status,0,'CAE_LINT_EXIT');
const reports=result.stdout.trim().split(/(?<=\})\s*(?=\{\s*"totals")/u);
assert.equal(reports.length,surfaces.length);
for(const [i,text] of reports.entries()){
  const {version,totals,problems}=JSON.parse(text);
  assert.equal(version,'2.53.3');
  // The immutable v1 envelope defines error_code at its root, then requires
  // or forbids it in then branches. Pin the two historical diagnostics exactly.
  const expected=surfaces[i]===files.lookup?['#/allOf/0/then/not/required/0','#/allOf/1/then/required/0']:[];
  assert.deepEqual([totals.errors,totals.warnings,totals.ignored],[0,expected.length,0],surfaces[i]);
  assert.deepEqual(problems.map(p=>p.location[0].pointer),expected);
  for(const issue of problems){
    assert.equal(issue.ruleId,'no-required-schema-properties-undefined');
    assert.equal(issue.severity,'warn');
    assert.equal(issue.message,"Required property 'error_code' is not defined.");
    assert.equal(issue.location[0].source.ref.replaceAll('\\','/'),'commands/command-result-envelope-v1.schema.json');
    console.warn(issue.ruleId,issue.location[0].source.ref,issue.location[0].pointer);
  }
  console.log('Redocly',version,surfaces[i],totals);
}
