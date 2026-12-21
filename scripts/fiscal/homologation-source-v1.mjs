import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { operationPointers, resolveSelection } from '../../tools/architecture/graph.mjs';
import { domainIndex } from '../../tools/architecture/registry.mjs';
import { files as sales } from '../sales/resolved-source-v1.mjs';
import { files as cae, ids as caeIds } from './cae-source-v1.mjs';
import { files as delivery, ids as deliveryIds } from './delivery-source-v1.mjs';
export { read, sourceGraph, registryFile } from './cae-source-v1.mjs';

export const base = '1553b1b736cac2652e224e035ee49d11461e2cd1';
export const files = Object.freeze({
  "s_intent": "sales/http/shared/v7/sales-resolved-intention-v7.schema.json",
  "s_read": "sales/http/shared/v7/sales-recovery-v7.schema.json",
  "s_fact": "sales/http/shared/v7/sales-resolved-snapshot-v7.schema.json",
  "s_policy": "sales/http/shared/v7/sales-resolved-policy-v7.json",
  "s_public": "sales/http/public/v7/pos-sale-finalization-v7.yaml",
  "s_private": "sales/http/private/v8/pos-sale-finalization-entry-v8.yaml",
  "s_history": "sales/http/public/v7/pos-sales-recovery-v7.yaml",
  "s_internal": "sales/http/private/v8/pos-sales-recovery-v8.yaml",
  "s_event": "sales/events/v5/sales.sale.completed.v5.schema.json",
  "s_consumer": "sales/events/v5/sales.sale.completed.v5.consumer.schema.json",
  "s_async": "sales/events/v5/sales-flow-v5.asyncapi.yaml",
  "s_identity": "identity/http/shared/v7/identity-resolved-sales-v7.schema.json",
  "s_authority": "identity/http/private/v7/identity-resolved-sales-v7.yaml",
  "s_tax": "tax-compliance/http/shared/v3/sale-issuer-v3.schema.json",
  "s_issuer": "tax-compliance/http/private/v3/sale-issuer-v3.yaml",
  "s_party": "business-partners/http/shared/v3/sale-recipient-v3.schema.json",
  "s_recipient": "business-partners/http/private/v3/sale-recipient-v3.yaml",
  "c_binding": "sales/http/shared/v2/cae-intention-v2.schema.json",
  "c_sales": "sales/http/private/v2/cae-intention-v2.yaml",
  "c_issuer": "tax-compliance/http/shared/v2/cae-issuer-v2.schema.json",
  "c_tax": "tax-compliance/http/private/v2/cae-issuer-v2.yaml",
  "c_identity": "identity/http/shared/v2/cae-authority-v2.schema.json",
  "c_authority": "identity/http/private/v2/cae-authority-v2.yaml",
  "c_command": "fiscal/commands/v2/fiscal.issue-cae.v2.schema.json",
  "c_result": "fiscal/commands/v2/fiscal.issue-cae.result.v2.schema.json",
  "c_authorized": "fiscal/events/v3/fiscal.document.authorized.v3.schema.json",
  "c_rejected": "fiscal/events/v3/fiscal.document.rejected.v3.schema.json",
  "c_reader": "fiscal/events/v3/cae-flow-v3.consumer.schema.json",
  "c_async": "fiscal/events/v3/cae-flow-v3.asyncapi.yaml",
  "c_state": "fiscal/http/shared/v2/cae-state-v2.schema.json",
  "c_lookup": "fiscal/http/private/v2/cae-result-v2.yaml",
  "c_human": "fiscal/http/shared/v2/fiscal-operations-v2.schema.json",
  "c_public": "fiscal/http/public/v2/fiscal-v2.yaml",
  "c_delegated": "fiscal/http/private/v2/fiscal-delegated-v2.yaml",
  "c_policy": "fiscal/http/shared/v2/cae-policy-v2.json",
  "d_identity": "identity/http/shared/v2/fiscal-delivery-authority-v2.schema.json",
  "d_auth": "identity/http/private/v17/identity-internal-auth-v17.yaml",
  "d_authority": "identity/http/private/v2/fiscal-delivery-authority-v2.yaml",
  "d_original": "fiscal/http/shared/v2/fiscal-delivery-original-v2.schema.json",
  "d_dto": "fiscal/http/shared/v2/fiscal-delivery-v2.schema.json",
  "d_public": "fiscal/http/public/v2/fiscal-delivery-v2.yaml",
  "d_delegated": "fiscal/http/private/v2/fiscal-delivery-delegated-v2.yaml",
  "d_policy": "fiscal/http/shared/v2/fiscal-delivery-policy-v2.json",
  "cases": "fiscal/fixtures/homologation/v1/cases.json"
});
export const roots = Object.values(files);
export const domains = [...new Set(roots.map(path => path.split('/')[0]))];
export const surfaces = roots.filter(path => path.endsWith('.yaml') && !path.endsWith('.asyncapi.yaml'));
export const schemas = roots.filter(path => path.endsWith('.schema.json'));
export const declaration = 'sales/events/v5/generated/sales.sale.completed.v5.d.ts';

