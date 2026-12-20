import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const previous=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  'e0cb8bbe99a41ac26bd43abbffc0f76647b77f37');
const registry='registry/contracts.json';
const metadata=new Set([registry,'identity/index.json','fiscal/index.json',
  '.github/workflows/ci.yml','fiscal/README.md']);
const pins=new Map(Object.entries({
  "registry/contracts.json": "196798cabc229b480b2c01971939baec4b0544b4b68395b33fa5f65cc4f69f6e",
  "identity/index.json": "b0a2b9a443a250c11471ecddb58e98e991f468ca39afa6f35c6565923c6debf1",
  "fiscal/index.json": "13e2605df2c9ec741c58568da0ec6ab3c1c351211e292654b365e7bb3f29cd22",
  ".github/workflows/ci.yml": "ec6956d548338ea34950924c8c5f1190191a524e93acd19741f711e019e8b0a0",
  "fiscal/README.md": "5b2ff9151f90c2e1d023ccb625688429b83969902bb3e082e183b545ce836f22",
  "identity/http/shared/v1/fiscal-delivery-authority-v1.schema.json": "f97ab1ec7d48cb5e886c32e5c048b2a3117b8c7729b6df733168b5f161166073",
  "identity/http/private/v16/identity-internal-auth-v16.yaml": "1837704c5a6da7666dccddc5c55eed8a8bacbfa558f38fd354d6f2c69ae1d363",
  "identity/http/private/v1/fiscal-delivery-authority-v1.yaml": "44a0998d572d1327eef46328609f62d7d25cd166a2d088ae87e82e45872c4295",
  "fiscal/http/shared/v1/fiscal-delivery-original-v1.schema.json": "e13eaab28a64939a71a1b3c36747fb2c0338bf13fb35557039c096290479cc07",
  "fiscal/http/shared/v1/fiscal-delivery-v1.schema.json": "0c85c8d3607776ca8ebec87fdb227acff55620297d835f9fecb3306a98df24f2",
  "fiscal/http/public/v1/fiscal-delivery-v1.yaml": "70a880094d6e5dc39ca22ddc97e094eaabfe02ae396749f67704dae127333292",
  "fiscal/http/private/v1/fiscal-delivery-delegated-v1.yaml": "70a624d00868dfbeca55dc94ad7bedf015acf92d02cd049583c9b49b95d99a22",
  "fiscal/http/shared/v1/fiscal-delivery-errors-v1.json": "b55c004a8445b4c4eef2ca6107648c3c5f26365556f5991f538dea33d4892ecf",
  "fiscal/http/shared/v1/fiscal-delivery-policy-v1.json": "1be5d0f07fa5e9bd2018e245c1522b0696c40f2690ddfadcc3a132b441b766af",
  "fiscal/fixtures/fiscal-delivery/v1/cases.json": "cc67951d8759c345d7a02cf9489648c568cfeac13b1db9e3f45d85afa721cc61"
}));
export const deliveryPaths=Object.freeze([...pins.keys()]);

function matches(path,bytes,options){
  if(!Buffer.isBuffer(bytes)||!pins.has(path))return false;
  const value=options?.local&&process.platform==='win32'&&bytes.includes('\r\n')
    ?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
  return sha256(value)===pins.get(path);
}

// A historical reader may project one exact metadata value, never other inputs by association.
export function beforeDelivery(path,bytes,options){
  return metadata.has(path)&&matches(path,bytes,options)?previous(path):bytes;
}

export function deliveryScope(bytes,read,options){
  if(!matches(registry,bytes,options))return {registry:bytes,read,paths:[]};
  const seen=new Map([[registry,Buffer.from(bytes)]]);
  for(const path of deliveryPaths){
    if(path===registry)continue;
    const value=read(path);
    assert(matches(path,value,options),'TAX_PROFILE_SOURCE_DRIFT:DELIVERY:'+path);
    seen.set(path,Buffer.from(value));
  }
  return {registry:previous(registry),paths:deliveryPaths,
    read:path=>metadata.has(path)?previous(path):seen.has(path)?Buffer.from(seen.get(path)):read(path)};
}
