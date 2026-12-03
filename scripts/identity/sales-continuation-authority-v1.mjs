import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { requestHash } from '../sales/semantics-v2.mjs';

const root = new URL('../../', import.meta.url);
const fixtureFile = new URL('identity/fixtures/sales-continuation/v1/cases.json', root);
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const schema = read(new URL('identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json', root));
const fixtureReference = (reference, expected) => {
  const file = new URL(reference, fixtureFile);
  assert.equal(file.href, new URL(expected, root).href, 'CONTINUATION_FIXTURE_SOURCE');
  return read(file);
};

function mutate(data, pointer, value, remove) {
  if (pointer === '' && !remove) return structuredClone(value);
  assert.match(pointer, /^(?:\/[a-z][a-z0-9_]*)+$/u);
  const fields = pointer.slice(1).split('/');
  const name = fields.pop();
  const parent = fields.reduce((object, key) => {
    assert(object && Object.hasOwn(object, key), pointer);
    return object[key];
  }, data);
  assert(parent && typeof parent === 'object' && !Array.isArray(parent), pointer);
  if (remove) {
    assert(Object.hasOwn(parent, name), pointer);
    delete parent[name];
  } else parent[name] = structuredClone(value);
  return data;
}

export function continuationAuthorityCases() {
  const fixture = read(fixtureFile);
  const original = fixtureReference(fixture.canonicalFinalize, 'sales/fixtures/validation/v2/canonical-finalizeonlinesale.json');
  const authorization = fixtureReference(fixture.authorization, 'sales/fixtures/validation/v2/authority-finalizeonlinesale.json');
  const request = { ...original, body: { ...original.body, expected_branch_time_zone_version: fixture.branchZoneVersion } };
  authorization.request_hash = requestHash(request);
  authorization.stock_difference.request_hash = authorization.request_hash;
  const commitRequest = { kind: 'commit', request, client_signal: fixture.clientSignal, delegation_jwt: fixture.delegation };
  const commitWithoutZone = { kind: 'commit', authorization: { authorization, branch_time_zone: null } };
  const commitResponse = {
    kind: 'commit',
    authorization: {
      authorization,
      branch_time_zone: {
        organization_id: request.body.context.organization_id,
        branch_id: request.body.context.branch_id,
        version: fixture.branchZoneVersion,
        time_zone: request.body.operating_date.time_zone,
      },
    },
  };
  const revealRequest = { kind: 'reveal', operation_id: request.body.operation_id, challenge: fixture.challenge };
  const revealResponse = { ...revealRequest, valid_for_ms: 2000 };
  const bases = { commitRequest, commitResponse, commitWithoutZone, revealRequest, revealResponse, challenge: fixture.challenge };
  const labels = new Set();
  const coverage = new Map();
  const cases = fixture.records.map(({ id, schema: definition, base, valid, remove, set }) => {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
    assert(!labels.has(id) && Object.hasOwn(schema.$defs, definition) && Object.hasOwn(bases, base), id);
    assert(typeof valid === 'boolean' && !(remove !== undefined && set !== undefined), id);
    assert(!valid || (remove === undefined && set === undefined), id);
    let data = structuredClone(bases[base]);
    if (remove !== undefined) data = mutate(data, remove, undefined, true);
    if (set !== undefined) {
      assert.equal(Object.keys(set).length, 1, id);
      const [[pointer, value]] = Object.entries(set);
      data = mutate(data, pointer, value, false);
      assert.notDeepEqual(data, bases[base], id);
    }
    labels.add(id);
    if (!coverage.has(definition)) coverage.set(definition, new Set());
    coverage.get(definition).add(valid);
    return { schema: definition, data, label: id, valid };
  });
  for (const definition of Object.keys(schema.$defs)) assert.equal(coverage.get(definition)?.size, 2, definition);
  return cases;
}

export function continuationSequenceCases() {
  const { sequence: { complete, reject } } = read(fixtureFile);
  const labels = new Set(['complete']);
  return [{ label: 'complete', events: [...complete], valid: true }, ...reject.map(({ id, index, replace, insert, truncate }) => {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/u);
    assert(!labels.has(id) && Number.isSafeInteger(index) && index >= 0 && index < complete.length, id);
    assert.equal([replace !== undefined, insert !== undefined, truncate === true].filter(Boolean).length, 1, id);
    const events = [...complete];
    if (truncate) events.length = index;
    else if (insert !== undefined) events.splice(index, 0, insert);
    else events[index] = replace;
    assert.notDeepEqual(events, complete, id);
    labels.add(id);
    return { label: id, events, valid: false };
  })];
}
