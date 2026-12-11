/**
 * 私人每日備份排程候選。僅隔離部署的資料持有者手動安裝，不自動安裝或刪除觸發器。
 * 若時間觸發器無法提供雙重個人身分，直接拒絕，不降級到只信任 effective user。
 */
function wpArtworkScheduleAssert_(context){
 var cfg=wpPrimaryOwnerAssert_();wpArtworkCandidateAuthorize_(context);
 var props=PropertiesService.getScriptProperties();
 if(props.getProperty('WORKPULSE_ARTWORK_DAILY_BACKUP_ENABLED')!=='true')throw Error('每日備份尚未啟用');
 return {cfg:cfg,props:props};
}
// 安裝前驗證來源與私人資料夾；只認本候選 handler，不碰原網站既有排程。
function wpArtworkCandidateInstallDaily_(context){
 wpArtworkScheduleAssert_(context);
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  var a=wpArtworkScheduleAssert_(context);
  wpArtworkCandidateSheet_(context);wpArtworkPrivateFolder_(a.cfg,a.props);
  if(a.props.getProperty('WORKPULSE_ARTWORK_DAILY_TRIGGER_ID')||ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction()==='wpArtworkCandidateDailyBackup_';}))
   throw Error('已有美工每日備份觸發器或待核對設定');
  // 02:00 為台北時區候選時段，實際執行時間由 GAS 調度。
  var trigger=ScriptApp.newTrigger('wpArtworkCandidateDailyBackup_').timeBased().everyDays(1).atHour(2).inTimezone('Asia/Taipei').create();
  a.props.setProperty('WORKPULSE_ARTWORK_DAILY_TRIGGER_ID',trigger.getUniqueId());
  return {installed:true,timezone:'Asia/Taipei',hour:2};
 }finally{lock.releaseLock();}
}
// 只接受已核定 trigger UID；開關及身分在鎖內重驗。每日固定名稱可核對遺失回應。
function wpArtworkCandidateDailyBackup_(event){
 var context={companyId:'jie'},a=wpArtworkScheduleAssert_(context);
 function checkTrigger(props){
  var uid=props.getProperty('WORKPULSE_ARTWORK_DAILY_TRIGGER_ID');
  if(!uid||!event||String(event.triggerUid)!==uid)throw Error('未核定的每日備份觸發器');
 }
 checkTrigger(a.props);
 return wpArtworkCandidateMaintenance_(context,function(events,scope){
  var current=wpArtworkScheduleAssert_(context);checkTrigger(current.props);
  var folder=wpArtworkPrivateFolder_(current.cfg,current.props),now=new Date();
  var day=Utilities.formatDate(now,'Asia/Taipei','yyyy-MM-dd');
  var name='workpulse-artwork-daily-'+scope+'-'+day+'.json';
  var matches=folder.getFilesByName(name);
  if(matches.hasNext()){
   var file=matches.next();
   if(matches.hasNext())throw Error('每日備份檔案重複，須人工核對');
   var saved=wpArtworkReadSavedBackup_(file,folder,current.cfg.adminEmail,scope);
   var report=WorkPulseArtworkServer.previewArtworkArchive(saved,events,{scope:scope,digest:wpArtworkCandidateDigest_});
   if(!['identical','target-ahead'].includes(report.status))throw Error('每日備份歷史不一致');
   // 當日已有可驗證的前綴備份，不覆寫；下一日才捕捉更新。
   return {verified:true,reused:true,revision:saved.revision,day:day};
  }
  var backup=WorkPulseArtworkServer.createArtworkBackup(events,{scope:scope,createdAt:now.toISOString(),digest:wpArtworkCandidateDigest_});
  var created=folder.createFile(Utilities.newBlob(JSON.stringify(backup),'application/json',name));
  var verified=wpArtworkReadSavedBackup_(created,folder,current.cfg.adminEmail,scope);
  if(verified.sha256!==backup.sha256)throw Error('每日備份讀回不一致');
  return {verified:true,reused:false,revision:backup.revision,day:day};
 });
}
// 歸檔僅從核定私人備份讀回，輸出已核對前綴的範圍；沒有寫回或刪除能力。
function wpArtworkCandidateArchivePreview_(context,backupFileId){
 return wpArtworkCandidateMaintenance_(context,function(events,scope){
  var cfg=wpPrimaryOwnerAssert_(),props=PropertiesService.getScriptProperties(),folder=wpArtworkPrivateFolder_(cfg,props);
  if(typeof backupFileId!=='string'||!(/^[A-Za-z0-9_-]{1,200}$/).test(backupFileId))throw Error('備份檔案識別碼無效');
  var backup=wpArtworkReadSavedBackup_(DriveApp.getFileById(backupFileId),folder,cfg.adminEmail,scope);
  return WorkPulseArtworkServer.previewArtworkArchive(backup,events,{scope:scope,digest:wpArtworkCandidateDigest_});
 });
}
