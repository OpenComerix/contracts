import {beforeResumption} from '../../tools/architecture/cash-resumption-history.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { createGitReader } from '../../tools/architecture/git-source.mjs';
import { beforePosConsumers, checkPosConsumers, posConsumerBase, posConsumerPaths, posConsumerScope } from '../../tools/architecture/pos-consumers.mjs';
import { sha256 } from '../../tools/architecture/consumer-gate.mjs';
import { validateCoverage } from '../../tools/architecture/registry.mjs';

const root = new URL('../../', import.meta.url);
const prior = createGitReader()(fileURLToPath(root), posConsumerBase);
const registry = 'registry/contracts.json';
const index = 'registry/consumers/index.json';
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const read = file => beforeResumption(file, readFileSync(new URL(file, root)), {local:true});
const commits = {
  "gateway-bff": "9e32d14d6abcbe3c96539d0dd349176d7f4968f3",
  "identity-tenancy": "a54067a690c373531a90f5ac8f4b3c6e39a67e22",
  "finance": "c3725825eb19842762bda116def68e9d22eb4066",
  "sales-pos": "ca48ebf8029ee4bd66e78e233580f3b22deef85e",
  "inventory": "9a2a42228b3a14340bcd086e967e5eafe69014ce",
  "web-pos": "99c1789037d799a2a12f9bd38157bbd3d5b82ac5",
  "licensing": "cfa08cae63de1a08280921a854af239acfbe1788"
};
const counts = { 'gateway-bff': 11, 'identity-tenancy': 13, 'web-pos': 1, 'sales-pos': 4, inventory: 2, finance: 12, licensing: 9 };
test('POS adds one owner and preserves every earlier selection and pin', () => {
  checkPosConsumers(read, {local:true});
  const previous = JSON.parse(prior(registry));
  const next = JSON.parse(read(registry));
  assert.deepEqual(next.requiredConsumers,[...previous.requiredConsumers,'licensing']);
  assert(isDeepStrictEqual({...next,requiredConsumers:previous.requiredConsumers},previous));
  const owners = JSON.parse(read(index));
  validateCoverage(owners,next.requiredConsumers);
  assert.deepEqual(owners.consumers.slice(0,-1), JSON.parse(prior(index)).consumers);
  assert.equal(owners.consumers.at(-1).service,'licensing');
  assert.equal(posConsumerPaths.length,9);
  for(const {service,file} of owners.consumers) {
    const path='registry/consumers/'+file;
    const raw=read(path);
    if (!Object.hasOwn(commits,service)) {
      assert(raw.equals(prior(path)), path);
      continue;
    }
    const item=JSON.parse(raw);
    assert.equal(item.sourceCommit,commits[service]);
    assert.equal(item.sourceRepository,'opencomerix/'+service);
    assert.equal(item.publication,'published');
    assert.equal(item.manifestSha256,sha256(encode(item.manifest)));
    assert.equal(item.lockSha256,sha256(encode(item.lock)));
    const base=service==='licensing'?null:JSON.parse(prior(path));
    for (const [group,list] of [['manifest','contracts'],['lock','entries']]) {
      const old=base?.[group][list]??[];
      assert.deepEqual(item[group][list].slice(0,old.length),old);
      assert.equal(item[group][list].length,old.length+counts[service]);
      const assets=base?.[group].assets??[];
      const extra=({'gateway-bff':7,finance:6,'web-pos':2})[service]??0;
      assert.equal(item[group].assets.length,assets.length+extra);
      assert.deepEqual(item[group].assets.slice(0,assets.length),assets);
      for(const asset of item[group].assets.slice(assets.length)){
        assert(asset.contractId.includes('cash-preparation'));
        assert.equal(asset.representation,'exact');
      }
    }
    const bindings=base?.manifest.bindings??[];
    assert.deepEqual(item.manifest.bindings.slice(0,bindings.length),bindings);
    assert.equal(item.manifest.bindings.length,bindings.length+({'gateway-bff':3,'web-pos':1}[service]??0));
    for(const b of item.manifest.bindings.slice(bindings.length))assert(b.contractId.includes('cash-preparation'));
  }
});

test('POS historical readers reject mixed releases and reserve CRLF for Windows checkout only', () => {
  const live = new Map(posConsumerPaths.map(path=>[path,Buffer.from(read(path).toString('latin1').replaceAll('\r\n','\n'),'latin1')]));
  const seen = new Set();
  const allowed = new Set();
  const view = posConsumerScope(allowed,live.get(registry),path=>{
    assert(!seen.has(path)); seen.add(path); return live.get(path);
  });
  assert.equal(seen.size,posConsumerPaths.length-1);
  assert(view.registry.equals(prior(registry)));
  for(const [path,bytes] of live) {
    assert(allowed.has(path));
    const crlf=Buffer.from(bytes.toString('latin1').replaceAll('\n','\r\n'),'latin1');
    assert.strictEqual(beforePosConsumers(path,crlf),crlf);
    const substitute = replacement => file=>file===path?replacement:live.get(file);
    assert.throws(()=>checkPosConsumers(substitute(crlf)),/POS_CONSUMER_DRIFT/);
    if(process.platform==='win32') checkPosConsumers(substitute(crlf),{local:true});
    const drift=Buffer.concat([bytes,Buffer.from(' ')]);
    assert.strictEqual(beforePosConsumers(path,drift),drift);
    assert.throws(()=>checkPosConsumers(substitute(drift)),/POS_CONSUMER_DRIFT/);
    if (path!=='registry/consumers/licensing.json') {
      assert(view.read(path).equals(prior(path)));
      assert.throws(()=>checkPosConsumers(substitute(prior(path))),/POS_CONSUMER_DRIFT/);
    }
  }
});
