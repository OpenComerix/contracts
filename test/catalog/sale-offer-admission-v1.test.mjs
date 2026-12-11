import assert from 'node:assert/strict';
import { cashPreparationBase } from '../../tools/architecture/cash-preparation-source-history.mjs';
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
import { sourceCommit as cashPreparationSourceCommit } from '../../scripts/finance/cash-preparation-admission-v1.mjs';
import { json, policy, read, request } from '../../scripts/catalog/sale-offer-source-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = worktreeReader(root);
const workflowPath = '.github/workflows/ci.yml';
const fixturePath = 'identity/fixtures/catalog-authority/v1/examples/delegation-request.json';
const indexPath = 'registry/consumers/index.json';
const admissionFiles = [registryPath, 'catalog/index.json', 'identity/index.json'];
const sourceTest = 'test/catalog/sale-offer-source-v1.test.mjs';
const preparationFiles = [registryPath, 'identity/index.json', 'finance/index.json', sourceTest];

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

test('a Git revision must descend from an exact direct admission of A', async t => {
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
  const commit = (tree, parent) => git(['commit-tree', tree, '-p', parent, '-m', 'Synthetic admission']);
  const treeWith = (base, entries) => {
    git(['read-tree', base]);
    for (const [file, bytes] of entries) {
      const blob = git(['hash-object', '-w', '--stdin'], bytes);
      git(['update-index', '--add', '--cacheinfo', '100644', blob, file]);
    }
    return git(['write-tree']);
  };
  const published = gitReader(root, saleOfferConsumerBase);
  const wrongB = commit(git(['rev-parse', sourceCommit + '^{tree}']), sourceCommit);
  const admittedTree = git(['rev-parse', saleOfferConsumerBase + '^{tree}']);
  const b = commit(admittedTree, sourceCommit);
  assert.notEqual(b, saleOfferConsumerBase);
  const proof = verifySaleOfferAdmission({ directory, finalRevision: b });
  assert.equal(proof.checkedCommit, b);
  assert.equal(proof.evidence, 'git-revision');
  assert.equal(proof.publication, 'unverified');
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: sourceCommit }), /SALE_OFFER_ADMISSION_LINEAGE/);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(admittedTree, wrongB) }),
    /SALE_OFFER_INITIAL_ADMISSION/);

  // An initial B containing today's registry and indexes never represented the published admission.
  const prematureTree = treeWith(sourceCommit, admissionFiles.map(file => [file, current(file)]));
  const prematureB = commit(prematureTree, sourceCommit);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: prematureB }),
    { message: 'SALE_OFFER_INITIAL_ADMISSION' });
  const alteredFiles = [...preparationFiles, saleOfferConsumerPaths[0]].map(file => [file, current(file)]);
  alteredFiles.push([fixturePath, Buffer.concat([published(fixturePath), Buffer.from(' ')])]);
  for (const [file, bytes] of alteredFiles) {
    assert(!bytes.equals(published(file)), file);
    const invalidB = commit(treeWith(b, [[file, bytes]]), sourceCommit);
    // Restoring the historical tree later cannot repair the initial admission.
    assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(admittedTree, invalidB) }),
      { message: 'SALE_OFFER_INITIAL_ADMISSION' }, file);
  }

  const exportTree = treeWith(saleOfferConsumerBase, saleOfferConsumerPaths.map(file => [file, current(file)]));
  const descendant = commit(exportTree, saleOfferConsumerBase);
  assert.equal(verifySaleOfferAdmission({ directory, finalRevision: descendant }).checkedCommit, descendant);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(exportTree, sourceCommit) }),
    { message: 'SALE_OFFER_INITIAL_ADMISSION' });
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
    const alteredRevision = commit(treeWith(descendant, [[file, Buffer.from(altered)]]), descendant);
    assert.deepEqual(gitReader(directory, alteredRevision)(file), Buffer.from(altered));
    assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: alteredRevision }),
      { message: 'JOINT_CONSUMER:' + file });
  }

  const preparedTree = treeWith(cashPreparationSourceCommit, preparationFiles.map(file => [file, current(file)]));
  const prepared = commit(preparedTree, cashPreparationSourceCommit);
  await t.test('active preparation metadata requires the audited preparation source in Git', () => {
    const plannedSource = commit(git(['rev-parse', cashPreparationSourceCommit + '^{tree}']), cashPreparationBase);
    const verify = finalRevision => verifySaleOfferAdmission({ directory, finalRevision });
    assert.equal(verify(plannedSource).checkedCommit, plannedSource);
    assert.equal(verify(prepared).checkedCommit, prepared);
    const sibling = commit(preparedTree, cashPreparationBase);
    assert.throws(() => verify(sibling), { message: 'SALE_OFFER_ADMISSION_METADATA:' + registryPath });
  });
  // A sibling with identical content has the initial offer B, but lacks the preparation base.
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: commit(preparedTree, descendant) }),
    { message: 'JOINT_CLOSURE:' + sourceTest });
  const earlyRegistry = commit(treeWith(descendant, [[registryPath, current(registryPath)]]), descendant);
  assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: earlyRegistry }),
    { message: 'SALE_OFFER_ADMISSION_METADATA:' + registryPath });
  git(['update-ref', 'HEAD', descendant]);
  assert.throws(() => verifySaleOfferAdmission({ directory, readCurrent: current }), { message: 'JOINT_CLOSURE:' + sourceTest });
  for (const file of preparationFiles) {
    const bytes = Buffer.from(current(file).toString('utf8').replace('\n', '\r\n'));
    const changed = commit(treeWith(prepared, [[file, bytes]]), prepared);
    const prefix = file === sourceTest ? 'JOINT_CLOSURE:' : 'SALE_OFFER_ADMISSION_METADATA:';
    assert.throws(() => verifySaleOfferAdmission({ directory, finalRevision: changed }), { message: prefix + file });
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
