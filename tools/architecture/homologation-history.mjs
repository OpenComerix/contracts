import {beforeElectronic,electronicScope} from './electronic-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const previous=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  '1553b1b736cac2652e224e035ee49d11461e2cd1');
const registry='registry/contracts.json';
const metadata=new Set([registry,'sales/index.json','identity/index.json','tax-compliance/index.json',
  'business-partners/index.json','fiscal/index.json','.github/workflows/ci.yml','fiscal/README.md',
  'tools/architecture/layout.mjs']);
const pins = new Map(Object.entries({
  "registry/contracts.json": "ae27925122955e6c692377406e9584499a5bb8279a53d81acd41a98aa19ede4c",
  "sales/index.json": "9601de39f1d6d821b5f0755f3abe4747b3b4d499741cef13b22d807625a98c64",
  "identity/index.json": "a252c4703b61804d2ab5126eb55bfe09f62dd3b4526d6886f3ad8f8d968f9b3e",
  "tax-compliance/index.json": "a6c92834f30e3685c6ac01c1d4b9012fabe144756917b4f7a4f21b66ffd17230",
  "business-partners/index.json": "55c6153a9d83bf658304f6e8ca1469ec0780d4b014697f5371bcca18c4b386d7",
  "fiscal/index.json": "68a03d5ec9b2c484f3891cba5b17948fa13764f5a8c942b448bdd8d9a823e1f6",
  ".github/workflows/ci.yml": "83aacc2db49fd5465874144631fdf80014e79157816c57c2ef7ba2b9bfa43e50",
  "fiscal/README.md": "fa43968684b118de846524a7469ec2d2e734cd140dc787d2db8c6823e79e5798",
  "tools/architecture/layout.mjs": "de8806000490578dfa869991645fb25d0dd6d1edd94539b2b62b044abd50e60d",
  "sales/http/shared/v7/sales-resolved-intention-v7.schema.json": "a8d9dd0d6bcc7ad3fa49dbd606eb2b9b638d6c8607d3aeebfbefc79608d13b7f",
  "sales/http/shared/v7/sales-recovery-v7.schema.json": "e4abedbfca86242a3a0c18730a1c2be0a85cbbd195323f3ceb78ad05f938d7d4",
  "sales/http/shared/v7/sales-resolved-snapshot-v7.schema.json": "3a146b0d6214c384941ae50cc34e93cd07cb2d465d367f29bafc08e638846050",
  "sales/http/shared/v7/sales-resolved-policy-v7.json": "ba67d9e7ec121edb880c57e864b145b73fcd7eced083234a826a35d6171458ef",
  "sales/http/public/v7/pos-sale-finalization-v7.yaml": "7aeed24da75328d9a52126e7f2a655c70a695acb585509575ac8a393e68697ce",
  "sales/http/private/v8/pos-sale-finalization-entry-v8.yaml": "eb69033ce602ae7fd614cdefb7456ff36ae9784984c198fa476e30d95b244ac6",
  "sales/http/public/v7/pos-sales-recovery-v7.yaml": "ae2fb22a86430f23452083ae781d2c57d6f97d0e5e5f64a70a299126efddb2cb",
  "sales/http/private/v8/pos-sales-recovery-v8.yaml": "fe1970735a6d7dce044eef3cf3f0c6855780072f42c3ad6fc39a00d0078b3995",
  "sales/events/v5/sales.sale.completed.v5.schema.json": "e1dcf3d0ae0e28b3e9714b14bc8dfd41d44947b1818ed80f091c76b1071e5777",
  "sales/events/v5/sales.sale.completed.v5.consumer.schema.json": "cdb54a82a25aa5f59f60f9d6ae9776c82a070390b48a8973198dff2ae964acff",
  "sales/events/v5/sales-flow-v5.asyncapi.yaml": "0fbb80e045147fa74f3cc97c168eeed0e7bb6f59bb4be74bb8096e42742d5d84",
  "identity/http/shared/v7/identity-resolved-sales-v7.schema.json": "d2e95488f89cc252bfd5c2dc355781c708c0bcf8a045e579695ab1d983923639",
  "identity/http/private/v7/identity-resolved-sales-v7.yaml": "8ad3ebcc21c56a85638c36275c5067e72dc9e10b0cb6465fba3bb343da171d02",
  "tax-compliance/http/shared/v3/sale-issuer-v3.schema.json": "df11e22e03eaa7f17179fd934cd03609e5649313619de4d98f32a788021e5d81",
  "tax-compliance/http/private/v3/sale-issuer-v3.yaml": "eb451d654d6ed7f26a89794f523df462d433983cd72657a6c210e84d18f61f6b",
  "business-partners/http/shared/v3/sale-recipient-v3.schema.json": "5baeb1903aa86444e64b837ecf32ebc9572c48bb3a32050f54e7260b05228b8f",
  "business-partners/http/private/v3/sale-recipient-v3.yaml": "8cd2db1621f7ede257ec10a2ee3fd545c34c0a831583e91acd10ecf95dadf0b5",
  "sales/http/shared/v2/cae-intention-v2.schema.json": "bff470de7ecfe3f9913e34b05282406dc5b844ae9b24f376e6c581e7827036d1",
  "sales/http/private/v2/cae-intention-v2.yaml": "d5c9814e8e15b2216bef924262a1b6e04575998c4a6ba070bd1deb27d7e805d7",
  "tax-compliance/http/shared/v2/cae-issuer-v2.schema.json": "6154221b0f3b702446b4aea42701dd8b6b13197e24f80978db7a5a9e80d4cde1",
  "tax-compliance/http/private/v2/cae-issuer-v2.yaml": "9421efefdd4eaa57741ce1b7993f98a342fb00045df5d75052a2f14069002b7f",
  "identity/http/shared/v2/cae-authority-v2.schema.json": "31f316b9d927595aa45a57259fac1c64a683f672c6aaf5153c90575a6f6ee833",
  "identity/http/private/v2/cae-authority-v2.yaml": "5a761e3f0ff0384a3545e2649f5d2e939cbeba85561b45fdc41c1efd999536ea",
  "fiscal/commands/v2/fiscal.issue-cae.v2.schema.json": "e6f65a2ec390cb66dcba295ade17cee3cd0cde7a838f0a69913384a269c44b84",
  "fiscal/commands/v2/fiscal.issue-cae.result.v2.schema.json": "621ff3fb11abf7b2bcd1ee00d8f619a07236b8363325e6ff7cd76bd119c0a083",
  "fiscal/events/v3/fiscal.document.authorized.v3.schema.json": "007344f5f6f3bddb120b19eea828783f653c4ad06bb97bdedf50bb7fb052b9ff",
  "fiscal/events/v3/fiscal.document.rejected.v3.schema.json": "7141d64da4a6b45df5eed9185d54d4807ac6269cd32d5b2328524527c3f730e7",
  "fiscal/events/v3/cae-flow-v3.consumer.schema.json": "f5451ad636cfcaab68ee695d17f69ecea0f9f4a22e8645403c324fbe020ca69d",
  "fiscal/events/v3/cae-flow-v3.asyncapi.yaml": "8eb7be6d93fe41cb5dffec2af49e501792af24cbd9ba973f09da7bc6f98b1d57",
  "fiscal/http/shared/v2/cae-state-v2.schema.json": "e562873cc230bec7854f4918a3b013c7e8ecf5ae80519d80b2aa1bf09fde7682",
  "fiscal/http/private/v2/cae-result-v2.yaml": "8e21e420b3cb60e61812cd177f1be47368b50f2a6709b3bdf6fade7378102c0b",
  "fiscal/http/shared/v2/fiscal-operations-v2.schema.json": "01ff74c4a417e8e5adf2aa5545598d1a33331553a705ca6c0714a89d5c82e262",
  "fiscal/http/public/v2/fiscal-v2.yaml": "9016a67ec5996951b7d06b742836814d2a2117c5501b45ac52bc07fe8c3a15f7",
  "fiscal/http/private/v2/fiscal-delegated-v2.yaml": "e28a87e8ccce769b6339ae5f6ad1740c5b3fb08be915e8bd4afe9de207699840",
  "fiscal/http/shared/v2/cae-policy-v2.json": "8465e190710ddfdba4438865bfcff1b53130d5dd8b797ba3d1f6f8fbe67b1c0f",
  "identity/http/shared/v2/fiscal-delivery-authority-v2.schema.json": "25bb63d90953e09037747c43e2d37b87997b49b044f95e47d57ca7008bba0d69",
  "identity/http/private/v17/identity-internal-auth-v17.yaml": "5d87139b76343f5588629ee9fd9d732273b285535780094ec20505a358631214",
  "identity/http/private/v2/fiscal-delivery-authority-v2.yaml": "2d6832e01ac20ec0907f4e33729a692ee295b84e4fceeffe70a9fe3875a83b00",
  "fiscal/http/shared/v2/fiscal-delivery-original-v2.schema.json": "96b18873c22fcee07f0466888266c0b429d5126eeadc6a224e261abda51a559f",
  "fiscal/http/shared/v2/fiscal-delivery-v2.schema.json": "57b572093f05d7e8a5c56b556ec9bd0f9935bd43800d51913957757c68de1d75",
  "fiscal/http/public/v2/fiscal-delivery-v2.yaml": "8832834bde4ef752a53353c8c9f757ad0068d1fb6b43b35d8c5da50563f85a3a",
  "fiscal/http/private/v2/fiscal-delivery-delegated-v2.yaml": "f1c3ed8965ca84e1e24442209f563445143694e3155aca37704d092525258852",
  "fiscal/http/shared/v2/fiscal-delivery-policy-v2.json": "50de62fa843f6104e6fc5a967bbc3d3cc6b09bb65c24e06bf86cc4fd0022f376",
  "fiscal/fixtures/homologation/v1/cases.json": "4af48967f7e11c646f3d0fcdd6824641d0a685dc972a3a2d72c8f0d84d23c6b0",
  "sales/events/v5/generated/sales.sale.completed.v5.d.ts": "2941e6d1b547ca4f5637c2ab15abf5c4ac8b6e0e52298067d1de23564d4e6928"
}));
export const homologationPaths=Object.freeze([...pins.keys()]);

