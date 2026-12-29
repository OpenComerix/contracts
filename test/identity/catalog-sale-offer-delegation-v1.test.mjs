import {beforeIngress,beforeFollowUp,beforeAssignmentAuthority,beforeElectronic} from '../../tools/architecture/electronic-history.mjs';
import {beforeHomologation} from '../../tools/architecture/homologation-history.mjs';
import {beforeDiscount} from '../../tools/architecture/manual-discount-history.mjs';
import {beforeCae} from '../../tools/architecture/cae-history.mjs';
import { beforeParties } from '../../tools/architecture/parties-history.mjs';
import { beforeTaxProfile } from '../../tools/architecture/tax-profile-history.mjs';
import { beforeManagement } from '../../tools/architecture/pos-management-history.mjs';
import { beforeResumption } from '../../tools/architecture/cash-resumption-history.mjs';
import { beforePosCheck } from '../../tools/architecture/pos-check-history.mjs';
import {beforeResolved} from '../../tools/architecture/resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {beforeDelivery} from '../../tools/architecture/delivery-history.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { parse } from 'yaml';
import { authorityFixtures, json } from '../../scripts/catalog/sale-offer-source-v1.mjs';
import { checkOfferAuthority } from '../../scripts/identity/catalog-authority-v2.mjs';
import { includeCashPreparationPaths, projectSaleOfferDelegationSource, saleOfferDelegationBase } from '../../tools/architecture/cash-preparation-source-history.mjs';
import { operationPointers } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { sourceCommit } from '../../scripts/identity/catalog-sale-offer-delegation-admission-v1.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const historic = file => execFileSync('git', ['--no-replace-objects', 'show', saleOfferDelegationBase + ':' + file],
  { cwd: fileURLToPath(root), windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
const apiPath = 'identity/http/private/v1/identity-catalog-sale-offer-delegation-v1.yaml';
const schemaPath = 'identity/http/shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json';
const policyPath = 'identity/http/shared/v1/identity-catalog-sale-offer-delegation-policy-v1.json';
const fixturesPath = 'identity/fixtures/catalog-sale-offer-delegation/v1/cases.json';
const registryPath = 'registry/contracts.json';
const indexPath = 'identity/index.json';
const readSource = createGitReader()(fileURLToPath(root), sourceCommit);
const api = parse(read(apiPath).toString('utf8'));
const policy = JSON.parse(read(policyPath));
const types = JSON.parse(read(schemaPath)).$defs;
const { defaults, issuanceCases, receiverCases, decisionCases, cutoverCases } = JSON.parse(read(fixturesPath));
const operation = 'createCatalogSaleOfferDelegation';
const scopePath = '/internal/identity/catalog-sale-offer-delegations';
const permissions = ['catalog.read', 'pricing.read'];
const issuerPath = 'identity/http/private/v7/identity-internal-auth-v7.yaml';
const issuerPredecessor = 'identity/http/private/v6/identity-internal-auth-v6.yaml';
const baseApi = 'identity/http/private/v2/identity-catalog-authority-v2.yaml';
const old = parse(read(baseApi).toString('utf8'));

test('only the dedicated private route accepts the fixed workload and exact offer', () => {
  assert.deepEqual(Object.keys(api.paths), [scopePath]);
  assert.deepEqual(Object.keys(api.paths[scopePath]), ['post']);
  const { post } = api.paths[scopePath];
  assert.equal(post.operationId, operation);
  assert.equal(post['x-internal'], true);
  assert.deepEqual(post['x-workload'], policy.profile);
  assert.deepEqual(policy.profile, {
    client_id: 'gateway-bff.catalog-sale-offer-delegation', caller: 'gateway-bff',
    audience: 'identity-tenancy.catalog-sale-offer-delegation', type: 'service',
  });
  assert.deepEqual(policy.scope, {
    method: 'POST', path: '/api/v1' + scopePath, operation_id: operation,
    intention: 'getCatalogSaleOffer', canonicalization: 'catalog-sale-offer-request-v1',
    other_workloads_and_operations: 'existing_policy',
  });
  assert.deepEqual(post.security, [{ offerServiceBearer: [], currentSessionCookie: [] }]);
  assert.deepEqual(post.parameters, [{ $ref: '../v2/identity-catalog-authority-v2.yaml#/components/parameters/ClientSignal' }]);
  assert.equal(post.requestBody.required, true);
  assert.equal(post.requestBody.content['application/json'].schema.$ref,
    '../../shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json#/$defs/DelegationRequest');
  assert.equal(post['x-workload-claims'].$ref,
    '../../shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json#/$defs/WorkloadClaims');
  const responseRoot = '../v2/identity-catalog-authority-v2.yaml#/paths/~1internal~1identity~1catalog-delegations/post/responses/';
  assert.deepEqual(post.responses, Object.fromEntries(
    Object.keys(old.paths['/internal/identity/catalog-delegations'].post.responses)
      .map(code => [code, { $ref: responseRoot + code }])));
  assert.equal(types.DelegationRequest.properties.operation_id.const, policy.scope.intention);
  assert.equal(types.DelegationRequest.properties.canonicalization_version.const, policy.scope.canonicalization);
  assert.equal(types.DelegationRequest.additionalProperties, false);
  assert.equal(types.WorkloadClaims.additionalProperties, false);
  assert(types.WorkloadClaims.required.includes('workload_credential_version'));
  assert.equal(types.WorkloadClaims.properties.aud.const, policy.profile.audience);
  assert.equal(api['x-status'], 'candidate');
  assert.equal(api['x-runtime-demonstrated'], false);
  assert.equal(policy.production_enabled, false);
});

test('the profile extends only the technical acquisition and checks local effective retirement', () => {
  const common = JSON.parse(read(policy.extends_reuse_policy));
  assert.equal(policy.issuance.token_maximum_seconds, common.lifetime.maximum_seconds);
  assert.equal(policy.reuse.minimum_remaining_ms_exclusive, common.lifetime.reuse_min_remaining_ms_exclusive);
  assert.equal(policy.issuance.audience_source, 'server_profile_registry');
  assert.equal(policy.issuance.credential_version, 'issuer_assigns_opaque_immutable_identifier_of_matched_credential');
  assert.equal(policy.receiving.credential_authority, 'same_effective_local_configuration_as_oauth_issuer');
  assert.equal(policy.receiving.credential_check, 'verify_exact_version_on_every_delegation_at_the_grant_boundary_after_awaits');
  assert.equal(policy.receiving.retirement, 'deny_as_soon_as_effective_issuer_configuration_disables_the_issuing_version_even_before_jwt_expiry');
  assert.equal(policy.receiving.unverified_state, 'deny_no_delegation');
  assert.equal(policy.receiving.additional_http_lookup, false);
  assert.equal(policy.reuse.automatic_retry, false);
  assert.equal(policy.reuse.fallback_on_denial, false);
  assert.equal(policy.reuse.entries_per_scope, 1);
  assert.equal(policy.reuse.acquisitions_in_flight_per_scope, 1);
  assert.equal(policy.reuse.waiter_deadline, 'independent');
  assert.equal(policy.reuse.waiter_cancel, 'does_not_cancel_others');
  assert.equal(policy.diagnostics.allow_token_secret_or_identifiers, false);
  assert(!common.online_sale_workload_reuse.profiles.some(profile => profile.client_id === policy.profile.client_id));
  for (const file of [baseApi, policy.extends_reuse_policy, 'identity/http/private/v6/identity-internal-auth-v6.yaml',
    'identity/http/shared/v2/identity-catalog-authority-v2.schema.json', 'catalog/http/shared/v2/catalog-sale-offer-policy-v2.json']) {
    assert(read(file).equals(historic(file)) || (process.platform === 'win32' &&
      Buffer.from(read(file).toString('latin1').replaceAll('\r\n', '\n'), 'latin1').equals(historic(file))), file);
  }
});

test('OAuth v7 adds only the scoped profile and preserves v6 on the wire', () => {
  const successor = parse(read(issuerPath).toString('utf8'));
  const published = parse(historic(issuerPredecessor).toString('utf8'));
  const token = successor.paths[policy.token_endpoint].post;
  const previous = published.paths[policy.token_endpoint].post;
  assert.equal(successor.info.version, '7.0.0');
  assert.deepEqual([...operationPointers(successor).keys()], ['issueInternalServiceToken', 'getInternalIdentityJwks']);
  assert.deepEqual(successor['x-workload-token-reuse-policy'], published['x-workload-token-reuse-policy']);
  assert.deepEqual(policy.oauth_contract, {
    predecessor_contract: issuerPredecessor, method: 'POST', path: policy.token_endpoint,
    operation_id: 'issueInternalServiceToken', additional_profile_only: policy.profile.client_id, contract: issuerPath,
  });
  for (const key of ['operationId', 'requestBody', 'responses', 'security']) assert.deepEqual(token[key], previous[key], key);
  assert.deepEqual(token['x-catalog-sale-offer-workload'], {
    clientId: policy.profile.client_id, caller: policy.profile.caller, audience: policy.profile.audience,
    policy: { $ref: '../../shared/v1/identity-catalog-sale-offer-delegation-policy-v1.json' },
    claims: { $ref: '../../shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json#/$defs/WorkloadClaims' },
    operationId: policy.scope.operation_id, intent: policy.scope.intention,
  });
  const path = '/internal/identity/jwks.json';
  const get = successor.paths[path].get;
  assert.deepEqual(get.security, published.paths[path].get.security);
  for (const status of Object.keys(published.paths[path].get.responses))
    assert.equal(get.responses[status].$ref, '../v6/identity-internal-auth-v6.yaml#/paths/~1internal~1identity~1jwks.json/get/responses/' + status);
  assert.deepEqual(successor.components.headers.NoStore.schema, published.components.headers.NoStore.schema);
  assert.equal(policy.generation_cutover.per_request_remote_lookup, false);
  assert.equal(policy.generation_cutover.effective_when,
    'publish_new_generation_only_after_fencing_every_prior_issuer_and_receiver_and_finishing_or_aborting_their_grants');
  assert.equal(policy.generation_cutover.grant_boundary,
    'compare_admitted_and_current_generation_under_the_same_local_fence_after_awaits_before_publication');
  assert.equal(policy.generation_cutover.isolation,
    'blocks_direct_and_routed_requests_and_prevents_in_flight_token_or_delegation_publication');
});

// These are synthetic contract decisions over symbolic slots and deployment state.
// Production owners must authenticate the secret and prove the fence independently.
function atGeneration(entry, grant) {
  const eligible = state => state.confirmed && state.admitting && state.replica === state.effective;
  return eligible(entry) && eligible(grant) && entry.effective === grant.effective;
}

function generationOf(change) {
  const entry = { ...defaults.generation, ...change.generation };
  return [entry, { ...entry, ...change.grantGeneration }];
}

function enabledCredential(input, atMs, matches) {
  const { current, previous } = input;
  if (input.currentEnabled && atMs >= current.activatesAtMs && matches(current)) return current;
  if (input.previousEnabled && atMs < previous.expiresAtMs && matches(previous)) return previous;
  return undefined;
}

function issueOfferToken(change) {
  const [entry, grant] = generationOf(change);
  if (!atGeneration(entry, grant)) return { status: 503 };
  const input = { ...defaults, slot: defaults.current.slot, signedVersion: defaults.current.version, ...change };
  const match = enabledCredential(input, input.nowMs, credential => credential.slot === input.slot);
  if (!input.configured || !match || input.signedVersion !== match.version) return { status: 401 };
  const iat = Math.floor(input.nowMs / 1000);
  return {
    status: 200,
    claim: { ...defaults.claim, iat, exp: iat + policy.issuance.token_maximum_seconds,
      workload_credential_version: match.version },
  };
}

function delegateOffer(change = {}) {
  const [entry, grant] = generationOf(change);
  const input = { ...defaults, ...change, claim: { ...defaults.claim, ...change.claim } };
  if (input.method !== policy.scope.method) return { status: 'not_routed' };
  if (!atGeneration(entry, grant)) return { status: 503 };
  const { claim, nowMs } = input;
  const nowSeconds = Math.floor(nowMs / 1000);
  const version = claim.workload_credential_version;
  const format = new RegExp(types.WorkloadClaims.properties.workload_credential_version.pattern);
  if (!input.signedAndTrusted || !input.configured || input.path !== policy.scope.path ||
      claim.caller !== policy.profile.caller || claim.aud !== policy.profile.audience || claim.type !== policy.profile.type ||
      !Number.isSafeInteger(claim.iat) || !Number.isSafeInteger(claim.exp) || claim.iat < 0 ||
      nowSeconds < claim.iat || nowSeconds >= claim.exp || claim.exp - claim.iat > policy.issuance.token_maximum_seconds ||
      typeof version !== 'string' || !format.test(version) ||
      !enabledCredential(input, nowMs, credential => credential.version === version)) return { status: 401 };
  if (input.operation !== policy.scope.intention || input.canonicalization !== policy.scope.canonicalization) return { status: 400 };
  if (!permissions.every(permission => input.issuancePermissions.includes(permission))) return { status: 403 };
  return { status: 200, delegation: json(authorityFixtures) };
}

function allowCutover(cohort) {
  return ['issuer', 'receiver'].every(role => cohort.some(member => member.role === role)) &&
    cohort.every(member => member.externallyIsolated || (member.fenced && member.quiescent));
}

for (const { id, change, status, version } of issuanceCases) {
  test('OAuth issuance ' + id, () => {
    const issued = issueOfferToken(change);
    assert.equal(issued.status, status);
    if (status === 200) {
      assert.equal(issued.claim.workload_credential_version, version);
      assert.equal(delegateOffer({ claim: issued.claim }).status, 200);
    } else {
      assert(!Object.hasOwn(issued, 'claim'));
    }
  });
}

for (const { id, change, status } of receiverCases)
  test('offer delegation ' + id, () => assert.equal(delegateOffer(change).status, status));

for (const { id, cohort, canPublish } of cutoverCases)
  test('effective generation ' + id, () => assert.equal(allowCutover(cohort), canPublish));

test('both permissions remain mandatory at issuance and every downstream decision', () => {
  assert.deepEqual(policy.human_authority.required_permissions, permissions);
  assert.equal(policy.human_authority.downstream_contract, baseApi);
  assert.equal(policy.human_authority.downstream_operation, 'checkCatalogAuthorization');
  assert.equal(policy.human_authority.delegation, 'fresh_per_request');
  assert.equal(policy.human_authority.decision, 'fresh_per_check_including_replay');
  assert.equal(policy.human_authority.cache_authority, false);
  for (const single of permissions) {
    const fixture = json(authorityFixtures);
    fixture.issued.permissions = [single];
    assert.throws(() => checkOfferAuthority(fixture), /OFFER_MISSING_PERMISSION/);
    assert.equal(delegateOffer({ issuancePermissions: [single] }).status, 403);
  }
  const first = delegateOffer();
  assert.equal(first.status, 200);
  checkOfferAuthority(first.delegation);
  for (const { id, livePermissions, status } of decisionCases) {
    const replay = structuredClone(first.delegation);
    replay.current.permissions = livePermissions;
    if (status === 200) checkOfferAuthority(replay);
    else {
      assert.equal(status, 403, id);
      assert.throws(() => checkOfferAuthority(replay), /OFFER_MISSING_PERMISSION/, id);
    }
  }
});

test('source registers exactly its five planned artifacts and preserves the predecessor', () => {
  const registry = JSON.parse(readSource(registryPath));
  const predecessor = JSON.parse(historic(registryPath));
  const difference = registry.planned.slice(predecessor.planned.length);
  assert.deepEqual(difference.map(row => [row.path, row.operations]), [
    [apiPath, [operation]], [schemaPath, []], [policyPath, []], [fixturesPath, []],
    [issuerPath, ['issueInternalServiceToken', 'getInternalIdentityJwks']],
  ]);
  assert(difference.every(row => row.domain === 'identity' && row.owner === 'identity-tenancy' &&
    row.status === 'planned' && row.materializeIn === 'F1-OPT-05'));
  assert.deepEqual({ ...registry, planned: registry.planned.slice(0, predecessor.planned.length) }, predecessor);
  assert.deepEqual(JSON.parse(readSource(indexPath)), domainIndex(registry, 'identity'));
});

test('new historical projection accepts exact source bytes and only local Windows CRLF', () => {
  for (const file of [registryPath, indexPath, 'identity/README.md']) {
    const lf = readSource(file);
    const crlf = Buffer.from(lf.toString('latin1').replaceAll('\n','\r\n'), 'latin1');
    assert(projectSaleOfferDelegationSource(file, lf).equals(historic(file)));
    assert.strictEqual(projectSaleOfferDelegationSource(file, crlf), crlf);
    if (process.platform === 'win32') assert(projectSaleOfferDelegationSource(file, crlf, { local: true }).equals(historic(file)));
    const drift = Buffer.concat([lf, Buffer.from(' ')]);
    assert.strictEqual(projectSaleOfferDelegationSource(file, drift, { local: true }), drift);
  }
  const allowed = new Set();
  const registry = read(registryPath);
  includeCashPreparationPaths(allowed, registry, read, { local: true });
  for (const file of [apiPath, schemaPath, policyPath, fixturesPath, issuerPath]) assert(allowed.has(file));
  const prior = file => beforePosCheck(file, read(file), { local: true });
  for (const [reader, expected] of [
    [prior, 'SALE_OFFER_DELEGATION_SOURCE_DRIFT:'],
    [file => beforeResumption(file, read(file), {local:true}), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [file => beforeManagement(file, read(file), {local:true}), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [file => beforeTaxProfile(file, read(file), {local:true}), 'POS_ASSIGNMENT_SOURCE_DRIFT:'],
    [file => beforeParties(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:'],
    [file => beforeResolved(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:PARTIES:'],
    [file => beforeDiscount(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:RESOLVED:'],
    [file => beforeCae(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'],
    [file => beforeDelivery(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:CAE:'],
    [file => beforeHomologation(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:DELIVERY:'],
    [file => beforeElectronic(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:HOMOLOGATION:'],
    [file => beforeAssignmentAuthority(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [file => beforeFollowUp(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [file => beforeIngress(file, read(file), {local:true}), 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
    [read, 'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'],
  ]) {
    assert.throws(() => includeCashPreparationPaths(new Set(), reader(registryPath),
      file => file === indexPath ? Buffer.concat([reader(file), Buffer.from(' ')]) : reader(file),
      { local: true }), error => error.message.split('\n', 1)[0] === expected + indexPath);
  }
  assert.throws(() => includeCashPreparationPaths(new Set(), registry,
    file => file === apiPath ? Buffer.alloc(0) : read(file), { local: true }), /SALE_OFFER_DELEGATION_SOURCE_MISSING/);
});
