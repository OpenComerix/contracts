import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { worktreeReader } from '../../tools/architecture/graph.mjs';
import { projectSaleOfferDelegationSource } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { encode, registryPath, sourceCommit, verifyCashPreparationAdmission } from '../../scripts/finance/cash-preparation-admission-v1.mjs';
import { planned, policy } from '../../scripts/finance/cash-preparation-source-v1.mjs';

const root = join(import.meta.dirname, '../..');
const current = worktreeReader(root);

test('local admission covers all eight roots with one read per input', () => {
  const seen = new Set();
  const proof = verifyCashPreparationAdmission({ readCurrent: file => {
    assert(!seen.has(file), file);
    seen.add(file);
    return current(file);
  } });
  assert.deepEqual(proof.admittedIds, planned.map(row => row.id));
  assert.equal(proof.currentReads, seen.size);
  assert.equal(proof.evidence, 'local-candidate');
  assert.equal(proof.publication, 'unverified');
  for (const file of [policy, 'identity/http/shared/v1/identity-operational-context-policy-v1.json',
    'finance/http/public/v1/finance-browser-reads-v1.yaml', 'scripts/finance/schema-v1.mjs'])
    assert(seen.has(file), file);
});

test('admission rejects a changed descriptor, semantic dependency, consumer pin or index', () => {
  const altered = file => Buffer.concat([current(file), Buffer.from(' ')]);
  const registry = JSON.parse(current(registryPath));
  registry.contracts.find(row => row.id === planned[0].id).uriMappings = [];
  const semantic = 'identity/http/shared/v1/identity-operational-context-policy-v1.json';
  const consumer = 'registry/consumers/finance.json';
  for (const [file, replacement, error] of [
    [registryPath, encode(registry), /JOINT_REGISTRY_HASH/],
    [semantic, altered(semantic), /JOINT_CLOSURE/],
    [consumer, altered(consumer), /JOINT_CONSUMER/],
    ['identity/index.json', Buffer.from('{}'), /JOINT_INDEX/],
  ]) {
    assert.throws(() => verifyCashPreparationAdmission({
      readCurrent: name => name === file ? replacement : current(name),
    }), error, file);
  }
});

test('Git requires a direct B with exact registry and indexes and preserves source bytes', async t => {
  const parent = realpathSync(tmpdir());
  const directory = mkdtempSync(join(parent, 'oc-cash-preparation-admission-'));
  t.after(() => {
    const target = realpathSync(directory);
    assert.equal(dirname(target), parent);
    assert(basename(target).startsWith('oc-cash-preparation-admission-'));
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
  const commit = (tree, base) => git(['commit-tree', tree, '-p', base, '-m', 'Synthetic cash preparation admission']);
  const treeWith = (base, entries) => {
    git(['read-tree', base]);
    for (const [file, bytes] of entries) {
      const blob = git(['hash-object', '-w', '--stdin'], bytes);
      git(['update-index', '--add', '--cacheinfo', '100644', blob, file]);
    }
    return git(['write-tree']);
  };

  const metadata = [registryPath, 'finance/index.json', 'identity/index.json'];
  const historical = file => projectSaleOfferDelegationSource(file, current(file), { local: true });
  const treeB = treeWith(sourceCommit, metadata.map(file => [file, historical(file)]));
  const b = commit(treeB, sourceCommit);
  const verify = finalRevision => verifyCashPreparationAdmission({ directory, finalRevision });
  assert.equal(verify(b).checkedCommit, b);
  assert.equal(verify(b).evidence, 'git-revision');
  assert.throws(() => verify(sourceCommit), /CASH_PREPARATION_ADMISSION_LINEAGE/);
  const crlf = file => Buffer.from(historical(file).toString('latin1').replace('\n', '\r\n'), 'latin1');
  const wrong = (file, bytes) => commit(treeWith(b, [[file, bytes]]), sourceCommit);
  const invalidB = wrong(registryPath, crlf(registryPath));
  assert.throws(() => verify(invalidB), /CASH_PREPARATION_INITIAL_REGISTRY/);
  assert.throws(() => verify(commit(treeB, invalidB)), /CASH_PREPARATION_INITIAL_REGISTRY/);
  assert.throws(() => verify(wrong('finance/index.json', crlf('finance/index.json'))), /CASH_PREPARATION_INITIAL_INDEX/);
  const invalidSource = wrong(policy, crlf(policy));
  assert.throws(() => verify(commit(treeB, invalidSource)), /CASH_PREPARATION_INITIAL_PATHS/);
  const altered = commit(treeWith(b, [[policy, crlf(policy)]]), b);
  assert.throws(() => verify(altered), /JOINT_CLOSURE/);

  await t.test('Git requires canonical bytes for both indexes in a descendant of B', () => {
    const unchanged = commit(treeB, b);
    assert.equal(verify(unchanged).checkedCommit, unchanged);
    for (const domain of ['finance', 'identity']) {
      const file = domain + '/index.json';
      const original = historical(file);
      const altered = Buffer.concat([original, Buffer.from(' ')]);
      assert.deepEqual(JSON.parse(altered), JSON.parse(original));
      const changed = commit(treeWith(b, [[file, altered]]), b);
      assert.throws(() => verify(changed), { message: 'CASH_PREPARATION_FINAL_INDEX:' + domain });
    }
  });
});
