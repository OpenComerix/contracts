import {homologationScope} from './homologation-history.mjs';
import {discountScope} from './manual-discount-history.mjs';
import {caeScope} from './cae-history.mjs';
import {partiesScope} from './parties-history.mjs';
import {resolvedScope} from './resolved-sale-history.mjs';
import assert from 'node:assert/strict';
import {deliveryScope} from './delivery-history.mjs';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';
import {beforeTaxConsumers,taxConsumerScope} from './tax-profile-consumers.mjs';

const base = '44dafc5f083dbb7f7851f44991d1ca50c5e1fe2d';
const prior = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),base);
const authorityBase = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  '4300148212f869370d5262820283e9e5aefae270');
const sourceV2 = new Map([
  [
    "registry/contracts.json",
    "5159cf7b8c73e1a2096e063c7f96d268e50d898f2349642e8df2bbce3ce283b9"
  ],
  [
    "identity/index.json",
    "cd48759b4eaba39a9c75cae29790b12c6d41fb1de3a7711604eddbada2eb73e6"
  ],
  [
    "tax-compliance/index.json",
    "86b87c141b40e68feb285f20e4b6b1fa77c75951969043deb2b0ae4128ce89b4"
  ],
  [
    "tax-compliance/README.md",
    "7007248ee8c026eac86cfeb1708354f772d60b87dc4f58adafe50b1aa2a5976f"
  ],
  [
    ".github/workflows/ci.yml",
    "5e9d7cd7c6e56517539de7be63ca10a7b240b7427b41ac35658cf8dccce3a2b8"
  ],
  [
    "identity/http/private/v2/identity-tax-profile-authority-v2.yaml",
    "9a7a039e913ff34266489fdb60cf819e63a3de2c4710f92be852fe917aa1d053"
  ],
  [
    "identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json",
    "3c5bfff379ea6bf0b58d74a7cf8c1e71d71bb0d4955690ad1a443f434ca79dfd"
  ],
  [
    "tax-compliance/http/shared/v2/tax-profile-policy-v2.json",
    "6874dd54d7f9d34793955d0747d79f4540220b395d4f065338e53faf40350d23"
  ],
  [
    "identity/fixtures/tax-profile/v2/cases.json",
    "2ed57c6241e25983ab4ea62d80ce1333dceb45966b73952deab17577b26523d2"
  ]
]);
const admittedV2 = new Map([
  [
    "registry/contracts.json",
    "74c5a271205b8d1cd487e697c55b54d3b6ff3a0add7a1d8a89b19ab935863ce9"
  ],
  [
    "identity/index.json",
    "0d0283a7e51b59599de6011209640aebebaece0a28e89f050e52b0bab8d8fcf6"
  ],
  [
    "tax-compliance/index.json",
    "ff7ef4538da12560597324bc757af7b251cb9385c54307bc4caf71d7603fe2a2"
  ],
  [
    "tax-compliance/README.md",
    "2e5c127d535581cc130483117f3c35f4d7b830544d528c9e5d14317ca99a5564"
  ],
  [
    ".github/workflows/ci.yml",
    "f143c9b9ab41029eab9abbcfbda800861f6e24e96fe555e6c8e6fd42335ac723"
  ]
]);
const metadata = new Map([
  [
    "registry/contracts.json",
    "f25469bf2981e5ef745cf77b62998ff4cc417817a1cf69332b307800a29ca13d"
  ],
  [
    "identity/index.json",
    "d935069e391554cce4d0b92db417ed06a3967b25fc5bb23282dd565f74470d20"
  ],
  [
    "common/index.json",
    "e566791d9264fc24900eb1c98bc419a6be54ea40396c38f2fc7bdd97eebb7168"
  ]
]);
const admitted = new Map([
  [
    "registry/contracts.json",
    "086b0c25f085e48ddd62cffab559661b451881fdcacfbc660b2bb6ec060385ec"
  ],
  [
    "identity/index.json",
    "5779bd09497ba500b1df1211a1f09c10f771e243d4bdc61d3409cbb681405210"
  ],
  [
    "common/index.json",
    "08063bc5ceecb8c6ca3fe701fef27565019f26aff19c51ca0e8dc1c9fe5feddd"
  ],
  [
    ".github/workflows/ci.yml",
    "1c7fd513112ff8f10ee448c7b7d252f09d6769a2a7d35db442604e8423281cd0"
  ]
]);
const admittedIndex = "bd0c5f363bccfc73c67663f1ca209eb295d6d20e02df71c0755bd318cee771d7";
export const admittedReadmeSha256 = '0780c29e4b161bd1220131ff8bbed378a4db23ac9e09cc1906585f5ce4e03e57';
const inputs = new Map([
  [
    "tax-compliance/http/public/v1/tax-profile-v1.yaml",
    "fe458043135ad610f18eca0f5d0d2a33fde50abf117b51bf24ad67a5e8241ef4"
  ],
  [
    "tax-compliance/http/private/v1/tax-profile-v1.yaml",
    "4916e93806cafc481cbf81e13e6ffa12618d5047992ca86f9b9bf5d648e8d361"
  ],
  [
    "tax-compliance/http/shared/v1/tax-profile-v1.schema.json",
    "0513693125fb2edfb537eec6d95c79f42d5bd4d662042b27338d5d6921c93bae"
  ],
  [
    "tax-compliance/http/shared/v1/tax-profile-policy-v1.json",
    "85b66def4376d580ad03251ab347fce2e9ad73e30bfd4f704f560a6dd4f821a9"
  ],
  [
    "tax-compliance/events/v1/tax.profile.changed.v1.schema.json",
    "63ae7520da12f4f837d949b8e74fe4735a295b95c81b71cacc0c90547c9aed09"
  ],
  [
    "tax-compliance/events/v1/tax-profile-v1.asyncapi.yaml",
    "c5e9781d1eb53eb89d112a5e0b513d9c9822dc86041b5b0619c102d07a075167"
  ],
  [
    "identity/http/private/v1/identity-tax-profile-authority-v1.yaml",
    "832c5dae947c3246b05b87b5ffd8a21f6e7502b8514ee7ee69c9b44ced6c7f39"
  ],
  [
    "identity/http/shared/v1/identity-tax-profile-authority-v1.schema.json",
    "2f251f0d06deb127dbf9344429fab0fa4252ff10c2eba5b57e9470ad88205adc"
  ],
  [
    "identity/http/private/v11/identity-internal-auth-v11.yaml",
    "c7c1498e7c0aae27299173ec5cedd7ed186a277a2c533cc03b68532b82c3cdde"
  ],
  [
    "common/errors/v12/error-catalog-v12.json",
    "82ac511481f63197e74731631040c201b00c78a146da9831b80ffc3e0f075a29"
  ],
  [
    "common/errors/v12/error-catalog-v12.schema.json",
    "9909fea2ea454e9de865acdbc3f25665f370591fcd41937408195a9c7f0036b0"
  ],
  [
    "tax-compliance/fixtures/profile/v1/cases.json",
    "fa016dae5fcf430d24c52c28d68219e2b06210d92993c7b676297acf220012a4"
  ],
  [
    "identity/fixtures/tax-profile/v1/cases.json",
    "0ab69e375fd17f184a02070f947d5d47e1a4581b4fd83aee373960b46b936225"
  ],
  [
    "tax-compliance/index.json",
    "10254c02d8cc67383b77d55a2d3c8ed9d811b3ceb86467f3d5f7d78f27c1d4c8"
  ],
  [
    "tax-compliance/README.md",
    "72904d94de8fd610ecd4d75c7caca6c1f8e61b5590303cb69cf2503493ed2de3"
  ]
]);
const registry = 'registry/contracts.json';
const digest = (bytes,options) => sha256(options?.local && process.platform==='win32'
  ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes);

