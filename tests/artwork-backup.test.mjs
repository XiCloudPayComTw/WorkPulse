// 備份、容量與復原預檢：虛構流水，不讀取真實公司資料。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createArtworkBackup,verifyArtworkBackup,previewArtworkRecovery} from '../src/features/artwork/backup.js';
import {artworkCapacity,ARTWORK_EVENT_LIMIT,ARTWORK_TOTAL_CHARS} from '../src/features/artwork/capacity.js';
import {createArtworkService,replayArtworkEvents} from '../src/features/artwork/service.js';
const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
const scope='a'.repeat(64),createdAt='2026-12-11T00:00:00.000Z',opts={scope,createdAt,digest};
const event=(i,name='測試店'+i)=>({revision:i,actor:'owner@example.test',occurredAt:createdAt,input:{companyId:'jie',requestId:'backup-request-'+i,expectedRevision:i-1,command:{type:'store.add',id:'s'+i,name}}});
const events=n=>Array.from({length:n},(_,i)=>event(i+1));
// 保存原始事件及版本，校驗後完整重播；備份不與來源物件共用記憶體。
test('備份完整重播與校驗',()=>{
 const source=events(3),backup=createArtworkBackup(source,opts);
 assert.equal(verifyArtworkBackup(backup,opts).revision,3);
 source[0].input.command.name='已更改';
 assert.equal(backup.events[0].input.command.name,'測試店1');
 const edited=JSON.parse(JSON.stringify(backup));edited.events[0].input.command.name='改寫';
 assert.throws(()=>verifyArtworkBackup(edited,opts),/校驗/);
 assert.throws(()=>verifyArtworkBackup(backup,{...opts,scope:'b'.repeat(64)}),/範圍/);
 const invalid={...backup,revision:4};const {sha256,...body}=invalid;invalid.sha256=digest(JSON.stringify(body));
 assert.throws(()=>verifyArtworkBackup(invalid,opts),/版本/);
});
// 分歧、缺漏、超前、相同均明確標示；不把舊備份當作可覆寫新資料。
test('復原預檢辨識完整前綴與歷史分歧',()=>{
 const backup=createArtworkBackup(events(3),opts);
 for(const [target,status,missing] of [[[],'backup-ahead',3],[events(2),'backup-ahead',1],[events(3),'identical',0],[events(4),'target-ahead',0],[[event(1,'不同店')],'diverged',0]]){
  const before=JSON.stringify(target),r=previewArtworkRecovery(backup,target,opts);
  assert.equal(r.readOnly,true);assert.equal(r.status,status);assert.equal(r.missing,missing);assert.equal(JSON.stringify(target),before);
 }
 assert.equal(previewArtworkRecovery(backup,[event(1,'不同店')],opts).firstMismatch,1);
});
// 上限時仍可讀取及重送舊請求，不允許新事件；總字元另行限制。
test('容量預警與滿額重送不重複追加',()=>{
 const source=events(ARTWORK_EVENT_LIMIT);assert.equal(artworkCapacity(source).full,true);
 assert.equal(artworkCapacity(source.slice(0,799)).warning,false);assert.equal(artworkCapacity(source.slice(0,800)).warning,true);
 const svc=createArtworkService({authorize:()=> 'owner@example.test',withLock:fn=>fn(),readEvents:()=>source,appendEvent:e=>source.push(e),now:()=>createdAt});
 assert.equal(svc.read({}).revision,ARTWORK_EVENT_LIMIT);
 assert.equal(svc.execute({},source[0].input).deduplicated,true);
 assert.throws(()=>svc.execute({},event(ARTWORK_EVENT_LIMIT+1).input),/容量/);
 assert.equal(source.length,ARTWORK_EVENT_LIMIT);
 const large=Array.from({length:100},()=>({data:'x'.repeat(21000)}));
 assert.ok(JSON.stringify(large).length>ARTWORK_TOTAL_CHARS);
 assert.throws(()=>artworkCapacity(large),/總字元/);
});
// 真正业务重播驗證不可用自行重算摘要跳過非法事件。
test('重新計算摘要仍不可跳過事件守恆驗證',()=>{
 const backup=createArtworkBackup(events(2),opts);
 backup.events[1].input.expectedRevision=0;
 const {sha256,...body}=backup;backup.sha256=digest(JSON.stringify(body));
 assert.throws(()=>verifyArtworkBackup(backup,opts),/版本/);
});
