import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseArtworkCatalog} from '../demo-preview/artwork-catalog.mjs';
import {createPreviewData} from '../artwork-preview/data.js';
import {workspaceSeed} from '../artwork-preview/workspace-sync.js';
import {replayArtworkEvents} from '../src/features/artwork/service.js';
import {quickStockCommand} from '../artwork-preview/stock.js';
import {appendInventoryEntry,replayInventory} from '../src/features/artwork/inventory.js';
import {smoothPath,trendDomain,ringSegments} from '../artwork-preview/chart-geometry.js';
const catalog=parseArtworkCatalog(readFileSync(new URL('../docs/ARTWORK_CATALOG_USER_SOURCE.txt',import.meta.url),'utf8'));
test('exact catalog preserves 96 unique items, model distinctions and spare flags',()=>{
 assert.equal(catalog.length,96);assert.equal(new Set(catalog.map(t=>t.id)).size,96);
 assert.ok(catalog.some(t=>t.title==='QR CORD貼'&&t.category==='伊萊克斯'));
 assert.ok(catalog.some(t=>t.title==='燈片'&&t.spare));assert.ok(catalog.some(t=>t.title==='隨手關門'&&t.category==='HSG下洗上烘'&&t.spare));
 const h=catalog.filter(t=>t.title==='投幣機面板(分大中小)');assert.equal(h.length,2);assert.notEqual(h[0].id,h[1].id);
 assert.equal(createPreviewData().templates.length,24);
 const state=replayArtworkEvents(workspaceSeed(false,catalog));assert.ok(state);
 const data=createPreviewData(false,catalog);assert.equal(data.templates.length,96);assert.ok(data.products.every(p=>data.templates.some(t=>t.id===p.familyId)));
 assert.ok(data.projects.every(p=>p.tasks.every(t=>data.templates.some(x=>x.id===t.templateId))));
});
test('quantity adjustment appends a valid movement, no overwrite or negative inventory',()=>{
 const data=createPreviewData(false,catalog),current=replayInventory(data).stock.get('p0'),ctx={month:'2026-12',unit:'張'};
 const base={id:'quick-1',productId:'p0',operator:data.people[0]};
 const command=quickStockCommand(data,{...base,mode:'plus'},ctx);
 assert.equal(command.kind,'adjustment');assert.equal(command.quantity,1);
 const {type,...move}=command,next=appendInventoryEntry(data,{...move,requestId:'quick-req',unit:'張',operator:base.operator});
 assert.equal(replayInventory(next).stock.get('p0'),current+1);assert.equal(replayInventory(data).stock.get('p0'),current);
 assert.equal(quickStockCommand(data,{...base,mode:'set',target:String(current)},ctx),null);
 assert.throws(()=>quickStockCommand(data,{...base,mode:'set',target:'-1'},ctx));
 assert.throws(()=>quickStockCommand(data,{...base,mode:'plus'},{...ctx,month:'2026-11'}));
});
test('chart geometry preserves data endpoints and zero baseline, rejects invalid ring',()=>{
 assert.equal(smoothPath([[0,3],[10,9]]),'M0 3 C5 3 5 9 10 9');
 assert.deepEqual(trendDomain([-4,8]),{min:-4,max:8});assert.deepEqual(trendDomain([0]),{min:0,max:1});
 const ring=ringSegments([20,30,50]);assert.deepEqual(ring.map(s=>s.percent),[20,30,50]);assert.equal(ringSegments([0,0]).length,0);assert.equal(ringSegments([-1,2]).length,0);
 assert.equal(ringSegments([1])[0].length,2*Math.PI*49);
});
