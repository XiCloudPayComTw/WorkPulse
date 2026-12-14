import test from 'node:test';
import assert from 'node:assert/strict';
import {createAuditArchive,createAuditSegment,openAuditSegments} from '../candidates/permissions/audit-archive.mjs';
import {syntheticHistory} from '../scripts/performance/permission-partition-scale.mjs';
const limit=5000,maxChars=40000;
const segment=(s,a,b)=>createAuditSegment(s,a,b,maxChars,limit);
const open=(parts,s,b)=>openAuditSegments(parts,s,b,maxChars,limit);
const bytes=a=>[a.manifest,...a.parts,...a.indexParts].reduce((n,t)=>n+Buffer.byteLength(t,'utf8'),0);
test('增量保存只含指定新增範圍，跨區段查詢保持原始版本',()=>{
 const s=syntheticHistory(5,'expanded',30),before=JSON.stringify(s);
 const parts=[segment(s,0,10),segment(s,10,20),segment(s,20,30)],reader=open(parts,s,30);
 assert.equal(reader.count,30);assert.equal(reader.segmentCount,3);
 assert.deepEqual(parts.flatMap(p=>p.parts.flatMap(t=>JSON.parse(t))),s.audit);
 for(const r of s.audit)assert.deepEqual(reader.lookup(r.companyId,r.requestId),{revision:r.revision});
 assert.equal(reader.lookup('dian',s.audit[0].requestId),null);
 assert.equal(JSON.stringify(s),before);
});
test('拒絕缺段、重疊、重排、尾段缺失、超出保存邊界',()=>{
 const s=syntheticHistory(5,'compact',30),a=segment(s,0,10),b=segment(s,10,20),c=segment(s,20,30);
 for(const parts of [[b,c],[a,c],[a,b],[a,a,b,c],[b,a,c],[a,segment(s,9,30)]])assert.throws(()=>open(parts,s,30),/archive-invalid/);
 assert.throws(()=>open([a,b,c],s,20),/archive-invalid/);
 assert.throws(()=>segment(s,10,10),/archive-invalid/);
 assert.equal(open([],s,0).count,0);
});
test('範圍內容或索引損毀、可信歷史不一致時拒絕，舊保存範圍仍可核對',()=>{
 const s=syntheticHistory(5,'expanded',30),a=segment(s,0,10),b=segment(s,10,20);
 for(const mutate of [p=>p.parts[0]+=' ',p=>p.indexParts.pop(),p=>p.manifest+=' ']){
  const bad=structuredClone(b);mutate(bad);assert.throws(()=>open([a,bad],s,20),/archive-invalid/);
 }
 const changed=structuredClone(s);changed.audit[11].at='2026-12-14T01:00:00.000Z';
 assert.throws(()=>open([a,b],changed,20),/archive-invalid/);
 const r=open([a,b],s,20);assert.equal(r.lookup(s.audit[20].companyId,s.audit[20].requestId),null);
});
test('500人5000筆合成資料增量保存比完整前綴累計更小，首末請求可核對',()=>{
 const s=syntheticHistory(500,'expanded',5000),bounds=[1000,2500,5000];
 const segments=bounds.map((b,i)=>segment(s,i?bounds[i-1]:0,b));
 const r=open(segments,s,5000);
 const full=bounds.reduce((n,b)=>n+bytes(createAuditArchive(s,b,maxChars,limit)),0);
 const incremental=segments.reduce((n,p)=>n+bytes(p),0);
 assert.ok(incremental<full);
 assert.equal(r.count,5000);
 for(const a of [s.audit[0],s.audit[999],s.audit[1000],s.audit[2499],s.audit[2500],s.audit.at(-1)])assert.deepEqual(r.lookup(a.companyId,a.requestId),{revision:a.revision});
 console.log('PERMISSION INCREMENTAL SCALE '+JSON.stringify({synthetic:true,count:500,revision:5000,fullPrefixBytes:full,incrementalBytes:incremental,savedBytes:full-incremental}));
});