export function intentions(raw = readFileSync) {
  return Object.entries(files).map(([key,path]) => {
    const domain = path.split('/')[0];
    const owner = path.includes('/public/') ? 'gateway-bff' :
      ({sales:'sales-pos', identity:'identity-tenancy', fiscal:'fiscal-arca'})[domain] ?? domain;
    const doc = JSON.parse(raw(path));
    const major = path.match(/\/(v[0-9]+)\//u)[1];
    const version = doc.info?.version ?? major;
    const [family,name] = key.split('_');
    const id = key === 'cases' ? 'fiscal.homologation-cases.v1' :
      family === 's' ? domain + '.resolved-sale.' + name + '.' + major :
      (family === 'c' ? caeIds : deliveryIds)[name].replace(/v\d+$/u,major);
    return {id,domain,owner,materializeIn:'F2-04H1',status:'planned',path,version,
      operations:[...operationPointers(doc).keys()],
      constraint:'Blocked homologation design only. Joint admission and full CI before consumption. No emission.'};
  });
}

export function sourceMetadata(previous,raw) {
  const registry = {...previous,planned:[...previous.planned,...intentions(raw)]};
  return new Map([['registry/contracts.json',registry],...domains.map(d=>[d+'/index.json',domainIndex(registry,d)])]);
}

// Explicit semantic dependencies, including fixtures reused by the technical oracle.
export const dependencies = Object.freeze([...new Set([
  ...Object.values(cae),...Object.values(delivery),...Object.values(sales),
  'common/errors/v13/error-catalog-v13.json','common/errors/v13/error-catalog-v13.schema.json',
  'business-partners/fixtures/parties/v1/cases.json','tax-compliance/http/shared/v2/tax-profile-policy-v2.json',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'sales/events/v2/sales.sale.completed.v2.schema.json','sales/events/v3/sales.sale.completed.v3.schema.json'
])]);

// Historical inputs for synthetic arithmetic and replay only. They are not
// newly registered contracts and cannot be used to authorize a sale.
export const arithmeticCases=['included-cent-01','included-cent-02','included-cent-03','included-cent-04',
  'included-cent-05','included-two-lines','included-three-line-tie','included-multi-cent','multi'];
export const priorSale=name=>'sales/fixtures/completion/v2/'+name+'.json';
export const verificationInputs=[...['pending',...arithmeticCases].map(priorSale),
  'scripts/sales/decimal-v2.mjs','scripts/sales/fiscal-v2.mjs'];

export function dependencyFiles(raw, registry) {
  const paths=new Set(verificationInputs);
  for (const path of dependencies) {
    const row=registry.contracts.find(row=>row.path===path);
    assert.equal(row?.status,'active','HOMOLOGATION_DEPENDENCY:'+path);
    const closure=resolveSelection(raw,row,{version:row.version,operations:[],pointers:['']},registry);
    for(const file of closure.files) paths.add(file.path);
  }
  return [...paths];
}
