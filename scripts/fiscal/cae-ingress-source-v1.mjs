import assert from 'node:assert/strict';
import { operationPointers, resolveSelection } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';

export const base = 'f65ba74f0b765e10727fe8bfc15101fc4642ac16';
export const registry = 'registry/contracts.json';
export const workflow = '.github/workflows/ci.yml';
export const map = 'fiscal/README.md';
export const domains = ['fiscal', 'identity', 'sales'];
export const prepare = 'scripts/fiscal/cae-ingress-check-v1.mjs';
export const native = 'scripts/fiscal/validate-cae-ingress-v1.sh';
export const types = 'tools/architecture/cae-ingress-types.json';
export const sourceTest = 'test/sales/cae-ingress-v1.test.mjs';
export const helpers = [prepare, native, types, 'scripts/fiscal/cae-ingress-source-v1.mjs',
  'scripts/fiscal/cae-ingress-vectors-v1.mjs'];

const planned = {
  flow: ['fiscal.cae-flow.v5', 'fiscal/events/v5/cae-flow-v5.asyncapi.yaml'],
  policy: ['fiscal.cae-policy.v5', 'fiscal/http/shared/v5/cae-policy-v5.json'],
  receipt: ['fiscal.cae-ingress.schema.v1', 'fiscal/http/shared/v1/cae-ingress-v1.schema.json'],
  command: ['fiscal.cae-command-ingress.v1', 'fiscal/http/private/v1/cae-command-ingress-v1.yaml'],
  notice: ['sales.cae-notice-ingress.v1', 'sales/http/private/v1/cae-notice-ingress-v1.yaml'],
  claims: ['identity.electronic-workload.schema.v20', 'identity/http/shared/v20/electronic-workload-v20.schema.json'],
  auth: ['identity.internal-auth.v20', 'identity/http/private/v20/identity-internal-auth-v20.yaml'],
};
export const files = Object.freeze(Object.fromEntries(Object.entries(planned).map(([key, [, path]]) => [key, path])));
export const roots = Object.values(files);
export const surfaces = [files.command, files.notice, files.auth];
export const schemas = [files.receipt, files.claims];
export const messages = ['fiscal/commands/v3/fiscal.issue-cae.v3.schema.json',
  'fiscal/events/v4/fiscal.document.authorized.v4.schema.json',
  'fiscal/events/v4/fiscal.document.rejected.v4.schema.json'];

export function intentions(read) {
  return Object.values(planned).map(([id, path]) => {
    const domain = path.split('/')[0], doc = JSON.parse(read(path));
    const owner = { fiscal: 'fiscal-arca', identity: 'identity-tenancy', sales: 'sales-pos' }[domain];
    return { id, domain, owner, materializeIn: 'F2-04F-C', status: 'planned', path,
      version: doc.info?.version ?? path.split('/')[3], operations: [...operationPointers(doc).keys()],
      constraint: 'Private CAE transport only. No consumption before joint admission and full CI. No activation.' };
  });
}

export function sourceMetadata(prior, read) {
  const previous = JSON.parse(prior(registry));
  const source = { ...previous, planned: [...previous.planned, ...intentions(read)] };
  return new Map([[registry, source], ...domains.map(domain => [domain + '/index.json', domainIndex(source, domain)])]);
}

export const dependencies = [
  'fiscal/events/v4/cae-flow-v4.asyncapi.yaml',
  'fiscal/events/v4/cae-flow-v4.consumer.schema.json',
  'fiscal/http/private/v3/cae-result-v3.yaml',
  'fiscal/http/shared/v3/cae-policy-v3.json',
  'fiscal/http/shared/v4/cae-policy-v4.json',
  'fiscal/http/shared/v1/fiscal-errors-v1.json',
  'identity/http/private/v16/identity-internal-auth-v16.yaml',
  'identity/http/private/v17/identity-internal-auth-v17.yaml',
  'identity/http/private/v18/identity-internal-auth-v18.yaml',
  'identity/http/private/v19/identity-internal-auth-v19.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'sales/http/private/v3/cae-intention-v3.yaml',
  'sales/http/shared/v8/sales-resolved-policy-v8.json',
  'sales/fixtures/resolved-sale/v1/cases.json',
  'common/errors/v13/error-catalog-v13.json',
  'common/errors/v13/error-catalog-v13.schema.json',
  'fiscal/fixtures/cae/v1/cases.json',
  'fiscal/fixtures/fiscal-delivery/v1/cases.json',
  'fiscal/fixtures/homologation/v1/cases.json',
  'fiscal/fixtures/electronic-invoicing/v1/cases.json',
  'business-partners/fixtures/parties/v1/cases.json',
];

export function semanticPaths(read) {
  const catalog = JSON.parse(read(registry));
  const union = new Set([...helpers, 'package.json', 'pnpm-lock.yaml',
    'scripts/catalog/security-v1-common.mjs', 'scripts/sales/schema-v2.mjs',
    'scripts/sales/resolved-source-v1.mjs', 'scripts/sales/resolved-vectors-v1.mjs',
    ...['cae', 'delivery', 'homologation', 'electronic'].flatMap(name =>
      ['source', 'vectors'].map(kind => 'scripts/fiscal/' + name + '-' + kind + '-v1.mjs'))]);
  for (const path of dependencies) {
    const row = catalog.contracts.find(item => item.path === path);
    assert.equal(row?.status, 'active', path);
    const selection = { version: row.version, operations: [], pointers: [''] };
    for (const file of resolveSelection(read, row, selection, catalog).files) union.add(file.path);
  }
  return [...union];
}