const admitted=new Map(Object.entries({
  "registry/contracts.json": "6009959d59128e4f0bdeccbe214f8240ee4a483bd695923b98b3df22b6c12680",
  "sales/index.json": "54c4beeaf80d116fe7353f480a9c6476886660ac5978144e921a9a6ceeb4c412",
  "identity/index.json": "c41db49be8180a0d0bd8acfb5480884cfd21025e2fb982049da4cc25c27e9b76",
  "tax-compliance/index.json": "56f4e66f9a24b50cb403e15e49376e9691956b2fbd7ec2070349b23a2c445053",
  "business-partners/index.json": "2016dbdc3291f39a34a2a5dc254b16ec4a11581708c11c898b50764e13a5bb27",
  "fiscal/index.json": "6ae5fe81a8ef7b9ca898d3cd22b983c6131636f763a88eeb1f3b11563c3d5007",
  ".github/workflows/ci.yml": "08d2257142c57d3fb0093be7da603dcff4fe302c1e16721985d51c08fdb4bca9",
  "fiscal/README.md": "e6462d12e21d706f3d7b0e5d6330fd7510f3a8469e7d513a01d04391f671b879"
}));
export const admittedHash=admitted.get(registry);

function matches(path,bytes,options,revision=pins){
  if(!Buffer.isBuffer(bytes)||!pins.has(path))return false;
  const value=options?.local&&process.platform==='win32'&&bytes.includes('\r\n')
    ?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes;
  return sha256(value)===(revision.get(path)??pins.get(path));
}

