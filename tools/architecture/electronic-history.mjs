import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

// Only the exact UA metadata can be projected for a historical reader.
// In a complete scope require all new roots from the same reviewed cut.
const prior=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  'e90a512f87dc1059bd84280b073479b9115dd171');
const registry='registry/contracts.json';
const source=Object.freeze({
  "registry/contracts.json": "3655df3c61dbf5bd44348db32dae3a26d0436542400cbbe40864efeace19728a",
  "sales/index.json": "669980ea7e740e9661f2dae217913ca5d8d0c80fa9dd658ce6c8e3b6fd3143d9",
  "identity/index.json": "e758b94b5da9c83e174bd32ce6c8ec1b2711e4e322cc8ce0921a09d33907a37a",
  "tax-compliance/index.json": "730c873b8fbec2662d3d49473b98d4afb176b4b169b1aa48fc99297302a44145",
  "business-partners/index.json": "338f68ff3da4ab1abe9a82c9abfd4723052f816b391b4740162a0181fd83bae2",
  "fiscal/index.json": "a13a571ccc1d662e385604a58987e0ebf5545c76d3039c100b093448d73be3c8",
  "finance/index.json": "d4e145fb67394362c6e5e059e1eeec02e414de5793bc4628f84d9a97172c86ff",
  "catalog/index.json": "116bef356132154551bfa88c375aa6a8758520863a2460e5effb0daeddfb7735",
  ".github/workflows/ci.yml": "3d1efa4d7634cb84b68e04d6d11ec84324baf3e31f4569bf90c04d21bc8b7ece",
  "fiscal/README.md": "7e089d08822838015a02552484fbe8e60c0e08e43550da73491c64ba39c56189",
  "sales/http/shared/v8/sales-resolved-intention-v8.schema.json": "05ff054cd9ca6fa175227f4f901afd7f313cbbcc8a06cc700028850d8cafc3c8",
  "sales/http/shared/v8/sales-recovery-v8.schema.json": "9d9612a879a7a8ad07384277dae9932fcdd169549574481732ea1a1251d9aad7",
  "sales/http/shared/v8/sales-resolved-snapshot-v8.schema.json": "00846c92352c718e3bf8cb48401f4e6897d4ef05daa006e7f47b1d7fbcee5468",
  "sales/http/shared/v8/sales-resolved-policy-v8.json": "9f8e39fff705e5bf55559b59e87a9b1973801e237cb69b733cdee72b11e86215",
  "sales/http/public/v8/pos-sale-finalization-v8.yaml": "0f0720a80ec0859693b945716edd34131294a1cddb3c582cd6464a219c24cafa",
  "sales/http/private/v9/pos-sale-finalization-entry-v9.yaml": "9217ce0e422a323f17ab06650497d77f238570e609e980312107faa5a9a03ae4",
  "sales/http/public/v8/pos-sales-recovery-v8.yaml": "519cf9732703047b778a9a4d07a5fec279adbcff5a134c4d6fd80d395dbe3c4f",
  "sales/http/private/v9/pos-sales-recovery-v9.yaml": "7340dba4acd9478fa7190b67d660cb9d8fea6afc1d38a63a66788141620488d0",
  "sales/events/v6/sales.sale.completed.v6.schema.json": "35e052c1cc73e45e3b7907ccd561a270a4f980dee4e6412d76a2b027baf46812",
  "sales/events/v6/sales.sale.completed.v6.consumer.schema.json": "74bb7d1a41a82880577bd16a1bd3e087e43f5cb0845fb76e6b204cf1738aea2e",
  "sales/events/v6/sales-flow-v6.asyncapi.yaml": "a4c6e19e64220946f9953546f1289d5ae56d556467db148f8e76dc6677d207c1",
  "identity/http/shared/v8/identity-resolved-sales-v8.schema.json": "2d69ccfe5de94b26fed030ba23526e4e4c788381c25abede27c65fc3ea3bf854",
  "identity/http/private/v8/identity-resolved-sales-v8.yaml": "79caeaeb2c5c89ece264231d27237c1845aa396ac8d7ca9c1876b21311b47cc3",
  "tax-compliance/http/shared/v4/sale-issuer-v4.schema.json": "bf06b9dc9ffa18e4c6f94a2244b8a736aecb931d9752a5497ba45f7e32f9265f",
  "tax-compliance/http/private/v4/sale-issuer-v4.yaml": "a5bc1c9979973c4d2ad8d34b076e989774584a732e12b30b52b69cdeaba4fd30",
  "business-partners/http/shared/v4/sale-recipient-v4.schema.json": "9cc56e949abdb5c341828fde17fea126742826fdf563a6f920c0f78f1a506597",
  "business-partners/http/private/v4/sale-recipient-v4.yaml": "6bfb770030ed767d4be12a770dca7731a58e70a854bbbc6c5d7fc89a62ffac30",
  "sales/http/shared/v3/cae-intention-v3.schema.json": "2eecfe2ec4afdec685e49984f4282b8aa3d9f8322608f5a8d27db9fcf22abec6",
  "sales/http/private/v3/cae-intention-v3.yaml": "d11a5c31239b49eed5a7c378b7b7581e97990afc1755dda20a8acd20c88f983c",
  "tax-compliance/http/shared/v3/cae-issuer-v3.schema.json": "6e0d966522ac2216d80e75f2187a2fbd33dcc481ee2772795e38b388b8131c9c",
  "tax-compliance/http/private/v3/cae-issuer-v3.yaml": "cbfd38fc699d4e85b88c5f228c53ea83a04044dff4f91fa8f2ec216d8883ae99",
  "identity/http/shared/v3/cae-authority-v3.schema.json": "b0627649a8e8b9c0bb9d5a943d712c30c05f31feb17798f811b0474e8c8925eb",
  "identity/http/private/v3/cae-authority-v3.yaml": "bb7b05ec13bed0d32e5200e6766706e74839be55102bfaf1f1db0c3c1bdeac4d",
  "fiscal/commands/v3/fiscal.issue-cae.v3.schema.json": "a38a78749bab06c85eeb7514f04f3f98e2e3f44f3c65222213e91617b4832ae1",
  "fiscal/commands/v3/fiscal.issue-cae.result.v3.schema.json": "a0987aecbd6f9076e942e776aaf806895ddaefc14c8b11cce247dbd09aa8998d",
  "fiscal/events/v4/fiscal.document.authorized.v4.schema.json": "00d9ba3228b008c7a6bc03ff08b8a745a05054864fcff50456eef013704c15b8",
  "fiscal/events/v4/fiscal.document.rejected.v4.schema.json": "fa24276bb80b0e15d2bacdf6d8722c0d0514db0b2af9fc880da173b45fabe1c6",
  "fiscal/events/v4/cae-flow-v4.consumer.schema.json": "200492fadd97cd95afe5c52db993cfa56928743a86e0b9266e2d39f576425c74",
  "fiscal/events/v4/cae-flow-v4.asyncapi.yaml": "0958ac3f993c9800491d0ee65bf63a9911078c41f201504ac13c3241e413a5d7",
  "fiscal/http/shared/v3/cae-state-v3.schema.json": "31a6134629eabc0a580daccee9f31d08ad68db17d71005b1e262c3578a5b6992",
  "fiscal/http/private/v3/cae-result-v3.yaml": "b8c9233647a55a42c715132b9cf89be1e706e4bcfee55c896e3667db0c31f34e",
  "fiscal/http/shared/v3/fiscal-operations-v3.schema.json": "6c25e8de91d96c02b6a2791b58c7f59658d38935c22d77ae6eae67dc800cff7c",
  "fiscal/http/public/v3/fiscal-v3.yaml": "32be545657988bf6ec7b66a2dd0db7ab7dd83898469a80b166a6a21e38bed6d2",
  "fiscal/http/private/v3/fiscal-delegated-v3.yaml": "c582ae2886a0c5d932945805c887879cf2c60929b082ae09a78f796bc917ac1e",
  "fiscal/http/shared/v3/cae-policy-v3.json": "db0fe6d1430a48bb131d3f6aa31e94c924957d4bc5842593d8bf74daecaf098a",
  "identity/http/shared/v3/fiscal-delivery-authority-v3.schema.json": "d19118c57e4cf9b1e43f62957801fde6aa065f51abd283f1a4b2c4f255f35593",
  "identity/http/private/v18/identity-internal-auth-v18.yaml": "b03bf5fe24c09a82b272fc9c94f389c49f4ea95c0e6105a19887ff55a1ee5444",
  "identity/http/private/v3/fiscal-delivery-authority-v3.yaml": "ff5cffcd4d50935f7aea961f0ac567558157eead2edc04705e3a0d55820fc0ed",
  "fiscal/http/shared/v3/fiscal-delivery-original-v3.schema.json": "aad2271c87aa81a7bbabff3ad68db2d57cfacc27e31e8a62bb11e9493769acd3",
  "fiscal/http/shared/v3/fiscal-delivery-v3.schema.json": "2f1cb23ca0abf5f41d9ec77cfc074cdef497c9181d953accf47696c5ce6111f7",
  "fiscal/http/public/v3/fiscal-delivery-v3.yaml": "cc6bdd55d980c7462b0e66900449666d47c9f51b783c9a6480e93a36eb2d38fc",
  "fiscal/http/private/v3/fiscal-delivery-delegated-v3.yaml": "65f0cdc17ae608f1e3a22fa40226ca375a2956ecdec565dcb9f41d49a7688c6a",
  "fiscal/http/shared/v3/fiscal-delivery-policy-v3.json": "f0e9fd1c3666dc9ab1199ed4197ce75a8d8c1094304deaaf9a4b251775352e59",
  "fiscal/fixtures/electronic-invoicing/v1/cases.json": "ae40ec3c80a35c110d412a23dc719c017e0a45864ad4fabfc1d2ee70813b72c0",
  "finance/http/shared/v1/finance-fiscal-interlock-v1.schema.json": "7ee769654c8dcce4622cae29608a31e5a918ac496f41bc1e7da79b01307db707",
  "finance/http/private/v1/finance-fiscal-interlock-v1.yaml": "a0ca16e0096b7b7d9d8587f6729558ae241011f126eb320c2a856a90e6b87d9e",
  "fiscal/http/shared/v3/cae-verification-v3.schema.json": "82d272e5278653d2763c74a31ccc9e29e7fecdb46067094c21cb5647a3539282",
  "fiscal/http/private/v3/cae-preparation-v3.yaml": "f51e1ec9f958cce0727fdc7154399f406a79a69c2249a459e7e7909ebb00c8b2",
  "catalog/http/private/v4/catalog-sale-capture-v4.yaml": "429b3f389cd5bd3ea56b7fe4bb01bdf2f70733694ca18b95632320870dc2f910",
  "catalog/http/shared/v4/catalog-sale-capture-v4.schema.json": "e850d6884f4c63a52392ff88533d01d01805188fe857b587f6a31c066759ef78"
});
const metadata=new Set(Object.keys(source).filter(path=>path===registry||path.endsWith('/index.json')||
  path==='.github/workflows/ci.yml'||path==='fiscal/README.md'));

