// 建立隔離驗收包；不改 dist、正式 GAS 或原始主程式。
import {cp,mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
import {buildApplicationBundle} from './frontend/react-bundle.mjs';
import {makeDemoSeed,installDemo} from '../demo-preview/seed.js';
const out=resolve('artifacts/workpulse-simulation');
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
await Promise.all(['styles','favicon.svg'].map(p=>cp(p,resolve(out,p),{recursive:true})));
// 由同一正式建置產出 JS，但只在隔離成功後執行，禁止連線及表單外送。
const app=await buildApplicationBundle();
const bootstrap='const makeDemoSeed='+makeDemoSeed.toString()+';const installDemo='+installDemo.toString()+';const d=new Date();const today=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");installDemo(makeDemoSeed(today));';
await writeFile(resolve(out,'demo-seed.js'),bootstrap);
await writeFile(resolve(out,'demo-app.js'),'if(document.documentElement.dataset.demoIsolated==="true"){\n'+app+'\n}else{document.body.textContent="無法建立隔離測試環境，已停止啟動。";}');
const marker='<script type="module" src="./src/app.js"></script>',html=await readFile('index.html','utf8');assert.equal(html.split(marker).length,2);
const preview=html.replace(marker,'<meta http-equiv="Content-Security-Policy" content="connect-src \'none\'; form-action \'none\'; object-src \'none\'; base-uri \'none\'"><script src="./demo-seed.js"></script><script defer src="./demo-app.js"></script>').replace('<body>','<body><div style="padding:7px;text-align:center;background:#6433b8;color:white;font:600 13px system-ui">獨立模擬驗收版｜虛構資料｜不連線、不寫入正式網站｜重新開啟即重設</div>').replace('<title>WorkPulse — 工作日誌</title>','<title>WorkPulse｜獨立模擬驗收版</title>');
await writeFile(resolve(out,'index.html'),preview);
await writeFile(resolve(out,'使用說明.txt'),'解壓縮全部檔案，以 Chrome 開啟 index.html。僅供測試，不輸入真實資料。每次重新開啟會重建虛構人員、日誌與出勤。填寫日誌及工作交代首次進入時自動填入示範草稿，未自動儲存。雲端管理員、備份與登入不模擬。\n');
console.log('獨立原網站模擬驗收包：'+out);
