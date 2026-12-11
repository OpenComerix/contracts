import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';
import { worktreeReader } from '../../tools/architecture/graph.mjs';
import { admissionCommand, encode, registryPath, sourceCommit, verifySaleOfferAdmission } from
  '../../scripts/catalog/sale-offer-admission-v1.mjs';
import { json, policy, read, request } from '../../scripts/catalog/sale-offer-source-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = worktreeReader(root);
const workflowPath = '.github/workflows/ci.yml';
const fixturePath = 'identity/fixtures/catalog-authority/v1/examples/delegation-request.json';
const indexPath = 'registry/consumers/index.json';
const admissionFiles = [registryPath, 'catalog/index.json', 'identity/index.json'];

test('local admission binds 15 roots and leaves publication unverified', () => {
  const proof = verifySaleOfferAdmission();
  assert.equal(proof.sourceCommit, sourceCommit);
  assert.equal(proof.checkedCommit, null);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  assert.equal(proof.admittedIds.length, 15);
});

test('admission rejects registry, payload, semantic input and consumer drift', () => {
  const registry = json(registryPath);
  const forged = structuredClone(registry);
  forged.contracts.find(row => row.path === request).commit = '0'.repeat(40);
  const altered = path => Buffer.concat([current(path), Buffer.from(' ')]);
  for (const [file, replacement, error] of [
    [registryPath, Buffer.from(encode(forged)), /JOINT_REGISTRY_HASH/],
    [policy, altered(policy), /JOINT_CLOSURE/],
    [fixturePath, altered(fixturePath), /JOINT_CLOSURE/],
    [indexPath, altered(indexPath), /JOINT_CONSUMER/],
    ['catalog/index.json', Buffer.from('{}'), /JOINT_INDEX/],
  ]) {
    assert.throws(() => verifySaleOfferAdmission({
      readCurrent: path => path === file ? replacement : current(path),
    }), error, file);
  }
  assert.throws(() => verifySaleOfferAdmission({ finalRevision: 'HEAD' }), /SALE_OFFER_ADMISSION_REVISION/);
});

test('admission preserves both v1 continuation operations and their fixtures', () => {
  const publicPath = 'catalog/http/public/v1/catalog-pricing-v1.yaml';
  const privatePath = 'catalog/http/private/v1/catalog-pricing-internal-v1.yaml';
  for (const [file, operation] of [
    [publicPath, 'listCatalogProducts'],
    [publicPath, 'listCatalogProductPresentations'],
    [privatePath, 'listCatalogProducts'],
    [privatePath, 'listCatalogProductPresentations'],
    ['catalog/fixtures/http/v1/listCatalogProducts-success.json'],
    ['catalog/fixtures/http/v1/listCatalogProductPresentations-success.json'],
  ]) {
    const original = current(file);
    const replacement = operation
      ? Buffer.from(original.toString('utf8').replace('operationId: ' + operation, 'operationId: changed'))
      : Buffer.concat([original, Buffer.from(' ')]);
    assert(!replacement.equals(original), file);
    assert.throws(() => verifySaleOfferAdmission({
      readCurrent: path => path === file ? replacement : current(path),
    }), { message: 'JOINT_CLOSURE:' + file }, [file, operation].filter(Boolean).join(' '));
  }
});

test('a Git revision must descend from an exact direct admission of A', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-catalog-admission-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-catalog-admission-'));
    rmSync(target, { recursive: true, force: true });
  });
  const gitIn = (cwd, args, input) => execFileSync('git', [
    '-C', cwd, '--no-replace-objects', '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args,
  ], { input, encoding: 'utf8', windowsHide: true }).trim();
  const git = (args, input) => gitIn(directory, args, input);
  git(['init', '-q']);
  const objects = gitIn(root, ['rev-parse', '--path-format=absolute', '--git-path', 'objects']);
  writeFileSync(join(directory, '.git/objects/info/alternates'), objects.replaceAll('\\', '/') + '\n');
  git(['read-tree', sourceCommit]);
  const aTree = git(['write-tree']);
  const commit = (tree, parent) => git(['commit-tree', tree, '-p', parent, '-m', 'Synthetic admission']);
  const wrongB = commit(aTree, sourceCommit);
  for (const file of admissionFiles) {
    const blob = git(['hash-object', '-w', '--stdin'], current(file));
    git(['update-index', '--add', '--cacheinfo', '100644', blob, file]);
  }
  const admittedTree = git(['write-tree']);
  const b = commit(admittedTree, sourceCommit);
  const proof = verifySaleOfferAdmission({ directory, finalRevision: b });
  assert.equal(proof.checkedCommit, b);
  assert.equal(proof.evidence, 'git-revision');
  assert.equal(proof.publication, 'unverified');
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: sourceCommit }), /SALE_OFFER_ADMISSION_LINEAGE/);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(admittedTree, wrongB) }),
    /SALE_OFFER_INITIAL_ADMISSION/);
});

function assertAdmissionCoverage(workflow) {
  const job = workflow.jobs.validate_catalog_contracts;
  assert.equal(job.if, "needs.validation_scope.outputs.mode == 'full'");
  assert.equal(job['continue-on-error'], undefined);
  const checkout = job.steps.find(step => step.uses?.startsWith('actions/checkout@'));
  assert.equal(checkout?.with['fetch-depth'], 0);
  const commands = job.steps.filter(step => step.run?.split('\n').includes(admissionCommand));
  assert.equal(commands.length, 1);
  assert.equal(commands[0].if, undefined);
  assert.equal(commands[0]['continue-on-error'], undefined);
  assert(commands[0].run.split('\n').includes('node --test test/catalog/*.test.mjs'));
}

test('the full Catalog job runs admission against the actual CI revision', () => {
  const workflow = read(workflowPath);
  assertAdmissionCoverage(parse(workflow));
  for (const replacement of ['true', admissionCommand.replace(' --revision "$GITHUB_SHA"', '')]) {
    assert.throws(() => assertAdmissionCoverage(parse(workflow.replace(admissionCommand, replacement))));
  }
});
