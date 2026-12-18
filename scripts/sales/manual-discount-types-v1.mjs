import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compile} from 'json-schema-to-typescript';
import {Parser} from '@asyncapi/parser';
import {context,files} from './manual-discount-source-v1.mjs';
import {resolver} from './manual-discount-vectors-v1.mjs';

const ctx=context(),expand=resolver(ctx);
const schema=expand(files.change),doc=ctx.document(files.async);
const {originals}=ctx.document(files.examples),event=originals[0];
const message=doc.components.messages[event.event_type];
assert.equal(message.payload.schema.$ref,files.change.split('/').at(-1));
message.payload.schema={$schema:ctx.document(files.change).$schema,...schema};
const parsed=await new Parser().parse(doc,{source:files.async});
assert(parsed.document && parsed.diagnostics.every(d=>d.severity>1),'DISCOUNT_ASYNCAPI');
const require=createRequire(import.meta.url);
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
const folder=mkdtempSync(join(tmpdir(),'oc-discount-types-'));
try {
  const lines=[];
  for(const [name,file] of [['Original',files.change],['Compatible',files.consumer]]) {
    const generated=await compile({...expand(file),title:name},name,{format:false,bannerComment:'',
      $refOptions:{resolve:{http:false,file:false}}});
    writeFileSync(join(folder,name+'.d.ts'),generated);
    lines.push('import type {'+name+'} from "./'+name+'.js";');
    const sample=(key,value)=>'const '+name+key+': '+name+' = '+JSON.stringify(value)+';';
    for(const [i,value] of originals.entries())lines.push(sample(i,value));
    for(const [key,mutate] of Object.entries({
      wrong:e=>e.schema_version=2,other:e=>e.producer='sales-pos',
      initial:e=>delete e.payload.previous,raw:e=>e.payload.author_ref=7,
      missing:e=>delete e.payload.next.value.limits
    })) {
      const altered=structuredClone(event);
      mutate(altered);
      lines.push('// @ts-expect-error '+key,sample(key,altered));
    }
  }
  writeFileSync(join(folder,'samples.ts'),lines.join('\n')+'\n');
  execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
    '--pretty','false',join(folder,'samples.ts')],{cwd:folder,windowsHide:true,stdio:'inherit'});
  console.log(JSON.stringify({asyncapi:1,diagnostics:parsed.diagnostics.map(({code,severity})=>({code,severity})),
    compiled:14,generated_types:'temporary'}));
} finally {
  rmSync(folder,{recursive:true,force:true});
}
