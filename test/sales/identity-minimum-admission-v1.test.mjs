import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import test from 'node:test';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import {
  admittedIds, expectedIdentityMinimumRegistry, sourceCommit, verifyIdentityMinimumAdmission,
} from '../../scripts/sales/identity-minimum-admission-v1.mjs';
import { nativeCommand, prepareCommand } from '../../scripts/sales/identity-minimum-source-v1.mjs';
import { beforeIdentityDeliverySource } from '../../scripts/sales/identity-minimum-history-v1.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const source = createGitReader()(root, sourceCommit);
const current = file => readFileSync(new URL('../../' + file, import.meta.url));
const registryPath = 'registry/contracts.json';
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const appendSpace = bytes => Buffer.concat([bytes, Buffer.from(' ')]);

test('the eight selected descriptors and derived indexes bind the immutable source', () => {
  const before = JSON.parse(source(registryPath));
  const registry = expectedIdentityMinimumRegistry(source);
  assert.deepEqual(JSON.parse(beforeIdentityDeliverySource(registryPath, current(registryPath))), registry);
  assert.deepEqual(registry.contracts.slice(0, before.contracts.length), before.contracts);
  assert.deepEqual(registry.contracts.slice(before.contracts.length).map(row => row.id), admittedIds);
  assert.deepEqual(registry.planned, before.planned.filter(row => !admittedIds.includes(row.id)));
  for (const domain of ['identity', 'sales']) {
    const path = domain + '/index.json';
    assert.deepEqual(JSON.parse(beforeIdentityDeliverySource(path, current(path))), domainIndex(registry, domain));
  }

  for (const id of ['sales.finalization-entry.http.v5', 'identity.workload-token-reuse.schema.v5']) {
    const descriptor = registry.contracts.find(row => row.id === id);
    const selection = { version: descriptor.version, operations: [], pointers: [''] };
    assert.throws(() => resolveSelection(source,
      { ...descriptor, uriMappings: descriptor.uriMappings.slice(1) }, selection, registry),
    /Unmapped external reference/);
  }
  assert.throws(() => expectedIdentityMinimumRegistry(file => {
    if (file !== registryPath) return source(file);
    const planned = structuredClone(before);
    planned.planned.find(row => row.id === admittedIds[0]).operations = ['someOtherOperation'];
    return encode(planned);
  }), /IDENTITY_MINIMUM_ADMISSION_INTENTIONS/);
});

test('the candidate reader rejects tampering with admission, source, semantic inputs and consumers', () => {
  const proof = verifyIdentityMinimumAdmission({ readCurrent: current });
  assert.equal(proof.checkedCommit, null);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  assert.deepEqual(proof.admittedIds, admittedIds);

  const alteredIndex = bytes => {
    const index = JSON.parse(bytes);
    index.contracts.pop();
    return encode(index);
  };
  for (const [file, change, error] of [
    [registryPath, appendSpace, /JOINT_REGISTRY_HASH/],
    ['identity/http/shared/v5/identity-workload-token-reuse-policy-v5.json', appendSpace, /JOINT_CLOSURE:/],
    ['finance/commands/v1/finance.record-sale-cash.v1.schema.json', appendSpace, /JOINT_CLOSURE:/],
    ['sales/fixtures/validation/v2/authority-finalizeonlinesale.json', appendSpace, /JOINT_CLOSURE:/],
    ['registry/consumers/sales-pos.json', appendSpace, /JOINT_CONSUMER:/],
    ['identity/index.json', alteredIndex, /JOINT_INDEX/],
  ]) {
    assert.throws(() => verifyIdentityMinimumAdmission({
      readCurrent: name => name === file ? change(current(name)) : current(name),
    }), error, file);
  }
  assert.throws(() => verifyIdentityMinimumAdmission({ finalRevision: sourceCommit, readCurrent: current }),
    /JOINT_MIXED_READERS/);
  assert.throws(() => verifyIdentityMinimumAdmission({ finalRevision: 'HEAD' }),
    /IDENTITY_MINIMUM_FINAL_REVISION/);
});

