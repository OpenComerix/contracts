import assert from 'node:assert/strict';
import {beforeCae} from './cae-history.mjs';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const previous=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  '9847f2bfc7c4afff1fad29daf8ddf09217021092');
const metadata=new Set([
  "registry/contracts.json",
  ".github/workflows/ci.yml",
  "sales/README.md",
  "catalog/index.json",
  "identity/index.json",
  "sales/index.json"
]);
const pins=new Map(Object.entries({
  "registry/contracts.json": "298140786ec07a21ae58e87e5a135471326e080954514ada53c3c7585a9436df",
  ".github/workflows/ci.yml": "843c7262ce80df37f992749b301ecc0f35b63e238d646f29c5835a553df34101",
  "sales/README.md": "39f43b5fe6f892106b37e11bd9613b71fefe7e5efdf26e4ff7cf3c036d4ac90b",
  "catalog/index.json": "0737ebb6d667b2fe6dc52a75f14d539139a948cae32692939587a000b73b3544",
  "identity/index.json": "3961fe021b13af9df2722a208017fb2c7c26126677d1be69ae60cf2eb7173035",
  "sales/index.json": "be08714c81f9a8db0d8ccea26aa1bed617c1b9627e2027e6e368345693cb7dc4",
  "catalog/http/shared/v1/manual-discount-policy-v1.schema.json": "5667704b0ac1c36a25e841021966519aeb3c00eac19906d5642764e529f3969c",
  "catalog/http/shared/v1/manual-discount-capture-v1.schema.json": "f8f8e048b689db74e42e3caa043012dd23d79a2b0810cc6f6821fb151ca33f7d",
  "catalog/http/public/v1/manual-discounts-v1.yaml": "b6f5fcb2079f640ac82a09532c3ae8b6d2e42a8ad279740d1d137a1c15a93257",
  "catalog/http/private/v1/manual-discounts-internal-v1.yaml": "d73f580e95015524a1c59685ce3104c64d85531cea1c6c0d04f686513ecbb3b0",
  "catalog/events/v1/pricing.manual-discount-policy.changed.v1.schema.json": "84184b9daa336f2f5ce3aaf8954786cec256ecfbfa8edca9efdb14a7c14be753",
  "catalog/events/v1/pricing.manual-discount-policy.changed.v1.consumer.schema.json": "646809c2aec34308cdfc53ba7958ee184608586b32015f9f9712cecd52a3bf60",
  "catalog/events/v1/manual-discounts-v1.asyncapi.yaml": "056b637f0bed7c7aa2a7a599355996bcae66ebc3182705a2a4f8503f7b77e181",
  "catalog/fixtures/manual-discount/v1/changes.json": "0e347f2a956b1beaec482950a1a21e728e759da69c5142a6eba4a411df5f7cc4",
  "identity/http/shared/v1/manual-discount-authority-v1.schema.json": "6ef5038f8184dd8b2d8d4b918e8a1e6da76787403c87644ad42a87374ba16589",
  "identity/http/private/v1/manual-discount-authority-v1.yaml": "c44c98421096b53d40f7a9ddb173044398b8eb11141e15953fb2e1e4393da7f7",
  "identity/http/private/v14/identity-internal-auth-v14.yaml": "fbca7d75331b3b4f78395f66ad09795b6f658ac9dc68f39abca8f86fea0df535",
  "sales/http/shared/v1/manual-discount-approval-v1.schema.json": "f4eb11b7a89271fe373f45f5b6bd35e2a7289fa790752d5a59fcd444a545bee2",
  "sales/http/public/v1/manual-discount-approvals-v1.yaml": "39f991d3355eaadc606142558036c44a9794b9b0196c49056c664ea536ae72a3",
  "sales/http/private/v1/manual-discount-approvals-internal-v1.yaml": "7511df4b1e387f5a852bad1ee00e025991ee0929589f79bb5b7c7efb77728849",
  "sales/http/shared/v1/manual-discount-policy-v1.json": "98cf3e85329d511d4b65de0b48b30014251003c816ec16a97e2586f32c4303b6",
  "sales/fixtures/manual-discount/v1/cases.json": "d287dd5b8c741678136d65c0e78874750ca8ca7cd50bcbb00d3e5e74d0bbf41e"
}));
export const discountPaths=Object.freeze([...pins.keys()]);
const registry='registry/contracts.json';
const admitted=new Map(Object.entries({
  "registry/contracts.json": "0a2760618b2c7960bc8795f7d6c3d2c2e7f45bfab64828d8011d944848397d12",
  ".github/workflows/ci.yml": "75d94797cb607e964c4305454cdd7884b995fa9b4bd9f182da25eb85ff1392a1",
  "sales/README.md": "682ac9359cdb4a6b421926fa4294e9426b6ad59a39ea074c041eeba1b74484a9",
  "catalog/index.json": "1af2c7bce8c4fd53f26eacad67c331cdbe5da152153d37ac16ee0d3d06d8b75e",
  "identity/index.json": "d0a5bce3cfacda6301edd94bffa387c157b47eee0e8e5743c75a034e3dccf941",
  "sales/index.json": "fdb8f281a5799aeb4ee89b74b791260f208507d453cc068a1454ec41536a8c7c"
}));
export const admittedHash=admitted.get(registry);

function matches(path,bytes,options,revision=pins) {
  if(!Buffer.isBuffer(bytes)||!pins.has(path))return false;
  const value=options?.local && process.platform==='win32' && bytes.includes('\r\n')
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes;
  return sha256(value)===(revision.get(path)??pins.get(path));
}

export function checkDiscountMetadata(path,bytes) {
  bytes=beforeCae(path,bytes);
  if(metadata.has(path))assert(matches(path,bytes,undefined,admitted),'DISCOUNT_METADATA:'+path);
  return bytes;
}

// One-file compatibility for earlier metadata readers. Never infer coverage of
// the rest of the union from a registry pin.
export function beforeDiscount(path,bytes,options) {
  bytes=beforeCae(path,bytes,options);
  return metadata.has(path)&&(matches(path,bytes,options)||matches(path,bytes,options,admitted))
    ? previous(path):bytes;
}

export function discountScope(bytes,read,options) {
  const revision=matches(registry,bytes,options)?pins:admitted;
  if(revision===admitted&&!matches(registry,bytes,options,admitted))return {registry:bytes,read,paths:[]};
  const seen=new Map([[registry,Buffer.from(bytes)]]);
  for(const path of discountPaths) {
    if(path===registry)continue;
    const current=read(path);
    assert(matches(path,current,options,revision),'TAX_PROFILE_SOURCE_DRIFT:DISCOUNT:'+path);
    seen.set(path,Buffer.from(current));
  }
  return {registry:previous(registry),paths:discountPaths,
    read:path=>metadata.has(path)?previous(path):seen.has(path)?Buffer.from(seen.get(path)):read(path)};
}
