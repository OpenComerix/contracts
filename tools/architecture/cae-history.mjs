import assert from 'node:assert/strict';
import {beforeDelivery} from './delivery-history.mjs';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const previous=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  '5952992d9f3536103acd677a6e99f9a4bdf70cae');
const registry='registry/contracts.json';
const metadata=new Set([registry,'sales/index.json','identity/index.json',
  'tax-compliance/index.json','fiscal/index.json','.github/workflows/ci.yml']);
const pins=new Map(Object.entries({
  "registry/contracts.json": "a81cfdf3bb9cb0c3063979b23bcde084c3662621baa3d1df7029d85b8a4a8b0c",
  "sales/index.json": "853509d5f54ffa145ca686bd6f0dce136a3eaa484db6f2712e5dc8ee8820ba9c",
  "identity/index.json": "95216dcbc5c39857980be104c62df43280f5c6293a0bd39a5ba6c91e22ff2713",
  "tax-compliance/index.json": "756132278f7240ffd39c99d76b7c743ad2206b1b3f903425451408af83c71ea3",
  "fiscal/index.json": "1679600c35f50d89dc60b8cbab117ff30c325b7f480cfc6e6cca3a57822da33a",
  ".github/workflows/ci.yml": "30a0c7f2a768fa8980ae99f65549e433c39b20b792c61ea64c5a35a50e09c0a0",
  "fiscal/README.md": "66d5b27c44371d90b654999f797a1ee17f0c11b24a346da21c9537b0eb46dadb",
  "sales/http/shared/v1/cae-intention-v1.schema.json": "28fdfd233f2a42f53ace543537146b74fb5892423bdf3647ace0a4142a95112a",
  "sales/http/private/v1/cae-intention-v1.yaml": "3a59d690515b8a79023c1f5b1a8565b3c874b890f82bb5f5aac92cbddd74208c",
  "tax-compliance/http/shared/v1/cae-issuer-v1.schema.json": "d773832b0c4064fcdd16ba3e4d758c04f13fe59ce7776a6193f07ae94f2ab3d5",
  "tax-compliance/http/private/v1/cae-issuer-v1.yaml": "ab89504e8faa509424095f530c6541b262d3044c9c1406eaafe29dc8e941c9c9",
  "identity/http/shared/v1/cae-authority-v1.schema.json": "b0ec85cfe3787924b0d8aef4f0ad7e059fc8a7b71be4d4e092043761f8d182f7",
  "identity/http/private/v15/identity-internal-auth-v15.yaml": "9478fdbc326604eed1a36db76da341c61a7fd604a919571eb741425f1f49dcd8",
  "identity/http/private/v1/cae-authority-v1.yaml": "f649cb9e9a3dc829fdbdb54b9eba1aec0937918688e8811bed7a0d2bcab4ae68",
  "fiscal/commands/v1/fiscal.issue-cae.v1.schema.json": "126bd691314911369dc2d1820997dc15be80e02bc8d41c8687a8514948ec659a",
  "fiscal/commands/v1/fiscal.issue-cae.result.v1.schema.json": "55ee0805db14a03ba5a59521c0b213fa50547da880953598f791a42b2355ecf6",
  "fiscal/events/v2/fiscal.document.authorized.v2.schema.json": "6a21cf5b6f1eb8ec47ee4970afcc0cddb46d12e9b290196edcaba2243bc8b48e",
  "fiscal/events/v2/fiscal.document.rejected.v2.schema.json": "4f239dde83de869120f52be30c7b88c4205dc40c9360d1c9827313f22491914e",
  "fiscal/events/v2/cae-flow-v2.consumer.schema.json": "59a291f176ac5a2b7b6c67afde9ebc40652fde155ec7280816c16f9f44aabbb6",
  "fiscal/events/v2/cae-flow-v2.asyncapi.yaml": "8e8d062f13f619449c260d9417f7852f43ee51edfcce4eae6d9d641c7c76ccdf",
  "fiscal/http/shared/v1/cae-state-v1.schema.json": "453e954db5f6e7cb2a3f915555219974177fab8c51210c5faf2c8380bc41b85b",
  "fiscal/http/private/v1/cae-result-v1.yaml": "58c757d287729e4324b53f39f1aa4e88ca31c75ff08810957b7c158863de8e2c",
  "fiscal/http/shared/v1/fiscal-operations-v1.schema.json": "e567cce9dc743e838632a2732f267ee4b011ea89233e3e1c82f17f5379305998",
  "fiscal/http/public/v1/fiscal-v1.yaml": "a3ef26cbd90caaae0ea7fc2ff8985ac566097a9870929bd1e012e2025d79e54d",
  "fiscal/http/private/v1/fiscal-delegated-v1.yaml": "f1403743e9cf70e633baa931b97e98d3c8aff4cd911b2adff88c84d4cd90dbfa",
  "fiscal/http/shared/v1/fiscal-errors-v1.json": "e4025a505c5ec346b3d96790d88b7357956d6c2f39df30f135b9b4059f7c4656",
  "fiscal/http/shared/v1/cae-policy-v1.json": "6f031d17d1849d0c78de7994e4524ab537341a9ad0034dbdeafc901c8692c5bb",
  "fiscal/fixtures/cae/v1/cases.json": "c5a4b60e16b9b0b51300f599592672c08d756e9c5020b2ef8df2c25b072452f1"
}));
export const caePaths=Object.freeze([...pins.keys()]);

