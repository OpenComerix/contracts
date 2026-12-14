import { beforePosConsumers, posConsumerBase } from '../../tools/architecture/pos-consumers.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource } from '../../tools/architecture/graph.mjs';
import { initialPaths, registryPath, indexes, sourceCommit, verifyAdmission } from
  '../../scripts/licensing/pos-check-admission-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = file => {
  const bytes = readFileSync(join(root, file));
  return process.platform === 'win32' ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
};
const source = createGitReader()(root, sourceCommit);
const intentions = JSON.parse(source(registryPath)).planned.filter(row => row.materializeIn === 'F1-OPT-15C');
const workflowPath = '.github/workflows/ci.yml';
const schema = 'scripts/licensing/validate-pos-check-v1.sh';
const controls = [
  "node --test test/licensing/*.test.mjs",
  "node scripts/licensing/pos-check-admission-v1.mjs --revision \"$GITHUB_SHA\"",
  "node scripts/validate-redocly-no-warnings.mjs identity/http/private/v9/identity-internal-auth-v9.yaml",
  "node scripts/validate-redocly-no-warnings.mjs licensing/http/private/v1/licensing-pos-check-v1.yaml"
];
const native = [
  "set -eu",
  "claims=identity/http/shared/v1/identity-pos-check-v1.schema.json",
  "jsonschema metaschema \"$claims\"",
  "jsonschema test licensing/fixtures/pos-check/v1/cases.json --format-assertion --resolve \"$claims\""
];
const validate = 'sh scripts/licensing/validate-pos-check-v1.sh';
const run = 'Run original validation commands';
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
  const shellLines = script.split(/\r?\n/u).map(line=>line.trim());
  for (const command of native) assert(shellLines.includes(command), 'POS_NATIVE');
  const commands = step(check, run).run;
  assert(commands.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'));
  assert(commands.split('\n').map(line=>line.trim()).includes(validate), 'POS_SCHEMA');
}

test('full workflow validates both HTTP surfaces, exact revision, ES256 cases and native claims', () => {
  const { jobs } = parseSource(current(workflowPath), workflowPath);
  const shell = current(schema).toString();
  coverage(jobs, shell);
  for (const command of [...controls, validate]) {
    const broken = structuredClone(jobs);
    const job = command === validate ? broken.validate_identity_catalog_schema : broken.validate_identity_catalog_contracts;
    const entry = step(job, run);
    entry.run = entry.run.replace(command, '');
    assert.throws(() => coverage(broken, shell), /POS_/);
  }
  for (const command of native) assert.throws(() => coverage(jobs, shell.replace(command, '')), /POS_NATIVE/);
});

test('admission validates the four intentions in one traversal and rejects tampering', () => {
  const seen = new Set();
  const proof = verifyAdmission({ readCurrent: path => {
    assert(!seen.has(path), path);
    seen.add(path);
    return current(path);
  } });
  assert.equal(intentions.length, 4);
  assert.deepEqual(proof.admittedIds, intentions.map(row => row.id));
  assert.equal(proof.currentReads, seen.size);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  for (const path of [registryPath, ...indexes, ...intentions.map(row => row.path), schema,
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'identity/http/private/v1/identity-finance-authority-v1.yaml',
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
    'identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json',
    'licensing/README.md', 'identity/http/shared/v1/identity-finance-authority-v1.schema.json',
    'identity/http/shared/v2/identity-sales-authority-v2.schema.json', 'registry/consumers/index.json']) {
    assert(seen.has(path));
    assert.throws(() => verifyAdmission({ readCurrent: file =>
      file === path ? Buffer.concat([current(file), Buffer.from(' ')]) : current(file) }), /POS_CHECK_METADATA|JOINT_CLOSURE|JOINT_CONSUMER/);
  }
  assert.throws(() => verifyAdmission({ finalRevision: 'HEAD' }), /POS_CHECK_REVISION/);
  assert.throws(() => verifyAdmission({ finalRevision: sourceCommit, readCurrent: current }), /JOINT_MIXED_READERS/);
});

test('Git requires direct lineage and exact initial and final metadata', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-pos-check-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-pos-check-'));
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
  const runCli = revision => JSON.parse(execFileSync(process.execPath, [
    join(root, 'scripts/licensing/pos-check-admission-v1.mjs'), '--revision', revision,
  ], { cwd: root, encoding: 'utf8', windowsHide: true, stdio: 'pipe',
    env: { ...process.env, GIT_ALTERNATE_OBJECT_DIRECTORIES: join(directory, '.git/objects') } }));
  assert.equal(runCli(posConsumerBase).checkedCommit, posConsumerBase);
  // Even an empty descendant must not inherit the exception for the published admission.
  const rollback = commit(posConsumerBase, []);
  assert.throws(() => runCli(rollback), error =>
    error.status !== 0 && error.stderr.includes('POS_CONSUMER_DRIFT:registry/consumers/index.json'));
  const entries = initialPaths.map(path => [path, beforePosConsumers(path, current(path))]);
  const b = commit(sourceCommit, entries);
  const verify = finalRevision => verifyAdmission({ directory, finalRevision });
  assert.equal(verify(b).checkedCommit, b);
  assert.equal(verify(commit(b, [])).evidence, 'git-revision');
  assert.throws(() => verify(sourceCommit), /POS_CHECK_INITIAL_LINEAGE/);
  const side = commit(sourceCommit, entries.slice(1));
  assert.throws(() => verify(commit(b, [], [side, b])), /POS_CHECK_INITIAL_PATHS/);
  for (const path of [...indexes, registryPath]) {
    const changed = Buffer.from(current(path).toString('latin1').replace('\n', '\r\n'), 'latin1');
    const bad = commit(sourceCommit, [...entries, [path, changed]]);
    assert.throws(() => verify(commit(bad, entries)), /POS_CHECK_INITIAL_METADATA/);
    assert.throws(() => verify(commit(b, [[path, changed]])), /POS_CHECK_METADATA/);
  }
  for (const {path:payload} of intentions) {
    const altered = Buffer.from(source(payload).toString('latin1').replace('\n','\r\n'),'latin1');
    assert.throws(() => verify(commit(b, [[payload, altered]])), /JOINT_CLOSURE/);
  }
  const payload = intentions[0].path;
  const drift = [payload, Buffer.concat([source(payload), Buffer.from(' ')])];
  assert.throws(() => verify(commit(b, [drift])), /JOINT_CLOSURE/);
  assert.throws(() => verify(commit(sourceCommit, [...entries, drift])), /POS_CHECK_INITIAL_PATHS/);
});
