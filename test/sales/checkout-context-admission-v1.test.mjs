import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection } from '../../tools/architecture/graph.mjs';
import { admittedIds, expectedCheckoutContextRegistry, sourceCommit, verifyCheckoutContextAdmission } from '../../scripts/sales/checkout-context-admission-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = createGitReader()(root, sourceCommit);
const current = file => readFileSync(new URL(`../../${file}`, import.meta.url));
const registryPath = 'registry/contracts.json';

test('the seven roots admit precisely the immutable Sales and Identity source', () => {
  const before = JSON.parse(source(registryPath));
  const actual = JSON.parse(current(registryPath));
  const expected = expectedCheckoutContextRegistry(source);
  assert.deepEqual(actual, expected);
  assert.deepEqual(actual.contracts.slice(0, before.contracts.length), before.contracts);
  const additions = actual.contracts.slice(before.contracts.length);
  assert.deepEqual(additions.map(row => row.id), admittedIds);
  assert.deepEqual(actual.planned, before.planned.filter(row => !admittedIds.includes(row.id)));
  for (const row of additions) {
    assert.equal(row.commit, sourceCommit);
    assert.equal(row.sha256, sha256(source(row.path)));
    const selection = { version: row.version, operations: [], pointers: [''] };
    resolveSelection(source, row, selection, actual);
    for (const mapping of row.uriMappings) {
      const candidate = { ...row, uriMappings: row.uriMappings.filter(entry => entry !== mapping) };
      assert.throws(() => resolveSelection(source, candidate, selection, actual), /Unmapped external reference/);
    }
  }
});

test('joint delivery rejects changes to source, semantic dependencies, existing consumers and indexes', () => {
  const proof = verifyCheckoutContextAdmission();
  assert.equal(proof.evidence, 'local-candidate');
  assert.deepEqual(proof.admittedIds, admittedIds);
  for (const [file, error] of [
    [registryPath, /JOINT_REGISTRY_HASH/],
    ['sales/http/public/v4/pos-sale-finalization-v4.yaml', /JOINT_CLOSURE/],
    ['sales/fixtures/validation/v2/canonical-finalizeonlinesale.json', /JOINT_CLOSURE/],
    ['finance/http/private/v2/finance-sale-context-v2.yaml', /JOINT_CLOSURE/],
    ['sales/http/shared/v3/sales-protocol-policy-v3.json', /JOINT_CLOSURE:sales\/http\/shared\/v3\/sales-protocol-policy-v3\.json/],
    ['registry/consumers/sales-pos.json', /JOINT_CONSUMER/],
    ['identity/index.json', /JOINT_INDEX/],
  ]) {
    const changed = name => {
      const bytes = current(name);
      if (name !== 'identity/index.json') return Buffer.concat([bytes, Buffer.from(' ')]);
      const index = JSON.parse(bytes);
      index.contracts.pop();
      return Buffer.from(JSON.stringify(index));
    };
    assert.throws(() => verifyCheckoutContextAdmission({
      readCurrent: name => name === file ? changed(name) : current(name),
    }), error, file);
  }
  assert.throws(() => verifyCheckoutContextAdmission({ finalRevision: sourceCommit }), /CHECKOUT_ADMISSION_LINEAGE/);
});

const fixturePath = '.ci-artifacts/sales-v2-checkout-context-ci';
const prepare = `node scripts/sales/checkout-context-v1.mjs prepare ${fixturePath}`;
const admission = 'node scripts/sales/checkout-context-admission-v1.mjs --revision "$GITHUB_SHA"';
const native = `sh scripts/sales/validate-checkout-context-v1.sh ${fixturePath}`;

function verifyCoverage(workflow) {
  const build = workflow.jobs.validate_sales_contracts;
  const schema = workflow.jobs.validate_sales_schema;
  const full = "needs.validation_scope.outputs.mode == 'full'";
  assert.equal(build.if, `${full} || needs.validation_scope.outputs.mode == 'sales-only'`);
  assert.equal(schema.if, full);
  assert(schema.needs.includes('validate_sales_contracts'));
  for (const job of [build, schema]) assert.equal(job['continue-on-error'], undefined);
  for (const [job, command] of [[build, prepare], [build, admission], [schema, native]]) {
    const steps = job.steps.filter(step => step.run?.includes(command));
    assert.equal(steps.length, 1, command);
    assert.equal(steps[0].if, undefined, command);
    assert.equal(steps[0]['continue-on-error'], undefined, command);
    if (job === schema) assert(steps[0].run.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
    else assert(steps[0].run.split('\n').includes(command), command);
  }
}

test('CI checks the exact deployed revision together with the source and native gates', () => {
  const text = current('.github/workflows/ci.yml').toString();
  verifyCoverage(parse(text));
  for (const command of [prepare, admission, native]) {
    assert.throws(() => verifyCoverage(parse(text.replace(command, 'true'))));
  }
  assert.throws(() => verifyCoverage(parse(text.replace(admission, admission.replace('$GITHUB_SHA', sourceCommit)))));
  const conditional = parse(text);
  conditional.jobs.validate_sales_contracts.steps.find(step => step.run?.includes(admission)).if = false;
  assert.throws(() => verifyCoverage(conditional));
});
