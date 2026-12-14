// Node 純模型容量量測：不含 Drive、Sheets 網路及 GAS 鎖等待；只產生虛構資料的統計。
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {capacityFixture} from './artwork-capacity-fixture.mjs';
import {replayArtworkEvents,replayArtworkEventsReference} from '../../src/features/artwork/service.js';
import {replayInventory} from '../../src/features/artwork/inventory.js';
import {artworkCapacity} from '../../src/features/artwork/capacity.js';
import {createArtworkBackup,verifyArtworkBackup} from '../../src/features/artwork/backup.js';
const opts={scope:'a'.repeat(64),createdAt:'2026-12-11T00:00:00Z',digest:s=>createHash('sha256').update(s).digest('hex')};
const rows=[];
for(const count of [250,500,800,1000]){
 const events=capacityFixture(count),samples=[],referenceSamples=[];
 // 暖機一次，取五次完整重播；不設定未經校準的硬性時間門檻。
 const baseline=replayArtworkEventsReference(events);assert.deepEqual(replayArtworkEvents(events),baseline);
 // 同一程序交錯執行五次，避免拿不同機器的時間直接比較。
 for(let i=0;i<5;i++){
  const t=performance.now(),r=replayArtworkEvents(events);samples.push(performance.now()-t);
  const before=performance.now(),reference=replayArtworkEventsReference(events);referenceSamples.push(performance.now()-before);
  assert.deepEqual(r,reference);assert.equal(r.revision,count);assert.equal(replayInventory(r.state).stock.get('p'),100);
 }
 const t=performance.now(),backup=createArtworkBackup(events,opts),backupMs=performance.now()-t;
 const v=performance.now();assert.equal(verifyArtworkBackup(backup,opts).revision,count);
 samples.sort((a,b)=>a-b);referenceSamples.sort((a,b)=>a-b);
 rows.push({...artworkCapacity(events),referenceMedianMs:+referenceSamples[2].toFixed(2),speedup:+(referenceSamples[2]/Math.max(samples[2],.001)).toFixed(2),replayMedianMs:+samples[2].toFixed(2),replayMaxMs:+samples[4].toFixed(2),backupMs:+backupMs.toFixed(2),verifyMs:+(performance.now()-v).toFixed(2)});
}
await mkdir('artifacts/artwork-server-candidate',{recursive:true});
await writeFile('artifacts/artwork-server-candidate/capacity-report.json',JSON.stringify({environment:process.version,synthetic:true,samplesPerSize:5,rows},null,2));
console.log('ARTWORK CAPACITY NODE '+JSON.stringify(rows));
