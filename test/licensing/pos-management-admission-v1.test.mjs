import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {parseSource} from '../../tools/architecture/graph.mjs';
import {verifyAdmission,sourceCommit} from '../../scripts/licensing/pos-management-admission-v1.mjs';
const current=path=>{
  const bytes=readFileSync(new URL('../../'+path,import.meta.url));
  return process.platform==='win32'?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
};
const workflow='.github/workflows/ci.yml';
const schema='scripts/licensing/validate-pos-management-v1.sh';
const controls=[
  "node --test test/licensing/*.test.mjs",
  "node scripts/licensing/pos-management-admission-v1.mjs --revision \"$GITHUB_SHA\"",
  "node scripts/licensing/prepare-pos-management-v1.mjs .ci-artifacts/pos-management-ci",
  "node scripts/validate-redocly-no-warnings.mjs identity/http/public/v1/identity-pos-management-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs identity/http/private/v1/identity-pos-management-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs licensing/http/private/v1/licensing-pos-management-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs identity/http/private/v10/identity-internal-auth-v10.yaml"
];
const validate='sh scripts/licensing/validate-pos-management-v1.sh .ci-artifacts/pos-management-ci';
function check(jobs,script){
  const build=jobs.validate_identity_catalog_contracts;
  const native=jobs.validate_identity_catalog_schema;
  assert.equal(build.if,"needs.validation_scope.outputs.mode == 'full'");
  assert.equal(native.if,build.if);
  assert(native.needs.includes('validate_identity_catalog_contracts'));
  for(const [job,commands] of [[build,controls],[native,[validate]]]){
    const steps=job.steps.filter(s=>s.name==='Run original validation commands');
    assert.equal(steps.length,1);
    assert(!steps[0]['continue-on-error'] && (!steps[0].if||steps[0].if==='success()'));
    const lines=steps[0].run.split('\n').map(l=>l.trim());
    for(const c of commands)assert.equal(lines.filter(l=>l===c).length,1,'MANAGEMENT_COMMAND:'+c);
  }
  assert(build.steps.some(s=>s.run?.includes(' .ci-artifacts/pos-management-ci/ ')),'MANAGEMENT_ARTIFACT');
  for(const line of ["set -eu","jsonschema metaschema identity/http/shared/v1/identity-pos-management-v1.schema.json","jsonschema metaschema licensing/http/shared/v1/licensing-pos-management-v1.schema.json","for suite in identity licensing; do","jsonschema metaschema \"$1/$suite.schema.json\"","jsonschema test \"$1/$suite.tests.json\" --format-assertion --resolve \"$1/$suite.schema.json\""])assert(script.split('\n').map(l=>l.trim()).includes(line),'MANAGEMENT_NATIVE');
}
test('complete CI validates POS management HTTP, native cases, lineage and exact revision',()=>{
  const {jobs}=parseSource(current(workflow),workflow);
  const shell=current(schema).toString();
  check(jobs,shell);
  for(const command of [...controls,validate,' .ci-artifacts/pos-management-ci/ ']){
    const broken=structuredClone(jobs);
    for(const job of [broken.validate_identity_catalog_contracts,broken.validate_identity_catalog_schema])
      for(const s of job.steps)if(s.run)s.run=s.run.replace(command,'');
    assert.throws(()=>check(broken,shell),/MANAGEMENT_/);
  }
  for(const line of ["set -eu","jsonschema metaschema identity/http/shared/v1/identity-pos-management-v1.schema.json","jsonschema metaschema licensing/http/shared/v1/licensing-pos-management-v1.schema.json","for suite in identity licensing; do","jsonschema metaschema \"$1/$suite.schema.json\"","jsonschema test \"$1/$suite.tests.json\" --format-assertion --resolve \"$1/$suite.schema.json\""])assert.throws(()=>check(jobs,shell.replace(line,'')),/MANAGEMENT_NATIVE/);
});

test('admission uses one read per current file and binds every source and index',()=>{
  const seen=new Set();
  const proof=verifyAdmission({readCurrent:path=>{
    assert(!seen.has(path));seen.add(path);return current(path);
  }});
  assert.equal(proof.currentReads,seen.size);
  assert.equal(proof.admittedIds.length,8);
  assert.equal(proof.sourceCommit,sourceCommit);
  assert.equal(proof.publication,'unverified');
  for(const file of ['catalog/index.json','sales/index.json']){
    assert(seen.has(file),file);
    // Even a JSON-equivalent mutation must prevent projecting a later index.
    const altered=Buffer.concat([current(file),Buffer.from(' ')]);
    assert.throws(()=>verifyAdmission({readCurrent:path=>path===file?altered:current(path)}),/JOINT_INDEX/);
    const missing=new Error('Missing index: '+file);
    assert.throws(()=>verifyAdmission({readCurrent:path=>{
      if(path===file)throw missing;
      return current(path);
    }}),error=>error===missing);
  }
  assert.throws(()=>verifyAdmission({finalRevision:'HEAD'}),/MANAGEMENT_REVISION/);
  assert.throws(()=>verifyAdmission({finalRevision:sourceCommit,readCurrent:current}),/JOINT_MIXED_READERS/);
  for(const p of [
  "registry/contracts.json",
  "identity/index.json",
  "licensing/index.json",
  "identity/http/public/v1/identity-pos-management-v1.yaml",
  "identity/http/private/v1/identity-pos-management-v1.yaml",
  "identity/http/shared/v1/identity-pos-management-v1.schema.json",
  "identity/http/private/v10/identity-internal-auth-v10.yaml",
  "licensing/http/private/v1/licensing-pos-management-v1.yaml",
  "licensing/http/shared/v1/licensing-pos-management-v1.schema.json",
  "licensing/http/shared/v1/licensing-pos-management-policy-v1.json",
  "licensing/fixtures/pos-management/v1/cases.json",
  "identity/http/private/v9/identity-internal-auth-v9.yaml",
  "licensing/commands/v1/licensing.pos-assignment.v1.schema.json",
  "licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json",
  "licensing/http/private/v2/licensing-pos-check-v2.yaml",
  "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
  "identity/http/shared/v1/identity-cash-workloads-policy-v1.json",
  "identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json",
  "identity/http/private/v4/identity-sales-entry-authority-v4.yaml",
  "identity/http/private/v5/identity-sales-continuation-authority-v5.yaml",
  "identity/http/shared/v1/identity-branch-time-zone-policy-v1.json",
  "finance/http/shared/v1/finance-cash-preparation-policy-v1.json",
  "finance/http/private/v1/finance-cash-resumption-v1.yaml",
  "finance/http/public/v1/finance-cash-resumption-v1.yaml",
  "identity/http/public/v1/identity-operational-options-v1.yaml",
  "identity/http/private/v1/identity-operational-options-v1.yaml",
  "registry/consumers/licensing.json"
]){
    assert(seen.has(p),p);
  }
  // One negative per validation path, plus each affected index.
  for(const p of ["registry/contracts.json","identity/index.json","licensing/index.json","licensing/http/shared/v1/licensing-pos-management-policy-v1.json","identity/http/private/v9/identity-internal-auth-v9.yaml","registry/consumers/licensing.json"]){
    const drift=Buffer.from(current(p).toString('latin1').replace('\n','\r\n'),'latin1');
    assert.throws(()=>verifyAdmission({readCurrent:path=>path===p?drift:current(path)}),/MANAGEMENT_METADATA|JOINT_CLOSURE|JOINT_CONSUMER/);
  }
});
