import assert from 'node:assert/strict';
import { sourceCommit } from '../../scripts/identity/cash-and-results-admission-v1.mjs';
import test from 'node:test';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { jcs } from '../../scripts/catalog/security-v1-common.mjs';
import { beforeCashResults, cashResultsBase, cashResultsScope } from '../../tools/architecture/cash-and-results-history.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const previous = createGitReader()(fileURLToPath(root), cashResultsBase);
const source = createGitReader()(fileURLToPath(root), sourceCommit);
const json = path => JSON.parse(source(path));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const registry = 'registry/contracts.json';
const policy = json('identity/http/shared/v1/identity-cash-workloads-policy-v1.json');
const routes = [
  ['listCashRegisters', 'GET', 'cash-registers', 'finance', 'finance.cash.read'],
  ['getOpenCashShift', 'GET', 'cash-registers/{cash_register_id}/open-shift', 'finance-operational', 'finance.cash.read'],
  ['openCashShift', 'POST', 'cash-shifts', 'finance', 'finance.cash.open'],
  ['getCashPreparation', 'GET', 'cash-registers/{cash_register_id}/preparation', 'finance-cash-preparation', 'finance.cash.read'],
];

test('OAuth v8 preserves v7 and the old offer profile byte for byte in the predecessor', () => {
  const oldPath = 'identity/http/private/v7/identity-internal-auth-v7.yaml';
  assert(read(oldPath).equals(previous(oldPath)));
  const old = json(oldPath);
  const current = json('identity/http/private/v8/identity-internal-auth-v8.yaml');
  const post = api => api.paths['/internal/identity/oauth/token'].post;
  assert.equal(current.info.version, '8.0.0');
  assert.deepEqual(post(current)['x-cash-workloads'], {
    policy: { $ref: '../../shared/v1/identity-cash-workloads-policy-v1.json' },
    claims: { $ref: '../../shared/v1/identity-cash-workloads-v1.schema.json' },
  });
  delete post(current)['x-cash-workloads'];
  current.info = { ...current.info, version: old.info.version, description: old.info.description };
  post(current).description = post(old).description;
  current.components.headers.NoStore.description = old.components.headers.NoStore.description;
  assert.deepEqual(current, old);
});

test('each pair of server-selected profiles has one operation and an independent authorization', () => {
  assert.equal(policy.bindings.length, 8);
  assert.equal(new Set(policy.bindings.map(x => x.client_id)).size, 8);
  assert.equal(policy.production_enabled, false);
  assert.equal(policy.reuse.automatic_retry, false);
  assert.equal(policy.reuse.cache_decisions, false);
  assert.equal(policy.reuse.minimum_remaining_ms_exclusive, 2000);
  assert.equal(policy.reuse.shared_acquisitions, 1);
  assert.equal(policy.issuance.token_maximum_seconds, 300);
  const receiver = policy.receiver_profile;
  assert.equal(receiver.name, 'cash-workload-v1');
  assert.match(receiver.precedence, /Deny the legacy workload/);
  assert.match(receiver.unchanged, /workload AND delegation/);
  const examples = json('identity/fixtures/cash-workloads/v1/cases.json').tests.filter(x => x.valid);
  assert.equal(examples.length, 8);
  for (const [op, method, path, port, permission] of routes) {
    const profiles = policy.bindings.filter(x => x.operation === op);
    assert.deepEqual(profiles.map(({ caller, audience, method, path }) => [caller, audience, method, path]), [
      ['gateway-bff', 'finance.cash-workload', method, '/api/v1/finance/' + path],
      ['finance', 'identity-tenancy.cash-workload', 'POST', '/api/v1/internal/identity/' + port + '-authorizations'],
    ]);
    assert.equal(policy.receiving.permissions[op], permission);
    for (const profile of profiles) {
      const port = json(profile.port);
      const base = new URL(port.servers[0].url).pathname;
      assert(profile.path.startsWith(base + '/'));
      const operation = port.paths[profile.path.slice(base.length)][profile.method.toLowerCase()];
      const gateway = profile.caller === 'gateway-bff';
      assert.equal(operation.operationId, profile.port_operation);
      assert.equal(operation['x-caller'], profile.caller);
      assert.equal(operation['x-audience'], profile.previous_workload_audience);
      assert.equal(profile.previous_workload_audience, gateway ? 'finance.user-api' : 'identity-tenancy.finance-authority');
      assert.equal(profile.delegation_audience, 'finance.user-api');
      assert.notEqual(profile.delegation_audience, profile.audience);
      assert.deepEqual(operation.security, gateway ? [{ workload: [], delegation: [] }] : [{ workload: [] }]);
      const example = examples.find(x => x.description === profile.client_id).data;
      assert.deepEqual([example.caller, example.aud, example.cash_operation], [profile.caller, profile.audience, op]);
    }
  }
});

