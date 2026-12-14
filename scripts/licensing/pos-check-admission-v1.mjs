import { beforePosConsumers, checkPosConsumers, posConsumerBase } from '../../tools/architecture/pos-consumers.mjs';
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

export const sourceCommit = 'be8fa2bb59960ae784701bfdda9b06da06b4d37b';
export const registryPath = 'registry/contracts.json';
export const indexes = ['licensing/index.json','identity/index.json'];
export const initialPaths = [
  "registry/contracts.json",
  "licensing/index.json",
  "identity/index.json",
  ".github/workflows/ci.yml",
  "scripts/licensing/pos-check-admission-v1.mjs",
  "test/licensing/pos-check-admission-v1.test.mjs",
  "tools/architecture/pos-check-history.mjs",
  "tools/architecture/validation-history.mjs",
  "tools/architecture/validation-tooling.json",
  "test/identity/catalog-sale-offer-delegation-v1.test.mjs",
  "test/sales/checkout-context-v1.test.mjs"
];
const specifications = [
  [
    "identity.internal-auth.v9",
    "identity/http/private/v9/identity-internal-auth-v9.yaml",
    "http-private",
    [
      "issueInternalServiceToken",
      "getInternalIdentityJwks"
    ]
  ],
  [
    "identity.pos-check.claims.v1",
    "identity/http/shared/v1/identity-pos-check-v1.schema.json",
    "schema",
    []
  ],
  [
    "licensing.pos-check.v1",
    "licensing/http/private/v1/licensing-pos-check-v1.yaml",
    "http-private",
    [
      "checkPosAssignment"
    ]
  ],
  [
    "licensing.pos-check.fixtures.v1",
    "licensing/fixtures/pos-check/v1/cases.json",
    "validation",
    []
  ]
];
const ids = specifications.map(row=>row[0]);
const root = fileURLToPath(new URL('../../', import.meta.url));
const reader = createGitReader();
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const full = value => typeof value === 'string' && /^[a-f0-9]{40}$/u.test(value);

export function expectedMetadata(source) {
  const before = JSON.parse(source(registryPath));
  const plans = before.planned.filter(row => row.materializeIn === 'F1-OPT-15C' || ids.includes(row.id));
  assert.deepEqual(plans.map(row => [row.id,row.path,row.operations]), specifications.map(([id,path,,ops])=>[id,path,ops]), 'POS_CHECK_INTENTIONS');
  const previous = before.contracts.find(row => row.id === 'identity.internal-auth.v8');
  const additions = plans.map(({ id, path, owner, domain, version, operations }, i) => ({
    id, domain, surface: specifications[i][2], owner, status: 'active', capability: domain+'.pos-check',
    purpose: 'Separate renewable signed POS eligibility (up to 24 hours) from operation authority and coordinate withdrawal.',
    reasonForChange: 'Avoid per-sale Licensing calls while retaining current permissions and exclusive POS assignment.',
    retirement: 'Fence or expire outstanding grants and drain requests before retirement. Preserve prior clients and recovery.',
    version, path, commit: sourceCommit, tag: null, tagObject: null, sha256: sha256(source(path)),
    operations, uriMappings: i === 0 ? previous.uriMappings : [],
  }));
  const registry = { ...before, contracts: [...before.contracts, ...additions],
    planned: before.planned.filter(row => !ids.includes(row.id)) };
  return new Map([[registryPath, encode(registry)], ...indexes.map(path=>[path,encode(domainIndex(registry,path.split('/')[0]))])]);
}

function verifyLineage(directory, finalRevision, expected) {
  const git = (...args) => execFileSync('git', ['-C', directory, '--no-replace-objects', ...args],
    { encoding: 'utf8', windowsHide: true }).trim();
  const [initial] = git('rev-list', '--first-parent', '--ancestry-path', '--reverse',
    sourceCommit + '..' + finalRevision).split(/\r?\n/u);
  assert(full(initial) && git('rev-list', '--parents', '-n', '1', initial) === initial + ' ' + sourceCommit,
    'POS_CHECK_INITIAL_LINEAGE');
  const paths = git('diff', '--no-renames', '--name-only', '-z', sourceCommit, initial).split('\0').filter(Boolean);
  assert.deepEqual(paths.sort(), [...initialPaths].sort(), 'POS_CHECK_INITIAL_PATHS');
  if (initial !== finalRevision) {
    const read = reader(directory, initial);
    for (const [path, bytes] of expected)
      assert(read(path).equals(bytes), 'POS_CHECK_INITIAL_METADATA:' + path);
  }
}

export function verifyAdmission({ directory = root, finalRevision = null, readCurrent } = {}) {
  assert(finalRevision === null || full(finalRevision), 'POS_CHECK_REVISION');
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
  const authorities = [
    'identity/http/private/v5/identity-sales-continuation-authority-v5.yaml',
    'identity/http/private/v1/identity-finance-authority-v1.yaml',
    'identity/http/shared/v1/identity-branch-time-zone-policy-v1.json',
    'identity/http/shared/v1/identity-cash-workloads-policy-v1.json',
    'identity/http/private/v8/identity-internal-auth-v8.yaml',
    'licensing/commands/v1/licensing.pos-assignment.v1.schema.json',
    'licensing/commands/v1/licensing.pos-assignment.result.v1.schema.json',
    'identity/http/shared/v1/identity-finance-authority-policy-v1.json',
    'identity/http/private/v4/identity-sales-entry-authority-v4.yaml',
    'identity/http/private/v3/identity-sales-temporal-authority-v3.yaml',
    'identity/http/shared/v1/identity-finance-authority-v1.schema.json',
    'identity/http/shared/v2/identity-sales-authority-v2.schema.json'];
  const dependencies = new Set();
  for (const path of authorities) {
    const descriptor = registry.contracts.find(row => row.path === path);
    assert(descriptor, 'POS_CHECK_AUTHORITY_MISSING:' + path);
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
      'licensing/fixtures/pos-assignment/v1/cases.json', 'scripts/licensing/validate-pos-check-v1.sh',
      ...dependencies,
    ],
    registrySha256: sha256(metadata.get(registryPath)),
    projectMetadata(path, bytes) {
      bytes = beforePosConsumers(path, bytes, {local: finalRevision === null});
      if (metadata.has(path)) assert(bytes.equals(metadata.get(path)), 'POS_CHECK_METADATA:' + path);
      return bytes;
    },
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert(args.length === 0 || (args.length === 2 && args[0] === '--revision' && full(args[1])));
  if (args[1]) {
    execFileSync('git', ['-C', root, '--no-replace-objects', 'merge-base', '--is-ancestor', posConsumerBase, args[1]]);
    // The original POS admission predates the consumer refresh. Descendants require all pins.
    if (args[1] !== posConsumerBase) checkPosConsumers(reader(root, args[1]));
  } else checkPosConsumers(path => readFileSync(resolve(root, path)), {local: true});
  console.log(JSON.stringify(verifyAdmission({ finalRevision: args[1] ?? null })));
}
