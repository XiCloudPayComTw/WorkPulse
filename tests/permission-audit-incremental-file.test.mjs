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

test('容量預檢唯讀，預估UTF8大小符合成功追加的已引用檔案',t=>{
 const h=fixture(t),old=h.pointer(),before=readdirSync(h.root);
 const p=h.archive().preflight(0,10);
 assert.ok(p.ok);assert.equal(p.segmentCount,0);assert.equal(p.remainingSegmentsAfterAppend,127);
 assert.equal(p.currentPointerBytes,Buffer.byteLength(old));assert.equal(p.referencedSegmentBytes,0);
 assert.equal(p.temporaryAdditionalBytes,p.newSegmentBytes+p.nextPointerBytes);
 assert.equal(h.pointer(),old);assert.deepEqual(readdirSync(h.root),before);
 assert.ok(h.archive().append(0,10).ok);
 const pointer=h.pointer(),folder=join(h.root,JSON.parse(pointer).segments[0].name);
 const bytes=readdirSync(folder).reduce((n,name)=>n+readFileSync(join(folder,name)).length,0);
 assert.equal(p.newSegmentBytes,bytes);assert.equal(p.nextPointerBytes,Buffer.byteLength(pointer));
 assert.equal(p.projectedReferencedBytes,bytes+Buffer.byteLength(pointer));
 assert.deepEqual(h.archive().preflight(0,10),{ok:true,throughRevision:10,reused:true});
 assert.equal(h.archive().preflight(10,20).referencedSegmentBytes,bytes);
});
test('容量不足、錯誤邊界與過期預檢均不新增區段',t=>{
 const h=fixture(t),old=h.pointer(),before=readdirSync(h.root);
 const limited=h.archive({maxChars:256});
 assert.equal(limited.preflight(0,10).reason,'archive-capacity');
 assert.equal(limited.append(0,10).reason,'archive-capacity');
 assert.equal(h.pointer(),old);assert.deepEqual(readdirSync(h.root),before);
 assert.equal(h.archive().preflight(0,31).reason,'request-invalid');
 assert.ok(h.archive().preflight(0,20).ok);assert.ok(h.archive().append(0,10).ok);
 const count=readdirSync(h.root).length;
 assert.equal(h.archive().append(0,20).reason,'archive-boundary-conflict');
 assert.equal(h.archive().preflight(0,20).reason,'archive-boundary-conflict');
 assert.equal(readdirSync(h.root).length,count);
});
test('預檢統計未引用段、不讀其內容且鎖競爭及已發布損毀時拒絕',t=>{
 const h=fixture(t);assert.ok(h.archive().append(0,10).ok);
 assert.equal(h.archive({beforePublish:()=>{throw Error('interrupt');}}).append(10,20).reason,'archive-result-unknown');
 const old=h.pointer(),before=readdirSync(h.root),p=h.archive().preflight(10,20);
 assert.ok(p.ok);assert.equal(p.unreferencedCount,1);assert.equal(h.pointer(),old);assert.deepEqual(readdirSync(h.root),before);
 assert.ok(h.repository.tryLock());try{assert.equal(h.archive().preflight(10,20).reason,'lock-busy');}finally{h.repository.releaseLock();}
 const first=JSON.parse(old).segments[0].name;
 writeFileSync(join(h.root,first,'audit-000.json'),'broken');
 assert.equal(h.archive().preflight(10,20).reason,'archive-unavailable-or-invalid');assert.equal(h.pointer(),old);
});
