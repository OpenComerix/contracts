import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {operationPointers,resolveSelection} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {dependencies as prior,roots as h1,registryFile,verificationInputs} from './homologation-source-v1.mjs';
export {read,sourceGraph,registryFile} from './homologation-source-v1.mjs';

export const base='e90a512f87dc1059bd84280b073479b9115dd171';
export const files=Object.freeze({
  "s_intent": "sales/http/shared/v8/sales-resolved-intention-v8.schema.json",
  "s_read": "sales/http/shared/v8/sales-recovery-v8.schema.json",
  "s_fact": "sales/http/shared/v8/sales-resolved-snapshot-v8.schema.json",
  "s_policy": "sales/http/shared/v8/sales-resolved-policy-v8.json",
  "s_public": "sales/http/public/v8/pos-sale-finalization-v8.yaml",
  "s_private": "sales/http/private/v9/pos-sale-finalization-entry-v9.yaml",
  "s_history": "sales/http/public/v8/pos-sales-recovery-v8.yaml",
  "s_internal": "sales/http/private/v9/pos-sales-recovery-v9.yaml",
  "s_event": "sales/events/v6/sales.sale.completed.v6.schema.json",
  "s_consumer": "sales/events/v6/sales.sale.completed.v6.consumer.schema.json",
  "s_async": "sales/events/v6/sales-flow-v6.asyncapi.yaml",
  "s_identity": "identity/http/shared/v8/identity-resolved-sales-v8.schema.json",
  "s_authority": "identity/http/private/v8/identity-resolved-sales-v8.yaml",
  "s_tax": "tax-compliance/http/shared/v4/sale-issuer-v4.schema.json",
  "s_issuer": "tax-compliance/http/private/v4/sale-issuer-v4.yaml",
  "s_party": "business-partners/http/shared/v4/sale-recipient-v4.schema.json",
  "s_recipient": "business-partners/http/private/v4/sale-recipient-v4.yaml",
  "c_binding": "sales/http/shared/v3/cae-intention-v3.schema.json",
  "c_sales": "sales/http/private/v3/cae-intention-v3.yaml",
  "c_issuer": "tax-compliance/http/shared/v3/cae-issuer-v3.schema.json",
  "c_tax": "tax-compliance/http/private/v3/cae-issuer-v3.yaml",
  "c_identity": "identity/http/shared/v3/cae-authority-v3.schema.json",
  "c_authority": "identity/http/private/v3/cae-authority-v3.yaml",
  "c_command": "fiscal/commands/v3/fiscal.issue-cae.v3.schema.json",
  "c_result": "fiscal/commands/v3/fiscal.issue-cae.result.v3.schema.json",
  "c_authorized": "fiscal/events/v4/fiscal.document.authorized.v4.schema.json",
  "c_rejected": "fiscal/events/v4/fiscal.document.rejected.v4.schema.json",
  "c_reader": "fiscal/events/v4/cae-flow-v4.consumer.schema.json",
  "c_async": "fiscal/events/v4/cae-flow-v4.asyncapi.yaml",
  "c_state": "fiscal/http/shared/v3/cae-state-v3.schema.json",
  "c_lookup": "fiscal/http/private/v3/cae-result-v3.yaml",
  "c_human": "fiscal/http/shared/v3/fiscal-operations-v3.schema.json",
  "c_public": "fiscal/http/public/v3/fiscal-v3.yaml",
  "c_delegated": "fiscal/http/private/v3/fiscal-delegated-v3.yaml",
  "c_policy": "fiscal/http/shared/v3/cae-policy-v3.json",
  "d_identity": "identity/http/shared/v3/fiscal-delivery-authority-v3.schema.json",
  "d_auth": "identity/http/private/v18/identity-internal-auth-v18.yaml",
  "d_authority": "identity/http/private/v3/fiscal-delivery-authority-v3.yaml",
  "d_original": "fiscal/http/shared/v3/fiscal-delivery-original-v3.schema.json",
  "d_dto": "fiscal/http/shared/v3/fiscal-delivery-v3.schema.json",
  "d_public": "fiscal/http/public/v3/fiscal-delivery-v3.yaml",
  "d_delegated": "fiscal/http/private/v3/fiscal-delivery-delegated-v3.yaml",
  "d_policy": "fiscal/http/shared/v3/fiscal-delivery-policy-v3.json",
  "cases": "fiscal/fixtures/electronic-invoicing/v1/cases.json",
  "f_lock": "finance/http/shared/v1/finance-fiscal-interlock-v1.schema.json",
  "f_protect": "finance/http/private/v1/finance-fiscal-interlock-v1.yaml",
  "c_sources": "fiscal/http/shared/v3/cae-verification-v3.schema.json",
  "c_prepare": "fiscal/http/private/v3/cae-preparation-v3.yaml",
  "s_class": "catalog/http/private/v4/catalog-sale-capture-v4.yaml",
  "s_capture": "catalog/http/shared/v4/catalog-sale-capture-v4.schema.json"
});
export const ids=Object.freeze({
  "s_intent": "sales.resolved-sale.intent.v8",
  "s_read": "sales.resolved-sale.read.v8",
  "s_fact": "sales.resolved-sale.fact.v8",
  "s_policy": "sales.resolved-sale.policy.v8",
  "s_public": "sales.resolved-sale.public.v8",
  "s_private": "sales.resolved-sale.private.v9",
  "s_history": "sales.resolved-sale.history.v8",
  "s_internal": "sales.resolved-sale.internal.v9",
  "s_event": "sales.resolved-sale.event.v6",
  "s_consumer": "sales.resolved-sale.consumer.v6",
  "s_async": "sales.resolved-sale.async.v6",
  "s_identity": "identity.resolved-sale.identity.v8",
  "s_authority": "identity.resolved-sale.authority.v8",
  "s_tax": "tax-compliance.resolved-sale.tax.v4",
  "s_issuer": "tax-compliance.resolved-sale.issuer.v4",
  "s_party": "business-partners.resolved-sale.party.v4",
  "s_recipient": "business-partners.resolved-sale.recipient.v4",
  "c_binding": "sales.cae-intention.schema.v3",
  "c_sales": "sales.cae-intention.v3",
  "c_issuer": "tax-compliance.cae-issuer.schema.v3",
  "c_tax": "tax-compliance.cae-issuer.v3",
  "c_identity": "identity.cae-authority.schema.v3",
  "c_authority": "identity.cae-authority.v3",
  "c_command": "fiscal.issue-cae.v3",
  "c_result": "fiscal.issue-cae.result.v3",
  "c_authorized": "fiscal.document.authorized.v4",
  "c_rejected": "fiscal.document.rejected.v4",
  "c_reader": "fiscal.cae-flow.consumer.v4",
  "c_async": "fiscal.cae-flow.v4",
  "c_state": "fiscal.cae-state.v3",
  "c_lookup": "fiscal.cae-result.v3",
  "c_human": "fiscal.operations.v3",
  "c_public": "fiscal.public.v3",
  "c_delegated": "fiscal.delegated.v3",
  "c_policy": "fiscal.cae-policy.v3",
  "d_identity": "identity.fiscal-delivery-authority.schema.v3",
  "d_auth": "identity.internal-auth.v18",
  "d_authority": "identity.fiscal-delivery-authority.v3",
  "d_original": "fiscal.delivery-original.v3",
  "d_dto": "fiscal.delivery.schema.v3",
  "d_public": "fiscal.delivery.public.v3",
  "d_delegated": "fiscal.delivery.delegated.v3",
  "d_policy": "fiscal.delivery.policy.v3",
  "cases": "fiscal.electronic-invoicing-cases.v1",
  "f_lock": "finance.fiscal-interlock.schema.v1",
  "f_protect": "finance.fiscal-interlock.v1",
  "c_sources": "fiscal.cae-verification.v3",
  "c_prepare": "fiscal.cae-preparation.v3",
  "s_class": "catalog.sale-capture.v4",
  "s_capture": "catalog.sale-capture.schema.v4"
});
export const roots=Object.values(files);
export const domains=[...new Set(roots.map(path=>path.split('/')[0]))];
export const surfaces=roots.filter(path=>path.endsWith('.yaml')&&!path.endsWith('.asyncapi.yaml'));
export const schemas=roots.filter(path=>path.endsWith('.schema.json'));
export const dependencies=[...new Set([...h1,...prior,
  'licensing/http/private/v2/licensing-pos-check-v2.yaml',
  ...['open-shift','cash-preparation'].flatMap(name=>['private','public','shared'].map(surface=>
    'finance/http/'+surface+'/v1/finance-'+name+'-v1.'+(surface==='shared'?'schema.json':'yaml')))
])];

