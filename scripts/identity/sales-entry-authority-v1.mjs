import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { checksum, requestHash } from '../sales/semantics-v2.mjs';

const root = resolve(import.meta.dirname, '../..');
const manifestPath = resolve(root, 'identity/fixtures/sales-entry-authority/v1/cases.json');
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const manifestReference = (reference, expected) => {
  const path = resolve(dirname(manifestPath), reference);
  assert.equal(path, resolve(root, expected), 'SALES_ENTRY_FIXTURE_REFERENCE');
  return read(path);
};
const encoded = value => Buffer.from(value).toString('base64url');
const encodedJson = value => encoded(JSON.stringify(value));
const syntheticSegment = (size, expected) => {
  assert.equal(size, expected, 'SALES_ENTRY_SYNTHETIC_SEGMENT');
  return encoded(Buffer.alloc(size));
};
const bases = {
  request: 'EntryRequest', versionedRequest: 'EntryRequest', response: 'EntryResponse', claims: 'EnvelopeClaims',
  jweHeader: 'JweProtectedHeader', jwsHeader: 'GatewaySignatureHeader', signedEnvelope: 'GatewaySignedEnvelope',
  envelope: 'GatewaySessionEnvelope',
};
const requiredNegatives = ['legacy-body', 'wrong-canonical-path', 'plaintext-cookie', 'plaintext-origin-proof', 'missing-idempotency',
  'wrong-read-permission', 'wrong-delegation-audience', 'entry-decision-too-long', 'credential-in-response',
  'no-jwe-compression', 'no-remote-encryption-key', 'no-key-from-origin-header', 'unsecured-origin',
  'missing-request-binding', 'missing-signal-binding', 'non-canonical-nonce', 'missing-expiry', 'missing-independent-origin-proof'];

function pointerTokens(pointer) {
  if (pointer === '') return [];
  assert(typeof pointer === 'string' && pointer.startsWith('/') && !/~(?![01])/u.test(pointer), 'SALES_ENTRY_FIXTURE_POINTER');
  const tokens = pointer.slice(1).split('/').map(part => part.replaceAll('~1', '/').replaceAll('~0', '~'));
  assert(tokens.every(part => !['__proto__', 'prototype', 'constructor'].includes(part)), 'SALES_ENTRY_FIXTURE_POINTER');
  return tokens;
}

function change(data, pointer, value, remove) {
  const tokens = pointerTokens(pointer);
  if (!tokens.length) {
    assert(!remove, 'SALES_ENTRY_FIXTURE_REMOVE_ROOT');
    return structuredClone(value);
  }
  const key = tokens.pop();
  let target = data;
  for (const token of tokens) {
    assert(target && typeof target === 'object' && Object.hasOwn(target, token), 'SALES_ENTRY_FIXTURE_POINTER_PATH');
    target = target[token];
  }
  assert(target && typeof target === 'object' && !Array.isArray(target), 'SALES_ENTRY_FIXTURE_POINTER_TARGET');
  if (remove) {
    assert(Object.hasOwn(target, key), 'SALES_ENTRY_FIXTURE_POINTER_MISSING');
    delete target[key];
  } else target[key] = structuredClone(value);
  return data;
}

export function entryAuthorityCases() {
  const fixture = read(manifestPath);
  const canonical = manifestReference(fixture.canonicalFinalize, 'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json');
  const versioned = { ...canonical, body: { ...canonical.body, expected_branch_time_zone_version: 91 } };
  const request_hash = requestHash(versioned);
  const authorization = manifestReference(fixture.response.authorization, 'sales/fixtures/validation/v2/authority-finalizeonlinesale.json');
  authorization.request_hash = request_hash;
  authorization.stock_difference.request_hash = request_hash;
  const claims = { ...fixture.claims, request_hash, client_signal_hash: checksum(fixture.clientSignal) };
  const envelope = [encodedJson(fixture.jweHeader), syntheticSegment(fixture.envelope.encryptedKeyBytes, 384),
    syntheticSegment(fixture.envelope.ivBytes, 12), encoded(fixture.envelope.ciphertext), syntheticSegment(fixture.envelope.tagBytes, 16)].join('.');
  const signedEnvelope = [encodedJson(fixture.jwsHeader), encodedJson(claims), syntheticSegment(fixture.signedEnvelope.signatureBytes, 64)].join('.');
  const request = { client_signal: fixture.clientSignal, gateway_session_envelope: envelope };
  const examples = {
    request: { ...request, request: canonical }, versionedRequest: { ...request, request: versioned },
    envelope, claims, signedEnvelope, jweHeader: fixture.jweHeader, jwsHeader: fixture.jwsHeader,
    response: { delegation: { ...fixture.response.delegation, request_hash, organization_id: versioned.body.context.organization_id,
      operation_id: versioned.operation_id, canonicalization_version: versioned.canonicalization_version }, authorization },
  };
  const seen = new Map();
  const coverage = new Map();
  const cases = fixture.cases.map(row => {
    assert(Object.keys(row).every(key => ['id', 'schema', 'base', 'expected', 'set', 'remove'].includes(key)) &&
      typeof row.id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(row.id) && !seen.has(row.id) &&
      Object.hasOwn(bases, row.base) && row.schema === bases[row.base] && ['accept', 'reject'].includes(row.expected),
    'SALES_ENTRY_FIXTURE_INVENTORY');
    const valid = row.expected === 'accept';
    assert(row.remove === undefined || Array.isArray(row.remove), 'SALES_ENTRY_FIXTURE_REMOVE');
    assert(row.set === undefined || (row.set && typeof row.set === 'object' && !Array.isArray(row.set)), 'SALES_ENTRY_FIXTURE_SET');
    const edits = Object.entries(row.set ?? {});
    const removals = row.remove ?? [];
    const pointers = [...edits.map(([pointer]) => pointer), ...removals];
    assert(new Set(pointers).size === pointers.length && (valid ? pointers.length === 0 : pointers.length > 0 || row.base === 'request'),
      'SALES_ENTRY_FIXTURE_MUTATION');
    let data = structuredClone(examples[row.base]);
    for (const [pointer, value] of edits) data = change(data, pointer, value, false);
    for (const pointer of removals) data = change(data, pointer, undefined, true);
    if (pointers.length) assert.notDeepEqual(data, examples[row.base], 'SALES_ENTRY_FIXTURE_NO_OP');
    if (!coverage.has(row.schema)) coverage.set(row.schema, new Set());
    coverage.get(row.schema).add(valid);
    seen.set(row.id, valid);
    return { schema: row.schema, data, label: row.id, valid };
  });
  for (const schema of new Set(Object.values(bases))) assert.equal(coverage.get(schema)?.size, 2, 'SALES_ENTRY_FIXTURE_COVERAGE');
  for (const id of requiredNegatives) assert.equal(seen.get(id), false, 'SALES_ENTRY_REQUIRED_NEGATIVE:' + id);
  return cases;
}
