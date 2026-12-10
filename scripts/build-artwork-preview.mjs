// 獨立美工展示版建置：沿用 Vite，但不加入正式發布目錄。
import {build} from 'vite';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
// 產出單一 IIFE，禁止外部或動態匯入。
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,emptyOutDir:false,lib:{entry:resolve('artwork-preview/main.js'),name:'WorkPulseArtworkPreview',formats:['iife']}}});
const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
assert.equal(outputs.length,1);const chunk=outputs[0];assert.equal(chunk.type,'chunk');assert.equal(chunk.imports.length,0);assert.equal(chunk.dynamicImports.length,0);
// 將樣式與 JS 嵌入 HTML，方便直接用瀏覽器開啟。
const html=await readFile('artwork-preview/index.html','utf8'),css=await readFile('artwork-preview/style.css','utf8');
const link='<link rel="stylesheet" href="./style.css">',script='<script type="module" src="./main.js"></script>';
assert.equal(html.split(link).length,2);assert.equal(html.split(script).length,2);
const output=html.replace(link,()=>'<style>'+css+'</style>').replace(script,()=>'<script>'+chunk.code.replace(/<\/script/gi,'<\\/script')+'</script>');
// 輸出至 CI artifact，與 dist / GAS 隔離。
const out=resolve('artifacts/artwork-preview');await mkdir(out,{recursive:true});await writeFile(resolve(out,'artwork-preview.html'),output);
console.log('Artwork isolated preview bytes: '+Buffer.byteLength(output)+'; not included in dist or GAS');
