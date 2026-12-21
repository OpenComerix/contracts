import { parse } from 'yaml';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { basename, dirname, join, posix } from 'node:path';
import { readFileSync } from 'node:fs';
import { files, read, surfaces } from './homologation-source-v1.mjs';

// The legacy branches retain their original fragment names (including paths
// ending in numeric parameter indices). Only these exact component renames
// are expected. They must have no effect on the dereferenced operations.
const renames=new Map([
  [files.s_public,['Reference-2']],[files.s_private,['Reference-2']],
  [files.s_history,['0-2','1-2','0-3','1-3','2-2','0-4','1-4','2-3','3-2']],
  [files.s_internal,['0-2','0-3','0-4','1-2']],
  [files.s_authority,['CanonicalRequest-2','HistoryRequest-2','DelegationRequest-2','HistoryRequest-3',
    'HistoryCanonical-2','DelegationRequest-3','delegation_jwt-2','AuthorizationRequest-2',
    'AuthorizationRequest-3','200-2','Result-2','EntryRequest-2']],
  [files.c_sales,['Address-2','Snapshot-2','Jurisdiction-2','Document-2']],
  [files.c_tax,['CaptureRequest-2','Snapshot-2']],[files.c_authority,['CaptureRequest-2']]
]);

function redocly(...args) {
  const windows = process.platform === 'win32';
  const result = spawnSync(windows ? process.execPath : 'npx',[
    ...(windows ? [join(dirname(process.execPath),'node_modules/npm/bin/npx-cli.js')] : []),
    '--yes','@redocly/cli@2.53.3',...args
  ],{windowsHide:true,encoding:'utf8',maxBuffer:16*1024*1024,
    env:{...process.env,REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'}});
  if(result.error)throw result.error;
  if(result.status!==0 || /\berrors?\b/iu.test(result.stderr)){
    console.error(result.stderr);
    throw Error('HOMOLOGATION_REDOCLY_EXIT');
  }
  if(args[0]==='bundle'){
    const expected=renames.get(args[1])??[];
    const found=[...result.stderr.matchAll(/Two schemas are referenced with the same name but different content\. Renamed ([\w-]+) to (\1-\d+)\./gu)];
    for(const match of found)console.warn(args[1],'bundler warning',match[2]);
    assert.deepEqual(found.map(m=>m[2]),expected,args[1]);
    assert.equal((result.stderr.match(/\bwarnings?\b/giu)??[]).length,expected.length,args[1]);
  }
  return result.stdout;
}

export function validateHttp(out) {
  const reports=redocly('lint',...surfaces,'--format','json').trim().split(/(?<=\})\s*(?=\{\s*"totals")/u);
  assert.equal(reports.length,surfaces.length);
  for(const [i,text] of reports.entries()){
    const {version,totals,problems}=JSON.parse(text),file=surfaces[i];
    assert.equal(version,'2.53.3');
    for(const p of problems)console.warn(file,p.severity,p.ruleId,p.location[0].pointer);
    // Same immutable command envelope and exact historical diagnostics as CAE v1.
    const expected=file===files.c_lookup?['#/allOf/0/then/not/required/0','#/allOf/1/then/required/0']:[];
    assert.deepEqual([totals.errors,totals.warnings,totals.ignored],[0,expected.length,0],file);
    assert.deepEqual(problems.map(p=>p.location[0].pointer),expected);
    for(const p of problems){
      assert.equal(p.severity,'warn');
      assert.equal(p.ruleId,'no-required-schema-properties-undefined');
      assert.equal(p.message,"Required property 'error_code' is not defined.");
      assert.equal(p.location[0].source.ref.replaceAll('\\','/'),'commands/command-result-envelope-v1.schema.json');
    }
    console.log('Redocly',version,file,totals);
  }
  for(const file of surfaces){
    const dest=join(out,basename(file)+'.bundle.json');
    redocly('bundle',file,'--dereferenced','--ext','json','--output',dest);
    const after=JSON.parse(readFileSync(dest,'utf8')),before=read(file);
    compareBundle(file,before,after);
  }
}

const cache=new Map();
function compareBundle(file,before,after){
  let refs=0;
  function visit(source,actual,path,extension=false){
    if(!source || typeof source!=='object'){
      assert.equal(actual,source,file);
      return;
    }
    if(source.externalValue){
      assert.equal(file,files.d_auth);
      assert(!/[:%\\]|^\//u.test(source.externalValue));
      const target=posix.join(posix.dirname(path),source.externalValue);
      assert(!target.startsWith('../'));
      const {externalValue,...other}=source;
      return assert.deepEqual(actual,{...other,value:read(target)});
    }
    if(source.$ref){
      const [relative,pointer='']=source.$ref.split('#');
      assert(!/[:%\\]|^\//u.test(relative),source.$ref);
      const target=relative?posix.join(posix.dirname(path),relative):path;
      assert(!target.startsWith('../'));
      if(!cache.has(target))cache.set(target,parse(readFileSync(target,'utf8')));
      const item=pointer.split('/').slice(1).reduce((o,k)=>o[k.replaceAll('~1','/').replaceAll('~0','~')],cache.get(target));
      assert(item,source.$ref);
      if(actual?.$ref){
        // Extension fragments remain relative to the original source. They
        // are never loaded as standalone schemas from the output directory.
        assert(extension,file+' '+source.$ref);
        assert.deepEqual(actual,source);
        refs++;
        return;
      }
      const {$ref,...siblings}=source;
      return visit({...item,...siblings},actual,target,extension);
    }
    assert.equal(Array.isArray(actual),Array.isArray(source));
    assert.deepEqual(Object.keys(actual).sort(),Object.keys(source).sort(),path);
    for(const [key,value] of Object.entries(source))
      visit(value,actual[key],path,extension||key.startsWith('x-'));
  }
  visit(before.paths,after.paths,file);
  console.log('Bundled',file,'verified extension references',refs);
}
