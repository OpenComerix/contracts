import {beforeResolved} from './resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

export const partiesBase = '6facd9be87ffd7acf4b24b9289a22179232da69a';
const prior = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),partiesBase);
const registry = 'registry/contracts.json';
const metadata = new Set([registry,'identity/index.json','common/index.json','.github/workflows/ci.yml']);
const source = new Map([
  [
    "registry/contracts.json",
    "200f3349a028edfe8c1af6a37fbadcd310a3c1d9fadf1aca79ef01733f8c1df5"
  ],
  [
    "identity/index.json",
    "08e17f9619b217572e418772b3f8137d678bb70b35023c0998f8ea3369fc3589"
  ],
  [
    "common/index.json",
    "1b6258249f06f4bdb8eb718371e6a73a9a8ba47bb0c777d7bc640764d37e50fe"
  ],
  [
    ".github/workflows/ci.yml",
    "f02027406bf5a8adacf5b1098277483ceacb8283b31e7ac3e1941b2230f78acd"
  ],
  [
    "business-partners/index.json",
    "6a3fd385b0ca787cd543a25629ad0075e8197b6f4970923c83cbf107d5755098"
  ],
  [
    "business-partners/README.md",
    "6163ff3d92061e3df5db796d158fa2ad1756d1668e0cffdfe35d28343b7ed0cb"
  ],
  [
    "business-partners/http/public/v1/parties-v1.yaml",
    "f2e98286f3aefed1238c548c49f3e2bc810355de82fbde31351b4be513c1b7d4"
  ],
  [
    "business-partners/http/private/v1/parties-v1.yaml",
    "f2f5f482959586c0cd5c83d92346a56ffa4f0d888338a08dc1f1878c5734a2a3"
  ],
  [
    "business-partners/http/shared/v1/parties-v1.schema.json",
    "799bee27ff8e261859a850712001bf3cd7725acf4d0ac2c19fa3b733c22bfd8e"
  ],
  [
    "business-partners/http/shared/v1/parties-policy-v1.json",
    "eb0d56a83f4738f0ea71645f5c7865fcc2df9e88ea210a8f331cd0f679951adc"
  ],
  [
    "business-partners/events/v1/party.changed.v1.schema.json",
    "87a9e2cb2b07c1d88b9b52635fcbbea6929fe7a98326b3b47912f250d5ac37bc"
  ],
  [
    "business-partners/events/v1/parties-v1.asyncapi.yaml",
    "dba848603f21f5d2ed8983bb4a8998cab7f8da7a79e7ef0411e613ab7fedf331"
  ],
  [
    "identity/http/private/v1/identity-parties-authority-v1.yaml",
    "babd08235e41314f982ceb88704f0e01a22a947f8244ab893b01b61fdff13ece"
  ],
  [
    "identity/http/shared/v1/identity-parties-authority-v1.schema.json",
    "856cb204661e9454259864de26f2b95999cb126c8093d78a297defc4a8cc6e2a"
  ],
  [
    "identity/http/private/v12/identity-internal-auth-v12.yaml",
    "21e9cc4fa1abe4b50faef03f1739785676d638edc77f80fac3d88f881b01694f"
  ],
  [
    "common/errors/v13/error-catalog-v13.json",
    "f7786d1c40a7af5290e50a3b2481b3410093aa8fcb857f74536fa0458b7e6f84"
  ],
  [
    "common/errors/v13/error-catalog-v13.schema.json",
    "c8fc9db65453fa6b3e5d62809399d9597a97eee0fc6009e2faf089776f26d46a"
  ],
  [
    "business-partners/fixtures/parties/v1/cases.json",
    "d1115fc0a7231696b1f02e4bb1e8766a7f22e356c24ef7bf638f45d119724255"
  ],
  [
    "identity/fixtures/parties/v1/cases.json",
    "d5bdf4e68bce82003af663f2ca183782ed50bf7b5330be47945fdd9139e4a033"
  ]
]);
const admitted = new Map([
  [
    "registry/contracts.json",
    "ef070b3aa52968eb2a3d28726e5f88944f078557c861551909a8ab0383728e90"
  ],
  [
    "identity/index.json",
    "50df0eef63d17613372c759309fbd0076f4ad8dc08654eed9975eb01750b4ba3"
  ],
  [
    "common/index.json",
    "ef15ac79b07cf3dd227b2d6e83f558a87575bd5dcff70c42ab667a016edde819"
  ],
  [
    ".github/workflows/ci.yml",
    "a4938927ec632e87f738043fc298b72ae6697ac882ad2cb5119339d034ced982"
  ],
  [
    "business-partners/index.json",
    "171e2b75aa267881f08e46fd4fa88a9b011b3bf2a382884604811f69da91e27b"
  ],
  [
    "business-partners/README.md",
    "280e9b7bfe02164c92a0b92194d8c25fc6094720e82df3857b03d824ebe74fbc"
  ]
]);
export const partiesPaths = Object.freeze([...source.keys()]);

function matches(path,bytes,options,pins=source) {
  if(!Buffer.isBuffer(bytes)) return false;
  const raw = options?.local && process.platform==='win32' && bytes.includes('\r\n')
    ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes;
  return sha256(raw)===(pins.get(path)??source.get(path));
}

// Earlier validations have no representation for new roots or their domain index.
export function beforeParties(path,bytes,options) {
  bytes = beforeResolved(path,bytes,options);
  return metadata.has(path) && (matches(path,bytes,options)||matches(path,bytes,options,admitted))
    ? prior(path) : bytes;
}

export function partiesScope(bytes,read,options) {
  const pins = matches(registry,bytes,options)?source:admitted;
  if(pins===admitted && !matches(registry,bytes,options,admitted)) return {registry:bytes,read,paths:[]};
  const live = new Map([[registry,bytes]]);
  for(const path of partiesPaths) {
    if(path===registry) continue;
    const input = read(path);
    assert(matches(path,input,options,pins),'TAX_PROFILE_SOURCE_DRIFT:PARTIES:'+path);
    live.set(path,input);
  }
  // Expose the preceding cut only once the complete delta is verified.
  return {registry:prior(registry),paths:partiesPaths,read:path=>
    metadata.has(path) ? prior(path) : live.has(path) ? live.get(path) : read(path)};
}

export function checkPartyCommunication(read) {
  for(const path of ['business-partners/README.md','.github/workflows/ci.yml'])
    assert(matches(path,read(path),undefined,admitted),'PARTIES_COMMUNICATION:'+path);
}