// The four new roots have no earlier representation. Project only exact metadata.
export const authorityRoots = Object.freeze([...sourceV2.keys()].slice(5));
export function beforeTaxAuthorityV2(path,bytes,options) {
  bytes = beforeTaxConsumers(path,bytes,options);
  if (!sourceV2.has(path) || authorityRoots.includes(path)) return bytes;
  const hash = digest(bytes,options);
  return hash===sourceV2.get(path)||hash===admittedV2.get(path) ? authorityBase(path) : bytes;
}

// Only exact metadata from this cut has an earlier representation.
// In particular the new domain has no index in the prior Git revision.
export function beforeTaxProfile(path,bytes,options) {
  bytes = beforeTaxAuthorityV2(path,bytes,options);
  if (!metadata.has(path) && !admitted.has(path)) return bytes;
  const hash = digest(bytes,options);
  return hash===metadata.get(path) || hash===admitted.get(path) ? prior(path) : bytes;
}

export function taxProfileScope(allowed,bytes,read,options) {
  const h1 = homologationScope(bytes,read,options);
  const delivery = deliveryScope(h1.registry,h1.read,options);
  const cae = caeScope(delivery.registry,delivery.read,options);
  const discount = discountScope(cae.registry,cae.read,options);
  const resolved = resolvedScope(discount.registry,discount.read,options);
  const parties = partiesScope(resolved.registry,resolved.read,options);
  ({registry:bytes,read} = parties);
  const consumers = taxConsumerScope(bytes,read,options);
  ({registry:bytes,read} = consumers);
  const earlier = beforeTaxProfile(registry,bytes,options);
  if (earlier===bytes) return {registry:bytes,read};
  const pins = digest(bytes,options)===metadata.get(registry) ? metadata : admitted;
  const expectedFiles = new Map([...pins,...inputs]);
  if (pins===admitted) {
    expectedFiles.set('tax-compliance/index.json',admittedIndex);
    expectedFiles.set('tax-compliance/README.md',admittedReadmeSha256);
  }
  // A single flat inventory. No recursive admission runs or skipped v1 inputs.
  const revision = digest(bytes,options);
  const finalV2 = revision===admittedV2.get(registry);
  const extended = finalV2 || revision===sourceV2.get(registry);
  if (extended) for (const [path,hash] of sourceV2)
    expectedFiles.set(path,finalV2 ? admittedV2.get(path)??hash : hash);
  const live = new Map([[registry,bytes]]);
  for (const [path,expected] of expectedFiles) {
    if (!live.has(path)) live.set(path,read(path));
    assert.equal(digest(live.get(path),options),expected,'TAX_PROFILE_SOURCE_DRIFT:'+path);
  }
  for (const path of h1.paths) allowed.add(path);
  for (const path of delivery.paths) allowed.add(path);
  for (const path of cae.paths) allowed.add(path);
  for (const path of discount.paths) allowed.add(path);
  for (const path of resolved.paths) allowed.add(path);
  for (const path of parties.paths) allowed.add(path);
  for (const path of consumers.paths) allowed.add(path);
  for (const path of live.keys()) allowed.add(path);
  return {registry:earlier,read:path=>pins.has(path)?prior(path):live.has(path)?
    (extended?beforeTaxAuthorityV2(path,live.get(path),options):live.get(path)):read(path)};
}