const admitted=Object.freeze({
  "registry/contracts.json": "756a7792f861a3955a4e05314c8d6c67b317e833e416c882b50164e356e4ca7e",
  "sales/index.json": "b75f2f8d4bbba0b47d71d21b73b2551d01f24e44b5ecf412fc2aa656dba20765",
  "identity/index.json": "3b599b38e8e73a58d1baefcd6ab14dfe556bdccbefc2778c54174081632973d3",
  "tax-compliance/index.json": "150b029f91254f55ab363ed12f381eacb97f7494f015bf3d7c2429f9104ba10c",
  "business-partners/index.json": "8761e9fcb4ba0ffb96289d14d077edfb3d4da7afbb2eff16cb9e8cb350cfdc00",
  "fiscal/index.json": "05394bd564a19af9c727c074326a7cc9ff78b02adf2ac07765bf40a8988d8029",
  "finance/index.json": "cc4a860c5758e9cf22e87dfb8ac0723589bfb7190c6a6338217da4f1dd9de340",
  "catalog/index.json": "dd0c63544029d5dedd03c85fe48cf8fc3014e5b8a9d98281c0f9a80f3f8b4e0c",
  ".github/workflows/ci.yml": "ff7593668a55a680d39c80e74fb3d0a402a4b5945d4dbf00826145a55f5b4779",
  "fiscal/README.md": "a5e0a54eaaa92251d02dd6ce4355f8d41993f0ba13faaaf7fbaa6a410c63b7ec"
});
export const admittedHash=admitted[registry];

