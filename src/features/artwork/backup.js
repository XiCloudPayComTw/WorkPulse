// 美工候選備份及唯讀復原預檢：保留原始事件、稽核與請求 ID，絕不直接覆寫資料。
// digest 由伺服器注入 SHA-256；雜湊驗證內容一致性，不等同簽章或身分授權。
import {replayArtworkEvents} from './service.js';
import {artworkCapacity,ARTWORK_TOTAL_CHARS} from './capacity.js';
const FORMAT='workpulse:jie:artwork:backup:v1';
const copy=v=>JSON.parse(JSON.stringify(v));
const timestamp=v=>typeof v==='string'&&v.length<=40&&Number.isFinite(Date.parse(v));
const scopeOk=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function digestChecked(digest,value){const result=digest(JSON.stringify(value));if(!scopeOk(result))throw Error('備份雜湊格式錯誤');return result;}
// 固定信封欄位順序；原始事件欄位順序保留，校驗與比對使用相同 JSON 編碼。
function payload({scope,createdAt,revision,events}){return {format:FORMAT,companyId:'jie',scope,createdAt,revision,events};}
export function createArtworkBackup(events,{scope,createdAt,digest}){
 if(!scopeOk(scope)||!timestamp(createdAt))throw Error('備份範圍或時間無效');
 const {revision}=replayArtworkEvents(events);
 const body=payload({scope,createdAt,revision,events:copy(events)});
 return {...body,sha256:digestChecked(digest,body)};
}
// 先限容量，再校驗摘要及完整業務重播；無法重播即拒絕，不回傳部分資料。
export function verifyArtworkBackup(backup,{scope,digest}){
 if(!backup||typeof backup!=='object'||Array.isArray(backup)||Object.keys(backup).sort().join(',')!=='companyId,createdAt,events,format,revision,scope,sha256'||
    backup.format!==FORMAT||backup.companyId!=='jie'||!scopeOk(scope)||backup.scope!==scope||!timestamp(backup.createdAt)||!scopeOk(backup.sha256))throw Error('備份格式或資料庫範圍不符');
 const capacity=artworkCapacity(backup.events);
 const body=payload(backup);
 if(digestChecked(digest,body)!==backup.sha256)throw Error('備份校驗失敗');
 const replay=replayArtworkEvents(backup.events);
 if(backup.revision!==replay.revision)throw Error('備份版本不符');
 return {revision:replay.revision,capacity};
}
// 只比對共同事件前綴，不允許把同版本但不同歷史視為可復原。
// 本函式沒有寫入介面；只提供孤立副本或目前資料的核對結果。
export function previewArtworkRecovery(backup,targetEvents,{scope,digest}){
 const verified=verifyArtworkBackup(backup,{scope,digest});
 const target=replayArtworkEvents(targetEvents);
 const common=Math.min(verified.revision,target.revision);
 let matched=0;
 while(matched<common&&JSON.stringify(backup.events[matched])===JSON.stringify(targetEvents[matched]))matched++;
 const status=matched!==common?'diverged':target.revision===verified.revision?'identical':target.revision<verified.revision?'backup-ahead':'target-ahead';
 return {readOnly:true,status,matched,backupRevision:verified.revision,targetRevision:target.revision,missing:status==='backup-ahead'?verified.revision-target.revision:0,firstMismatch:status==='diverged'?matched+1:null};
}
