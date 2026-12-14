import { beforePosConsumers } from '../../tools/architecture/pos-consumers.mjs';
import { beforePosCheck } from '../../tools/architecture/pos-check-history.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { resolveSelection } from '../../tools/architecture/graph.mjs';
import { verifyJointDelivery } from '../../tools/architecture/joint-delivery.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

export const sourceCommit = 'a96bff74d8fbbb481af0e1fe217c19dd788bd7ec';
export const registryPath = 'registry/contracts.json';
export const indexPath = 'licensing/index.json';
export const workflowPath = '.github/workflows/ci.yml';
export const initialPaths = [
  registryPath, indexPath, workflowPath,
  'scripts/licensing/pos-assignment-admission-v1.mjs',
  'test/licensing/pos-assignment-admission-v1.test.mjs',
  'test/licensing/pos-assignment-v1.test.mjs',
  'tools/architecture/pos-assignment-history.mjs',
  'tools/architecture/validation-history.mjs',
  'tools/architecture/validation-tooling.json',
];
const root = fileURLToPath(new URL('../../', import.meta.url));
const reader = createGitReader();
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const specifications = [
  ['licensing.pos-assignment.v1', 'licensing/commands/v1/licensing.pos-assignment.v1.schema.json'],
  ['licensing.pos-assignment.result.v1', 'licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json'],
  ['licensing.pos-assignment.fixtures.v1', 'licensing/fixtures/pos-assignment/v1/cases.json'],
];
const ids = specifications.map(([id]) => id);
const full = value => typeof value === 'string' && /^[a-f0-9]{40}$/u.test(value);

export function expectedMetadata(source) {
  const before = JSON.parse(source(registryPath));
  const plans = before.planned.filter(row => row.materializeIn === 'F1-OPT-15A' || ids.includes(row.id));
  assert.deepEqual(plans.map(p => [p.id, p.path]), specifications, 'POS_INTENTIONS');
  const additions = plans.map(({ id, path }, i) => ({
    id, domain: 'licensing', surface: i === 2 ? 'validation' : 'commands',
    owner: 'licensing', status: 'active', capability: 'licensing.pos-assignment',
    purpose: 'Bind an organization quota and an exclusive POS assignment to the exact device and operation.',
    reasonForChange: 'Support additional POS independent of Pro while retaining the free base slot.',
    retirement: 'Preserve existing assignments, idempotency, audit and reconciliation before retiring v1.',
    version: 'v1', path, commit: sourceCommit, tag: null, tagObject: null,
    sha256: sha256(source(path)), operations: [], uriMappings: [],
  }));
  const registry = { ...before, contracts: [...before.contracts, ...additions],
    planned: before.planned.filter(row => !ids.includes(row.id)) };
  return new Map([[registryPath, encode(registry)], [indexPath, encode(domainIndex(registry, 'licensing'))]]);
}

function verifyLineage(directory, finalRevision, expected) {
  const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
    { encoding: 'utf8', windowsHide: true }).trim();
  const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
    sourceCommit + '..' + finalRevision).split(/\r?\n/u);
  assert(full(initial) && git('rev-list', '--parents', '-n', '1', initial) === initial + ' ' + sourceCommit,
    'POS_INITIAL_LINEAGE');
  const paths = git('diff', '--no-renames', '--name-only', '-z', sourceCommit, initial).split('\0').filter(Boolean);
  assert.deepEqual(paths.sort(), [...initialPaths].sort(), 'POS_INITIAL_PATHS');
  if (initial !== finalRevision) {
    const read = reader(directory, initial);
    for (const [path, bytes] of expected)
      assert(read(path).equals(bytes), 'POS_INITIAL_METADATA:' + path);
  }
}

export function verifyAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || full(finalRevision), 'POS_REVISION');
  assert(finalRevision === null || !readCurrent, 'JOINT_MIXED_READERS');
  const source = reader(directory, sourceCommit);
  const metadata = expectedMetadata(source);
  if (finalRevision !== null) verifyLineage(directory, finalRevision, metadata);
  const local = path => {
    const bytes = readFileSync(resolve(directory, path));
    return process.platform === 'win32'
      ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n', '\n'), 'latin1') : bytes;
  };
  const registry = JSON.parse(metadata.get(registryPath));
  const authorities = ['identity/http/shared/v1/identity-finance-authority-v1.schema.json',
    'identity/http/shared/v2/identity-sales-authority-v2.schema.json'];
  const dependencies = new Set();
  for (const path of authorities) {
    const descriptor = registry.contracts.find(row => row.path === path);
    assert(descriptor, 'POS_AUTHORITY_MISSING:' + path);
    const selection = resolveSelection(source, descriptor, {
      version: descriptor.version, operations: [], pointers: [''],
    }, registry);
    for (const file of selection.files) dependencies.add(file.path);
  }
  return verifyJointDelivery({ root: directory,
    projectConsumer: (file, bytes) => beforePosConsumers(file, bytes, {local: finalRevision === null}), sourceCommit, finalRevision, admittedIds: ids,
    readCurrent: finalRevision === null ? readCurrent ?? local : undefined,
    semanticPaths: [
      'licensing/README.md', 'scripts/catalog/security-v1-common.mjs',
      'scripts/licensing/prepare-pos-assignment-v1.mjs', 'scripts/licensing/validate-pos-assignment-v1.sh',
      ...dependencies,
    ],
    registrySha256: sha256(metadata.get(registryPath)),
    projectMetadata(path, bytes) {
      bytes = beforePosCheck(path, bytes, { local: finalRevision === null });
      if (metadata.has(path)) assert(bytes.equals(metadata.get(path)), 'POS_METADATA:' + path);
      return bytes;
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && full(args[1])));
  console.log(JSON.stringify(verifyAdmission({ finalRevision: args[1] ?? null })));
}
