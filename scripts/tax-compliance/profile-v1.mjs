import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';

export const files = Object.freeze({
  "publicApi": "tax-compliance/http/public/v1/tax-profile-v1.yaml",
  "privateApi": "tax-compliance/http/private/v1/tax-profile-v1.yaml",
  "types": "tax-compliance/http/shared/v1/tax-profile-v1.schema.json",
  "policy": "tax-compliance/http/shared/v1/tax-profile-policy-v1.json",
  "event": "tax-compliance/events/v1/tax.profile.changed.v1.schema.json",
  "asyncApi": "tax-compliance/events/v1/tax-profile-v1.asyncapi.yaml",
  "authority": "identity/http/private/v1/identity-tax-profile-authority-v1.yaml",
  "authorityTypes": "identity/http/shared/v1/identity-tax-profile-authority-v1.schema.json",
  "auth": "identity/http/private/v11/identity-internal-auth-v11.yaml",
  "errors": "common/errors/v12/error-catalog-v12.json",
  "errorSchema": "common/errors/v12/error-catalog-v12.schema.json",
  "fixtures": "tax-compliance/fixtures/profile/v1/cases.json",
  "proofs": "identity/fixtures/tax-profile/v1/cases.json"
});
export const envelope = 'events/event-envelope-v1.schema.json';
export const problem = 'common/http/shared/v3/problem-details-v3.schema.json';
export const read = file => JSON.parse(readFileSync(file,'utf8'));
export const resolve = (from,to) => posix.join(posix.dirname(from),to);

// Resolve only the registered local schema. Never let the parser fetch a URI.
export function noticeSchema() {
  const event = read(files.event);
  assert.equal(resolve(files.event,event.allOf[0].$ref),envelope);
  const {$id,$schema,...body} = read(envelope);
  event.allOf[0] = body;
  return event;
}

export function validateProblem(file,media,catalog) {
  const {schema,example} = media;
  const [base,restriction] = schema.allOf;
  assert.equal(resolve(file,base.$ref),problem);
  assert.equal(restriction.properties.status.const,example.status);
  for(const item of restriction.oneOf ?? [restriction]) {
    const {code,type,retryable} = item.properties;
    const row = catalog.get(code.const);
    assert(row && !row.deprecated && row.statuses.includes(example.status),code.const);
    assert.equal(type.const,'urn:opencomerix:problem:'+row.code);
    assert.equal(retryable.const,row.retryable_by_default);
  }
  return {allOf:[{$ref:'#/$defs/Problem'},restriction]};
}