const specimen = json('sales/fixtures/integration/v1/normal.json');
for (const [owner, step] of [['inventory', specimen.stock], ['finance', specimen.finance]]) {
  test(owner + ' signed bytes bind the exact local step, outcome, owner, key and exclusive deadline', () => {
    const schema = json(owner + '/commands/v1/' + owner + '.signed-sale-result.v1.schema.json');
    const binding = schema['x-result-channel'];
    const flow = json(binding.extends);
    const channel = flow.channels.results;
    assert.equal(binding.channel, 'results');
    assert.equal(binding.address, channel.address);
    assert.equal(binding.sender, owner);
    assert.equal(binding.receiver, 'sales-pos');
    assert.equal(binding.message, owner + '.signed-sale-result.v1');
    assert.equal(binding.replaces, step.result.result_type);
    assert(Object.values(channel.messages).some(ref =>
      flow.components.messages[ref.$ref.split('/').at(-1)].name === binding.replaces));
    const rules = schema['x-verification'];
    assert.deepEqual(rules.generation_cutover, policy.generation_cutover);
    assert.equal(rules.maximum_wire_bytes, 131072);
    assert.equal(rules.maximum_lifetime_ms, 2000);
    for (const path of [rules.owner_result, rules.owner_consumer]) assert(read(path).equals(previous(path)));
    const data = json(owner + '/fixtures/signed-sale-result/v1/cases.json');
    const wire = data.tests[0].data;
    const key = createPublicKey({ key: data.verification_key, format: 'jwk' });
    const check = (message, now, generation, command, result, trusted = key) => {
      const { proof, signature } = message;
      const raw = Buffer.from(signature, 'base64url');
      assert.equal(Buffer.byteLength(jcs(message)) <= rules.maximum_wire_bytes, true);
      assert.equal(raw.length, 64);
      assert.equal(raw.toString('base64url'), signature);
      assert(verify(null, Buffer.from(jcs(proof)), trusted, raw), 'signature');
      assert.equal(proof.issuer, owner);
      assert.equal(proof.audience, 'sales-pos');
      assert.equal(proof.generation, generation);
      assert(proof.issued_ms <= now && now < proof.expires_ms && proof.expires_ms - proof.issued_ms <= 2000);
      const purpose = owner + '.sale-result-command.v1';
      assert.equal(rules.command_digest_purpose, purpose);
      const command_digest = hash(jcs({ command, purpose }));
      assert.equal(proof.binding.command_digest, command_digest, 'durable digest');
      const { command_fingerprint, ...coordinates } = step.authority_query;
      assert.notEqual(command_digest, command_fingerprint);
      assert.deepEqual(proof.binding, { ...coordinates, sale_id: command.payload.context.sale_id, command_digest });
      assert.equal(proof.original, JSON.stringify(result));
      assert.equal(result.command_id, proof.binding.command_id);
      assert.equal(result.producer, owner);
      assert.deepEqual(result.payload.context, command.payload.context);
    };
    const { command, result } = step;
    const start = wire.proof.issued_ms;
    const dispatch = (address, message) => {
      assert.equal(address, binding.address, 'owner channel');
      if (!Object.hasOwn(message, 'proof') && !Object.hasOwn(message, 'signature')) {
        assert.deepEqual(message, result, 'legacy result');
        return 'authenticated reconciliation';
      }
      assert.deepEqual(Object.keys(message).sort(), ['proof', 'signature'], 'signed envelope');
      check(message, start, 1, command, result);
      return 'verified';
    };
    assert.equal(dispatch(binding.address, wire), 'verified');
    assert.equal(dispatch(binding.address, result), 'authenticated reconciliation');
    const otherOwner = owner === 'finance' ? 'inventory' : 'finance';
    const otherFlow = json(otherOwner + '/events/v1/' + otherOwner + '-flow-v1.asyncapi.yaml');
    assert.throws(() => dispatch(otherFlow.channels.results.address, wire), /owner channel/);
    for (const extra of [{ proof: wire.proof }, { signature: wire.signature }, wire]) {
      assert.throws(() => dispatch(binding.address, { ...result, ...extra }), /signed envelope/);
    }
    assert.throws(() => dispatch(binding.address, { ...wire, signature: 'A'.repeat(86) }), /signature/);
    if (owner === 'inventory') {
      assert(Object.hasOwn(channel.messages, 'inventory_compensate-sale-stock_result_v1'));
      assert.notEqual(binding.replaces, 'inventory.compensate-sale-stock.result.v1');
    }
    check(wire, start, 1, command, result);
    assert.throws(() => check(data.reject_ephemeral_digest, start, 1, command, result), /durable digest/);
    check(wire, start + 1999, 1, command, result);
    for (const time of [start - 1, start + 2000]) assert.throws(() => check(wire, time, 1, command, result));
    assert.throws(() => check(wire, start, 2, command, result));
    for (const field of Object.keys(wire.proof)) {
      const altered = structuredClone(wire);
      altered.proof[field] = null;
      assert.throws(() => check(altered, start, 1, command, result), /signature/);
    }
    const changed = structuredClone(command);
    changed.payload.context.organization_id = 'other';
    assert.throws(() => check(wire, start, 1, changed, result));
    assert.throws(() => check(wire, start, 1, command, { ...result, status: 'failed' }));
    const other = owner === 'finance' ? 'inventory' : 'finance';
    const wrong = json(other + '/fixtures/signed-sale-result/v1/cases.json').verification_key;
    assert.throws(() => check(wire, start, 1, command, result, createPublicKey({ key: wrong, format: 'jwk' })), /signature/);
  });
}

