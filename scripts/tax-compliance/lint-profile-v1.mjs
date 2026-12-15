import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {dirname,join} from 'node:path';
import {files} from './profile-v1.mjs';

// One process, four independent reports. Never send raw examples to the log.
const surfaces = [files.publicApi,files.privateApi,files.authority,files.auth];
const windows = process.platform==='win32';
const npm = windows ? [join(dirname(process.execPath),'node_modules/npm/bin/npx-cli.js')] : [];
const result = spawnSync(windows?process.execPath:'npx',[
  ...npm,'--yes','@redocly/cli@2.53.3','lint',...surfaces,'--format','json',
],{
  windowsHide:true,encoding:'utf8',maxBuffer:8*1024*1024,
  env:{...process.env,REDOCLY_TELEMETRY:'off',REDOCLY_SUPPRESS_UPDATE_NOTICE:'true'},
});
if(result.error)throw result.error;
const reports = result.stdout.trim().split(/(?<=\})\s*(?=\{\s*"totals")/u);
assert.equal(reports.length,surfaces.length,'INCOMPLETE_REDOC_REPORT');
for(const [i,text] of reports.entries()){
  const {version,totals,problems} = JSON.parse(text);
  assert.equal(version,'2.53.3');
  for(const issue of problems)
    console.error(surfaces[i],issue.severity,issue.ruleId,issue.location?.[0]?.pointer);
  assert.deepEqual([totals.errors,totals.warnings,totals.ignored],[0,0,0],surfaces[i]);
  console.log('Redocly',version,surfaces[i],'OK');
}
assert.equal(result.status,0,'REDOCLY_EXIT');
