import {beforeDiscount} from './manual-discount-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const previous = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),'f358284017b7e612b884ed355259a558dfa3bcec');
const registry = 'registry/contracts.json';
const changed = new Set([
  "registry/contracts.json",
  ".github/workflows/ci.yml",
  "tools/architecture/layout.mjs",
  "sales/README.md",
  "sales/index.json",
  "identity/index.json",
  "catalog/index.json",
  "tax-compliance/index.json",
  "business-partners/index.json"
]);
const pins = new Map(Object.entries({
  "registry/contracts.json": "5ac32cf5fc282c274f20b8b28d2a7f1c4cc833f3947f1afe05dde6b2a2983d81",
  ".github/workflows/ci.yml": "1b47bd35a45535a80d43e55ccd9671d2ac7569953c7dc795028ec4551496758e",
  "tools/architecture/layout.mjs": "b0c8670b786286396708afdfc8301ee86b8d7911b2ddad4990a8ed0d2ce35646",
  "sales/README.md": "3c42296b2a4a0fbde46e2c105681860cb28af864f66b9961e0bd34991c83c0cf",
  "sales/index.json": "3176b81bff37d9638f94857cd77e877e4124c2aaa3b67da05d2a6509687fed90",
  "identity/index.json": "5d73f9f61dbeeed07138a06a8229030f0fec3e53b7ad56432027dbaad1f28dfc",
  "catalog/index.json": "b50048bdf30dfbe12b866a5a3f1a2320af7089e3d492da6064135275076b50a6",
  "tax-compliance/index.json": "c0c0da4e9133f50e12bd9e4a204189a843707f842b6ad8fa0712983f4a328659",
  "business-partners/index.json": "2fe7dacec8e971b37b578105121a2fed11ca67bbe4f60648d3191b51ac112114",
  "sales/http/shared/v6/sales-resolved-intention-v6.schema.json": "b91d2991a50831b726b2495669cff3246e89eb19074e93038d52541746097be5",
  "sales/http/shared/v6/sales-recovery-v6.schema.json": "14bdc4c62f0a7165030ea4d2bd3174e5ed62868c1aea037f3959bd560e156290",
  "sales/http/shared/v6/sales-resolved-snapshot-v6.schema.json": "794866395911063e37b622801426554396206640449177d5e71ca60c039b99ad",
  "sales/http/shared/v6/sales-resolved-policy-v6.json": "a6d3755adf91e0a516375732807f888d29742a0257054da40dc3265dd47ca9ca",
  "sales/http/public/v6/pos-sale-finalization-v6.yaml": "1853c7611d3f289d848a4327c5a3a39a14ffa1b5f121408957a70dd805972c06",
  "sales/http/private/v7/pos-sale-finalization-entry-v7.yaml": "54b2eb23c4345ed8b3fd8433fd3a09b2ff8e69d39c2bbc722c4878743fd7fa34",
  "sales/http/public/v6/pos-sales-recovery-v6.yaml": "b56023125ab9b8abafd2d37da125f7b34265712951253789201155214e1d9f8a",
  "sales/http/private/v7/pos-sales-recovery-v7.yaml": "80a2e8ea894ef0af2f23b9f68be1ef99e16c8a4eea06c037839d7fe7bd30af9c",
  "sales/events/v4/sales.sale.completed.v4.schema.json": "64d6a1d581b361ac832c4ce2634c94ff763e00e67366f7962bb1d1e81a90142a",
  "sales/events/v4/sales.sale.completed.v4.consumer.schema.json": "82d0b21643be67f4fad587222d06510093d167065259b923be97fb96b1554071",
  "sales/events/v4/sales-flow-v4.asyncapi.yaml": "13ec132528be05659e0fd036911e7575379097a6a73861d77fdb174acc2819b5",
  "identity/http/shared/v6/identity-resolved-sales-v6.schema.json": "73bbba4840654024752dbee8bba977d567f669960358309a82f6583096bc43f4",
  "identity/http/private/v13/identity-internal-auth-v13.yaml": "13e1c9d42ebbc21900224d8c96356931d0d06996dc1ee3ab8747ca735e8ffa7d",
  "identity/http/private/v6/identity-resolved-sales-v6.yaml": "5b554a40b609785235d3ee358f6cf231ef72866ba2ffd463f23222b97619b187",
  "catalog/http/shared/v3/catalog-sale-capture-v3.schema.json": "876f466b8468d93e2e4220e983dbcaabf598702ebe63e988de5458c812137873",
  "catalog/http/private/v3/catalog-sale-capture-v3.yaml": "19afec60ee22e79c8c75478079ebb372a6c5194e4aa2a11f2d0c9a9d58357eeb",
  "tax-compliance/http/shared/v2/sale-issuer-v2.schema.json": "79d8b5da7d3e07d2521d616d58290837f3d6a6ce5b2f4522cc57b0a372d310d3",
  "tax-compliance/http/private/v2/sale-issuer-v2.yaml": "541138b7fc41ae85101d21bbb696f4965483097f2a39c6d3898fd76b2f0bda1c",
  "business-partners/http/shared/v2/sale-recipient-v2.schema.json": "ccd93e4e89d4b0afaad2e6246e6c2073d44184c17989bf372cfb9de0b20b80e0",
  "business-partners/http/private/v2/sale-recipient-v2.yaml": "0ccc68958d65f679575136b80b413751892b52e93ec3e05e4a6a225fea531d2d",
  "sales/fixtures/resolved-sale/v1/cases.json": "339ca4d1fb7c41be2a5c5145aad023eb20ebb96c434c08f437c1e83d34906d7f",
  "sales/fixtures/resolved-sale/v1/completed.json": "b192392df252cc91e0d51e3dc576e5b6b49f0c0d4eb2abe2b544d3295cbdd610",
  "catalog/http/shared/v3/catalog-sale-offer-v3.schema.json": "8a8ec2fcce12f55bbbf046db352484ce1ed420aaa058c2ceb1727e8cc861a50f",
  "catalog/http/public/v3/catalog-sale-offers-v3.yaml": "8d0ed10c709c173faafde0f1a6f7dcf7f15b99c5013a6f30456642c7ff437ce9",
  "catalog/http/private/v3/catalog-sale-offers-internal-v3.yaml": "caedc92469eab83c28d6b79841feb286cb54e7b227d0cd1a8feea3692ccb9221",
  "sales/events/v4/generated/sales.sale.completed.v4.d.ts": "e55ceb7370c13942e9ccbc6557a1c687e2ad774ebb0979a4b01d54413880a5ff"
}));
export const resolvedPaths = Object.freeze([...pins.keys()]);
const admitted = new Map(Object.entries({
  "registry/contracts.json": "fd65a7c1022a3e0c9f52cef1bdefd8fb4cce6ead4140a2c80e42af78ec401ee8",
  "sales/index.json": "b691cc9f229a2cc82dc9b33d837edf6ddc46c8d9c02ca704b0d7b507a7c78389",
  "identity/index.json": "5203866d1d33150af44eb043acf1e1e4d03bfe98560935cd5746204e4c6d838a",
  "catalog/index.json": "7664c4313cca8cadafbd8b99242d7f125a1c3b6c81a9aa3b44beefe817ef285c",
  "tax-compliance/index.json": "0297a2f059a72b87941859747fd0366c68a2dd13aafa58ccb5e8abc81c29da6f",
  "business-partners/index.json": "1a24d1d425d412f7bcb046d2e36c2f029d130576b7ee1d14f55ec5ac6594efff",
  "sales/README.md": "a0f0df5a7dfc6c802f9c255b85afca34d108ec76eb0e1c94fedef727519936dd",
  ".github/workflows/ci.yml": "6a7eec00c23b1dc83d6d187813beb22b47f1637235a27d03826386a6b576c914"
}));
function matches(path,bytes,options,revision=pins) {
  if(!Buffer.isBuffer(bytes) || !pins.has(path)) return false;
  const raw = options?.local && process.platform==='win32' && bytes.includes('\r\n')
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes;
  return sha256(raw)===(revision.get(path)??pins.get(path));
}

export function checkResolvedCommunication(read) {
  for(const path of ['sales/README.md','.github/workflows/ci.yml'])
    assert(matches(path,read(path),undefined,admitted),'RESOLVED_COMMUNICATION:'+path);
}

// Pure projection for legacy checks. Never infer a successful union from one file.
export function beforeResolved(path,bytes,options) {
  bytes=beforeDiscount(path,bytes,options);
  return changed.has(path) && (matches(path,bytes,options)||matches(path,bytes,options,admitted)) ? previous(path) : bytes;
}

export function resolvedScope(bytes,read,options) {
  const revision=matches(registry,bytes,options)?pins:admitted;
  if(revision===admitted && !matches(registry,bytes,options,admitted))return {registry:bytes,read,paths:[]};
  const live = new Map([[registry,bytes]]);
  for(const path of pins.keys()) {
    if(path===registry) continue;
    const current = read(path);
    assert(matches(path,current,options,revision),'TAX_PROFILE_SOURCE_DRIFT:RESOLVED:'+path);
    live.set(path,current);
  }
  return {registry:previous(registry),paths:[...pins.keys()],
    read:path=>changed.has(path) ? previous(path) : live.has(path) ? live.get(path) : read(path)};
}
