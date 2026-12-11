import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import {
  admissionCommand, admittedIds, expectedIdentityDeliveryRegistry, sourceCommit, verifyIdentityDeliveryAdmission,
} from '../../scripts/sales/identity-delivery-admission-v1.mjs';
import { prepareCommand } from '../../scripts/sales/identity-delivery-source-v1.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection, worktreeReader } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { beforeSaleOfferSource, includeSaleOfferPaths } from '../../scripts/sales/identity-minimum-history-v1.mjs';
import { cashPreparationBase } from '../../tools/architecture/cash-preparation-source-history.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const current = path => readFileSync(new URL('../../' + path, import.meta.url));
const source = createGitReader()(root, sourceCommit);
const registryPath = 'registry/contracts.json';
const contractPath = 'sales/http/private/v6/pos-sale-finalization-entry-v6.yaml';
const semanticPath = 'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json';
const mappingPath = 'catalog/http/shared/v1/catalog-common-v1.schema.json';
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const appendSpace = bytes => Buffer.concat([bytes, Buffer.from(' ')]);

test('the eleven additions bind the exact source and the derived indexes while preserving prior metadata', () => {
  assert.equal(sourceCommit, 'f902593952fc9c74b66d92c2ed8c18e4fd150b4e');
  const before = JSON.parse(source(registryPath));
  const registry = expectedIdentityDeliveryRegistry(source);
  assert.deepEqual(JSON.parse(beforeSaleOfferSource(registryPath, current(registryPath))), registry);
  assert.equal(admittedIds.length, 11);
  assert.deepEqual(registry.contracts.slice(0, before.contracts.length), before.contracts);
  assert.deepEqual(registry.contracts.slice(before.contracts.length).map(row => row.id), admittedIds);
  assert.deepEqual(registry.planned, before.planned.filter(row => !admittedIds.includes(row.id)));
  for (const domain of ['identity', 'sales']) {
    const file = domain + '/index.json';
    assert.deepEqual(JSON.parse(beforeSaleOfferSource(file, current(file))), domainIndex(registry, domain));
  }

  const descriptor = registry.contracts.find(row => row.id === 'sales.finalization-stream.types.v5');
  const uriMappings = descriptor.uriMappings.filter(row => row.path !== mappingPath);
  assert.equal(uriMappings.length, descriptor.uriMappings.length - 1);
  assert.throws(() => resolveSelection(source, { ...descriptor, uriMappings },
    { version: descriptor.version, operations: [], pointers: [''] }, registry), /Unmapped external reference/);
  assert.throws(() => expectedIdentityDeliveryRegistry(file => {
    if (file !== registryPath) return source(file);
    const altered = structuredClone(before);
    altered.planned.find(row => row.id === admittedIds[0]).operations = ['replacementOperation'];
    return encode(altered);
  }), /IDENTITY_DELIVERY_ADMISSION_INTENTIONS/);
});

test('the candidate rejects a changed registry, index, closure file, semantic dependency or consumer', () => {
  const proof = verifyIdentityDeliveryAdmission({ readCurrent: current });
  assert.equal(proof.sourceCommit, sourceCommit);
  assert.equal(proof.checkedCommit, null);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  assert.deepEqual(proof.admittedIds, admittedIds);
  const alteredIndex = bytes => {
    const index = JSON.parse(bytes);
    index.contracts.pop();
    return encode(index);
  };
  for (const [file, alter, error] of [
    [registryPath, appendSpace, /JOINT_REGISTRY_HASH/],
    ['identity/index.json', alteredIndex, /JOINT_INDEX/],
    [contractPath, appendSpace, /JOINT_CLOSURE:/],
    [semanticPath, appendSpace, /JOINT_CLOSURE:/],
    ['test/sales/identity-delivery-source-v1.test.mjs', appendSpace, /JOINT_CLOSURE:/],
    ['registry/consumers/sales-pos.json', appendSpace, /JOINT_CONSUMER:/],
  ]) {
    assert.throws(() => verifyIdentityDeliveryAdmission({
      readCurrent: path => path === file ? alter(current(path)) : current(path),
    }), error, file);
  }
  assert.throws(() => verifyIdentityDeliveryAdmission({ finalRevision: sourceCommit, readCurrent: current }),
    /JOINT_MIXED_READERS/);
  assert.throws(() => verifyIdentityDeliveryAdmission({ finalRevision: 'HEAD' }), /IDENTITY_DELIVERY_FINAL_REVISION/);
});

test('sale offer history maps only reviewed metadata and retains live drift', () => {
  const checkout = worktreeReader(root);
  const offer = createGitReader()(root, cashPreparationBase);
  const bytes = offer(registryPath);
  const registry = JSON.parse(bytes);
  const prior = createGitReader()(root, 'c736cb13a33eca81c923e9284aed912697024cde');
  const allowed = new Set();
  includeSaleOfferPaths(allowed, bytes, registry, offer);
  assert(allowed.has('scripts/catalog/sale-offer-source-v1.mjs'));
  for (const file of [registryPath, 'catalog/index.json', 'identity/index.json', 'catalog/README.md',
    'identity/README.md', '.github/workflows/ci.yml']) {
    const live = checkout(file);
    assert.deepEqual(beforeSaleOfferSource(file, live), prior(file));
    const changed = appendSpace(live);
    assert.strictEqual(beforeSaleOfferSource(file, changed), changed);
    const changedOffer = appendSpace(offer(file));
    assert.throws(() => includeSaleOfferPaths(new Set(), file === registryPath ? changedOffer : bytes, registry,
      path => path === file ? changedOffer : offer(path)),
      error => error instanceof assert.AssertionError && error.message.split('\n')[0] === 'SALE_OFFER_METADATA:' + file);
  }
});

