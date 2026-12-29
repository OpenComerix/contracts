import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { change, digest, problem, resolver, uid } from './cae-vectors-v1.mjs';
import { invoice, matrix } from './electronic-vectors-v1.mjs';
import { files, messages } from './cae-ingress-source-v1.mjs';

const read = path => JSON.parse(readFileSync(path));
export const environments = ['homologation', 'production'];
export const directions = ['Command', 'Notice'];
export const profiles = read(files.auth).paths['/internal/identity/oauth/token'].post['x-cae-ingress-workloads-v20'];
export const policy = read(files.policy);
const example = matrix.find(row => row.document_type === '006' && row.recipient === 'CFI');

export function terminal(environment, outcome) {
  const { intention, command, step, result, transition, notice } = invoice(example, environment, outcome);
  const limit = new Date(Date.parse(command.requested_at) + 900000).toISOString();
  intention.deadline_at = command.payload.deadline_at = step.deadline_at = limit;
  step.binding.intent_sha256 = digest(intention);
  transition.result_sha256 = notice.payload.result_sha256 = digest(result);
  return { intention, command, step, result, transition, notice };
}

export function envelopes(environment) {
  const { command, notice } = terminal(environment, 'direct');
  const rejected = terminal(environment, 'rejection');
  assert.deepEqual(rejected.command, command);
  return [command, notice, rejected.notice];
}

export function receipt(message) {
  const { command_id, event_id, producer, organization_id, schema_version } = message;
  const { operation_id, environment, profile } = (message.payload.step ?? message.payload).binding.key;
  const canonical = change(message, x => { delete x.payload.delivery_hint; });
  return {
    receipt_id: uid(905), state: 'received',
    received_at: command_id ? '2026-12-16T16:00:02.500Z' : '2026-12-16T16:00:04.000Z',
    producer, receiver: message.target ?? message.payload.target,
    purpose: command_id ? 'deliverCaeCommand' : 'deliverCaeNotice', environment, profile, organization_id,
    operation_id, message_id: command_id ?? event_id, message_type: message.command_type ?? message.event_type,
    schema_version, message_sha256: digest(canonical),
  };
}

export function claims({ caller, audience, purpose, environment, profile }, nonce = 920) {
  return {
    iss: 'https://identity.internal.example', iat: 1000, exp: 1300, jti: uid(nonce), type: 'service',
    workload_credential_version: 'synthetic-generation', caller, aud: audience, purpose, environment, profile,
  };
}

export function suites() {
  const expand = resolver(), corpus = {};
  function suite(key, file, schema) {
    assert(!Object.hasOwn(corpus, key));
    const tests = [];
    corpus[key] = {file, schema, tests};
    return (description, data, valid = true) => tests.push({description, data, valid});
  }
  const definition = (key, file) => suite(key, file, expand(file, '/$defs/' + key));
  const examples = environments.map(envelopes);
  for (const [i, file] of messages.entries()) {
    const add = suite(['Issue', 'Authorized', 'Rejected'][i], file, expand(file));
    for (const [j, list] of examples.entries()) {
      add(environments[j], list[i]);
      add('strict producer ' + j, change(list[i], x => { x.payload.delivery_hint = 'live'; }), false);
    }
    add('other message', examples[0][(i + 1) % 3], false);
  }
  for (const entry of profiles) {
    const key = entry.claims.$ref.split('/').at(-1), add = definition(key, files.claims);
    const token = claims(entry);
    add('fresh service', token);
    for (const other of profiles.filter(p => p !== entry)) add(other.clientId, claims(other), false);
    for (const field of Object.keys(token)) add('without ' + field, change(token, t => { delete t[field]; }), false);
    add('human', {...token, type: 'access'}, false);
    add('extra authority', {...token, permissions: []}, false);
    add('generation', {...token, workload_credential_version: ''}, false);
    add('no audience list', {...token, aud: [token.aud]}, false);
    add('no control', {...token, purpose: 'getCaeResult'}, false);
  }
  for (const direction of directions) {
    const command = direction === 'Command', file = command ? files.command : files.notice;
    const [[path, {post}]] = Object.entries(read(file).paths);
    const root = '/paths/' + path.replaceAll('/', '~1') + '/post/';
    const add = suite(direction, file, expand(file, root + 'requestBody/content/application~1json/schema'));
    const received = definition(direction + 'Receipt', files.receipt);
    assert.deepEqual(expand(file, root + 'responses/200/content/application~1json/schema'),
      corpus[direction + 'Receipt'].schema);
    for (const [index, list] of examples.entries()) {
      const environment = environments[index];
      for (const envelope of command ? [list[0]] : list.slice(1)) {
        const body = receipt(envelope), label = environment + ' ' + body.message_type;
        add(label, envelope);
        if (!command) for (const field of ['branch_id', 'pos_id'])
          add(label + ' forbidden ' + field, {...envelope, [field]: uid(9)}, false);
        for (const value of ['live', 'replay', 'bad'])
          add(label + ' ' + value, change(envelope, x => { x.payload.delivery_hint = value; }), value !== 'bad');
        add(label + ' unsigned field', change(envelope, x => { x.payload.alternate = null; }), false);
        received(label, body);
        received(label + ' crossed', {...body, environment: environments[1-index]}, false);
        received(label + ' ack', {...body, state: 'acknowledged'}, false);
        received(label + ' secret', {...body, challenge: uid(7)}, false);
        received(label + ' hash', {...body, message_sha256: 'A'.repeat(64)}, false);
        for (const field of Object.keys(body))
          received(label + ' without ' + field, change(body, x => { delete x[field]; }), false);
      }
      add(environment + ' other direction', list[command ? 1 : 0], false);
      received(environment + ' other direction', receipt(list[command ? 1 : 0]), false);
    }
    for (const [status, response] of Object.entries(post.responses)) {
      if (status === '200') continue;
      const error = suite(direction + status, file, expand(file,
        root + 'responses/' + status + '/content/application~1problem+json/schema'));
      const branch = response.content['application/problem+json'].schema.allOf.at(-1);
      for (const {properties} of branch.oneOf ?? [branch]) {
        const code = properties.code.const;
        const body = {...problem(code, Number(status), properties.retryable.const),
          title: 'Entrega no confirmada', instance: 'urn:uuid:' + uid(821)};
        error(code, body);
        error(code + ' retry', {...body, retryable: !body.retryable}, false);
        error(code + ' contradiction', {...body, status: 200}, false);
        error(code + ' type', {...body, type: 'urn:opencomerix:problem:other_error'}, false);
        error(code + ' leak', {...body, detail: 'private'}, false);
      }
    }
  }
  return corpus;
}
