/**
 * 美工備份保存及隔離復原候選：僅資料持有者手動執行，未開放公開 RPC。
 * 不建立觸發器、不刪除資料、不變更正式工作簿設定、不自動切換復原副本。
 */
// 檢查 Drive 物件可見的所有權及分享設定；共享雲端硬碟或無法確認者拒絕。
// 真實 Workspace 繼承權限、組織政策及 API 行為仍需隔離實機驗收。
function wpArtworkPrivateResource_(resource,owner){
 var holder=resource.getOwner();
 if(resource.isTrashed()||!holder||String(holder.getEmail()).trim().toLowerCase()!==owner||
    resource.getSharingAccess()!==DriveApp.Access.PRIVATE||
    resource.getEditors().concat(resource.getViewers()).some(function(u){return String(u.getEmail()).trim().toLowerCase()!==owner;}))
  throw Error('美工備份資源須為資料持有者私人資源');
 return resource;
}
function wpArtworkPrivateFolder_(cfg,props){
 var id=String(props.getProperty('WORKPULSE_ARTWORK_BACKUP_FOLDER_ID')||'').trim();
 if(!id)throw Error('尚未指定美工私人備份資料夾');
 return wpArtworkPrivateResource_(DriveApp.getFolderById(id),cfg.adminEmail);
}
// 檔案必須直接位於核定資料夾，不能藉由任意檔案 ID 讀取其他工作簿。
function wpArtworkPrivateChild_(file,folder,owner){
 wpArtworkPrivateResource_(file,owner);
 var parents=file.getParents(),count=0,matched=false;
 while(parents.hasNext()){count++;if(parents.next().getId()===folder.getId())matched=true;}
 if(count!==1||!matched)throw Error('檔案不在核定美工私人資料夾');
 return file;
}
// 儲存完整事件備份，讀回並核對摘要與版本才回報成功；不分享檔案或寫入來源。
function wpArtworkCandidateSaveBackup_(context){
 return wpArtworkCandidateMaintenance_(context,function(events,scope){
  var cfg=wpPrimaryOwnerAssert_(),props=PropertiesService.getScriptProperties();
  var folder=wpArtworkPrivateFolder_(cfg,props);
  var backup=WorkPulseArtworkServer.createArtworkBackup(events,{scope:scope,createdAt:new Date().toISOString(),digest:wpArtworkCandidateDigest_});
  var name='workpulse-artwork-r'+backup.revision+'-'+backup.sha256.slice(0,16)+'.json';
  var file=folder.createFile(Utilities.newBlob(JSON.stringify(backup),'application/json',name));
  var checked=wpArtworkReadSavedBackup_(file,folder,cfg.adminEmail,scope);
  if(checked.sha256!==backup.sha256)throw Error('備份讀回校驗不一致');
  return {fileId:file.getId(),revision:backup.revision,sha256:backup.sha256,verified:true};
 });
}
// 先限制檔案位元組，再解析 JSON 與核對完整流水；不信任檔名或前端提供的摘要。
function wpArtworkReadSavedBackup_(file,folder,owner,scope){
 wpArtworkPrivateChild_(file,folder,owner);
 if(file.getMimeType()!=='application/json'||file.getSize()<1||file.getSize()>8100000)throw Error('備份檔案格式或容量不符');
 var backup=JSON.parse(file.getBlob().getDataAsString('UTF-8'));
 WorkPulseArtworkServer.verifyArtworkBackup(backup,{scope:scope,digest:wpArtworkCandidateDigest_});
 return backup;
}
// 復原來源只取伺服器既有設定；即使來源流水損壞，也不開啟或修改來源美工工作簿。
// 復原目的地由持有者預先設定，且必須不同於控制表、月檔及來源。
function wpArtworkRecoveryConfig_(context){
 var cfg=wpPrimaryOwnerAssert_();wpArtworkCandidateAuthorize_(context);
 var props=PropertiesService.getScriptProperties();
 if(props.getProperty('WORKPULSE_ARTWORK_RECOVERY_ENABLED')!=='true')throw Error('隔離復原尚未啟用');
 var sourceId=String(props.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||'').trim();
 var targetId=String(props.getProperty('WORKPULSE_ARTWORK_RECOVERY_SHEET_ID')||'').trim();
 if(!sourceId||!targetId||sourceId===targetId||sourceId===cfg.sheetId||targetId===cfg.sheetId)throw Error('須使用獨立復原工作簿');
 var monthIds=wpRows_(wpSheet_(wsBook_(),'MonthIndex')).map(function(r){return String(r.spreadsheetId);});
 if(monthIds.indexOf(sourceId)>=0||monthIds.indexOf(targetId)>=0)throw Error('不可使用工作日誌月檔');
 return {cfg:cfg,props:props,targetId:targetId,scope:wpArtworkCandidateDigest_('workpulse:jie:artwork:'+sourceId)};
}
// 僅寫入已預備、空白、私人且帶專用標記的復原工作簿。
// 單次批次寫入後完整讀回；若寫入失敗或回應遺失，不清空、不覆寫、不自動重送。
function wpArtworkCandidateRestoreCopy_(context,backupFileId){
 wpPrimaryOwnerAssert_();wpArtworkCandidateAuthorize_(context);
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var config=wpArtworkRecoveryConfig_(context),folder=wpArtworkPrivateFolder_(config.cfg,config.props);
  if(typeof backupFileId!=='string'||!(/^[A-Za-z0-9_-]{1,200}$/).test(backupFileId))throw Error('備份檔案識別碼無效');
  var backup=wpArtworkReadSavedBackup_(DriveApp.getFileById(backupFileId),folder,config.cfg.adminEmail,config.scope);
  if(!backup.events.length)throw Error('空備份不需建立復原副本');
  wpArtworkPrivateChild_(DriveApp.getFileById(config.targetId),folder,config.cfg.adminEmail);
  var book=SpreadsheetApp.openById(config.targetId),sheets=book.getSheets(),sheet=book.getSheetByName('ArtworkRecoveryEvents');
  var marker='workpulse:jie:artwork:recovery:v1:'+config.scope;
  if(sheets.length!==1||!sheet||sheet.getLastRow()!==1||sheet.getLastColumn()!==1||
     sheet.getRange(1,1,1,1).getValues()[0][0]!==marker||sheet.getMaxRows()<backup.events.length+1)
   throw Error('復原工作簿須為空白專用副本，禁止覆寫或追加');
  // 寫入前重驗資料持有者及設定，避免等待期間切換目的地。
  var current=wpArtworkRecoveryConfig_(context);
  if(current.targetId!==config.targetId||current.scope!==config.scope||String(current.props.getProperty('WORKPULSE_ARTWORK_BACKUP_FOLDER_ID')).trim()!==folder.getId())throw Error('復原設定已變更');
  wpArtworkPrivateFolder_(current.cfg,current.props);
  wpArtworkPrivateChild_(DriveApp.getFileById(config.targetId),folder,current.cfg.adminEmail);
  sheet.getRange(2,1,backup.events.length,1).setValues(backup.events.map(function(e){return [JSON.stringify(e)];}));
  SpreadsheetApp.flush();
  if(sheet.getLastRow()!==backup.events.length+1||sheet.getLastColumn()!==1)throw Error('復原副本列數不符');
  var recovered=wpArtworkCandidateReadRows_(sheet,sheet.getLastRow()-1);
  var report=WorkPulseArtworkServer.previewArtworkRecovery(backup,recovered,{scope:config.scope,digest:wpArtworkCandidateDigest_});
  if(report.status!=='identical')throw Error('復原副本讀回不一致');
  return {verified:true,isolated:true,revision:report.targetRevision,sha256:backup.sha256};
 }finally{lock.releaseLock();}
}