test('the named Git revision verifies independently of HEAD and requires an initial direct admission', t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-identity-minimum-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(target, directory);
    assert.equal(dirname(target), parent);
    rmSync(target, { recursive: true });
  });
  const git = (...args) => execFileSync('git', [
    '-C', directory, '-c', 'core.autocrlf=false', '-c', 'commit.gpgsign=false',
    '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', ...args,
  ], { encoding: 'utf8', windowsHide: true }).trim();
  const objects = execFileSync('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-path', 'objects'],
    { encoding: 'utf8', windowsHide: true }).trim();
  git('init', '-q', '-b', 'fixture');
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
  const expected = expectedIdentityMinimumRegistry(source);
  put(registryPath, encode(expected));
  for (const domain of ['identity', 'sales'])
    put(domain + '/index.json', encode(domainIndex(expected, domain)));

  const tree = git('write-tree');
  const commit = (treeId, parentId, message) => git('commit-tree', treeId, '-p', parentId, '-m', message);
  const admitted = commit(tree, sourceCommit, 'Synthetic direct admission');
  const correction = commit(tree, admitted, 'Synthetic successor with identical admission');
  for (const revision of [admitted, correction]) {
    const proof = verifyIdentityMinimumAdmission({ directory, finalRevision: revision });
    assert.equal(proof.checkedCommit, revision);
    assert.equal(proof.evidence, 'git-revision');
    assert.equal(proof.publication, 'unverified');
    assert.equal(git('rev-parse', 'HEAD'), older);
  }
  assert.throws(() => verifyIdentityMinimumAdmission({ directory, finalRevision: sourceCommit }),
    /IDENTITY_MINIMUM_ADMISSION_LINEAGE/);
  const missingAdmission = commit(git('rev-parse', sourceCommit + '^{tree}'), sourceCommit,
    'Synthetic first child missing admission');
  const delayed = commit(tree, missingAdmission, 'Synthetic late admission');
  assert.throws(() => verifyIdentityMinimumAdmission({ directory, finalRevision: delayed }),
    /IDENTITY_MINIMUM_INITIAL_ADMISSION/);

  const contract = 'identity/http/private/v4/identity-sales-entry-authority-v4.yaml';
  put(contract, appendSpace(source(contract)));
  const tampered = commit(git('write-tree'), admitted, 'Synthetic source drift');
  assert.throws(() => verifyIdentityMinimumAdmission({ directory, finalRevision: tampered }),
    /JOINT_CLOSURE:identity\/http\/private\/v4\/identity-sales-entry-authority-v4\.yaml/);
});

const admission = 'node scripts/sales/identity-minimum-admission-v1.mjs --revision "$GITHUB_SHA"';

function verifyCoverage(workflow) {
  const producer = workflow.jobs.validate_sales_contracts;
  const native = workflow.jobs.validate_sales_schema;
  const full = "needs.validation_scope.outputs.mode == 'full'";
  assert.equal(producer.if, full + " || needs.validation_scope.outputs.mode == 'sales-only'");
  assert.equal(native.if, full);
  assert(native.needs.includes('validate_sales_contracts'));

  const exactLine = (step, command) => step.run?.split('\n').includes(command);
  const commands = [
    [producer, step => exactLine(step, prepareCommand)],
    [producer, step => exactLine(step, admission)],
    [native, step => step.run?.startsWith('docker run ') &&
      step.run.includes('ghcr.io/sourcemeta/jsonschema:v16.10.0') &&
      step.run.endsWith("-ec '" + nativeCommand + "'")],
  ];
  for (const [job, matches] of commands) {
    const steps = job.steps.filter(matches);
    assert.equal(steps.length, 1);
    assert.equal(job['continue-on-error'], undefined);
    assert.equal(steps[0]['continue-on-error'], undefined);
    assert.equal(steps[0].if, undefined);
  }

  assert(producer.steps.some(step => step.run?.includes('for path in .ci-artifacts/sales-v2-*/; do')));
  assert(producer.steps.some(step => step.uses?.startsWith('actions/upload-artifact@') &&
    step.with?.name === 'validate_sales_contracts' && step.with?.['if-no-files-found'] === 'error'));
  assert(native.steps.some(step => step.uses?.startsWith('actions/download-artifact@') &&
    step.with?.name === 'validate_sales_contracts'));
  assert(native.steps.some(step => step.run === 'tar -xzf "$RUNNER_TEMP/validate_sales_contracts/artifacts.tgz"'));
}

test('full CI checks the exact admission revision and transfers the required native fixtures', () => {
  const text = current('.github/workflows/ci.yml').toString();
  verifyCoverage(parse(text));
  for (const command of [admission, prepareCommand, nativeCommand]) {
    assert.throws(() => verifyCoverage(parse(text.replace(command, 'true'))));
  }
  assert.throws(() => verifyCoverage(parse(text.replace(admission, admission.replace('$GITHUB_SHA', 'HEAD')))));
  const conditional = parse(text);
  conditional.jobs.validate_sales_contracts.steps.find(step => step.run?.includes(admission)).if = false;
  assert.throws(() => verifyCoverage(conditional));
  const missingDownload = parse(text);
  missingDownload.jobs.validate_sales_schema.steps =
    missingDownload.jobs.validate_sales_schema.steps.filter(step => !step.uses?.startsWith('actions/download-artifact@'));
  assert.throws(() => verifyCoverage(missingDownload));
});
