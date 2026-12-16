// Separate static preview; never write dist or include a GAS deployment.
import {cp,mkdir,readFile,writeFile,rm,readdir,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {build} from 'vite';
const args=process.argv.slice(2);
assert.ok(args.length===0||args.length===1&&args[0]==='--reuse');
if(!args.length){
 for(const script of ['build-artwork-preview','build-main-demo','build-combined-demo'])execFileSync(process.execPath,['scripts/'+script+'.mjs'],{stdio:'inherit'});
}
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
assert.match(sha,/^[a-f0-9]{40}$/);
const source=resolve('artifacts/workpulse-combined-simulation'),out=resolve('artifacts/workpulse-pages-preview');
const expected=['index.html','demo-seed.js','demo-app.js','artwork-entry.js','artwork-entry.css','artwork-preview.html','favicon.svg','styles/admin.css','styles/attendance.css','styles/base.css','styles/cloud.css','styles/field-mobile.css','styles/index.css','styles/legacy-review.css','styles/payroll.css','styles/reports.css','styles/stability.css','使用說明.txt'].sort();
async function list(root,prefix=''){
 const result=[];for(const name of await readdir(join(root,prefix))){const rel=prefix+name,s=await lstat(join(root,rel));assert.ok(!s.isSymbolicLink());if(s.isDirectory())result.push(...await list(root,rel+'/'));else{assert.ok(s.isFile());result.push(rel);}}return result;
}
assert.deepEqual((await list(source)).sort(),expected);
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});await cp(source,out,{recursive:true});
const index=await readFile(join(out,'index.html'),'utf8'),art=await readFile(join(out,'artwork-preview.html'),'utf8');
for(const html of [index,art]){
 assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/workpulse-pwa-build|rel=["']manifest["']|https:\/\/script\.google\.com\/macros\/s\//i);
}
assert.match(index,/demo-seed\.js/);assert.match(index,/demo-app\.js/);
const roleBundle=await build({configFile:false,publicDir:false,logLevel:'warn',build:{write:false,lib:{entry:resolve('demo-preview/preview-role-ui.mjs'),name:'WorkPulsePreviewRoles',formats:['iife']}}});
const chunks=(Array.isArray(roleBundle)?roleBundle:[roleBundle]).flatMap(x=>x.output||[]);assert.equal(chunks.length,1);assert.equal(chunks[0].type,'chunk');assert.equal(chunks[0].imports.length,0);assert.equal(chunks[0].dynamicImports.length,0);
await writeFile(join(out,'preview-roles.js'),chunks[0].code);await cp('demo-preview/preview-roles.css',join(out,'preview-roles.css'));
const html=index.replace('</head>','<link rel="stylesheet" href="./preview-roles.css"><script defer src="./preview-roles.js"></script></head>').replace('<body>','<body><div style="padding:8px;background:#243b53;color:white;text-align:center;font:600 12px system-ui">GitHub Pages 線上測試版 · '+sha.slice(0,12)+' · 僅虛構資料 · 不連接正式後端</div>');
assert.notEqual(index,html);
await writeFile(join(out,'index.html'),html);
await writeFile(join(out,'.nojekyll'),'');
const digests={};for(const p of [...expected,'.nojekyll','preview-roles.js','preview-roles.css'].sort())digests[p]=createHash('sha256').update(await readFile(join(out,p))).digest('hex');
await writeFile(join(out,'preview-version.json'),JSON.stringify({version:1,sourceCommit:sha,simulation:true,production:false,realBackend:false,files:digests},null,2)+'\n');
console.log('Pages preview built at '+out+' from '+sha+'; formal dist untouched');
