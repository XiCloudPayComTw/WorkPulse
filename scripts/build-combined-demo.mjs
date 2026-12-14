// 僅從已建置的兩個隔離模擬包組裝，不重新編譯或改動原網站 IIFE。
import {cp,readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {canShowDemoArtwork,installDemoArtworkEntry} from '../demo-preview/artwork-entry.js';
const source=resolve('artifacts/workpulse-simulation'),art=resolve('artifacts/artwork-preview/artwork-preview.html'),out=resolve('artifacts/workpulse-combined-simulation');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await cp(source,out,{recursive:true});await cp(art,join(out,'artwork-preview.html'));
const html=await readFile(join(out,'index.html'),'utf8'),marker='<script defer src="./demo-app.js"></script>';
assert.equal(html.split(marker).length,2);assert.match(html,/connect-src 'none'/);
const css=await readFile('demo-preview/artwork-entry.css','utf8');
await writeFile(join(out,'artwork-entry.css'),css);
await writeFile(join(out,'artwork-entry.js'),canShowDemoArtwork.toString()+'\n'+installDemoArtworkEntry.toString()+'\ninstallDemoArtworkEntry();\n');
await writeFile(join(out,'index.html'),html.replace(marker,marker+'<link rel="stylesheet" href="./artwork-entry.css"><script defer src="./artwork-entry.js"></script>'));
const artwork=await readFile(join(out,'artwork-preview.html'),'utf8');assert.match(artwork,/connect-src 'none'/);
assert.deepEqual(await readFile(join(source,'demo-app.js')),await readFile(join(out,'demo-app.js')));
await writeFile(join(out,'使用說明.txt'),'解壓縮全部檔案，使用 Chrome 開啟 index.html。潔而樂桌機上方有美工管理入口，另開模擬分頁；點石成金與手機不顯示。原網站及美工各自預填虛構資料，不連線。切回原分頁可保留該分頁目前操作；重新開啟各頁會重設。不是正式登入或權限系統，禁止輸入真實資料。\n');
console.log('原網站＋美工合併模擬包：原網站 JS 位元組相同，無美工預載');
