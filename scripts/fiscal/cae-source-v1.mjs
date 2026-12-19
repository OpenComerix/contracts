import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {operationPointers, resolveSelection} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
export {sourceGraph} from '../sales/resolved-source-v1.mjs';

export const base = '5952992d9f3536103acd677a6e99f9a4bdf70cae';
export const registryFile = 'registry/contracts.json';
export const files = Object.freeze({
  "binding": "sales/http/shared/v1/cae-intention-v1.schema.json",
  "sales": "sales/http/private/v1/cae-intention-v1.yaml",
  "issuer": "tax-compliance/http/shared/v1/cae-issuer-v1.schema.json",
  "tax": "tax-compliance/http/private/v1/cae-issuer-v1.yaml",
  "identity": "identity/http/shared/v1/cae-authority-v1.schema.json",
  "auth": "identity/http/private/v15/identity-internal-auth-v15.yaml",
  "authority": "identity/http/private/v1/cae-authority-v1.yaml",
  "command": "fiscal/commands/v1/fiscal.issue-cae.v1.schema.json",
  "result": "fiscal/commands/v1/fiscal.issue-cae.result.v1.schema.json",
  "authorized": "fiscal/events/v2/fiscal.document.authorized.v2.schema.json",
  "rejected": "fiscal/events/v2/fiscal.document.rejected.v2.schema.json",
  "reader": "fiscal/events/v2/cae-flow-v2.consumer.schema.json",
  "async": "fiscal/events/v2/cae-flow-v2.asyncapi.yaml",
  "state": "fiscal/http/shared/v1/cae-state-v1.schema.json",
  "lookup": "fiscal/http/private/v1/cae-result-v1.yaml",
  "human": "fiscal/http/shared/v1/fiscal-operations-v1.schema.json",
  "public": "fiscal/http/public/v1/fiscal-v1.yaml",
  "delegated": "fiscal/http/private/v1/fiscal-delegated-v1.yaml",
  "errors": "fiscal/http/shared/v1/fiscal-errors-v1.json",
  "policy": "fiscal/http/shared/v1/cae-policy-v1.json",
  "cases": "fiscal/fixtures/cae/v1/cases.json"
});
export const ids = Object.freeze({
  "binding": "sales.cae-intention.schema.v1",
  "sales": "sales.cae-intention.v1",
  "issuer": "tax-compliance.cae-issuer.schema.v1",
  "tax": "tax-compliance.cae-issuer.v1",
  "identity": "identity.cae-authority.schema.v1",
  "auth": "identity.internal-auth.v15",
  "authority": "identity.cae-authority.v1",
  "command": "fiscal.issue-cae.v1",
  "result": "fiscal.issue-cae.result.v1",
  "authorized": "fiscal.document.authorized.v2",
  "rejected": "fiscal.document.rejected.v2",
  "reader": "fiscal.cae-flow.consumer.v2",
  "async": "fiscal.cae-flow.v2",
  "state": "fiscal.cae-state.v1",
  "lookup": "fiscal.cae-result.v1",
  "human": "fiscal.operations.v1",
  "public": "fiscal.public.v1",
  "delegated": "fiscal.delegated.v1",
  "errors": "fiscal.errors.v1",
  "policy": "fiscal.cae-policy.v1",
  "cases": "fiscal.cae-cases.v1"
});
export const roots = Object.values(files);
export const domains = [...new Set(roots.map(path=>path.split('/')[0]))];
export const surfaces = roots.filter(path=>path.endsWith('.yaml') && path!==files.async);
export const read = path=>JSON.parse(readFileSync(path,'utf8'));

export function intentions(raw = readFileSync) {
  return Object.entries(files).map(([key,path])=>{
    const domain = path.split('/')[0];
    const owner = key==='public'?'gateway-bff':{
      identity:'identity-tenancy',fiscal:'fiscal-arca',sales:'sales-pos','tax-compliance':'tax-compliance'
    }[domain];
    const doc = JSON.parse(raw(path));
    const version = doc.info?.version ?? path.match(/\/(v[0-9]+)\//)[1];
    return {id:ids[key],domain,owner,materializeIn:'F2-04A',status:'planned',path,version,
      operations:[...operationPointers(doc).keys()],
      constraint:'Laboratory only. Admission and full CI before consumption. No activation.'};
  });
}

export function sourceMetadata(before) {
  const registry = {...before,planned:[...before.planned,...intentions()]};
  return new Map([[registryFile,registry],...domains.map(domain=>[domain+'/index.json',domainIndex(registry,domain)])]);
}

// Additional non-$ref inputs. Resolve the original owner closures and deduplicate across roots.
export const dependencies = [
  'common/errors/v13/error-catalog-v13.json',
  'common/errors/v13/error-catalog-v13.schema.json',
  'identity/http/private/v14/identity-internal-auth-v14.yaml',
  'identity/http/private/v6/identity-resolved-sales-v6.yaml',
  'identity/http/private/v1/manual-discount-authority-v1.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'sales/http/public/v1/manual-discount-approvals-v1.yaml',
  'sales/http/private/v1/manual-discount-approvals-internal-v1.yaml',
  'sales/http/private/v7/pos-sales-recovery-v7.yaml',
  'sales/http/shared/v6/sales-resolved-policy-v6.json',
  'sales/events/v4/sales.sale.completed.v4.schema.json',
  'sales/events/v4/sales.sale.completed.v4.consumer.schema.json',
  'sales/fixtures/resolved-sale/v1/completed.json',
  'tax-compliance/http/private/v2/sale-issuer-v2.yaml',
  'tax-compliance/http/shared/v2/tax-profile-policy-v2.json',
  'business-partners/http/private/v2/sale-recipient-v2.yaml',
];

export function dependencyFiles(raw,registry) {
  const paths = new Set();
  for(const path of dependencies) {
    const row = registry.contracts.find(r=>r.path===path);
    assert.equal(row?.status,'active','CAE_DEPENDENCY:'+path);
    const closure=resolveSelection(raw,row,{version:row.version,operations:[],pointers:['']},registry);
    for(const file of closure.files)paths.add(file.path);
  }
  return [...paths];
}