// UF extends the reviewed UA cut by two roots. The scope below reads
// the union once, with one exact metadata version for the entire cut.
const ua=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  'aceae174a9623c4ed92b6360e8eee6374d717063');
const ufSource=Object.freeze({
  "registry/contracts.json": "2ccd928d35ffd5c8089df9c9e61b76d03ed0ae6f1dbe7114a267b320b27a63ec",
  "identity/index.json": "c06d07ebd58e98a0a29331872faa795dbd3ff7343b1815b493f231b51fd007ce",
  ".github/workflows/ci.yml": "967a33f52116df257c03fa4285dc5dc3adbc3a4f16ee7c9e6667ab8841be0ef5",
  "fiscal/README.md": "ee18b2a0086055f6b9bcd542a0ad37e92d78f7c32bf75afdb4b20d07e929e9d0",
  "identity/http/shared/v4/cae-authority-v4.schema.json": "7a6adf7f0da6d70778d9a4df18392b8f882ea90acfcf0a70303c5980dff2d401",
  "identity/http/private/v4/cae-authority-v4.yaml": "091a95de6961b3f439aff6fd79d9c669e92e5f363a2f7eb7e91df4bfcb56e232"
});
const ufAdmitted=Object.freeze({
  "registry/contracts.json": "a0da09932ad4f6e07229c13fa9b703de8180e51b0a3aa3857903fef32dd0e02c",
  "identity/index.json": "8c7031af254bc1870ad33a905808e8916cdd4558d6b21de6b1f37e0932d7e5ee",
  ".github/workflows/ci.yml": "2f260ba062cc7c0143cee5ad00802d10f67a9dee508fd05d9c6df67daa8f30f3",
  "fiscal/README.md": "4699c17017bbbeba24be7eff8cb59d7480286f3032cfee214d7f9310b4d6a900"
});
// H5 reuses the same flat scope. Each projection requires an exact source
// fingerprint and never promotes a planned intention into an admission.
const uf=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  '1162f9f15004623e383e63837024628f43bab674');
const followUpSource=Object.freeze({
  "registry/contracts.json": "9372b729ef0c594a4f56637f002eb36ff08abe07ef73b24b85c7d409650ca25b",
  "fiscal/index.json": "7aee2a90fec02d87aea26655d85c8196b788c0410500604391f6075ce434fc86",
  "identity/index.json": "9dcf06a8253990d5e99b431960a256219b56506882ed1813b9d07552f44bbd57",
  "sales/index.json": "d4a1075b71b66c5caaeac4cd972ef48678ec333c2d3ecccb863a2919df90b1a4",
  ".github/workflows/ci.yml": "668ea8c753a8dae4eea59dbab01381bedd61798801a78b4466a53ffac2798ae9",
  "fiscal/README.md": "960be2f7bf1eff05ecacd304c49084b7399ee3c2104959b48f2a8d1464c6fe80",
  "fiscal/http/shared/v4/fiscal-operations-v4.schema.json": "c7ac30e028fbb42217963fa994559c777b13095417a6cb0cc1c615dddaef11f0",
  "fiscal/http/shared/v4/cae-policy-v4.json": "ff89d294409f35eb001b65120343fcb806fc53923b10f8319d9d13f19c632225",
  "fiscal/http/public/v4/fiscal-v4.yaml": "ac2acafb4b09468c729de1f068d0194dc54f544b852910e92eb63dde802f84b3",
  "fiscal/http/private/v4/fiscal-delegated-v4.yaml": "780e5402a4af6da0c29715cbc3472c01710ba61c28c7b39fd2d4a1277faff54d",
  "fiscal/http/public/v4/fiscal-delivery-v4.yaml": "56f4063ddf69b98180cf9325f8d055b5b265d38ac6ff87ebdf00ddb9ac870d99",
  "fiscal/http/private/v4/fiscal-delivery-delegated-v4.yaml": "d655300dba2236c0f1dc65a402f9d8df23693d433b87cacc82871495e3e7df75",
  "identity/http/shared/v5/cae-authority-v5.schema.json": "028cf77abc555d22dde1a3d4197fc12ab5ac48cd5c56f72e505012f4dcc42844",
  "identity/http/private/v5/cae-authority-v5.yaml": "c29063b892032892dec8b542c1d044e437df1a02d176e7c7f7a3191d64a755b5",
  "identity/http/private/v19/identity-internal-auth-v19.yaml": "8a313b3fb4307fbb574d66354f3e0a97142c262514c016b86fb75fbd30b636ba",
  "identity/http/shared/v19/electronic-workload-v19.schema.json": "2c3021a7033a4da37e427bb21d978d5321d0499185c64fcf74f21a57a762a0de",
  "identity/http/shared/v1/sale-follow-up-v1.schema.json": "561a824ffdfb442a0772ed4b52c0ef31db4f483bf873b0c3fd1d491b1b46e626",
  "identity/http/private/v1/sale-follow-up-v1.yaml": "879143d503743bce47b1eb2c498299064fb45446caa61fbd71ddb28debd3f465",
  "sales/http/shared/v1/sale-follow-up-v1.schema.json": "f573c51bdc9a2ab0328bbb40d201e979a43445cd97addb2ef2b2bb4848d3024c",
  "sales/http/shared/v1/sale-follow-up-policy-v1.json": "501f21fc569ab810ce977a927ba033be06baf9cb33b882623dbbedc4f9186054",
  "sales/http/public/v1/sale-follow-up-v1.yaml": "42634d8bc550f44fdf75006d9b8a4f8138da341ac3c32ab66ebd10218849e880",
  "sales/http/private/v1/sale-follow-up-delegated-v1.yaml": "5c050f94e68e8169c587dceed7d722091636ef06f044e14416203fe991ad0797"
});
const followUpAdmitted=Object.freeze({
  "registry/contracts.json": "2656fb108e30eafaa7932abb4d8caab7d8490c0b7ed1a4587f1fdae61445061b",
  "fiscal/index.json": "622533ad4fc390c3ebf2091abd0d893587890e0b438a9cc3d6543b9d9cd3f54b",
  "identity/index.json": "e6367156273eff951667d01565ee67e1b41260a6a2a20e27d454733e229e2eac",
  "sales/index.json": "4050e6958cea3db9b8f0c051640e731dee2f81e82b8d9e88824e29cf8edf51e2",
  ".github/workflows/ci.yml": "4389a3228743ab3a98225f116a06295c5fcd3eb77ed0114d68e6cf8a0bcb78df",
  "fiscal/README.md": "d4e2fcf62a7d3ec5f92e2944f016df1f5c9eae2efe718decf693db1209b7bb63"
});
const h5Source=createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),
  'f65ba74f0b765e10727fe8bfc15101fc4642ac16');
