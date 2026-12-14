// 虛構 1000 事件，對照反覆切換頁面的分析運算；不包含 DOM、網路或 GAS。
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {capacityFixture} from './artwork-capacity-fixture.mjs';
import {replayArtworkEvents} from '../../src/features/artwork/service.js';
import {dashboard} from '../../artwork-preview/data.js';
import {stockView} from '../../artwork-preview/stock.js';
import {demandAnalysis} from '../../artwork-preview/demand.js';
import {createWorkspaceCache} from '../../artwork-preview/workspace-cache.js';
const state=replayArtworkEvents(capacityFixture(1000)).state,data={...state,people:[]},month='2026-12',unit='張',key=[month,unit];
const methods={dashboard:()=>dashboard(data,{month,unit}),stock:()=>stockView(data,{month,unit}),demand:()=>demandAnalysis(data,{month,unit})};
const expected=Object.fromEntries(Object.entries(methods).map(([k,fn])=>[k,fn()]));
const sequence=Array.from({length:10},()=>['dashboard','dashboard','dashboard','dashboard','stock','dashboard','demand','dashboard']).flat();
const rows=[];
for(let i=0;i<5;i++){
 const c=createWorkspaceCache();c.accept({revision:1000,state});let t=performance.now();
 const cold=sequence.map(k=>methods[k]());const uncachedMs=performance.now()-t;t=performance.now();
 const warm=sequence.map(k=>c.read(k,key,methods[k]));const cachedMs=performance.now()-t;
 for(let j=0;j<sequence.length;j++){assert.deepEqual(cold[j],expected[sequence[j]]);assert.deepEqual(warm[j],cold[j]);}
 assert.deepEqual(c.metrics(),{dashboard:1,stock:1,demand:1,slots:3});
 rows.push({uncachedMs:+uncachedMs.toFixed(2),cachedMs:+cachedMs.toFixed(2),calls:sequence.length,computed:3});
}
const report={synthetic:true,events:1000,samples:rows,scope:'model only, no DOM or GAS'};
await mkdir('artifacts/artwork-server-candidate',{recursive:true});await writeFile('artifacts/artwork-server-candidate/workspace-cache-report.json',JSON.stringify(report,null,2));
console.log('ARTWORK WORKSPACE CACHE '+JSON.stringify(report));
