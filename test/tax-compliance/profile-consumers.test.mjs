import {beforeParties} from '../../tools/architecture/parties-history.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sha256} from '../../tools/architecture/consumer-gate.mjs';
import {createGitReader} from '../../tools/architecture/git-source.mjs';
import {validateCoverage} from '../../tools/architecture/registry.mjs';
import {beforeTaxConsumers,checkTaxConsumers,taxConsumerBase,taxConsumerPaths,taxConsumerScope}
  from '../../tools/architecture/tax-profile-consumers.mjs';
import {taxProfileScope} from '../../tools/architecture/tax-profile-history.mjs';

const prior = createGitReader()(process.cwd(),taxConsumerBase);
const registry = 'registry/contracts.json';
const index = 'registry/consumers/index.json';
const addition = 'registry/consumers/tax-compliance.json';
const encode = value => Buffer.from(JSON.stringify(value,null,2)+'\n');
const read = path => beforeParties(path,readFileSync(path),{local:true});
// Published commit and additions to the previous selections, assets and bindings.
const exportsByOwner = new Map([
  ['tax-compliance',['2a84fd13383fa182f9ee326e31203cbd389a01f4',17,11,0]],
  ['identity-tenancy',['18e03bc10daba4c26f2a78c4973a3af81820d584',26,0,0]],
  ['gateway-bff',['d24c30e9a4af9965dfe4d4d67aed52a9d671be1e',23,11,6]],
  ['web-pos',['468df146e0d71b9e704a7985d936bc12c0e8f1de',13,5,2]],
  ['finance',['d411b0dc2767fb4b9708453464401f2d2a0123bc',10,2,0]],
  ['licensing',['c3527c188243b193c305358a2ccee7f4d5311dd7',10,0,0]],
]);

test('one additional owner, six published revisions and every previous selection and pin preserved',()=>{
  checkTaxConsumers(read,{local:true});
  const before = JSON.parse(prior(registry)), after = JSON.parse(read(registry));
  assert.deepEqual(after,{...before,requiredConsumers:[...before.requiredConsumers,'tax-compliance']});
  const owners = JSON.parse(read(index));
  validateCoverage(owners,after.requiredConsumers);
  assert.deepEqual(owners.consumers,[...JSON.parse(prior(index)).consumers,
    {service:'tax-compliance',file:'tax-compliance.json',localDirectory:'services/tax-compliance'}]);
  assert.deepEqual(new Set(taxConsumerPaths),new Set([registry,index,
    ...[...exportsByOwner.keys()].map(name=>'registry/consumers/'+name+'.json')]));
  const capture = [];
  for (const {service,file} of owners.consumers) {
    const path = 'registry/consumers/'+file;
    const raw = read(path), item = JSON.parse(raw);
    for (const row of item.manifest.contracts)
      if (row.operations.includes('captureTaxProfile')) capture.push([service,row.id,row.role]);
    if (!exportsByOwner.has(service)) {
      assert(raw.equals(prior(path)),path);
      continue;
    }
    const [revision,selections,assets,bindings] = exportsByOwner.get(service);
    assert.equal(item.publication,'published');
    assert.equal(item.sourceRepository,'opencomerix/'+service);
    assert.equal(item.sourceCommit,revision);
    assert.equal(item.manifest.service,service);
    assert.equal(item.lock.service,service);
    assert.equal(item.manifestSha256,sha256(encode(item.manifest)));
    assert.equal(item.lock.manifestSha256,item.manifestSha256);
    assert.equal(item.lockSha256,sha256(encode(item.lock)));
    const base = path===addition ? null : JSON.parse(prior(path));
    for (const [group,key,count] of [['manifest','contracts',selections],['lock','entries',selections],
      ['manifest','assets',assets],['lock','assets',assets],['manifest','bindings',bindings]]) {
      const previous = base?.[group][key] ?? [];
      assert.deepEqual(item[group][key].slice(0,previous.length),previous);
      assert.equal(item[group][key].length,previous.length+count);
    }
  }
  assert.deepEqual(capture,[['tax-compliance','tax-compliance.profile.http-private.v1','producer']]);
});

test('one read per path, no approval retained, no mixed exports, no projection of modified bytes',()=>{
  const live = new Map(taxConsumerPaths.map(path=>[path,read(path)]));
  const seen = new Set([registry]);
  const view = taxConsumerScope(live.get(registry),path=>{
    assert(!seen.has(path),path);
    seen.add(path);
    return live.get(path);
  });
  assert.deepEqual(seen,new Set(taxConsumerPaths));
  assert(view.registry.equals(prior(registry)));
  assert.throws(()=>checkTaxConsumers(prior),/TAX_CONSUMER_DRIFT:registry\/contracts/);
  for (const [path,bytes] of live) {
    const replace = other => file => file===path ? other : live.get(file);
    const changed = Buffer.concat([bytes,Buffer.from(' ')]);
    const crlf = Buffer.from(bytes.toString('latin1').replaceAll('\n','\r\n'),'latin1');
    for (const invalid of [changed,crlf,undefined]) {
      assert.strictEqual(beforeTaxConsumers(path,invalid),invalid);
      assert.throws(()=>checkTaxConsumers(replace(invalid)),/TAX_CONSUMER_DRIFT/);
    }
    if (process.platform==='win32') checkTaxConsumers(replace(crlf),{local:true});
    if (path===addition) {
      assert.strictEqual(beforeTaxConsumers(path,bytes),bytes);
      assert(view.read(path).equals(bytes));
    } else {
      assert(view.read(path).equals(prior(path)));
      assert.throws(()=>checkTaxConsumers(replace(prior(path))),/TAX_CONSUMER_DRIFT/);
    }
    if (path===registry) continue;
    const pending = new Set();
    assert.throws(()=>taxProfileScope(pending,live.get(registry),replace(changed)),/TAX_CONSUMER_DRIFT/);
    assert.equal(pending.size,0);
  }
});

test('retargeting published commits or recomputing hashes after selection and lock drift cannot pass',()=>{
  const path = 'registry/consumers/identity-tenancy.json';
  for (const change of [
    item=>{item.sourceCommit='0'.repeat(40);},
    item=>{item.publication='local-candidate';},
    item=>{item.manifest.contracts.pop();item.lock.entries.pop();},
    item=>{item.lock.entries[0].commit='0'.repeat(40);},
  ]) {
    const item = JSON.parse(read(path));
    change(item);
    item.lock.manifestSha256 = item.manifestSha256 = sha256(encode(item.manifest));
    item.lockSha256 = sha256(encode(item.lock));
    const replacement = encode(item);
    assert.strictEqual(beforeTaxConsumers(path,replacement),replacement);
    assert.throws(()=>checkTaxConsumers(file=>file===path ? replacement : read(file)),
      /TAX_CONSUMER_DRIFT:registry\/consumers\/identity-tenancy/);
  }
});
