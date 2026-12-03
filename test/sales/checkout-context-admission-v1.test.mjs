import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection } from '../../tools/architecture/graph.mjs';
import { admittedIds, expectedCheckoutContextRegistry, sourceCommit, verifyCheckoutContextAdmission } from '../../scripts/sales/checkout-context-admission-v1.mjs';

import { beforeIdentityMinimumSource } from '../../scripts/sales/identity-minimum-history-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = createGitReader()(root, sourceCommit);
const current = file => readFileSync(new URL(`../../${file}`, import.meta.url));
const registryPath = 'registry/contracts.json';

test('the seven roots admit precisely the immutable Sales and Identity source', () => {
  const before = JSON.parse(source(registryPath));
  const actual = JSON.parse(beforeIdentityMinimumSource(registryPath, current(registryPath)));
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

test('historical admission projects only the requested commit with an older local HEAD', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-checkout-exact-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(target, directory);
    assert.equal(dirname(target), parent);
    rmSync(target, { recursive: true });
  });
  const git = (...args) => execFileSync('git', ['-C', directory, '-c', 'core.autocrlf=false',
    '-c', 'commit.gpgsign=false', '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args],
  { encoding: 'utf8', windowsHide: true }).trim();
  const objects = execFileSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-path', 'objects'],
    { encoding: 'utf8', windowsHide: true }).trim();
  const previousAdmission = '168cac71e15846e0b54d0600de4a6cc25ca130e5';
  git('init', '-q', '-b', 'fixture');
  writeFileSync(join(directory, '.git/objects/info/alternates'), objects + '\n');
  const olderHead = git('rev-parse', sourceCommit + '^');
  git('update-ref', 'refs/heads/fixture', olderHead);
  git('read-tree', previousAdmission);
  const put = (file, bytes) => {
    const path = join(directory, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    git('add', '--', file);
  };
  for (const file of [registryPath, 'identity/index.json', 'sales/index.json']) {
    put(file, current(file).toString('utf8').replaceAll('\r\n', '\n'));
  }
  const revision = git('commit-tree', git('write-tree'), '-p', previousAdmission, '-m', 'Synthetic metadata successor');
  const proof = verifyCheckoutContextAdmission({ directory, finalRevision: revision });
  assert.equal(git('rev-parse', 'HEAD'), olderHead);
  assert.equal(proof.checkedCommit, revision);
  assert.equal(proof.evidence, 'git-revision');
  assert.equal(proof.publication, 'unverified');

  const contract = 'sales/http/public/v4/pos-sale-finalization-v4.yaml';
  put(contract, Buffer.concat([source(contract), Buffer.from(' ')]));
  const changed = git('commit-tree', git('write-tree'), '-p', revision, '-m', 'Synthetic contract drift');
  assert.throws(() => verifyCheckoutContextAdmission({ directory, finalRevision: changed }), /JOINT_CLOSURE:/);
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
