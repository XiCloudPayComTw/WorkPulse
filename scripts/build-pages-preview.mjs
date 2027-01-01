import {releaseStamp} from './frontend/release-stamp.mjs';
// Separate static preview; never write dist or include a GAS deployment.
import {cp,mkdir,readFile,writeFile,rm,readdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {build} from 'vite';
import {buildApplicationBundle} from './frontend/react-bundle.mjs';
import {makeDemoSeed,installDemo} from '../demo-preview/seed.js';
import {createPreviewStorage} from '../demo-preview/preview-storage.mjs';
import {parseArtworkCatalog} from '../demo-preview/artwork-catalog.mjs';
import {createSlidingSelection} from '../demo-preview/sliding-selection.mjs';
import {installViewportMotion} from '../demo-preview/viewport-motion.mjs';
const args=process.argv.slice(2);
assert.ok(args.length===0||args.length===1&&args[0]==='--reuse');
if(!args.length){
 for(const script of ['build-artwork-preview','build-main-demo','build-combined-demo'])execFileSync(process.execPath,['scripts/'+script+'.mjs'],{stdio:'inherit'});
}
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.match(sha,/^[a-f0-9]{40}$/);
const source=resolve('artifacts/workpulse-combined-simulation'),out=resolve('artifacts/workpulse-pages-preview');
const expected=['index.html','demo-seed.js','demo-app.js','artwork-entry.js','artwork-entry.css','artwork-preview.html','favicon.svg','styles/admin.css','styles/attendance.css','styles/base.css','styles/cloud.css','styles/daily-work.css','styles/field-mobile.css','styles/index.css','styles/legacy-review.css','styles/payroll.css','styles/reports.css','styles/stability.css','使用說明.txt'].sort();
async function list(root,prefix=''){
 const result=[];for(const name of await readdir(join(root,prefix))){const rel=prefix+name,s=await lstat(join(root,rel));assert.ok(!s.isSymbolicLink());if(s.isDirectory())result.push(...await list(root,rel+'/'));else{assert.ok(s.isFile());result.push(rel);}}return result;
}
assert.deepEqual((await list(source)).sort(),expected);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});await cp(source,out,{recursive:true});
const index=await readFile(join(out,'index.html'),'utf8'),art=await readFile(join(out,'artwork-preview.html'),'utf8');
const versionedHtml=html=>html.replace(/\b(src|href)="(\.\/[\w./-]+\.(?:js|css|svg))"/g,(_,attr,path)=>attr+'="'+path+'?v='+sha+'"').replace('</head>','<meta name="wp-preview-commit" content="'+sha+'"></head>');
const motionScript='<script>('+installViewportMotion.toString()+')({preview:true});</script>';
const stamp=(name)=>'\n;document.documentElement.dataset.'+name+'='+JSON.stringify(sha)+';\n';
const seedScript='const makeDemoSeed='+makeDemoSeed.toString()+';const installDemo='+installDemo.toString()+';const createPreviewStorage='+createPreviewStorage.toString()+';const d=new Date();const today=[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");let backing;try{backing=window.localStorage;}catch{}installDemo(makeDemoSeed(today),initial=>createPreviewStorage(initial,backing));';
await writeFile(join(out,'demo-seed.js'),seedScript+stamp('wpPreviewSeedCommit'));
const previewApp=await buildApplicationBundle({previewHistory:true});
await writeFile(join(out,'demo-app.js'),'if(document.documentElement.dataset.demoIsolated==="true"){\n'+previewApp+stamp('wpPreviewAppCommit')+'\n}else{document.body.textContent="無法建立隔離測試環境，已停止啟動。";}');
for(const html of [index,art]){
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/workpulse-pwa-build|rel=["']manifest["']|https:\/\/script\.google\.com\/macros\/s\//i);
}
assert.match(index,/demo-seed\.js/);assert.match(index,/demo-app\.js/);
const entryBundle=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('demo-preview/embedded-artwork-entry.mjs'),name:'WorkPulseEmbeddedArtwork',formats:['iife']}}});
const entries=(Array.isArray(entryBundle)?entryBundle:[entryBundle]).flatMap(x=>x.output||[]);assert.equal(entries.length,1);assert.equal(entries[0].type,'chunk');assert.equal(entries[0].imports.length,0);assert.equal(entries[0].dynamicImports.length,0);
await writeFile(join(out,'artwork-entry.js'),entries[0].code+stamp('wpPreviewNavCommit'));
const motionCss=await readFile('demo-preview/embedded-artwork.css','utf8');
const childCss=await readFile('demo-preview/embedded-artwork-child.css','utf8');
const childScript=await readFile('demo-preview/embedded-artwork-child.js','utf8');
const catalog=parseArtworkCatalog(await readFile('docs/ARTWORK_CATALOG_USER_SOURCE.txt','utf8'));assert.equal(catalog.length,96);
const catalogScript='<script>globalThis.WP_PREVIEW_CATALOG='+JSON.stringify(catalog).replace(/</g,'\\u003c')+';</script>';
await writeFile(join(out,'artwork-entry.css'),(await readFile(join(out,'artwork-entry.css'),'utf8'))+'\n'+motionCss);
await writeFile(join(out,'artwork-preview.html'),versionedHtml(art.replace('</head>',()=>catalogScript+'<style>'+motionCss+'\n'+childCss+'</style></head>').replace('</body>',()=>'<script>'+createSlidingSelection.toString()+'\n'+childScript+'</script>'+motionScript+'</body>')));
const roleBundle=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('demo-preview/preview-role-ui.mjs'),name:'WorkPulsePreviewRoles',formats:['iife']}}});
const chunks=(Array.isArray(roleBundle)?roleBundle:[roleBundle]).flatMap(x=>x.output||[]);assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
await writeFile(join(out,'preview-roles.js'),chunks[0].code+stamp('wpPreviewRolesCommit'));await cp('demo-preview/preview-roles.css',join(out,'preview-roles.css'));
const html=index.replace('重新開啟即重設','日誌、出勤、工作交代與角色可保存在此瀏覽器；其他項目仍為暫存').replace('</head>','<link rel="stylesheet" href="./preview-roles.css"><script defer src="./preview-roles.js"></script></head>').replace('<body>','<body><div style="padding:8px;background:#243b53;color:white;text-align:center;font:600 12px system-ui">GitHub Pages 線上測試版 · '+sha.slice(0,12)+' · 僅虛構資料 · 不連接正式後端</div>');
assert.notEqual(index,html);
const verifyScript='<script>document.addEventListener("DOMContentLoaded",()=>{const root=document.documentElement;const expected=document.querySelector(\'meta[name="wp-preview-commit"]\').content;const keys=["wpPreviewSeedCommit","wpPreviewAppCommit","wpPreviewNavCommit","wpPreviewRolesCommit"];const ok=keys.every(k=>root.dataset[k]===expected);root.dataset.wpPreviewAssets=ok?"matched":"mismatch";if(!ok){const app=document.getElementById("app");if(app)app.inert=true;const warning=document.createElement("div");warning.setAttribute("role","alert");warning.style.cssText="padding:12px;background:#fff1d6;color:#784000;text-align:center";warning.textContent="測試版資源版本不一致，請重新整理或回報版本號；請勿繼續填寫資料。";document.body.prepend(warning);}});</script>';
const finalHtml=versionedHtml(html.replace('</head>',releaseStamp()+'</head>').replace('</body>',()=>motionScript+verifyScript+'</body>'));
for(const p of ['demo-seed.js','demo-app.js','artwork-entry.js','preview-roles.js','artwork-entry.css','preview-roles.css','styles/index.css'])assert.ok(finalHtml.includes('./'+p+'?v='+sha),'Unversioned preview resource '+p);
await writeFile(join(out,'index.html'),finalHtml);
const cssIndex=join(out,'styles/index.css');
await writeFile(cssIndex,(await readFile(cssIndex,'utf8')).replace(/url\("(\.\/[\w.-]+\.css)"\)/g,(_,p)=>'url("'+p+'?v='+sha+'")'));
await writeFile(join(out,'使用說明.txt'),'線上測試版：僅使用虛構資料，不連線正式後端。日誌、出勤、工作交代與角色的測試資料可在本瀏覽器保留；若瀏覽器限制儲存則只留本次頁面。薪資不納入持久化；美工仍為暫存。使用測試工具的重設按鈕可清除專用測試資料。\n');
await writeFile(join(out,'.nojekyll'),'');
const digests={};for(const p of [...expected,'.nojekyll','preview-roles.js','preview-roles.css'].sort())digests[p]=createHash('sha256').update(await readFile(join(out,p))).digest('hex');
await writeFile(join(out,'preview-version.json'),JSON.stringify({version:1,sourceCommit:sha,simulation:true,production:false,realBackend:false,files:digests},null,2)+'\n');
console.log('Pages preview built at '+out+' from '+sha+'; formal dist untouched');
