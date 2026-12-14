import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import { beforeCashResults } from '../../tools/architecture/cash-and-results-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { parseSource, worktreeReader } from '../../tools/architecture/graph.mjs';
import { normalizeCashPreparationCheckout, projectSaleOfferDelegationSource } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { encode, indexPath, registryPath, sourceCommit, verifyDelegationAdmission, workflowPath } from
  '../../scripts/identity/catalog-sale-offer-delegation-admission-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = worktreeReader(root);
const source = createGitReader()(root, sourceCommit);
const api = 'identity/http/private/v1/identity-catalog-sale-offer-delegation-v1.yaml';
const issuer = 'identity/http/private/v7/identity-internal-auth-v7.yaml';
const policy = 'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json';
const gate = 'scripts/identity/validate-catalog-sale-offer-delegation-v1.sh';
const artifacts = '.ci-artifacts/catalog-sale-offer-delegation-ci';
const admission = 'node scripts/identity/catalog-sale-offer-delegation-admission-v1.mjs --revision "$GITHUB_SHA"';
const prepare = 'node scripts/identity/prepare-catalog-sale-offer-delegation-v1.mjs ' + artifacts;
const sourceChecks = [admission, prepare, ...[api, issuer].map(path => 'node scripts/validate-redocly-no-warnings.mjs ' + path)];
const shellChecks = [
  'schema=identity/http/shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json',
  'jsonschema metaschema "$schema"',
  'for suite in DelegationRequest WorkloadClaims; do',
  'jsonschema test "$dir/$suite.tests.json" --format-assertion --resolve "$schema" \\',
];
const registry = JSON.parse(current(registryPath));
const workflow = parseSource(current(workflowPath), workflowPath);
const schemaGate = readFileSync(join(root, gate), 'utf8');
const intentIds = JSON.parse(source(registryPath)).planned.filter(row => row.materializeIn === 'F1-OPT-05').map(row => row.id);