const ingressSource=Object.freeze({
  "registry/contracts.json": "f407f3863340b923690d11ac36d24ea9986d28a7576758a65933bbc88f907a48",
  "fiscal/index.json": "3c1ac733d933ae84fa5dfa355b62551a73ef920426c0908485caa713b5a3ec85",
  "identity/index.json": "6e1d97730909147ddac1ef08196bf5ba4a6f283f2fa65bd9d5ec6d9c50e060d7",
  "sales/index.json": "cfb7ff1bfa3922ff28754c2bba9203a4b0f115ba4395a0a4a52c81531d7cf5d1",
  ".github/workflows/ci.yml": "2db8d869b333a99f6e2b945fa43dcee5f9f07b85b6cfe1677ca148bb908386f6",
  "fiscal/README.md": "b67677808f22d64660556aa4e466096b0033bfd49622e7d0d434ce0e21e0c510",
  "fiscal/events/v5/cae-flow-v5.asyncapi.yaml": "54fb8d754f8f16b95fb43eef2bad4acc4eedb4c9fed73e8b31c265b0611f282b",
  "fiscal/http/shared/v5/cae-policy-v5.json": "cfc1aa686ab2036238c7fdc7ea0da286a36ae226289ae7ef2e711b6452975c23",
  "fiscal/http/shared/v1/cae-ingress-v1.schema.json": "5b762d43a3098c2a197b63d66c33bf8bfa3c89f949c66ed94e651887f4b097c7",
  "fiscal/http/private/v1/cae-command-ingress-v1.yaml": "e915eb0f1cd527c5aae8d3f61d30d9def8b1aed69de94f3834a362efdd47cf66",
  "sales/http/private/v1/cae-notice-ingress-v1.yaml": "5a1d8909ebf1a34dcaf0637923c87fb089eba82a8e0b1d5c0ebf5e80f02c2d84",
  "identity/http/shared/v20/electronic-workload-v20.schema.json": "788e51ed6c14d1e15e02afbd527738b97fa3e9ab4dbab2d774365420d866c052",
  "identity/http/private/v20/identity-internal-auth-v20.yaml": "07ce8953bb01de8f59a81ed377ef2e0ef66345e5359808077457ab5da119f689"
});
const ingressAdmitted=Object.freeze({
  "registry/contracts.json": "1725f6df0514b0113a3642c063f0fba506f435854f77b9c37da137aa469d0f08",
  "fiscal/index.json": "983530eb8cd3438e3b60510bedd454138197bc0ae790ec5fd909b69ed127c3c3",
  "identity/index.json": "7339130a6ad29ff1ca71915f0061dda049559e948da58a9b3e447709307e6cde",
  "sales/index.json": "b9b6d21574a3c0fd52a95ddf1f0ff2aeeed93796e325cbb759a3194e91015029",
  ".github/workflows/ci.yml": "f365b618fd449deb93ef154a873f909fd2b41dd26cdd3465eb14b21cf5ccacec",
  "fiscal/README.md": "c67bf6baba9ee2ee0396f8a5454af5b9c55dc10e5079f0052ec199d85fae987a"
});
export const ingressHash=ingressAdmitted[registry];
export function checkIngressMetadata(path,bytes){
  if(Object.hasOwn(ingressAdmitted,path))assert.equal(digest(bytes),ingressAdmitted[path],'CAE_INGRESS_METADATA:'+path);
  return bytes;
}
export const ingressPaths=Object.freeze(Object.keys(ingressSource).filter(path=>!metadata.has(path)));
export function beforeIngress(path,bytes,options){
  if(!metadata.has(path)||!Object.hasOwn(ingressSource,path))return bytes;
  const actual=digest(bytes,options);
  return actual===ingressSource[path]||actual===ingressAdmitted[path]?h5Source(path):bytes;
}