export function intentions(raw=readFileSync){
  return Object.entries(files).map(([key,path])=>{
    const domain=path.split('/')[0];
    const owner=path.includes('/public/')?'gateway-bff':({
      sales:'sales-pos',catalog:'catalog-pricing',identity:'identity-tenancy',fiscal:'fiscal-arca'
    })[domain]??domain;
    const doc=JSON.parse(raw(path)),version=doc.info?.version??path.match(/\/(v\d+)\//u)[1];
    return {id:ids[key],domain,owner,materializeIn:'F2-04UA',status:'planned',path,version,
      operations:[...operationPointers(doc).keys()],
      constraint:'No activation. Joint admission, full CI and independent case evidence before use.'};
  });
}

export function sourceMetadata(before,raw){
  const registry={...before,planned:[...before.planned,...intentions(raw)]};
  return new Map([[registryFile,registry],...domains.map(d=>[d+'/index.json',domainIndex(registry,d)])]);
}

export function dependencyFiles(raw,registry){
  const paths=new Set(verificationInputs);
  for(const path of dependencies){
    const owner=registry.contracts.find(o=>o.path===path);
    assert.equal(owner?.status,'active','ELECTRONIC_SOURCE:'+path);
    const closure=resolveSelection(raw,owner,{version:owner.version,operations:[],pointers:['']},registry);
    for(const file of closure.files)paths.add(file.path);
  }
  return [...paths];
}
