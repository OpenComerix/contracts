import { beforePosCheck } from '../../tools/architecture/pos-check-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource } from '../../tools/architecture/graph.mjs';
import { initialPaths, registryPath, indexPath, sourceCommit, verifyAdmission, workflowPath } from
  '../../scripts/licensing/pos-assignment-admission-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = file => {
  const bytes = readFileSync(join(root, file));
  return process.platform === 'win32' ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
};
const source = createGitReader()(root, sourceCommit);
const intentions = JSON.parse(source(registryPath)).planned.filter(row => row.materializeIn === 'F1-OPT-15A');
const schema = 'scripts/licensing/validate-pos-assignment-v1.sh';
const artifacts = '.ci-artifacts/pos-assignment-ci';
const controls = [
  'node --test test/licensing/*.test.mjs',
  'node scripts/licensing/pos-assignment-admission-v1.mjs --revision "$GITHUB_SHA"',
  'node scripts/licensing/prepare-pos-assignment-v1.mjs ' + artifacts,
];
const native = [
  "for suffix in '' '.result'; do",
  'schema="licensing/commands/v1/licensing.pos-assignment${suffix}.v1.schema.json"',
  'jsonschema metaschema "$schema"',
  'if [ -z "$suffix" ]; then suite=command; else suite=result; fi',
  'jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$schema"',
];
const run = 'Run original validation commands';
const pack = 'Package original artifact paths';
const validate = 'sh ' + schema + ' ' + artifacts;

function step(job, name) {
  const steps = job.steps.filter(item => item.name === name);
  assert.equal(steps.length, 1, 'POS_STEP:' + name);
  assert((steps[0].if === undefined || steps[0].if === 'success()') && !steps[0]['continue-on-error']);
  return steps[0];
}

function coverage(jobs, script) {
  const build = jobs.validate_identity_catalog_contracts;
  const check = jobs.validate_identity_catalog_schema;
  assert.equal(build.if, "needs.validation_scope.outputs.mode == 'full'");
  assert.equal(check.if, build.if);
  assert(check.needs.includes('validate_identity_catalog_contracts'));
  const lines = step(build, run).run.split('\n').map(line => line.trim());
  for (const command of controls) assert.equal(lines.filter(line => line === command).length, 1, 'POS_COMMAND');
  assert(step(build, pack).run.split(/\s+/u).includes(artifacts + '/'), 'POS_PACKAGE');
  assert.equal(step(build, 'Upload validation artifacts').with.name,
    step(check, 'Download artifacts from validate:identity-catalog-contracts').with.name);
  assert(step(check, 'Restore artifact paths from validate:identity-catalog-contracts').run.includes('tar -xzf '));
  const commands = step(check, run).run;
  assert(commands.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
  assert(commands.split('\n').map(line => line.trim()).includes(validate), 'POS_SCHEMA');
  const shell = script.split(/\r?\n/u).map(line => line.trim());
  for (const command of native) assert(shell.includes(command), 'POS_NATIVE');
}

test('full workflow runs both native schema suites on the published revision', () => {
  const { jobs } = parseSource(current(workflowPath), workflowPath);
  const shell = current(schema).toString();
  coverage(jobs, shell);
  for (const command of [...controls, artifacts + '/', validate]) {
    const broken = structuredClone(jobs);
    const job = command === validate ? broken.validate_identity_catalog_schema : broken.validate_identity_catalog_contracts;
    const entry = step(job, command === artifacts + '/' ? pack : run);
    entry.run = entry.run.replace(command, '');
    assert.throws(() => coverage(broken, shell), /POS_/);
  }
  for (const command of native) assert.throws(() => coverage(jobs, shell.replace(command, '')), /POS_NATIVE/);
});

test('admission validates the three intentions in one traversal and rejects tampering', () => {
  const seen = new Set();
  const proof = verifyAdmission({ readCurrent: path => {
    assert(!seen.has(path), path);
    seen.add(path);
    return current(path);
  } });
  assert.equal(intentions.length, 3);
  assert.deepEqual(proof.admittedIds, intentions.map(row => row.id));
  assert.equal(proof.currentReads, seen.size);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  for (const path of [registryPath, indexPath, ...intentions.map(row => row.path), schema,
    'licensing/README.md', 'identity/http/shared/v1/identity-finance-authority-v1.schema.json',
    'identity/http/shared/v2/identity-sales-authority-v2.schema.json', 'registry/consumers/index.json']) {
    assert(seen.has(path));
    assert.throws(() => verifyAdmission({ readCurrent: file =>
      file === path ? Buffer.concat([current(file), Buffer.from(' ')]) : current(file) }), /POS_METADATA|JOINT_CLOSURE|JOINT_CONSUMER/);
  }
  assert.throws(() => verifyAdmission({ finalRevision: 'HEAD' }), /POS_REVISION/);
  assert.throws(() => verifyAdmission({ finalRevision: sourceCommit, readCurrent: current }), /JOINT_MIXED_READERS/);
});

test('Git requires direct lineage and exact initial and final metadata', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-pos-assignment-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-pos-assignment-'));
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
    return git(['commit-tree', git(['write-tree']), ...parents.flatMap(p => ['-p', p]), '-m', 'Fixture']);
  };
  const entries = initialPaths.map(path => [path, beforePosCheck(path, current(path), { local: true })]);
  const b = commit(sourceCommit, entries);
  const verify = finalRevision => verifyAdmission({ directory, finalRevision });
  assert.equal(verify(b).checkedCommit, b);
  assert.equal(verify(commit(b, [])).evidence, 'git-revision');
  assert.throws(() => verify(sourceCommit), /POS_INITIAL_LINEAGE/);
  const side = commit(sourceCommit, entries.slice(1));
  assert.throws(() => verify(commit(b, [], [side, b])), /POS_INITIAL_PATHS/);
  for (const path of [indexPath, registryPath]) {
    const changed = Buffer.from(current(path).toString('latin1').replace('\n', '\r\n'), 'latin1');
    const bad = commit(sourceCommit, [...entries, [path, changed]]);
    assert.throws(() => verify(commit(bad, entries)), /POS_INITIAL_METADATA/);
    assert.throws(() => verify(commit(b, [[path, changed]])), /POS_METADATA/);
  }
  const payload = intentions[0].path;
  const drift = [payload, Buffer.concat([source(payload), Buffer.from(' ')])];
  assert.throws(() => verify(commit(b, [drift])), /JOINT_CLOSURE/);
  assert.throws(() => verify(commit(sourceCommit, [...entries, drift])), /POS_INITIAL_PATHS/);
});
