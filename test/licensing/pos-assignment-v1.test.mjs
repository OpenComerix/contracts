import { beforeTaxProfile } from '../../tools/architecture/tax-profile-history.mjs';
import { posConsumerPaths } from '../../tools/architecture/pos-consumers.mjs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { jcs } from '../../scripts/catalog/security-v1-common.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { assignmentBase, assignmentScope, beforeAssignment } from '../../tools/architecture/pos-assignment-history.mjs';

const root = join(import.meta.dirname, '../..');
const read = file => beforeTaxProfile(file, readFileSync(join(root, file)), { local: true });
import { sourceCommit } from '../../scripts/licensing/pos-assignment-admission-v1.mjs';
const source = createGitReader()(root, sourceCommit);
const prior = createGitReader()(root, assignmentBase);
const registry = 'registry/contracts.json';
const index = 'licensing/index.json';
const fixtures = JSON.parse(source('licensing/fixtures/pos-assignment/v1/cases.json'));
const outcome = {
  grant_extra: 'granted', revoke_extra: 'withdrawn', reserve: 'reserved', activate: 'active',
  transfer: 'reserved', release: 'released', revoke: 'revoked', check: 'eligible',
};
const digest = command => createHash('sha256').update(jcs(command)).digest('hex');

function matches(command, result) {
  assert.equal(command.contract, 'licensing.pos-assignment.v1');
  assert.equal(result.contract, 'licensing.pos-assignment.result.v1');
  for (const field of ['command_id', 'organization_id', 'action']) assert.equal(result[field], command[field]);
  assert.equal(result.command_sha256, digest(command));
  const { data, action } = command;
  if (action === 'transfer') assert.notEqual(data.device_id, data.replacement_device_id);
  if (action === 'grant_extra') assert(Date.parse(data.valid_from) < Date.parse(data.valid_until));
  if (result.outcome === 'denied' || result.outcome === 'unknown') {
    assert.equal(result.outcome === 'unknown', result.reason === 'unavailable');
    assert(result.reason && !Object.hasOwn(result, 'data'));
    return;
  }
  assert.equal(result.outcome, outcome[action]);
  if (data.grant_id) return assert.deepEqual(result.data, { grant_id: data.grant_id });
  assert.equal(result.data.branch_id, data.branch_id);
  assert.equal(result.data.pos_id, data.pos_id);
  if (action === 'transfer') {
    assert.equal(result.data.device_id, data.replacement_device_id);
    assert.notEqual(result.data.assignment_id, data.assignment_id);
    assert(result.data.generation > data.generation);
  } else {
    assert.equal(result.data.device_id, data.device_id);
    if (action !== 'reserve') {
      assert.equal(result.data.generation, data.generation);
      assert.equal(result.data.assignment_id, data.assignment_id);
    }
  }
}

test('eight command families bind the complete request to the response, including denials', () => {
  const positive = suite => fixtures[suite].tests.filter(t => t.valid).map(t => t.data);
  const commands = positive('command');
  assert.deepEqual([...new Set(commands.map(c => c.action))].sort(), Object.keys(outcome).sort());
  const results = positive('result');
  assert.deepEqual(commands.filter(c => c.action === 'check').map(c => c.data.operation_id),
    ['finalizeOnlineSale', 'openCashShift', 'createPosCashRegister']);
  for (const c of commands) assert(results.some(r => r.outcome === outcome[r.action] && r.command_id === c.command_id));
  assert.deepEqual([...new Set(results.filter(r => r.outcome === outcome[r.action]).map(r => r.action))].sort(), Object.keys(outcome).sort());
  assert(results.some(r => r.outcome === 'denied'));
  assert(results.some(r => r.outcome === 'unknown'));
  for (const result of results) {
    const command = commands.find(c => c.command_id === result.command_id);
    matches(command, result);
    const bad = value => assert.throws(() => matches(command, value));
    bad({ ...result, command_sha256: '0'.repeat(64) });
    for (const key of ['organization_id', 'command_id', 'action', 'outcome']) bad({ ...result, [key]: 'other' });
    if (result.outcome === 'denied' || result.outcome === 'unknown') {
      bad({ ...result, data: command.data });
      bad({ ...result, outcome: result.outcome === 'denied' ? 'unknown' : 'denied' });
      continue;
    }
    for (const key of Object.keys(result.data)) {
      if (command.action === 'reserve' && ['assignment_id', 'generation'].includes(key)) continue;
      bad({ ...result, data: { ...result.data, [key]: command.action === 'transfer' &&
        ['generation', 'assignment_id', 'device_id'].includes(key) ? command.data[key] : 'other' } });
    }
    if (command.action === 'check') {
      for (const key of ['operation_id', 'canonicalization_version', 'request_hash', 'actor_id']) {
        const replay = structuredClone(command);
        (key === 'actor_id' ? replay : replay.data)[key] = 'other';
        assert.throws(() => matches(replay, result));
      }
    }
    const changed = structuredClone(command);
    if (changed.action === 'transfer') changed.data.replacement_device_id = changed.data.device_id;
    else if (changed.action === 'grant_extra') changed.data.valid_until = changed.data.valid_from;
    else continue;
    assert.throws(() => matches(changed, { ...result, command_sha256: digest(changed) }));
  }
});

test('only three Licensing intentions, new domain index and no rewriting prior owners', () => {
  const next = JSON.parse(source(registry));
  const previous = JSON.parse(prior(registry));
  assert.deepEqual(JSON.parse(source(index)), domainIndex(next, 'licensing'));
  const plans = next.planned.splice(previous.planned.length);
  assert.deepEqual(next, previous);
  assert.deepEqual(plans.map(p => p.id), ['licensing.pos-assignment.v1',
    'licensing.pos-assignment.result.v1', 'licensing.pos-assignment.fixtures.v1']);
  for (const p of plans) {
    assert.equal(p.materializeIn, 'F1-OPT-15A');
    assert.equal(p.status, 'planned');
    assert(p.owner === 'licensing' && p.domain === 'licensing' && source(p.path).length > 0);
  }
});

test('historical view is exact in Git, complete and tolerant only of Windows checkout expansion', () => {
  const allowed = new Set();
  const live = read(registry);
  const options = { local: true };
  const past = assignmentScope(allowed, live, read, options);
  assert(past.registry.equals(prior(registry)));
  assert(allowed.has(index) && allowed.has('licensing/README.md') && allowed.size >= 6);
  for (const path of allowed) {
    const value = read(path);
    const drift = Buffer.concat([value, Buffer.from(' ')]);
    if (path !== registry) assert.throws(() => assignmentScope(new Set(), live,
      file => file === path ? drift : read(file), options),
      error => error.message.split('\n', 1)[0] === (posConsumerPaths.includes(path)
        ? 'POS_CONSUMER_DRIFT:' : 'POS_ASSIGNMENT_SOURCE_DRIFT:') + path);
    if (path !== registry && path !== '.github/workflows/ci.yml') continue;
    const bytes = Buffer.from(value.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
    const crlf = Buffer.from(bytes.toString('latin1').replaceAll('\n', '\r\n'), 'latin1');
    assert(beforeAssignment(path, bytes).equals(prior(path)));
    assert.strictEqual(beforeAssignment(path, crlf), crlf);
    assert.equal(beforeAssignment(path, crlf, options) === crlf, process.platform !== 'win32');
    assert.strictEqual(beforeAssignment(path, drift, options), drift);
  }
});