export function checkHomologationMetadata(path,bytes){
  bytes=beforeElectronic(path,bytes);
  if(metadata.has(path))assert(matches(path,bytes,undefined,admitted),'HOMOLOGATION_METADATA:'+path);
  return bytes;
}

// Project only the particular metadata file whose bytes were recognized.
export function beforeHomologation(path,bytes,options){
  bytes=beforeElectronic(path,bytes,options);
  return metadata.has(path)&&(matches(path,bytes,options)||matches(path,bytes,options,admitted))
    ?previous(path):bytes;
}

export function homologationScope(bytes,read,options){
  const ua=electronicScope(bytes,read,options);
  ({registry:bytes,read}=ua);
  const revision=matches(registry,bytes,options)?pins:admitted;
  if(revision===admitted&&!matches(registry,bytes,options,admitted))return {registry:bytes,read,paths:[]};
  const seen=new Map([[registry,Buffer.from(bytes)]]);
  for(const path of homologationPaths){
    if(path===registry)continue;
    const value=read(path);
    assert(matches(path,value,options,revision),'TAX_PROFILE_SOURCE_DRIFT:HOMOLOGATION:'+path);
    seen.set(path,Buffer.from(value));
  }
  return {registry:previous(registry),paths:[...ua.paths,...homologationPaths],
    read:path=>metadata.has(path)?previous(path):seen.has(path)?Buffer.from(seen.get(path)):read(path)};
}
