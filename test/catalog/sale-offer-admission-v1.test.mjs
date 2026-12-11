import assert from 'node:assert/strict';
import { saleOfferConsumerBase, saleOfferConsumerPaths, verifySaleOfferConsumerExports, projectSaleOfferConsumerFile } from '../../tools/architecture/sale-offer-consumer-exports.mjs';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';
import { gitReader, worktreeReader } from '../../tools/architecture/graph.mjs';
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
    [saleOfferConsumerPaths[0], altered(saleOfferConsumerPaths[0]), /JOINT_CONSUMER/],
    ['catalog/index.json', Buffer.from('{}'), /JOINT_INDEX/],
  ]) {
    assert.throws(() => verifySaleOfferAdmission({
      readCurrent: path => path === file ? replacement : current(path),
    }), error, file);
  }
  assert.throws(() => verifySaleOfferAdmission({ finalRevision: 'HEAD' }), /SALE_OFFER_ADMISSION_REVISION/);
});

test('consumer exports preserve the original bytes and reject mixed snapshots', () => {
  const previous = gitReader(root, saleOfferConsumerBase);
  verifySaleOfferConsumerExports(current);
  for (const file of saleOfferConsumerPaths) {
    const actual = current(file);
    assert.deepEqual(projectSaleOfferConsumerFile(file, actual), previous(file));
    const changed = Buffer.concat([actual, Buffer.from(' ')]);
    assert.equal(projectSaleOfferConsumerFile(file, changed), changed);
    assert.throws(() => verifySaleOfferConsumerExports(name => name === file ? previous(name) : current(name)),
      { message: 'SALE_OFFER_CONSUMER_EXPORT:' + file });
  }
  const [file] = saleOfferConsumerPaths;
  assert.throws(() => verifySaleOfferAdmission({ readCurrent: name => name === file ? previous(name) : current(name) }),
    { message: 'SALE_OFFER_CONSUMER_EXPORT:' + file });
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

  git(['read-tree', saleOfferConsumerBase]);
  for (const file of saleOfferConsumerPaths) {
    const blob = git(['hash-object', '-w', '--stdin'], current(file));
    git(['update-index', '--cacheinfo', '100644,' + blob + ',' + file]);
  }
  const exportTree = git(['write-tree']);
  const descendant = commit(exportTree, saleOfferConsumerBase);
  assert.equal(verifySaleOfferAdmission({ directory, finalRevision: descendant }).checkedCommit, descendant);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(exportTree, sourceCommit) }),
    /JOINT_CONSUMER/);
  const [file] = saleOfferConsumerPaths;
  const expected = current(file).toString('utf8');
  const windowsCopy = expected.replaceAll('\n', '\r\n');
  mkdirSync(dirname(join(directory, file)), { recursive: true });
  writeFileSync(join(directory, file), windowsCopy);
  const readCheckout = worktreeReader(directory);
  assert.deepEqual(readCheckout(file), current(file));
  assert.equal(verifySaleOfferAdmission({
    readCurrent: path => path === file ? readCheckout(path) : current(path),
  }).evidence, 'local-candidate');

  for (const altered of [expected.replace('\n', '\r\n'), windowsCopy]) {
    const blob = git(['hash-object', '-w', '--stdin'], Buffer.from(altered));
    git(['update-index', '--cacheinfo', '100644,' + blob + ',' + file]);
    const alteredRevision = commit(git(['write-tree']), descendant);
    assert.deepEqual(gitReader(directory, alteredRevision)(file), Buffer.from(altered));
    assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: alteredRevision }),
      { message: 'JOINT_CONSUMER:' + file });
  }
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
