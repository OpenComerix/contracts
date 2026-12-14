import {beforeManagement,managementScope} from './pos-management-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const base = 'e2a0d7d26b1660d717e10009bc57cb667a977851';
const prior = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),base);
const source = new Map([
  [
    "registry/contracts.json",
    "5ce3152c34b212bf74d123f0bcee91d087f9dd942d937032a6bc6e17f8c99fd9"
  ],
  [
    "finance/index.json",
    "68ad96a6279fd9445ab538d5be18d141507ff6f45cd7bccaec6873020d424a85"
  ],
  [
    "identity/index.json",
    "559c5be3102128bcfa772a731aa9a33caaf9463f81a0378bdb0e0652481a5d1e"
  ],
  [
    "licensing/index.json",
    "fd94d5b37e29897889243506ca49f8e517a739fd81cd7dcd3a4379a840d66113"
  ]
]);
const admission = new Map([
  [
    "registry/contracts.json",
    "6b1d44bdf33cdceed340a775baf61a08b06d4f2a544dfa5e9609adf5bde08535"
  ],
  [
    "finance/index.json",
    "b31e04bf2fee01f4b0c463bac80afb02d5872a00bf63fb1207d263424df847db"
  ],
  [
    "identity/index.json",
    "3a36cbb396947a56c31fb0fd7c351d9a77cfffa1a9cf38fdfe01b2381aeeff4b"
  ],
  [
    "licensing/index.json",
    "1e2b49486c76e1be551a53a177205d5748b94389fc40996f4bb22a67be3de4d3"
  ],
  [
    ".github/workflows/ci.yml",
    "dee8e7bd904cf7dd5fb9e54f462261c73cb3ae6993c0b8eb6a133a117c64433a"
  ]
]);
const inputs = new Map([
  [
    "finance/http/public/v1/finance-cash-resumption-v1.yaml",
    "5f90fdce4e63a564929ff014b884d3f443368c5feab1b1045b1b9ac0e6e2ba5d"
  ],
  [
    "finance/http/private/v1/finance-cash-resumption-v1.yaml",
    "a244285e09af137d5b0295e959e44437e187eb39bd25fe00fc02213070a0598c"
  ],
  [
    "finance/http/shared/v1/finance-cash-resumption-v1.schema.json",
    "18f0742ca4feff597ce16481cd2cd4532d3f83fe35f1e1587f736764473a5e32"
  ],
  [
    "identity/http/private/v1/identity-cash-resumption-authority-v1.yaml",
    "918aee5535b0beb354b8894405a9ce5dcb51dd1f83271b5a7d654b38684cb7de"
  ],
  [
    "identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json",
    "757f51aa705de5621734dbe68cbe21bb1fb005bb26c5fb607aa0f81805cd7265"
  ],
  [
    "identity/http/shared/v2/identity-pos-check-v2.schema.json",
    "7a61dbf6bc42315f5de73dc2ca0d04577b9730ec4b691092e3441b5d137db3c3"
  ],
  [
    "licensing/http/private/v2/licensing-pos-check-v2.yaml",
    "30a02c032dedc6a41fa4a7ad82e19cbd5371ac55d70b9a01b0e792cb5576d264"
  ],
  [
    "licensing/fixtures/cash-resumption/v1/cases.json",
    "dfc56a45b99a59a14798929ba412d3ebcc906e713035555d63078eca9a15ca02"
  ]
]);
const registry = 'registry/contracts.json';
const digest = (bytes, options) => sha256(options?.local && process.platform === 'win32'
  ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes);

export function beforeResumption(path, bytes, options) {
  bytes=beforeManagement(path,bytes,options);
  if (!source.has(path) && !admission.has(path)) return bytes;
  const hash=digest(bytes,options);
  return hash===source.get(path) || hash===admission.get(path) ? prior(path) : bytes;
}

export function resumptionScope(allowed, bytes, read, options) {
  ({registry:bytes,read}=managementScope(allowed,bytes,read,options));
  const earlier=beforeResumption(registry,bytes,options);
  if (earlier===bytes) return {registry:bytes,read};
  const pins=digest(bytes,options)===source.get(registry)?source:admission;
  const live=new Map([[registry,bytes]]);
  for (const [path,expected] of [...pins,...inputs]) {
    if(!live.has(path)) live.set(path,read(path));
    assert.equal(digest(live.get(path),options),expected,'POS_ASSIGNMENT_SOURCE_DRIFT:'+path);
    allowed.add(path);
  }
  return {registry:earlier,read:path=>pins.has(path)?prior(path):live.has(path)?live.get(path):read(path)};
}