test('eight new intentions only, indexes are derived, previous consumers preserved', () => {
  const next = json(registry);
  const prior = JSON.parse(previous(registry));
  const additions = next.planned.splice(prior.planned.length);
  assert.deepEqual(next, prior);
  assert.equal(additions.length, 8);
  assert.equal(new Set(additions.map(row => row.path)).size, 8);
  for (const row of additions) {
    assert.equal(row.materializeIn, 'F1-OPT-14B');
    assert.equal(row.status, 'planned');
    assert(read(row.path).length > 0);
  }
  for (const domain of ['identity', 'finance', 'inventory']) {
    assert.deepEqual(json(domain + '/index.json'), domainIndex(json(registry), domain));
  }
});

test('successor projections require exact bytes in Git, complete metadata, and local-only CRLF', () => {
  const allowed = new Set();
  const live = read(registry);
  const { registry: projected } = cashResultsScope(allowed, live, read, { local: true });
  assert(projected.equals(previous(registry)));
  for (const path of [registry, ...['identity', 'inventory', 'finance'].flatMap(d => [d + '/index.json', d + '/README.md'])]) {
    assert(allowed.has(path));
    const lf = Buffer.from(read(path).toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
    const crlf = Buffer.from(lf.toString('latin1').replaceAll('\n', '\r\n'), 'latin1');
    assert(beforeCashResults(path, lf).equals(previous(path)));
    assert.strictEqual(beforeCashResults(path, crlf), crlf);
    assert.equal(beforeCashResults(path, crlf, { local: true }) === crlf, process.platform !== 'win32');
    const drift = Buffer.concat([lf, Buffer.from(' ')]);
    assert.strictEqual(beforeCashResults(path, drift, { local: true }), drift);
    if (path !== registry) assert.throws(() => cashResultsScope(new Set(), live,
      file => file === path ? drift : read(file), { local: true }), /SOURCE_DRIFT/);
  }
});
