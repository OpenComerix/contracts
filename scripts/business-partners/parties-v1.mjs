import {readFileSync} from 'node:fs';
import {posix} from 'node:path';
import assert from 'node:assert/strict';

export const files = Object.freeze({
  "publicApi": "business-partners/http/public/v1/parties-v1.yaml",
  "privateApi": "business-partners/http/private/v1/parties-v1.yaml",
  "types": "business-partners/http/shared/v1/parties-v1.schema.json",
  "policy": "business-partners/http/shared/v1/parties-policy-v1.json",
  "event": "business-partners/events/v1/party.changed.v1.schema.json",
  "asyncApi": "business-partners/events/v1/parties-v1.asyncapi.yaml",
  "authority": "identity/http/private/v1/identity-parties-authority-v1.yaml",
  "authorityTypes": "identity/http/shared/v1/identity-parties-authority-v1.schema.json",
  "auth": "identity/http/private/v12/identity-internal-auth-v12.yaml",
  "errors": "common/errors/v13/error-catalog-v13.json",
  "errorSchema": "common/errors/v13/error-catalog-v13.schema.json",
  "fixtures": "business-partners/fixtures/parties/v1/cases.json",
  "proofs": "identity/fixtures/parties/v1/cases.json"
});
export const read = path => JSON.parse(readFileSync(path,'utf8'));
export const resolve = (from,relative) => posix.join(posix.dirname(from),relative);
export const envelope = 'events/event-envelope-v1.schema.json';
export const problem = 'common/http/shared/v3/problem-details-v3.schema.json';
export const surfaces = [files.publicApi,files.privateApi,files.authority,files.auth];

export function noticeSchema() {
  const event = read(files.event);
  assert.equal(resolve(files.event,event.allOf[0].$ref),envelope);
  const {$schema,$id,...body} = read(envelope);
  event.allOf[0] = body;
  return event;
}
