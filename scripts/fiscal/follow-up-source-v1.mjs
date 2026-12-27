import assert from 'node:assert/strict';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {operationPointers,resolveSelection} from '../../tools/architecture/graph.mjs';

export const base='1162f9f15004623e383e63837024628f43bab674';
export const registry='registry/contracts.json';
export const workflow='.github/workflows/ci.yml';
export const domains=['fiscal','identity','sales'];
export const types='tools/architecture/follow-up-types.json';
export const prepare='scripts/fiscal/follow-up-check-v1.mjs';
export const native='scripts/fiscal/validate-follow-up-v1.sh';
export const map='fiscal/README.md';
export const sourceTest='test/sales/follow-up-v1.test.mjs';

const planned={
  fiscal:['fiscal.operations.v4','fiscal/http/shared/v4/fiscal-operations-v4.schema.json'],
  policy:['fiscal.cae-policy.v4','fiscal/http/shared/v4/cae-policy-v4.json'],
  public:['fiscal.public.v4','fiscal/http/public/v4/fiscal-v4.yaml'],
  delegated:['fiscal.delegated.v4','fiscal/http/private/v4/fiscal-delegated-v4.yaml'],
  output:['fiscal.delivery.public.v4','fiscal/http/public/v4/fiscal-delivery-v4.yaml'],
  privateOutput:['fiscal.delivery.delegated.v4','fiscal/http/private/v4/fiscal-delivery-delegated-v4.yaml'],
  authority:['identity.cae-authority.schema.v5','identity/http/shared/v5/cae-authority-v5.schema.json'],
  decisions:['identity.cae-authority.v5','identity/http/private/v5/cae-authority-v5.yaml'],
  auth:['identity.internal-auth.v19','identity/http/private/v19/identity-internal-auth-v19.yaml'],
  workloads:['identity.electronic-workload.schema.v19','identity/http/shared/v19/electronic-workload-v19.schema.json'],
  own:['identity.sale-follow-up.schema.v1','identity/http/shared/v1/sale-follow-up-v1.schema.json'],
  controls:['identity.sale-follow-up.v1','identity/http/private/v1/sale-follow-up-v1.yaml'],
  sales:['sales.follow-up.schema.v1','sales/http/shared/v1/sale-follow-up-v1.schema.json'],
  tracking:['sales.follow-up.policy.v1','sales/http/shared/v1/sale-follow-up-policy-v1.json'],
  list:['sales.follow-up.public.v1','sales/http/public/v1/sale-follow-up-v1.yaml'],
  exact:['sales.follow-up.delegated.v1','sales/http/private/v1/sale-follow-up-delegated-v1.yaml'],
};
export const files=Object.freeze(Object.fromEntries(Object.entries(planned).map(([k,[,p]])=>[k,p])));
export const roots=Object.values(files);
export const schemas=roots.filter(path=>path.endsWith('.schema.json'));
export const surfaces=roots.filter(path=>path.endsWith('.yaml'));
export const helpers=[prepare,native,types,'scripts/fiscal/follow-up-source-v1.mjs',
  'scripts/fiscal/follow-up-vectors-v1.mjs','scripts/fiscal/follow-up-exchange-v1.mjs',sourceTest];

export function intentions(read){
  return Object.values(planned).map(([id,path])=>{
    const [domain,,,major]=path.split('/'),doc=JSON.parse(read(path));
    const owner=path.includes('/public/')?'gateway-bff':
      {sales:'sales-pos',fiscal:'fiscal-arca',identity:'identity-tenancy'}[domain];
    return {id,domain,owner,materializeIn:'F2-04F',status:'planned',path,
      version:doc.info?.version??major,operations:[...operationPointers(doc).keys()],
      constraint:'H5. Exact disclosure and own electronic follow-up only. No activation or use before joint admission and full CI.'};
  });
}
export function sourceMetadata(prior,read){
  const previous=JSON.parse(prior(registry));
  const source={...previous,planned:[...previous.planned,...intentions(read)]};
  return new Map([[registry,source],...domains.map(domain=>[domain+'/index.json',domainIndex(source,domain)])]);
}

// Reviewed semantic inputs outside the syntactic graph. The single joint check
// resolves their old signatures, transport, examples and policies only once.
export const dependencies=[
  'common/errors/v13/error-catalog-v13.json',
  'common/errors/v13/error-catalog-v13.schema.json',
  'identity/http/private/v18/identity-internal-auth-v18.yaml',
  'identity/http/shared/v6/identity-workload-token-reuse-policy-v6.json',
  'identity/http/private/v3/cae-authority-v3.yaml',
  'identity/http/private/v4/cae-authority-v4.yaml',
  'identity/http/private/v3/fiscal-delivery-authority-v3.yaml',
  'identity/http/private/v8/identity-resolved-sales-v8.yaml',
  'licensing/http/private/v2/licensing-pos-check-v2.yaml',
  'fiscal/http/shared/v1/fiscal-errors-v1.json',
  'fiscal/http/shared/v1/fiscal-delivery-errors-v1.json',
  'fiscal/http/shared/v3/cae-policy-v3.json',
  'fiscal/http/shared/v2/fiscal-delivery-policy-v2.json',
  'fiscal/http/shared/v3/fiscal-delivery-policy-v3.json',
  'fiscal/http/public/v3/fiscal-v3.yaml',
  'fiscal/http/private/v3/fiscal-delegated-v3.yaml',
  'fiscal/http/public/v3/fiscal-delivery-v3.yaml',
  'fiscal/http/private/v3/fiscal-delivery-delegated-v3.yaml',
  'fiscal/http/private/v3/cae-result-v3.yaml',
  'fiscal/http/shared/v3/fiscal-delivery-original-v3.schema.json',
  'sales/http/shared/v8/sales-resolved-policy-v8.json',
  'sales/http/public/v8/pos-sale-finalization-v8.yaml',
  'sales/http/private/v9/pos-sale-finalization-entry-v9.yaml',
  'sales/http/public/v8/pos-sales-recovery-v8.yaml',
  'sales/http/private/v9/pos-sales-recovery-v9.yaml',
  'fiscal/fixtures/electronic-invoicing/v1/cases.json','fiscal/fixtures/homologation/v1/cases.json',
  'fiscal/fixtures/cae/v1/cases.json','business-partners/fixtures/parties/v1/cases.json',
  'fiscal/fixtures/fiscal-delivery/v1/cases.json',
];
export function semanticPaths(read){
  const registryObject=JSON.parse(read(registry));
  const paths=new Set([...helpers.filter(p=>p!==sourceTest),'package.json','pnpm-lock.yaml',
    'scripts/catalog/security-v1-common.mjs','scripts/sales/schema-v2.mjs','scripts/sales/resolved-source-v1.mjs',
    'scripts/sales/resolved-vectors-v1.mjs',...['cae','delivery','homologation','electronic'].flatMap(name=>
      ['source','vectors'].map(kind=>'scripts/fiscal/'+name+'-'+kind+'-v1.mjs'))]);
  for(const path of dependencies){
    const row=registryObject.contracts.find(r=>r.path===path);
    assert.equal(row?.status,'active',path);
    for(const file of resolveSelection(read,row,{version:row.version,operations:[],pointers:['']},registryObject).files)
      paths.add(file.path);
  }
  return [...paths];
}
