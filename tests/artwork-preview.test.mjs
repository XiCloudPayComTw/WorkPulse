// 美工回歸測試：驗證資料規則、操作流程及展示與正式發布隔離。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewData,dashboard,monthRange} from '../artwork-preview/data.js';
import {readFileSync} from 'node:fs';
// 儀表板與品項數據核對
test('preview cards, trend and SKU rows reconcile by unit and period',()=>{
 const d=createPreviewData(),a=dashboard(d,{month:'2026-12',unit:'張'}),b=dashboard(d,{month:'2026-12',unit:'卷'});
 assert.equal(a.rows.length,5);assert.equal(b.rows.length,1);
 assert.equal(a.printed,a.rows.reduce((n,r)=>n+r.printed,0));assert.equal(a.trends.at(-1).issued,a.issued);
 assert.equal(a.stock,a.rows.reduce((n,r)=>n+r.stock,0));assert.equal(b.stock,b.rows[0].stock);
 assert.equal(a.active,3);assert.equal(a.trends.length,6);assert.equal(dashboard(d,{month:'2026-07',unit:'張'}).trends.length,1);
 assert.deepEqual(monthRange('2026-07'),{start:'2026-07-01',end:'2026-07-31'});
 assert.throws(()=>dashboard(d,{month:'2026-12',unit:'套'}),/unit/);
});
// 空資料不捏造指標
test('empty preview has no invented KPIs, rows, tasks or transactions',()=>{
 const d=createPreviewData(true),v=dashboard(d,{month:'2026-12',unit:'張'});
 assert.equal(v.hasData,false);assert.equal(v.active,0);assert.equal(v.stock,0);assert.equal(v.rows.length,0);assert.equal(v.activities.length,0);assert.equal(v.batches.length,0);assert.equal(v.projects.length,0);assert.equal(d.templates.length,0);
 assert.ok(v.trends.every(t=>t.printed===0&&t.issued===0));
});
// 正式入口只能引用明確審查的正式美工入口，禁止候選及展示依賴。
test('publication entry points permit only reviewed production design dependencies',()=>{
 const allow={'scripts/build-gas.mjs':['src/features/artwork/production-server.js','src/features/artwork/production-ui.js','src/features/artwork/catalog.js','src/features/artwork/production-views.js'],'src/app/main.js':['../features/artwork/production-ui.js','../features/artwork/setup-ui.js']};
 for(const path of ['src/app.js','src/app/main.js','scripts/build.mjs','scripts/build-gas.mjs','vite.config.mjs']){
  const s=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  assert.doesNotMatch(s,/artwork-preview|ArtworkCandidate\.gs|ArtworkIntegration|wpArtworkLab/);
  const imports=[...s.matchAll(/['"]([^'"]*features\/artwork\/[^'"]+)['"]/g)].map(m=>m[1]);
  for(const dependency of imports)assert.ok((allow[path]||[]).includes(dependency),path+': '+dependency);
 }
 const server=readFileSync(new URL('../src/features/artwork/production-server.js',import.meta.url),'utf8');
 assert.doesNotMatch(server,/from ['"][^'"]*(?:preview|candidate|gas-transport)|resolveArtworkAccess/);
});
