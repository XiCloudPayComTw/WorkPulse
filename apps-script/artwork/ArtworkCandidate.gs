/**
 * 美工 GAS 儲存轉接器（候選，未加入正式三檔）。
 * 僅提供尾端底線私有函式；不註冊 RPC、不自動建立工作簿或工作表。
 * 初期僅資料持有者可在隔離測試環境呼叫，正式員工公司範圍尚待驗證。
 */
function wpArtworkCandidateAuthorize_(context){
 if(!context||context.companyId!=='jie'||!wpUnified_())throw Error('美工公司範圍未授權');
 var cfg=wpPrimaryOwnerAssert_();
 // 使用正式伺服器驗證的帳號，不相信表單傳入的登記人。
 return cfg.adminEmail;
}
function wpArtworkCandidateSheet_(){
 var cfg=wpPrimaryOwnerAssert_(),props=PropertiesService.getScriptProperties();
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
   var sheet=wpArtworkCandidateSheet_().sheet,n=sheet.getLastRow()-1;
   if(n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT)throw Error('流水超過候選容量');
   if(!n)return [];
   return sheet.getRange(2,1,n,1).getValues().map(function(row){
    if(typeof row[0]!=='string'||row[0].length>WorkPulseArtworkServer.ARTWORK_EVENT_BYTES||row[0].charAt(0)!=='{')throw Error('流水格式損毀');
    return JSON.parse(row[0]);
   });
  },
  appendEvent:function(event){
   var resource=wpArtworkCandidateSheet_();
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   // 單列單格 JSON：以左大括號開頭，非公式；資料、請求ID、版本及稽核一起追加。
   resource.sheet.appendRow([JSON.stringify(event)]);
   SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
// 僅供未來受控閘道使用；本批不暴露給 google.script.run。
function wpArtworkCandidateRead_(context){return wpArtworkCandidateService_(context).read(context);}
function wpArtworkCandidateExecute_(context,input){return wpArtworkCandidateService_(context).execute(context,input);}
