import { beforeAssignment } from '../../tools/architecture/pos-assignment-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource, worktreeReader } from '../../tools/architecture/graph.mjs';
import { indexes, registryPath, sourceCommit, verifyAdmission, workflowPath } from
  '../../scripts/identity/cash-and-results-admission-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = worktreeReader(root);
const source = createGitReader()(root, sourceCommit);
const issuer = 'identity/http/private/v8/identity-internal-auth-v8.yaml';
const gate = 'scripts/identity/validate-cash-and-results-v1.sh';
const artifacts = '.ci-artifacts/cash-and-results-ci';
const sourceChecks = [
  'node --test --test-concurrency=2 test/identity/*.test.mjs',
  'node scripts/identity/cash-and-results-admission-v1.mjs --revision "$GITHUB_SHA"',
  'node scripts/identity/prepare-cash-and-results-v1.mjs ' + artifacts,
  'node scripts/validate-redocly-no-warnings.mjs ' + issuer,
];
const shellChecks = [
  'jsonschema metaschema "$1"',
  'jsonschema test "$dir/$2.tests.json" --format-assertion --resolve "$1"',
  'check identity/http/shared/v1/identity-cash-workloads-v1.schema.json cash',
  'check inventory/commands/v1/inventory.signed-sale-result.v1.schema.json inventory',
  'check finance/commands/v1/finance.signed-sale-result.v1.schema.json finance',
];
const workflow = parseSource(current(workflowPath), workflowPath);
const schemaGate = readFileSync(join(root, gate), 'utf8');
const intentions = JSON.parse(source(registryPath)).planned.filter(row => row.materializeIn === 'F1-OPT-14B');

function step(job, name) {
  const steps = job.steps.filter(item => item.name === name);
  assert.equal(steps.length, 1, 'CASH_RESULTS_CI_STEP:' + name);
  return steps[0];
}