function step(job, name) {
  const steps = job.steps.filter(item => item.name === name);
  assert.equal(steps.length, 1, 'DELEGATION_CI_STEP:' + name);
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
    assert.equal(lines.filter(line => line === command).length, 1, 'DELEGATION_CI_COMMAND:' + command);
  const packageStep = step(build, 'Package original artifact paths').run;
  assert(packageStep.split(/\s+/u).includes(artifacts + '/'), 'DELEGATION_CI_ARTIFACT');
  const upload = step(build, 'Upload validation artifacts').with;
  const download = step(validate, 'Download artifacts from validate:identity-catalog-contracts').with;
  assert.equal(upload.name, download.name);
  assert(step(validate, 'Restore artifact paths from validate:identity-catalog-contracts').run.includes('tar -xzf '));
  const validateCommand = step(validate, 'Run original validation commands').run;
  assert(validateCommand.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0'), 'DELEGATION_CI_SCHEMA_ENGINE');
  assert(validateCommand.split('\n').map(line => line.trim()).includes('sh ' + gate + ' ' + artifacts), 'DELEGATION_CI_SCHEMA');
  const shellLines = shell.split(/\r?\n/u).map(line => line.trim());
  for (const command of shellChecks) assert(shellLines.includes(command), 'DELEGATION_CI_SCHEMA_COMMAND:' + command);
}

test('local B verifies all five roots and reads each current path once', () => {
  const seen = new Set();
  const proof = verifyDelegationAdmission({ readCurrent: path => {
    assert(!seen.has(path), path);
    seen.add(path);
    return current(path);
  } });
  assert.deepEqual(proof.admittedIds, intentIds);
  assert.equal(proof.currentReads, seen.size);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  for (const path of [api, issuer, policy, 'identity/http/private/v6/identity-internal-auth-v6.yaml',
    'identity/http/private/v2/identity-catalog-authority-v2.yaml', 'registry/consumers/index.json']) {
    assert(seen.has(path), path);
    const bytes = current(path);
    const expected = path === 'registry/consumers/index.json'
      ? beforePosConsumers(path, bytes, { local: true }) : bytes;
    assert(expected.equals(source(path)), path);
  }
});

test('B rejects tampered mappings, source bytes, the exact index and consumer pins', () => {
  const changed = structuredClone(registry);
  changed.contracts.find(row => row.id === intentIds[0]).uriMappings.pop();
  const flip = (path, bytes) => path === registryPath ? encode(changed) : Buffer.concat([bytes, Buffer.from(' ')]);
  for (const [path, error] of [
    [registryPath, /SALE_OFFER_DELEGATION_ADMISSION_METADATA/],
    [indexPath, /SALE_OFFER_DELEGATION_ADMISSION_METADATA/],
    [policy, /JOINT_CLOSURE/],
    [issuer, /JOINT_CLOSURE/],
    ['registry/consumers/gateway-bff.json', /JOINT_CONSUMER/],
  ]) {
    assert.throws(() => verifyDelegationAdmission({ readCurrent: name =>
      name === path ? flip(path, current(name)) : current(name) }),
    error, path);
  }
});

test('historical metadata accepts pinned B bytes with Windows tolerance only for the local reader', () => {
  for (const path of [registryPath, indexPath, workflowPath]) {
    const lf = Buffer.from(current(path).toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
    const drift = Buffer.concat([lf, Buffer.from(' ')]);
    const crlf = Buffer.from(lf.toString('latin1').replaceAll('\n', '\r\n'), 'latin1');
    assert.notStrictEqual(projectSaleOfferDelegationSource(path, lf), lf);
    assert.strictEqual(projectSaleOfferDelegationSource(path, drift), drift);
    assert.strictEqual(projectSaleOfferDelegationSource(path, crlf), crlf);
    const local = projectSaleOfferDelegationSource(path, crlf, { local: true });
    assert.equal(local === crlf, process.platform !== 'win32');
  }
});

test('the real full workflow runs admission, Redocly and native schema vectors', () => {
  assertCoverage(workflow.jobs, schemaGate);
  for (const command of sourceChecks) {
    const jobs = structuredClone(workflow.jobs);
    const run = step(jobs.validate_identity_catalog_contracts, 'Run original validation commands');
    run.run = run.run.replace(command, '');
    assert.throws(() => assertCoverage(jobs, schemaGate), /DELEGATION_CI_COMMAND/);
  }
  const withoutPackage = structuredClone(workflow.jobs);
  const pkg = step(withoutPackage.validate_identity_catalog_contracts, 'Package original artifact paths');
  pkg.run = pkg.run.replace(artifacts + '/', '');
  assert.throws(() => assertCoverage(withoutPackage, schemaGate), /DELEGATION_CI_ARTIFACT/);
  const withoutSchema = structuredClone(workflow.jobs);
  const syntax = step(withoutSchema.validate_identity_catalog_schema, 'Run original validation commands');
  syntax.run = syntax.run.replace('sh ' + gate + ' ' + artifacts, '');
  assert.throws(() => assertCoverage(withoutSchema, schemaGate), /DELEGATION_CI_SCHEMA/);
  for (const command of shellChecks)
    assert.throws(() => assertCoverage(workflow.jobs, schemaGate.replace(command, '')), /DELEGATION_CI_SCHEMA_COMMAND/);
});

test('Git validates the first parent and exact registry, index and source at the final revision', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-offer-delegation-admission-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-offer-delegation-admission-'));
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
  const entries = [registryPath, indexPath].map(path => [path, normalizeCashPreparationCheckout(path, beforeCashResults(path, current(path), { local: true }))]);
  const b = commit(sourceCommit, entries);
  const verify = finalRevision => verifyDelegationAdmission({ directory, finalRevision });
  assert.equal(verify(b).checkedCommit, b);
  assert.equal(verify(commit(b, [])).evidence, 'git-revision');
  assert.throws(() => verify(sourceCommit), /SALE_OFFER_DELEGATION_ADMISSION_LINEAGE/);
  const side = commit(sourceCommit, []);
  const merged = commit(b, [], [side, b]);
  assert.throws(() => verify(merged), /SALE_OFFER_DELEGATION_INITIAL_METADATA/);
  const drift = bytes => Buffer.concat([bytes, Buffer.from(' ')]);
  for (const [path, bytes] of entries) {
    const crlf = Buffer.from(bytes.toString('latin1').replace('\n', '\r\n'), 'latin1');
    const badFirst = commit(sourceCommit, [...entries, [path, crlf]]);
    assert.throws(() => verify(commit(badFirst, entries)), /SALE_OFFER_DELEGATION_INITIAL_METADATA/);
    const badFinal = commit(b, [[path, drift(bytes)]]);
    assert.throws(() => verify(badFinal), /SALE_OFFER_DELEGATION_ADMISSION_METADATA/);
  }
  const changedSource = commit(b, [[issuer, drift(source(issuer))]]);
  assert.throws(() => verify(changedSource), /JOINT_CLOSURE/);
  const outsideB = commit(sourceCommit, [...entries, [issuer, drift(source(issuer))]]);
  assert.throws(() => verify(outsideB), /SALE_OFFER_DELEGATION_INITIAL_PATHS/);
});