export const followUpHash=followUpAdmitted[registry];
export function checkFollowUpMetadata(path,bytes){
  bytes=beforeIngress(path,bytes);
  if(Object.hasOwn(followUpAdmitted,path))assert.equal(digest(bytes),followUpAdmitted[path],'FOLLOW_UP_METADATA:'+path);
  return bytes;
}
export const followUpPaths=Object.freeze(Object.keys(followUpSource).filter(path=>!metadata.has(path)));
export function beforeFollowUp(path,bytes,options){
  if(!metadata.has(path)||!Object.hasOwn(followUpSource,path))return bytes;
  const actual=digest(bytes,options);
  return actual===ingressSource[path]||actual===ingressAdmitted[path]||actual===followUpSource[path]||actual===followUpAdmitted[path]?uf(path):bytes;
}
export const assignmentHash=ufAdmitted[registry];
export function checkAssignmentMetadata(path,bytes){
  bytes=beforeFollowUp(path,bytes);
  if(Object.hasOwn(ufAdmitted,path))assert.equal(digest(bytes),ufAdmitted[path],'ASSIGNMENT_METADATA:'+path);
  return bytes;
}
export const authorityPaths=Object.freeze(Object.keys(ufSource).filter(path=>!metadata.has(path)));

export function beforeAssignmentAuthority(path,bytes,options){
  bytes=beforeFollowUp(path,bytes,options);
  if(!Object.hasOwn(ufAdmitted,path))return bytes;
  const actual=digest(bytes,options);
  return actual===ufSource[path]||actual===ufAdmitted[path]?ua(path):bytes;
}