const admitted=new Map(Object.entries({
  ".github/workflows/ci.yml": "32b29aca763ce3a356a7d144bf162911fc340a28580fd999c111eac06dfc5293",
  "fiscal/README.md": "40aee6ffddcdaca8988b75d9e296739d4edf3f4842c8868f46d6e40bebbe4591",
  "fiscal/index.json": "a5f6d09351527db46c22d337bad898d0cc59afdaf18a3bf9e32a087334d3c19e",
  "identity/index.json": "911dcc6163508abcd40b298a25931aefbd861aa0845f460579cc42e0fc67421a",
  "registry/contracts.json": "b83d33ae841238457a23c1d6e0f7d811ee4ca3a105a2c639e1752364ec38dcee",
  "sales/index.json": "d19c7d416ce5cde903f62b3cc1dbf56dc6f1be455af6bc9bbb079cb8df55dee1",
  "tax-compliance/index.json": "6759264e97980f7a5d66bc69511911ee4befd1edff5d4cb1ea4f43de7ed87d7a"
}));
export const admittedHash=admitted.get(registry);

function matches(path,bytes,options,revision=pins) {
  if(!Buffer.isBuffer(bytes)||!pins.has(path))return false;
  const value=options?.local&&process.platform==='win32'&&bytes.includes('\r\n')
    ?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
  return sha256(value)===(revision.get(path)??pins.get(path));
}

export function checkCaeMetadata(path,bytes) {
  bytes=beforeDelivery(path,bytes);
  if(admitted.has(path))assert(matches(path,bytes,undefined,admitted),'CAE_METADATA:'+path);
  return bytes;
}

// Project only the supplied exact metadata value. A registry pin alone never
// approves other inputs. Scope validation below reads all co-inputs once.
export function beforeCae(path,bytes,options) {
  bytes=beforeDelivery(path,bytes,options);
  return metadata.has(path)&&(matches(path,bytes,options)||matches(path,bytes,options,admitted))
    ?previous(path):bytes;
}

export function caeScope(bytes,read,options) {
  const revision=matches(registry,bytes,options)?pins:admitted;
  if(revision===admitted&&!matches(registry,bytes,options,admitted))return {registry:bytes,read,paths:[]};
  const seen=new Map([[registry,Buffer.from(bytes)]]);
  for(const path of caePaths){
    if(path===registry)continue;
    const value=read(path);
    assert(matches(path,value,options,revision),'TAX_PROFILE_SOURCE_DRIFT:CAE:'+path);
    seen.set(path,Buffer.from(value));
  }
  return {registry:previous(registry),paths:caePaths,
    read:path=>metadata.has(path)?previous(path):seen.has(path)?Buffer.from(seen.get(path)):read(path)};
}
