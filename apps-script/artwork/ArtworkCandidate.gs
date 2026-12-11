/**
 * 美工 GAS 儲存及公司授權轉接器（候選，未加入正式三檔）。
 * 僅私有函式，不註冊 RPC、不自動建表；員工通道額外顯式啟用。
 */
// 只信任 GAS 驗證的 active/effective 帳號，不信任共用存取碼、選取姓名或前端 actor。
function wpArtworkCandidateIdentity_(context){
 if(!context||context.companyId!=='jie'||!wpUnified_())return {allowed:false,actor:null};
 wpFieldMode_();
 var cfg=wpSharedExecution_(),props=PropertiesService.getScriptProperties();
 var active=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 var effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 var enabled=props.getProperty('WORKPULSE_ARTWORK_CANDIDATE_ENABLED')==='true';
 var employeeEnabled=props.getProperty('WORKPULSE_ARTWORK_EMPLOYEES_ENABLED')==='true';
 var members=[],employees=[];
 // 非持有者需明確綁定；名冊僅於員工通道已開啟且帳號屬公司網域時讀取。
 if(enabled&&employeeEnabled&&active!==cfg.adminEmail&&active.split('@').length===2&&active.split('@')[1]===cfg.domain){
  try{members=JSON.parse(String(props.getProperty('WORKPULSE_ARTWORK_MEMBER_BINDINGS')||'[]'));}catch(e){return {allowed:false,actor:null};}
  employees=wpRows_(wpSheet_(wsBook_(),'Employees'));
 }
 return WorkPulseArtworkServer.resolveArtworkAccess({companyId:context.companyId,unified:true,enabled:enabled,employeeEnabled:employeeEnabled,domain:cfg.domain,ownerEmail:cfg.adminEmail,activeEmail:active,effectiveEmail:effective,members:members,employees:employees});
}
function wpArtworkCandidateAuthorize_(context){
 var access=wpArtworkCandidateIdentity_(context);
 if(!access.allowed)throw Error('美工公司範圍或身分未授權（候選服務可能未啟用）');
 return access.actor;
}
// 候選入口只回傳自己的能力狀態，不讀美工工作簿；所有資料呼叫仍需獨立授權。
function wpArtworkCandidateStatus_(context){
 try{return WorkPulseArtworkServer.artworkEntryCapability(wpArtworkCandidateIdentity_(context));}
 catch(e){return WorkPulseArtworkServer.artworkEntryCapability(null);}
}
function wpArtworkCandidateSheet_(context){
 wpArtworkCandidateAuthorize_(context);
 var cfg=wpSharedExecution_(),props=PropertiesService.getScriptProperties();
 if(props.getProperty('WORKPULSE_ARTWORK_CANDIDATE_ENABLED')!=='true')throw Error('美工候選服務未啟用');
 var id=String(props.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||'').trim();
 if(!id||id===cfg.sheetId)throw Error('須指定獨立美工測試工作簿');
 var control=wsBook_();
 // 拒絕使用既有控制表或任何登記的月檔，避免覆蓋原網站資料。
 if(wpRows_(wpSheet_(control,'MonthIndex')).some(function(r){return String(r.spreadsheetId)===id;}))throw Error('不可使用工作日誌月檔');
 var book=SpreadsheetApp.openById(id),sheet=book.getSheetByName('ArtworkEvents');
 if(!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==1||
    sheet.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:artwork:events:v1')throw Error('美工測試流水表未準備或格式錯誤');
 return {sheet:sheet,control:control};
}
function wpArtworkCandidateService_(context){
 // 每次進入交易重新驗證公司與帳號；鎖內重新讀取，避免並行超發。
 return WorkPulseArtworkServer.createArtworkService({
  authorize:function(c){return wpArtworkCandidateAuthorize_(c);},
  withLock:function(fn){
   var lock=LockService.getScriptLock();lock.waitLock(20000);
   try{return fn();}finally{lock.releaseLock();}
  },
  readEvents:function(){
   var sheet=wpArtworkCandidateSheet_(context).sheet,n=sheet.getLastRow()-1;
   if(n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT)throw Error('流水超過候選容量');
   return wpArtworkCandidateReadRows_(sheet,n);
  },
  appendEvent:function(event){
   var resource=wpArtworkCandidateSheet_(context);
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   // 單列單格 JSON：以左大括號開頭，非公式；資料、請求ID、版本及稽核一起追加。
   // 在實際追加前再次核對同一身分；已撤銷或變更則停止。
   if(wpArtworkCandidateAuthorize_(context)!==event.actor)throw Error('美工身分已變更');
   resource.sheet.appendRow([JSON.stringify(event)]);
   SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
// 僅供未來受控閘道使用；本批不暴露給 google.script.run。
function wpArtworkCandidateRead_(context){return wpArtworkCandidateService_(context).read(context);}
function wpArtworkCandidateExecute_(context,input){return wpArtworkCandidateService_(context).execute(context,input);}

// 候選結構化成功回應；拋錯一律留給同步控制器視為未知，不猜測是否已提交。
function wpArtworkCandidateCommit_(context,input){return Object.assign({kind:'committed'},wpArtworkCandidateExecute_(context,input));}

// 逐批讀取原始 JSON 並限制總字元量；不將超量內容讀成單一龐大陣列。
function wpArtworkCandidateReadRows_(sheet,n){
 if(!Number.isSafeInteger(n)||n<0||n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT)throw Error('流水容量超限');
 var events=[],chars=0;
 for(var offset=0;offset<n;offset+=100){
  var rows=sheet.getRange(offset+2,1,Math.min(100,n-offset),1).getValues();
  rows.forEach(function(row){
   var raw=row[0];
   if(typeof raw!=='string'||raw.length>WorkPulseArtworkServer.ARTWORK_EVENT_BYTES||raw.charAt(0)!=='{')throw Error('流水格式損毀');
   chars+=raw.length;
   if(chars>WorkPulseArtworkServer.ARTWORK_TOTAL_CHARS)throw Error('流水總字元容量超限');
   events.push(JSON.parse(raw));
  });
 }
 return events;
}
// 備份及復原預檢是資料持有者的私有能力，不因擁有美工業務權限而開放。
function wpArtworkCandidateDigest_(text){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,text,Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
}
function wpArtworkCandidateMaintenance_(context,fn){
 wpPrimaryOwnerAssert_();wpArtworkCandidateAuthorize_(context);
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  wpPrimaryOwnerAssert_();var resource=wpArtworkCandidateSheet_(context);
  // 範圍綁定原始資料庫；不回傳原工作簿 ID，不接受前端自訂範圍。
  var scope=wpArtworkCandidateDigest_('workpulse:jie:artwork:'+String(PropertiesService.getScriptProperties().getProperty('WORKPULSE_ARTWORK_SHEET_ID')).trim());
  var events=wpArtworkCandidateReadRows_(resource.sheet,resource.sheet.getLastRow()-1);
  return fn(events,scope);
 }finally{lock.releaseLock();}
}
function wpArtworkCandidateCapacity_(context){
 return wpArtworkCandidateMaintenance_(context,function(events){WorkPulseArtworkServer.replayArtworkEvents(events);return WorkPulseArtworkServer.artworkCapacity(events);});
}
function wpArtworkCandidateBackup_(context){
 return wpArtworkCandidateMaintenance_(context,function(events,scope){return WorkPulseArtworkServer.createArtworkBackup(events,{scope:scope,createdAt:new Date().toISOString(),digest:wpArtworkCandidateDigest_});});
}
function wpArtworkCandidateRecoveryPreview_(context,backup){
 return wpArtworkCandidateMaintenance_(context,function(events,scope){return WorkPulseArtworkServer.previewArtworkRecovery(backup,events,{scope:scope,digest:wpArtworkCandidateDigest_});});
}
