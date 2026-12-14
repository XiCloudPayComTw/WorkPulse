// 歸檔前綴與每日備份候選測試：真實 SHA-256、記憶體替身，不使用真實 Drive 或觸發器。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as server from '../src/features/artwork/server-entry.js';
import {capacityFixture} from '../scripts/performance/artwork-capacity-fixture.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const opts={scope:'a'.repeat(64),createdAt:'2026-12-11T00:00:00Z',digest};
const source=readFileSync(new URL('../apps-script/artwork/ArtworkScheduleCandidate.gs',import.meta.url),'utf8');
// 已保存前綴可核對，但任何情境均不可截斷或刪除來源。
test('歸檔前綴與容量守衛',()=>{
 const events=capacityFixture(800),backup=server.createArtworkBackup(events.slice(0,250),opts);
 const r=server.previewArtworkArchive(backup,events,opts);
 assert.equal(r.status,'target-ahead');assert.equal(r.verifiedThrough,250);assert.equal(r.remaining,550);assert.equal(r.capacity.warning,true);assert.equal(r.sourcePruningAllowed,false);
 assert.equal(server.previewArtworkArchive(backup,events.slice(0,200),opts).verifiedThrough,0);
 const changed=capacityFixture(800);changed[0].input.command.name='其他店';
 assert.equal(server.previewArtworkArchive(backup,changed,opts).status,'diverged');
 assert.equal(events.length,800);
});
function harness(){
 let events=capacityFixture(4),owner=true,locked=false,created=0,lose=false;
 const props={WORKPULSE_ARTWORK_DAILY_BACKUP_ENABLED:'true'},files=[],triggers=[];
 const p={getProperty:k=>props[k],setProperty:(k,v)=>{props[k]=v;}};
 const iterator=a=>{let i=0;return {hasNext:()=>i<a.length,next:()=>a[i++]};};
 const cfg={adminEmail:'owner@example.test'};
 const folder={getFilesByName:n=>iterator(files.filter(f=>f.name===n)),createFile(blob){assert.equal(locked,true);const f={name:blob.name,text:blob.text};files.push(f);created++;if(lose)throw Error('回應遺失');return f;}};
 const withLock=fn=>{assert.equal(locked,false);locked=true;try{return fn();}finally{locked=false;}};
 const scope=vm.createContext({WorkPulseArtworkServer:server,wpPrimaryOwnerAssert_:()=>{if(!owner)throw Error('持有者限定');return cfg;},wpArtworkCandidateAuthorize_:()=>{},PropertiesService:{getScriptProperties:()=>p},
 LockService:{getScriptLock:()=>({waitLock:()=>{assert.equal(locked,false);locked=true;},releaseLock:()=>{locked=false;}})},wpArtworkCandidateSheet_:()=>{},wpArtworkPrivateFolder_:()=>folder,
 wpArtworkCandidateMaintenance_:(_,fn)=>withLock(()=>fn(events,opts.scope)),wpArtworkCandidateDigest_:digest,
 wpArtworkReadSavedBackup_:f=>{const b=JSON.parse(f.text);server.verifyArtworkBackup(b,opts);return b;},
 Utilities:{formatDate:()=> '2026-12-11',newBlob:(text,mime,name)=>({text,name})},
 ScriptApp:{getProjectTriggers:()=>triggers,newTrigger:name=>{const builder={timeBased:()=>builder,everyDays:n=>{assert.equal(n,1);return builder;},atHour:n=>{assert.equal(n,2);return builder;},inTimezone:z=>{assert.equal(z,'Asia/Taipei');return builder;},create:()=>{const t={getHandlerFunction:()=>name,getUniqueId:()=> 'uid-1'};triggers.push(t);return t;}};return builder;}}
 });
 vm.runInContext(source,scope);const context={companyId:'jie'};
 return {props,files,triggers,install:()=>scope.wpArtworkCandidateInstallDaily_(context),run:(uid='uid-1')=>scope.wpArtworkCandidateDailyBackup_({triggerUid:uid}),owner:v=>{owner=v;},lose:v=>{lose=v;},extend:()=>{events=capacityFixture(6);},count:()=>created};
}
// 僅持有者顯式安裝一個排程，拒絕假 UID 與關閉旗標。
test('每日備份排程需核定安裝及事件識別碼',()=>{
 const h=harness();assert.throws(()=>h.run(),/未核定/);h.owner(false);assert.throws(h.install,/持有者/);h.owner(true);
 assert.equal(h.install().installed,true);assert.equal(h.triggers.length,1);assert.throws(h.install,/已有/);assert.throws(()=>h.run('fake'),/未核定/);
 h.props.WORKPULSE_ARTWORK_DAILY_BACKUP_ENABLED='false';assert.throws(()=>h.run(),/尚未啟用/);assert.equal(h.count(),0);
});
// 回應遺失後核對固定日期檔案，不另建同日備份；歷史更新仍保留原備份。
test('每日備份回應遺失及同日重送',()=>{
 const h=harness();h.install();h.lose(true);assert.throws(()=>h.run(),/回應遺失/);h.lose(false);
 const r=h.run();assert.equal(r.reused,true);assert.equal(r.revision,4);h.extend();assert.equal(h.run().revision,4);assert.equal(h.count(),1);
 h.files.push({...h.files[0]});assert.throws(()=>h.run(),/重複/);
});
// 遇到檔案損毀或來源歷史分歧，不覆寫或刪除備份。
test('每日備份損毀與歷史分歧停止',()=>{
 const h=harness();h.install();assert.equal(h.run().reused,false);
 const file=h.files[0],valid=file.text;file.text='{}';assert.throws(()=>h.run(),/格式/);
 const events=capacityFixture(4);events[0].input.command.name='不同店';file.text=JSON.stringify(server.createArtworkBackup(events,opts));
 assert.throws(()=>h.run(),/歷史不一致/);assert.equal(h.count(),1);assert.notEqual(file.text,valid);
});