export function checkElectronicMetadata(path,bytes){
  bytes=beforeAssignmentAuthority(path,bytes);
  if(metadata.has(path)){
    assert.equal(digest(bytes),admitted[path],'ELECTRONIC_METADATA:'+path);
  }
  return bytes;
}

export const electronicPaths=Object.freeze(Object.keys(source));
const digest=(bytes,options)=>Buffer.isBuffer(bytes)?sha256(options?.local&&process.platform==='win32'&&bytes.includes('\r\n')
  ?Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1'):bytes):null;

export function beforeElectronic(path,bytes,options){
  if(!metadata.has(path))return bytes;
  bytes=beforeAssignmentAuthority(path,bytes,options);
  const actual=digest(bytes,options);
  return actual===source[path]||actual===admitted[path]?prior(path):bytes;
}

export function electronicScope(bytes,read,options){
  const current=digest(bytes,options);
  const ingress=current===ingressSource[registry]||current===ingressHash;
  const h5=current===followUpSource[registry]||current===followUpHash;
  const uf=current===ufSource[registry]||current===assignmentHash;
  const revision=ingress?{...admitted,...ufSource,...ufAdmitted,...followUpSource,...followUpAdmitted,...ingressSource,
    ...(current===ingressHash?ingressAdmitted:{})}
    :h5?{...admitted,...ufSource,...ufAdmitted,...followUpSource,...(current===followUpHash?followUpAdmitted:{})}
    :uf?{...admitted,...ufSource,...(current===assignmentHash?ufAdmitted:{})}
    :current===source[registry]?source:admitted;
  const paths=ingress?[...electronicPaths,...authorityPaths,...followUpPaths,...ingressPaths]
    :h5?[...electronicPaths,...authorityPaths,...followUpPaths]:uf?[...electronicPaths,...authorityPaths]:electronicPaths;
  if(digest(bytes,options)!==revision[registry])return {registry:bytes,read,paths:[]};
  const snapshot=new Map();
  for(const path of paths){
    const value=path===registry?bytes:read(path);
    assert(digest(value,options)===(revision[path]??source[path]),'TAX_PROFILE_SOURCE_DRIFT:ELECTRONIC:'+path);
    snapshot.set(path,metadata.has(path)?prior(path):Buffer.from(value));
  }
  return {registry:snapshot.get(registry),paths,
    read:path=>snapshot.has(path)?Buffer.from(snapshot.get(path)):read(path)};
}
