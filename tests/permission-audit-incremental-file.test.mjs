import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createFileAuditSegments} from '../candidates/permissions/audit-incremental-file.mjs';
import {encodePartitions} from '../candidates/permissions/partition-codec.mjs';
import {syntheticHistory} from '../scripts/performance/permission-partition-scale.mjs';
const owner={activeEmail:'owner@example.test',effectiveEmail:'owner@example.test'};
function fixture(t){
 const root=mkdtempSync(join(tmpdir(),'wp-incremental-'));t.after(()=>rmSync(root,{recursive:true,force:true}));
 const s=syntheticHistory(5,'expanded',30),bundle=encodePartitions(s);let held=false;
 const repository={tryLock:()=>{if(held)return false;held=true;return true;},releaseLock:()=>{assert.ok(held);held=false;},readBundle:()=>{assert.ok(held);return structuredClone(bundle);}};
 const archive=extra=>createFileAuditSegments({root,repository,readSession:()=>owner,...extra});
 const pointer=()=>readFileSync(join(root,'current.json'),'utf8');
 const request=i=>{const r=s.audit[i];return {companyId:r.companyId,employeeId:r.employeeId,expectedRevision:r.revision-1,requestId:r.requestId,...r.after};};
 assert.ok(archive().initialize().ok);
 return {root,repository,archive,pointer,request};
}
test('增量目錄重開及跨段核對，舊段不覆寫',t=>{
 const h=fixture(t);assert.ok(h.archive().append(0,10).ok);
 const first=JSON.parse(h.pointer()).segments[0].name,old=readFileSync(join(h.root,first,'manifest.json'),'utf8');
 assert.ok(h.archive().append(10,20).ok);assert.ok(h.archive().append(20,30).ok);
 assert.deepEqual(h.archive().inspect(30),{ok:true,throughRevision:30,segmentCount:3,unreferencedCount:0});
 for(const i of [0,9,10,19,20,29])assert.deepEqual(h.archive().confirm(30,h.request(i)),{ok:true,replayed:true,revision:i+1});
 assert.equal(readFileSync(join(h.root,first,'manifest.json'),'utf8'),old);
 assert.equal(h.archive().initialize().reason,'repository-not-empty');
});
test('發布前例外不切換，發布後回應遺失可核對且不重複新增',t=>{
 const h=fixture(t);assert.ok(h.archive().append(0,10).ok);const old=h.pointer();
 assert.equal(h.archive({beforePublish:()=>{throw Error('interrupt');}}).append(10,20).reason,'archive-result-unknown');assert.equal(h.pointer(),old);
 assert.equal(h.archive().inspect(10).unreferencedCount,1);
 assert.equal(h.archive({afterPublish:()=>{throw Error('lost');}}).append(10,20).reason,'archive-result-unknown');
 const published=h.pointer(),count=readdirSync(h.root).length;
 assert.deepEqual(h.archive().append(10,20),{ok:true,throughRevision:20,reused:true});
 assert.equal(h.pointer(),published);assert.equal(readdirSync(h.root).length,count);
});
test('拒絕錯誤邊界、範圍外請求、非持有者及不同內容',t=>{
 const h=fixture(t);assert.ok(h.archive().append(0,10).ok);const old=h.pointer();
 assert.equal(h.archive().append(0,20).reason,'archive-boundary-conflict');
 assert.equal(h.archive().inspect(20).reason,'archive-boundary-conflict');
 assert.equal(h.archive().confirm(10,h.request(10)).reason,'archive-range-not-found');
 assert.equal(h.archive({readSession:()=>({...owner,activeEmail:'u0001@example.test'})}).confirm(10,h.request(0)).reason,'owner-required');
 assert.equal(h.archive().confirm(10,{...h.request(0),active:!h.request(0).active}).reason,'request-reused');
 assert.equal(h.pointer(),old);
});
test('已發布段損毀或尾段遺失時拒絕，不自動改寫索引',t=>{
 const h=fixture(t);assert.ok(h.archive().append(0,10).ok);assert.ok(h.archive().append(10,20).ok);
 const old=h.pointer(),index=JSON.parse(old),last=index.segments.pop();
 writeFileSync(join(h.root,'current.json'),JSON.stringify(index));
 assert.equal(h.archive().inspect(20).reason,'archive-unavailable-or-invalid');
 writeFileSync(join(h.root,'current.json'),old);
 writeFileSync(join(h.root,last.name,'audit-000.json'),'broken');
 assert.equal(h.archive().inspect(20).reason,'archive-unavailable-or-invalid');
 assert.equal(h.archive().append(20,30).reason,'archive-result-unknown');assert.equal(h.pointer(),old);
});
test('鎖競爭及非法範圍不寫入',t=>{
 const h=fixture(t),old=h.pointer();assert.ok(h.repository.tryLock());try{assert.equal(h.archive().append(0,10).reason,'lock-busy');}finally{h.repository.releaseLock();}
 assert.equal(h.archive().append(0,31).reason,'request-invalid');assert.equal(h.archive().append(10,10).reason,'request-invalid');assert.equal(h.pointer(),old);
});
