import assert from 'node:assert/strict';
import {operationPointers,parseSource,worktreeReader} from '../../tools/architecture/graph.mjs';
import {domainIndex} from '../../tools/architecture/registry.mjs';
import {sourceGraph} from './resolved-source-v1.mjs';

export const base='9847f2bfc7c4afff1fad29daf8ddf09217021092';
export const registry='registry/contracts.json';
export const files=Object.freeze({
  "policy": "catalog/http/shared/v1/manual-discount-policy-v1.schema.json",
  "catalog": "catalog/http/shared/v1/manual-discount-capture-v1.schema.json",
  "admin": "catalog/http/public/v1/manual-discounts-v1.yaml",
  "owner": "catalog/http/private/v1/manual-discounts-internal-v1.yaml",
  "change": "catalog/events/v1/pricing.manual-discount-policy.changed.v1.schema.json",
  "consumer": "catalog/events/v1/pricing.manual-discount-policy.changed.v1.consumer.schema.json",
  "async": "catalog/events/v1/manual-discounts-v1.asyncapi.yaml",
  "examples": "catalog/fixtures/manual-discount/v1/changes.json",
  "authorization": "identity/http/shared/v1/manual-discount-authority-v1.schema.json",
  "authority": "identity/http/private/v1/manual-discount-authority-v1.yaml",
  "auth": "identity/http/private/v14/identity-internal-auth-v14.yaml",
  "actions": "sales/http/shared/v1/manual-discount-approval-v1.schema.json",
  "approvals": "sales/http/public/v1/manual-discount-approvals-v1.yaml",
  "private": "sales/http/private/v1/manual-discount-approvals-internal-v1.yaml",
  "rules": "sales/http/shared/v1/manual-discount-policy-v1.json",
  "vectors": "sales/fixtures/manual-discount/v1/cases.json"
});
export const roots=Object.values(files);
export const surfaces=roots.filter(f=>f.endsWith('.yaml') && f!==files.async);
export const domains=['catalog','identity','sales'];

// One short-lived union per validation. Keep returned bytes isolated from readers.
export function context(raw=worktreeReader(process.cwd())) {
  const data=new Map();
  const read=path=>{
    if(!data.has(path))data.set(path,Buffer.from(raw(path)));
    return Buffer.from(data.get(path));
  };
  const document=path=>parseSource(read(path),path);
  return {read,document,size:()=>data.size};
}

export function intentions(ctx) {
  return Object.entries(files).map(([key,path])=>{
    const domain=path.split('/')[0];
    const owner=
      {sales:'sales-pos',identity:'identity-tenancy',catalog:'catalog-pricing'}[domain];
    const doc=ctx.document(path);
    return {id:key==='auth'?'identity.internal-auth.v14':domain+'.manual-discount.'+key+'.v1',
      domain,owner,materializeIn:'F2-03C',status:'planned',path,
      version:doc.info?.version??'v1',operations:[...operationPointers(doc).keys()],
      constraint:'Source only. Require joint admission and complete CI before use. No activation or dispatch.'};
  });
}

export function sourceMetadata(previous,ctx) {
  const updated={...previous,planned:[...previous.planned,...intentions(ctx)]};
  return new Map([[registry,updated],...domains.map(d=>[d+'/index.json',domainIndex(updated,d)])]);
}

export function inspect(ctx,candidate) {
  const known=new Set([...candidate.contracts,...candidate.preservedFiles].map(d=>d.path));
  const closure=new Set();
  for(const row of intentions(ctx)) {
    const {files:resolved}=sourceGraph(row,candidate,ctx.read);
    assert(resolved.some(f=>f.path===row.path));
    for(const {path} of resolved) {
      assert(known.has(path)||roots.includes(path),'DISCOUNT_UNDECLARED:'+path);
      closure.add(path);
    }
  }
  return closure;
}
