import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {operationPointers,resolveSelection} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {files as cae} from './cae-source-v1.mjs';
export {read,registryFile,sourceGraph} from './cae-source-v1.mjs';

export const base='e0cb8bbe99a41ac26bd43abbffc0f76647b77f37';
export const files=Object.freeze({
  "identity": "identity/http/shared/v1/fiscal-delivery-authority-v1.schema.json",
  "auth": "identity/http/private/v16/identity-internal-auth-v16.yaml",
  "authority": "identity/http/private/v1/fiscal-delivery-authority-v1.yaml",
  "original": "fiscal/http/shared/v1/fiscal-delivery-original-v1.schema.json",
  "dto": "fiscal/http/shared/v1/fiscal-delivery-v1.schema.json",
  "public": "fiscal/http/public/v1/fiscal-delivery-v1.yaml",
  "delegated": "fiscal/http/private/v1/fiscal-delivery-delegated-v1.yaml",
  "errors": "fiscal/http/shared/v1/fiscal-delivery-errors-v1.json",
  "policy": "fiscal/http/shared/v1/fiscal-delivery-policy-v1.json",
  "cases": "fiscal/fixtures/fiscal-delivery/v1/cases.json"
});
export const ids=Object.freeze({
  identity:'identity.fiscal-delivery-authority.schema.v1',
  auth:'identity.internal-auth.v16',
  authority:'identity.fiscal-delivery-authority.v1',
  original:'fiscal.delivery-original.v1',
  dto:'fiscal.delivery.schema.v1',
  public:'fiscal.delivery.public.v1',
  delegated:'fiscal.delivery.delegated.v1',
  errors:'fiscal.delivery.errors.v1',
  policy:'fiscal.delivery.policy.v1',
  cases:'fiscal.delivery.cases.v1'
});
export const roots=Object.values(files);
export const domains=['identity','fiscal'];
export const surfaces=roots.filter(file=>file.endsWith('.yaml'));

export function intentions(read=readFileSync){
  return Object.entries(files).map(([key,path])=>{
    const domain=path.split('/')[0];
    const owner=domain==='identity'?'identity-tenancy':key==='public'?'gateway-bff':'fiscal-arca';
    const doc=JSON.parse(read(path));
    return {id:ids[key],domain,owner,materializeIn:'F2-04E',status:'planned',path,
      version:doc.info?.version??'v1',operations:[...operationPointers(doc).keys()],
      constraint:'CAE laboratory delivery only. No activation or consumption before admission and full CI.'};
  });
}

export function sourceMetadata(previous,read){
  const registry={...previous,planned:[...previous.planned,...intentions(read)]};
  return new Map([['registry/contracts.json',registry],...domains.map(d=>[d+'/index.json',domainIndex(registry,d)])]);
}

// Closed non-reference inputs for policy, authorization, version compatibility and fixtures.
export const dependencies=Object.freeze([
  cae.binding,cae.auth,cae.authority,cae.identity,cae.human,cae.public,cae.delegated,
  cae.policy,cae.errors,cae.cases,cae.result,cae.state,
  'sales/events/v4/sales.sale.completed.v4.schema.json',
  'sales/http/shared/v6/sales-resolved-snapshot-v6.schema.json',
  'sales/http/shared/v6/sales-recovery-v6.schema.json',
  'common/errors/v13/error-catalog-v13.json',
  'common/errors/v13/error-catalog-v13.schema.json',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json'
]);

export function dependencyFiles(raw,registry){
  const paths=new Set();
  for(const path of dependencies){
    const row=registry.contracts.find(r=>r.path===path);
    assert.equal(row?.status,'active','DELIVERY_DEPENDENCY:'+path);
    const closure=resolveSelection(raw,row,{version:row.version,operations:[],pointers:['']},registry);
    for(const file of closure.files)paths.add(file.path);
  }
  return [...paths];
}
