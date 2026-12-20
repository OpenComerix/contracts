import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {basename,dirname,join,posix} from 'node:path';
import {files,read,surfaces} from './delivery-source-v1.mjs';
import {corpus} from './delivery-vectors-v1.mjs';

const out=process.argv[2];
assert(process.argv.length===3&&/^\.ci-artifacts\/sales-v2-delivery-[a-z0-9-]+$/u.test(out));
mkdirSync('.ci-artifacts',{recursive:true});
mkdirSync(out);
const suites=corpus();
let positive=0,negative=0;
for(const [name,{schema,tests}] of Object.entries(suites)){
  const target='https://contracts.opencomerix.example/tests/fiscal-delivery/'+name;
  const save=(suffix,value)=>writeFileSync(join(out,name+suffix),JSON.stringify(value),{flag:'wx'});
  save('.schema.json',{$schema:'https://json-schema.org/draft/2020-12/schema',$id:target,...schema});
  save('.tests.json',{target,tests});
  const valid=tests.filter(t=>t.valid).length;
  assert(valid>0&&valid<tests.length,name);
  positive+=valid;
  negative+=tests.length-valid;
}
console.log(JSON.stringify({suites:Object.keys(suites).length,positive,negative,runtime_demonstrated:false}));

const windows=process.platform==='win32';
function redocly(...args){
  const result=spawnSync(windows?process.execPath:'npx',[
    ...(windows?[join(dirname(process.execPath),'node_modules/npm/bin/npx-cli.js')]:[]),
    '--yes','@redocly/cli@2.53.3',...args
  ],{windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,
    env:{...process.env,REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'}});
  if(result.error)throw result.error;
  if(result.status!==0||/\b(?:warning|warnings|error|errors)\b/iu.test(result.stderr)){
    console.error(result.stderr);
    throw Error('DELIVERY_REDOCLY_DIAGNOSTICS');
  }
  return result.stdout;
}
const reports=redocly('lint',...surfaces,'--format','json').trim().split(/(?<=\})\s*(?=\{\s*"totals")/u);
assert.equal(reports.length,surfaces.length);
for(const [index,file] of surfaces.entries()){
  const {version,totals,problems}=JSON.parse(reports[index]);
  console.log('Redocly',version,file,totals);
  assert.equal(version,'2.53.3');
  assert.deepEqual(problems,[],file);
  assert.deepEqual([totals.errors,totals.warnings,totals.ignored],[0,0,0]);
  const dest=join(out,basename(file)+'.bundle.json');
  redocly('bundle',file,'--dereferenced','--ext','json','--output',dest);
  const bundled=JSON.parse(readFileSync(dest,'utf8'));
  assert.deepEqual(Object.keys(bundled.paths),Object.keys(JSON.parse(readFileSync(file,'utf8')).paths));
  if(file===files.auth){
    // Redocly preserves vendor extensions verbatim. Resolve their claims locally
    // and compare every profile, including those inherited from v15.
    const token='/internal/identity/oauth/token';
    const before=read(file).paths[token].post,after=bundled.paths[token].post;
    for(const [key,rows] of Object.entries(before)){
      if(!key.startsWith('x-')||!Array.isArray(rows))continue;
      assert.deepEqual(after[key],rows,key);
      for(const row of after[key]){
        if(!row.claims?.$ref)continue;
        const [target,name]=row.claims.$ref.split('#/$defs/');
        assert(Object.hasOwn(read(posix.join(posix.dirname(file),target)).$defs,name),key);
        delete row.claims.$ref;
      }
    }
  }
  assert(!JSON.stringify(bundled).includes('"$ref":'),file);
}
