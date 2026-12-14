// 歸檔前置驗證：只承認完整、已校驗的歷史前綴，不從正式流水刪除任何事件。
import {previewArtworkRecovery} from './backup.js';
import {artworkCapacity} from './capacity.js';
export function previewArtworkArchive(backup,events,opts){
 const comparison=previewArtworkRecovery(backup,events,opts),capacity=artworkCapacity(events);
 const covered=['identical','target-ahead'].includes(comparison.status);
 return {readOnly:true,sourcePruningAllowed:false,status:comparison.status,
  verifiedThrough:covered?backup.revision:0,remaining:covered?events.length-backup.revision:events.length,
  capacity,reason:covered?'歷史前綴已核對；尚無安全快照與歸檔讀取器，不得刪除原始流水':'備份非目前流水的完整前綴，禁止歸檔'};
}