function assertCoverage(jobs, shell) {
  const build = jobs.validate_identity_catalog_contracts;
  const validate = jobs.validate_identity_catalog_schema;
  assert.equal(build.if, "needs.validation_scope.outputs.mode == 'full'");
  assert.equal(validate.if, build.if);
  assert(validate.needs.includes('validate_identity_catalog_contracts'));
  const lines = step(build, 'Run original validation commands').run.split('\n').map(line => line.trim());
  for (const command of sourceChecks)
    assert.equal(lines.filter(line => line === command).length, 1, 'CASH_RESULTS_CI_COMMAND:' + command);
  const packageStep = step(build, 'Package original artifact paths').run;
  assert(packageStep.split(/\s+/u).includes(artifacts + '/'), 'CASH_RESULTS_CI_ARTIFACT');
  const upload = step(build, 'Upload validation artifacts').with;
  const download = step(validate, 'Download artifacts from validate:identity-catalog-contracts').with;
  assert.equal(upload.name, download.name);
  assert(step(validate, 'Restore artifact paths from validate:identity-catalog-contracts').run.includes('tar -xzf '));
  const validateCommand = step(validate, 'Run original validation commands').run;
  assert(validateCommand.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'), 'CASH_RESULTS_CI_SCHEMA_ENGINE');
  assert(validateCommand.split('\n').map(line => line.trim()).includes('sh ' + gate + ' ' + artifacts), 'CASH_RESULTS_CI_SCHEMA');
  const shellLines = shell.split(/\r?\n/u).map(line => line.trim());
  for (const command of shellChecks) assert(shellLines.includes(command), 'CASH_RESULTS_CI_SCHEMA_COMMAND:' + command);
}

test('B checks eight roots, previous authority and payloads, reading every live path once', () => {
  const seen = new Set();
  const proof = verifyAdmission({ readCurrent: path => {
    assert(!seen.has(path), path);
    seen.add(path);
    return current(path);
  } });
  assert.equal(intentions.length, 8);
  assert.deepEqual(proof.admittedIds, intentions.map(row => row.id));
  assert.equal(proof.currentReads, seen.size);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  for (const path of [...intentions.map(row => row.path), 'identity/http/private/v7/identity-internal-auth-v7.yaml',
    'inventory/commands/v1/inventory.post-sale-stock.result.v1.schema.json',
    'finance/commands/v1/finance.record-sale-cash.result.v1.schema.json',
    'sales/fixtures/integration/v1/normal.json', 'registry/consumers/index.json']) assert(seen.has(path), path);
});

test('B rejects drift in metadata, source, policy, original results and previous consumer pins', () => {
  for (const [path, error] of [
    ...[registryPath, ...indexes].map(path => [path, /CASH_RESULTS_ADMISSION_METADATA/]),
    ...intentions.map(row => [row.path, /JOINT_CLOSURE/]),
    ['identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json', /JOINT_CLOSURE/],
    ['finance/commands/v1/finance.record-sale-cash.result.v1.schema.json', /JOINT_CLOSURE/],
    ['inventory/commands/v1/inventory.post-sale-stock.result.v1.schema.json', /JOINT_CLOSURE/],
    ['inventory/commands/v1/inventory.compensate-sale-stock.result.v1.consumer.schema.json', /JOINT_CLOSURE/],
    ['inventory/http/private/v1/inventory-internal-v1.yaml', /JOINT_CLOSURE/],
    ['identity/http/shared/v1/identity-inventory-authority-policy-v1.json', /JOINT_CLOSURE/],
    ['sales/http/private/v1/sales-inventory-step-authority-v1.yaml', /JOINT_CLOSURE/],
    ['sales/http/shared/v1/sales-inventory-step-authority-v1.schema.json', /JOINT_CLOSURE/],
    ['sales/http/private/v1/sales-finance-step-authority-v1.yaml', /JOINT_CLOSURE/],
    ['sales/http/shared/v1/sales-finance-step-authority-v1.schema.json', /JOINT_CLOSURE/],
    ['registry/consumers/index.json', /JOINT_CONSUMER/],
  ]) {
    assert.throws(() => verifyAdmission({ readCurrent: file =>
      file === path ? Buffer.concat([current(file), Buffer.from(' ')]) : current(file) }), error);
  }
  assert.throws(() => verifyAdmission({ finalRevision: 'HEAD' }), /CASH_RESULTS_ADMISSION_REVISION/);
  assert.throws(() => verifyAdmission({ finalRevision: sourceCommit, readCurrent: current }), /JOINT_MIXED_READERS/);
});

test('the real full workflow runs admission, Redocly and native schema vectors', () => {
  assertCoverage(workflow.jobs, schemaGate);
  for (const command of sourceChecks) {
    const jobs = structuredClone(workflow.jobs);
    const run = step(jobs.validate_identity_catalog_contracts, 'Run original validation commands');
    run.run = run.run.replace(command, '');
    assert.throws(() => assertCoverage(jobs, schemaGate), /CASH_RESULTS_CI_COMMAND/);
  }
  const withoutPackage = structuredClone(workflow.jobs);
  const pkg = step(withoutPackage.validate_identity_catalog_contracts, 'Package original artifact paths');
  pkg.run = pkg.run.replace(artifacts + '/', '');
  assert.throws(() => assertCoverage(withoutPackage, schemaGate), /CASH_RESULTS_CI_ARTIFACT/);
  const withoutSchema = structuredClone(workflow.jobs);
  const syntax = step(withoutSchema.validate_identity_catalog_schema, 'Run original validation commands');
  syntax.run = syntax.run.replace('sh ' + gate + ' ' + artifacts, '');
  assert.throws(() => assertCoverage(withoutSchema, schemaGate), /CASH_RESULTS_CI_SCHEMA/);
  for (const command of shellChecks)
    assert.throws(() => assertCoverage(workflow.jobs, schemaGate.replace(command, '')), /CASH_RESULTS_CI_SCHEMA_COMMAND/);
});

test('Git validates the first parent and exact registry, index and source at the final revision', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-cash-results-admission-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-cash-results-admission-'));
    rmSync(target, { recursive: true, force: true });
  });
  const gitAt = (cwd, args, input) => execFileSync('git', [
    '-C', cwd, '--no-replace-objects', '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args,
  ], { input, encoding: 'utf8', windowsHide: true }).trim();
  const git = (args, input) => gitAt(directory, args, input);
  git(['init', '-q']);
  const objects = gitAt(root, ['rev-parse', '--path-format=absolute', '--git-path', 'objects']);
  writeFileSync(join(directory, '.git/objects/info/alternates'), objects.replaceAll('\\', '/') + '\n');
  const commit = (base, changes, parents = [base]) => {
    git(['read-tree', base]);
    for (const [path, bytes] of changes) {
      const blob = git(['hash-object', '-w', '--stdin'], bytes);
      git(['update-index', '--add', '--cacheinfo', '100644', blob, path]);
    }
    const tree = git(['write-tree']);
    return git(['commit-tree', tree, ...parents.flatMap(parent => ['-p', parent]), '-m', 'Synthetic B']);
  };
  const entries = [
    '.github/workflows/ci.yml',
    'registry/contracts.json',
    'identity/index.json',
    'inventory/index.json',
    'finance/index.json',
    'scripts/identity/cash-and-results-admission-v1.mjs',
    'test/identity/cash-and-results-admission-v1.test.mjs',
    'test/identity/cash-and-results-v1.test.mjs',
    'tools/architecture/cash-and-results-history.mjs',
    'tools/architecture/validation-history.mjs',
    'tools/architecture/validation-tooling.json',
  ].map(path => [path, beforeAssignment(path, current(path), { local: true })]);
  const b = commit(sourceCommit, entries);
  const verify = finalRevision => verifyAdmission({ directory, finalRevision });
  assert.equal(verify(b).checkedCommit, b);
  assert.equal(verify(commit(b, [])).evidence, 'git-revision');
  assert.throws(() => verify(sourceCommit), /CASH_RESULTS_ADMISSION_LINEAGE/);
  const side = commit(sourceCommit, entries.slice(1));
  const merged = commit(b, [], [side, b]);
  assert.throws(() => verify(merged), /CASH_RESULTS_INITIAL_PATHS/);
  const drift = bytes => Buffer.concat([bytes, Buffer.from(' ')]);
  for (const [path, bytes] of entries.filter(([path]) => [registryPath, ...indexes].includes(path))) {
    const crlf = Buffer.from(bytes.toString('latin1').replace('\n', '\r\n'), 'latin1');
    const badFirst = commit(sourceCommit, [...entries, [path, crlf]]);
    assert.throws(() => verify(commit(badFirst, entries)), /CASH_RESULTS_INITIAL_METADATA/);
    const badFinal = commit(b, [[path, crlf]]);
    assert.throws(() => verify(badFinal), /CASH_RESULTS_ADMISSION_METADATA/);
  }
  const changedSource = commit(b, [[issuer, drift(source(issuer))]]);
  assert.throws(() => verify(changedSource), /JOINT_CLOSURE/);
  const outsideB = commit(sourceCommit, [...entries, [issuer, drift(source(issuer))]]);
  assert.throws(() => verify(outsideB), /CASH_RESULTS_INITIAL_PATHS/);
});
