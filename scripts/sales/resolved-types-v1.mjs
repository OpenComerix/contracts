import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compile} from 'json-schema-to-typescript';
import {Parser} from '@asyncapi/parser';
import {files, declaration, read} from './resolved-source-v1.mjs';
import {expand} from './resolved-vectors-v1.mjs';

const schema = expand(files.event);
const asyncapi = read(files.async);
const event = read(files.sample);
const message = asyncapi.components.messages[event.event_type];
assert.equal(message.payload.schema.$ref,files.event.split('/').at(-1));
message.payload.schema = {$schema:read(files.event).$schema,...schema};
const parsed = await new Parser().parse(asyncapi,{source:files.async});
assert(parsed.document && parsed.diagnostics.every(d=>d.severity>1),'RESOLVED_ASYNCAPI');
const generated = await compile(schema,'SalesSaleCompletedV4',{format:false,bannerComment:'',
  $refOptions:{resolve:{http:false,file:false}}});
const require = createRequire(import.meta.url);
assert.equal(require('json-schema-to-typescript/package.json').version,'16.0.0');
assert.equal(require('typescript/package.json').version,'6.0.3');
if (process.argv[2]==='--generate') writeFileSync(declaration,generated);
assert.equal(generated,readFileSync(declaration,'utf8'),'RESOLVED_TYPES_DRIFT');
const folder = mkdtempSync(join(tmpdir(),'oc-resolved-types-'));
try {
  writeFileSync(join(folder,'schema.d.ts'),generated);
  const assign = (name,value) => 'export const '+name+': SalesSaleCompletedV4 = '+JSON.stringify(value)+';';
  const lines = ['import type {SalesSaleCompletedV4} from "./schema.js";',assign('valid',event)];
  for(const [name,change] of Object.entries({
    old:e=>e.event_type='sales.sale.completed.v3',
    missing:e=>delete e.payload.fiscal_context.issuer,
    unknown:e=>e.payload.calculation_policy_version='unrecognized',
    numeric:e=>e.payload.lines[0].discount_amount=1,
    issued:e=>e.payload.fiscal_context.fiscal_status='issued',
  })) {
    const altered = structuredClone(event);
    change(altered);
    lines.push('// @ts-expect-error '+name,assign(name,altered));
  }
  writeFileSync(join(folder,'sample.ts'),lines.join('\n')+'\n');
  execFileSync(process.execPath,[require.resolve('typescript/lib/tsc.js'),'--strict','--noEmit',
    '--pretty','false',join(folder,'sample.ts')],{cwd:folder,windowsHide:true,stdio:'inherit'});
  console.log(JSON.stringify({asyncapi:1,diagnostics:parsed.diagnostics.map(({code,severity})=>({code,severity})),
    compiled:6,declaration,bytes:Buffer.byteLength(generated)}));
} finally {
  rmSync(folder,{recursive:true,force:true});
}
