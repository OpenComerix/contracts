import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {parseSource} from '../../tools/architecture/graph.mjs';
import {verifyAdmission,sourceCommit} from '../../scripts/licensing/cash-resumption-admission-v1.mjs';
const current=path=>{
  const bytes=readFileSync(new URL('../../'+path,import.meta.url));
  return process.platform==='win32'?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
};
const workflow='.github/workflows/ci.yml';
const schema='scripts/licensing/validate-cash-resumption-v1.sh';
const controls=[
  "node --test test/licensing/*.test.mjs",
  "node scripts/licensing/cash-resumption-admission-v1.mjs --revision \"$GITHUB_SHA\"",
  "node scripts/licensing/prepare-cash-resumption-v1.mjs .ci-artifacts/cash-resumption-ci",
  "node scripts/validate-redocly-no-warnings.mjs finance/http/public/v1/finance-cash-resumption-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs finance/http/private/v1/finance-cash-resumption-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
  "node scripts/validate-redocly-no-warnings.mjs licensing/http/private/v2/licensing-pos-check-v2.yaml"
];
const validate='sh scripts/licensing/validate-cash-resumption-v1.sh .ci-artifacts/cash-resumption-ci';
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
    for(const c of commands)assert.equal(lines.filter(l=>l===c).length,1,'RESUME_COMMAND:'+c);
  }
  assert(build.steps.some(s=>s.run?.includes(' .ci-artifacts/cash-resumption-ci/ ')),'RESUME_ARTIFACT');
  for(const line of ["set -eu","jsonschema metaschema identity/http/shared/v2/identity-pos-check-v2.schema.json","jsonschema metaschema identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json","for suite in body request decision command proof confirmation; do","jsonschema metaschema \"$1/$suite.schema.json\"","jsonschema test \"$1/$suite.tests.json\" --format-assertion --resolve \"$1/$suite.schema.json\""])assert(script.split('\n').map(l=>l.trim()).includes(line),'RESUME_NATIVE');
}
test('complete CI validates resumption HTTP, native cases, lineage and exact revision',()=>{
  const {jobs}=parseSource(current(workflow),workflow);
  const shell=current(schema).toString();
  check(jobs,shell);
  for(const command of [...controls,validate,' .ci-artifacts/cash-resumption-ci/ ']){
    const broken=structuredClone(jobs);
    for(const job of [broken.validate_identity_catalog_contracts,broken.validate_identity_catalog_schema])
      for(const s of job.steps)if(s.run)s.run=s.run.replace(command,'');
    assert.throws(()=>check(broken,shell),/RESUME_/);
  }
  for(const line of ["set -eu","jsonschema metaschema identity/http/shared/v2/identity-pos-check-v2.schema.json","jsonschema metaschema identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json","for suite in body request decision command proof confirmation; do","jsonschema metaschema \"$1/$suite.schema.json\"","jsonschema test \"$1/$suite.tests.json\" --format-assertion --resolve \"$1/$suite.schema.json\""])assert.throws(()=>check(jobs,shell.replace(line,'')),/RESUME_NATIVE/);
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
  assert.throws(()=>verifyAdmission({finalRevision:'HEAD'}),/RESUME_REVISION/);
  assert.throws(()=>verifyAdmission({finalRevision:sourceCommit,readCurrent:current}),/JOINT_MIXED_READERS/);
  for(const p of ['registry/contracts.json','identity/index.json','finance/index.json','licensing/index.json',
    ...[
  "finance/http/public/v1/finance-cash-resumption-v1.yaml",
  "finance/http/private/v1/finance-cash-resumption-v1.yaml",
  "finance/http/shared/v1/finance-cash-resumption-v1.schema.json",
  "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
  "identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json",
  "identity/http/shared/v2/identity-pos-check-v2.schema.json",
  "licensing/http/private/v2/licensing-pos-check-v2.yaml",
  "licensing/fixtures/cash-resumption/v1/cases.json"
],'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    'licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json',
    'identity/http/private/v2/identity-sales-authority-v2.yaml',
    'identity/http/shared/v4/identity-sales-entry-authority-v4.schema.json',
    'identity/http/private/v9/identity-internal-auth-v9.yaml','registry/consumers/licensing.json']){
    assert(seen.has(p),p);
    const drift=Buffer.from(current(p).toString('latin1').replace('\n','\r\n'),'latin1');
    assert.throws(()=>verifyAdmission({readCurrent:path=>path===p?drift:current(path)}),/RESUME_METADATA|JOINT_CLOSURE|JOINT_CONSUMER/);
  }
});
