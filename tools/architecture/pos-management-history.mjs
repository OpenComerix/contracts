import {beforeTaxProfile,taxProfileScope} from './tax-profile-history.mjs';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createGitReader} from './git-source.mjs';
import {sha256} from './consumer-gate.mjs';

const base = 'd54f559ea4697525e64e113573ca27d2d92cb853';
const prior = createGitReader()(fileURLToPath(new URL('../../',import.meta.url)),base);
const source = new Map([
  [
    "registry/contracts.json",
    "a791d8edc40af49d8eb2118004a6e396bce92883d21a43fff792841b91faf4f7"
  ],
  [
    "identity/index.json",
    "1c963cf0ea728a69401c1a6c8a37a913a44fac286fd0c5af481f78d4f7b18736"
  ],
  [
    "licensing/index.json",
    "b6ce4d73ec84c17e4d818f0d5e1c11d7887b65847dcc6e0bcb45a885c85abb48"
  ]
]);
const admission = new Map([
  [
    "registry/contracts.json",
    "59ea2cc9a41a7c74d1cf15a7efd0a0957e4801fdf5d410553735e3fa5a5c4eed"
  ],
  [
    "identity/index.json",
    "d26891cbab7bea773f8f342a3797cbb1cd3f1c8ddff7dcd17ed9024f05ef1374"
  ],
  [
    "licensing/index.json",
    "c4fc2e7dbb70abb1921d4d925f77766c5eeea60e873175077587ed87521a5dce"
  ],
  [
    ".github/workflows/ci.yml",
    "5120b7683cc5e6fe1e44e6e6cb42b71d2d4028f92ea8d66ea5f57d6ac60e0cc4"
  ]
]);
const inputs = new Map([
  [
    "identity/http/public/v1/identity-pos-management-v1.yaml",
    "ec15608fb5302f3f230ee0f7ad729d28ef4133b3037aa4f3503e4033be92ce07"
  ],
  [
    "identity/http/private/v1/identity-pos-management-v1.yaml",
    "8a2b29776af848e222df6f2cb62a167d50f368f3c281b36317559ca70ae4c0d4"
  ],
  [
    "identity/http/shared/v1/identity-pos-management-v1.schema.json",
    "076911dcd7664aeb810b7a7f1ac15e403d34d8c818be2a1f65ee6be432d1ff20"
  ],
  [
    "identity/http/private/v10/identity-internal-auth-v10.yaml",
    "82357b7e5364fd1e72295e61b6f4f59002e55f65abd36515f67ddb9639fe7b0b"
  ],
  [
    "licensing/http/private/v1/licensing-pos-management-v1.yaml",
    "9a1a8c0a05400a57b547af7bd99b1c0d450655c14c560b12f5e96fc8a40b2704"
  ],
  [
    "licensing/http/shared/v1/licensing-pos-management-v1.schema.json",
    "911fa5674efa4bf880cf0856c94d37e424879828724e285f6b3ef006c645c948"
  ],
  [
    "licensing/http/shared/v1/licensing-pos-management-policy-v1.json",
    "d6f89e6015591fabfd721fe9cc0f94030776bd636035329cf04be68b4901f722"
  ],
  [
    "licensing/fixtures/pos-management/v1/cases.json",
    "bbd6b3bd70e3606aae2e37eefe97ab3905e34b2cc6bd1db9290dd4a35fa9ee11"
  ]
]);
const registry = 'registry/contracts.json';
const digest = (bytes, options) => sha256(options?.local && process.platform === 'win32'
  ? Buffer.from(bytes.toString('latin1').replaceAll('\r\n','\n'),'latin1') : bytes);

export function beforeManagement(path, bytes, options) {
  bytes=beforeTaxProfile(path,bytes,options);
  if (!source.has(path) && !admission.has(path)) return bytes;
  const hash=digest(bytes,options);
  return hash===source.get(path) || hash===admission.get(path) ? prior(path) : bytes;
}

export function managementScope(allowed, bytes, read, options) {
  ({registry:bytes,read}=taxProfileScope(allowed,bytes,read,options));
  const earlier=beforeManagement(registry,bytes,options);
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
