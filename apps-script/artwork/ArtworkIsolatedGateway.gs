/**
 * E1 獨立 GAS 連線驗收，絕不與正式 WorkPulse Code.gs 混用。
 * 僅資料持有者、專用測試工作簿；無員工入口、無備份或正式資料讀取。
 */
// 每次呼叫重驗主動及執行帳號，僅允許明確啟用的獨立專案。
function wpArtworkLabConfig_(){
 var p=PropertiesService.getScriptProperties();
 if(p.getProperty('WORKPULSE_SHEET_ID')||p.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||p.getProperty('WORKPULSE_ACCESS_MODE'))throw Error('禁止在原網站專案安裝隔離驗收');
 if(p.getProperty('WP_ARTWORK_LAB_ENABLED')!=='true')throw Error('隔離驗收尚未啟用');
 var owner=String(p.getProperty('WP_ARTWORK_LAB_OWNER')||'').trim().toLowerCase(),id=String(p.getProperty('WP_ARTWORK_LAB_SHEET_ID')||'').trim(),namespace=String(p.getProperty('WP_ARTWORK_LAB_NAMESPACE')||'');
 var active=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase(),effective=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(!/^[^@\s]+@[^@\s]+$/.test(owner)||active!==owner||effective!==owner||!id||!/^[a-f0-9]{32}$/.test(namespace))throw Error('隔離驗收未授權或設定不完整');
 var scope=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,'artwork-lab:v1:'+id+':'+namespace+':'+owner,Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
 return {owner:owner,id:id,namespace:namespace,scope:scope};
}
// 專用標記綁定命名空間。只允許單工作表，拒絕公式、非預期標記及額外欄位。
function wpArtworkLabSheet_(cfg){
 var book=SpreadsheetApp.openById(cfg.id),sheets=book.getSheets(),sheet=book.getSheetByName('ArtworkLabEvents');
 if(sheets.length!==1||!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==1||sheet.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:artwork:lab:v1:'+cfg.namespace)throw Error('非專用隔離測試工作簿');
 return sheet;
}
function wpArtworkLabReadRows_(sheet){
 var n=sheet.getLastRow()-1,events=[],chars=0;
 if(n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT)throw Error('流水容量超限');
 for(var i=0;i<=n;i+=100){
  var range=sheet.getRange(i+1,1,Math.min(100,n+1-i),1),values=range.getValues(),formulas=range.getFormulas();
  for(var j=0;j<values.length;j++){
   if(formulas[j][0])throw Error('隔離流水不得含公式');
   if(i+j===0)continue;
   var raw=values[j][0];
   if(typeof raw!=='string'||raw.charAt(0)!=='{'||raw.length>WorkPulseArtworkServer.ARTWORK_EVENT_BYTES)throw Error('流水格式損毀');
   chars+=raw.length;if(chars>WorkPulseArtworkServer.ARTWORK_TOTAL_CHARS)throw Error('流水總字元容量超限');
   events.push(JSON.parse(raw));
  }
 }
 return events;
}
// 每次交易綁定同一範圍、身分及工作簿；設定變動時不再回報已確認。
// 寫入與 flush 拋錯均交給前端視為未知，不能從錯誤文字推論未提交。
function wpArtworkLabService_(expected){
 var initial=wpArtworkLabConfig_(),sheet=null;
 if(expected!==initial.scope)throw Error('隔離資料範圍已變更');
 function authorize(){
  var now=wpArtworkLabConfig_();
  if(now.scope!==initial.scope)throw Error('隔離資料範圍已變更');
  return now.owner;
 }
 return WorkPulseArtworkServer.createArtworkService({
  authorize:authorize,
  withLock:function(fn){var lock=LockService.getScriptLock();lock.waitLock(20000);try{authorize();return fn();}finally{lock.releaseLock();}},
  readEvents:function(){sheet=wpArtworkLabSheet_(initial);return wpArtworkLabReadRows_(sheet);},
  appendEvent:function(event){
   if(authorize()!==event.actor||!sheet)throw Error('隔離身分已變更');
   if(PropertiesService.getScriptProperties().getProperty('WP_ARTWORK_LAB_WRITES_ENABLED')!=='true')throw Error('隔離寫入尚未啟用');
   wpArtworkLabSheet_(initial);
   sheet.appendRow([JSON.stringify(event)]);SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
// 唯一 HTML 入口；不使用 ALLOWALL iframe 或外部連結。
function doGet(){wpArtworkLabConfig_();return HtmlService.createHtmlOutputFromFile('Index').setTitle('WorkPulse 美工隔離連線驗收').addMetaTag('viewport','width=device-width, initial-scale=1');}
// 能力查詢只提供非憑證範圍及寫入開關，不回傳帳號或工作簿 ID。
function wpArtworkLabStatus(){
 var cfg=wpArtworkLabConfig_();return {companyId:'jie',mode:'isolated-lab',scope:cfg.scope,writesEnabled:PropertiesService.getScriptProperties().getProperty('WP_ARTWORK_LAB_WRITES_ENABLED')==='true'};
}
function wpArtworkLabRead(scope){
 var result=wpArtworkLabService_(scope).read({companyId:'jie'});
 if(wpArtworkLabConfig_().scope!==scope)throw Error('隔離資料範圍已變更');
 return Object.assign({scope:scope},result);
}
function wpArtworkLabExecute(scope,input){
 var result=wpArtworkLabService_(scope).execute({companyId:'jie'},input,{structured:true});
 if(wpArtworkLabConfig_().scope!==scope)throw Error('隔離資料範圍已變更');
 return Object.assign({kind:'committed',scope:scope},result);
}
