import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {posix} from 'node:path';
import {parseSource, operationPointers, resolveSelection, worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';

export const files = Object.freeze({
  "intent": "sales/http/shared/v6/sales-resolved-intention-v6.schema.json",
  "read": "sales/http/shared/v6/sales-recovery-v6.schema.json",
  "fact": "sales/http/shared/v6/sales-resolved-snapshot-v6.schema.json",
  "policy": "sales/http/shared/v6/sales-resolved-policy-v6.json",
  "public": "sales/http/public/v6/pos-sale-finalization-v6.yaml",
  "private": "sales/http/private/v7/pos-sale-finalization-entry-v7.yaml",
  "history": "sales/http/public/v6/pos-sales-recovery-v6.yaml",
  "internal": "sales/http/private/v7/pos-sales-recovery-v7.yaml",
  "event": "sales/events/v4/sales.sale.completed.v4.schema.json",
  "consumer": "sales/events/v4/sales.sale.completed.v4.consumer.schema.json",
  "async": "sales/events/v4/sales-flow-v4.asyncapi.yaml",
  "identity": "identity/http/shared/v6/identity-resolved-sales-v6.schema.json",
  "auth": "identity/http/private/v13/identity-internal-auth-v13.yaml",
  "authority": "identity/http/private/v6/identity-resolved-sales-v6.yaml",
  "cat": "catalog/http/shared/v3/catalog-sale-capture-v3.schema.json",
  "catalog": "catalog/http/private/v3/catalog-sale-capture-v3.yaml",
  "tax": "tax-compliance/http/shared/v2/sale-issuer-v2.schema.json",
  "issuer": "tax-compliance/http/private/v2/sale-issuer-v2.yaml",
  "party": "business-partners/http/shared/v2/sale-recipient-v2.schema.json",
  "recipient": "business-partners/http/private/v2/sale-recipient-v2.yaml",
  "fixtures": "sales/fixtures/resolved-sale/v1/cases.json",
  "sample": "sales/fixtures/resolved-sale/v1/completed.json",
  "offer": "catalog/http/shared/v3/catalog-sale-offer-v3.schema.json",
  "search": "catalog/http/public/v3/catalog-sale-offers-v3.yaml",
  "lookup": "catalog/http/private/v3/catalog-sale-offers-internal-v3.yaml"
});
export const roots = Object.values(files);
export const surfaces = roots.filter(path => path.endsWith('.yaml') && path!==files.async);

export const base = 'f358284017b7e612b884ed355259a558dfa3bcec';
export const registryFile = 'registry/contracts.json';
export const domains = [...new Set(roots.map(path => path.split('/')[0]))];
export const read = file => JSON.parse(readFileSync(file,'utf8'));
export const declaration = 'sales/events/v4/generated/sales.sale.completed.v4.d.ts';
export function intentions() {
  return Object.entries(files).map(([key,path]) => {
    const domain = path.split('/')[0];
    const owner = {sales:path.includes('/public/')?'gateway-bff':'sales-pos',
      identity:'identity-tenancy',catalog:'catalog-pricing'}[domain] ?? domain;
    const doc = read(path);
    const version = doc.info?.version ?? path.match(/\/(v[0-9]+)\//)[1];
    return {id:key==='auth'?'identity.internal-auth.v13':domain+'.resolved-sale.'+key+'.v'+version.replace(/^v/,'').split('.')[0],
      domain,owner,materializeIn:'F2-03A',status:'planned',path,version,
      operations:[...operationPointers(doc).keys()],
      constraint:'Joint source only. Admission and full CI precede consumption. No runtime activation.'};
  });
}

export function sourceMetadata(previous) {
  const registry = {...previous,planned:[...previous.planned,...intentions()]};
  return new Map([[registryFile, registry], ...domains.map(domain=>[domain+'/index.json',domainIndex(registry,domain)])]);
}

// Resolve the full selection with only the local schema resources it reaches.
// Mappings are verified against literal $id values, including transitive targets.
export function sourceGraph(row, registry, raw = worktreeReader(process.cwd())) {
  const seen = new Set(), mappings = new Map();
  function visit(path) {
    if (seen.has(path)) return;
    seen.add(path);
    const document = parseSource(raw(path),path);
    function walk(value) {
      if (!value || typeof value!=='object') return;
      for (const [key, child] of Object.entries(value)) {
        if (key!=='$ref' && key!=='externalValue') { walk(child); continue; }
        if (typeof child!=='string' || child.startsWith('#')) continue;
        const location = child.split('#')[0];
        assert(!/[:\\%]|^\//.test(location),'LOCAL_REFERENCES_ONLY');
        const target = posix.join(posix.dirname(path),location);
        assert(!target.startsWith('../'));
        if (document.$id && key==='$ref') {
          const uri = new URL(location, document.$id).href;
          assert.equal(JSON.parse(raw(target)).$id,uri,target);
          mappings.set(uri,{uri,path:target});
        }
        visit(target);
      }
    }
    walk(document);
  }
  visit(row.path);
  const selection = {version:row.version,operations:[],pointers:['']};
  const descriptor = {...row,uriMappings:[...mappings.values()]};
  const closure = resolveSelection(raw,descriptor,selection,registry);
  const selected = new Set(closure.files.map(file=>file.path));
  descriptor.uriMappings = descriptor.uriMappings.filter(row=>selected.has(row.path));
  return {...resolveSelection(raw,descriptor,selection,registry),uriMappings:descriptor.uriMappings};
}