test('an explicit admission revision binds the first direct admission independently of HEAD', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-identity-delivery-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(target, directory);
    assert.equal(dirname(target), parent);
    rmSync(target, { recursive: true });
  });
  const gitAt = (cwd, ...args) => execFileSync('git', [
    '-C', cwd, '--no-replace-objects', '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args,
  ], { encoding: 'utf8', windowsHide: true }).trim();
  const git = (...args) => gitAt(directory, ...args);
  git('init', '-q', '-b', 'fixture');
  const objects = gitAt(root, 'rev-parse', '--path-format=absolute', '--git-path', 'objects');
  writeFileSync(join(directory, '.git/objects/info/alternates'), objects + '\n');
  const older = git('rev-parse', sourceCommit + '^');
  git('update-ref', 'refs/heads/fixture', older);
  git('read-tree', sourceCommit);
  const put = (file, bytes) => {
    const path = join(directory, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, bytes);
    git('add', '--', file);
  };
  const registry = expectedIdentityDeliveryRegistry(source);
  put(registryPath, encode(registry));
  for (const domain of ['identity', 'sales']) put(domain + '/index.json', encode(domainIndex(registry, domain)));
  const commit = (tree, parentId, message) => git('commit-tree', tree, '-p', parentId, '-m', message);
  const tree = git('write-tree');
  const admitted = commit(tree, sourceCommit, 'Synthetic direct admission');
  const correction = commit(tree, admitted, 'Synthetic successor retaining admission');
  for (const revision of [admitted, correction]) {
    const proof = verifyIdentityDeliveryAdmission({ directory, finalRevision: revision });
    assert.equal(proof.checkedCommit, revision);
    assert.equal(proof.evidence, 'git-revision');
    assert.equal(proof.publication, 'unverified');
    assert.equal(git('rev-parse', 'HEAD'), older);
  }
  assert.throws(() => verifyIdentityDeliveryAdmission({ directory, finalRevision: sourceCommit }),
    /IDENTITY_DELIVERY_ADMISSION_LINEAGE/);
  const omitted = commit(git('rev-parse', sourceCommit + '^{tree}'), sourceCommit, 'Synthetic missing first admission');
  const late = commit(tree, omitted, 'Synthetic late admission');
  assert.throws(() => verifyIdentityDeliveryAdmission({ directory, finalRevision: late }),
    /IDENTITY_DELIVERY_INITIAL_ADMISSION/);
  put(contractPath, appendSpace(source(contractPath)));
  const altered = commit(git('write-tree'), admitted, 'Synthetic drift in the admitted source');
  assert.throws(() => verifyIdentityDeliveryAdmission({ directory, finalRevision: altered }),
    /JOINT_CLOSURE:sales\/http\/private\/v6\/pos-sale-finalization-entry-v6\.yaml/);
});

const workflowPath = '.github/workflows/ci.yml';
const exactAdmission = 'node scripts/sales/identity-delivery-admission-v1.mjs --revision "$GITHUB_SHA"';
const producerCondition = "needs.validation_scope.outputs.mode == 'full' || needs.validation_scope.outputs.mode == 'sales-only'";
const lines = step => step.run?.split(/\r?\n/u) ?? [];

function verifyCoverage(workflow) {
  assert.equal(admissionCommand, exactAdmission);
  const producer = workflow.jobs.validate_sales_contracts;
  assert.equal(producer.if, producerCondition);
  assert.equal(producer['continue-on-error'], undefined);
  const checkout = producer.steps.find(step => step.uses?.startsWith('actions/checkout@'));
  assert.equal(checkout.with['fetch-depth'], 0);
  assert.equal(checkout.with.ref, undefined);
  const stages = producer.steps.filter(step => lines(step).some(line =>
    line.includes('scripts/sales/identity-delivery-admission-v1.mjs')));
  assert.equal(stages.length, 1);
  const [stage] = stages;
  assert.deepEqual(lines(stage).filter(line => line.includes('scripts/sales/identity-delivery-admission-v1.mjs')), [exactAdmission]);
  assert(lines(stage).includes(prepareCommand));
  assert.equal(stage.if, undefined);
  assert.equal(stage['continue-on-error'], undefined);
}

test('the Sales producer checks the exact CI revision under the source gate condition', () => {
  const workflow = current(workflowPath).toString('utf8');
  verifyCoverage(parse(workflow));
  for (const change of ['true', exactAdmission.replace('$GITHUB_SHA', 'HEAD')])
    assert.throws(() => verifyCoverage(parse(workflow.replace(exactAdmission, change))));
  const changedCondition = parse(workflow);
  changedCondition.jobs.validate_sales_contracts.if = "needs.validation_scope.outputs.mode == 'sales-only'";
  assert.throws(() => verifyCoverage(changedCondition));
  const disabledStage = parse(workflow);
  disabledStage.jobs.validate_sales_contracts.steps.find(step => lines(step).includes(exactAdmission)).if = false;
  assert.throws(() => verifyCoverage(disabledStage));
});
