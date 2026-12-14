/**
 * E3-C 獨立員工整合驗收專案：沿用真候選身分、讀寫閘道與交易核心。
 * 此控制表轉接器只供隔離測試，不取代原網站 unified 或共用碼驗證。
 */
// 不接受原網站設定；兩個測試工作簿及資料世代必須明確分離。
function wpArtworkIntegrationLabConfig_(){
 var p=PropertiesService.getScriptProperties();
 if(p.getProperty('WORKPULSE_SHEET_ID')||p.getProperty('WORKPULSE_ACCESS_MODE')||p.getProperty('WORKPULSE_ADMIN_EMAIL'))throw Error('禁止使用原網站專案');
 if(p.getProperty('WP_ARTWORK_INTEGRATION_LAB_ENABLED')!=='true')throw Error('員工隔離驗收尚未啟用');
 var adminEmail=String(p.getProperty('WP_ARTWORK_LAB_OWNER')||'').trim().toLowerCase(),
 domain=String(p.getProperty('WP_ARTWORK_LAB_DOMAIN')||'').trim().toLowerCase(),
 sheetId=String(p.getProperty('WP_ARTWORK_LAB_CONTROL_ID')||'').trim(),
 artworkId=String(p.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||'').trim(),
 namespace=String(p.getProperty('WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE')||'');
 if(!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)||!adminEmail.endsWith('@'+domain)||!sheetId||!artworkId||sheetId===artworkId||!/^[a-f0-9]{32}$/.test(namespace))throw Error('隔離設定不完整');
 if(String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase()!==adminEmail)throw Error('隔離執行身分不符');
 var authMode=String(p.getProperty('WP_ARTWORK_LAB_AUTH_MODE')||'legacy');
 if(authMode!=='legacy'&&authMode!=='roles')throw Error('隔離授權模式不符');
 return {adminEmail:adminEmail,domain:domain,sheetId:sheetId,artworkId:artworkId,namespace:namespace,authMode:authMode};
}
// 最小控制表轉接器，供真實候選政策讀取測試名冊；不建立或修改工作表。
function wpUnified_(){return true;}
function wpFieldMode_(){wpArtworkIntegrationLabConfig_();return 'domain';}
function wpSharedExecution_(){return wpArtworkIntegrationLabConfig_();}
function wpPrimaryOwnerAssert_(){
 var c=wpArtworkIntegrationLabConfig_();
 if(String(Session.getActiveUser().getEmail()||'').trim().toLowerCase()!==c.adminEmail)throw Error('僅資料持有者');
 return c;
}
// 驗證專用標記、公式及工作表組成，拒絕一般公司工作簿。
function wpArtworkLabGuard_(book,marker,names){
 var actual=book.getSheets().map(function(s){return s.getName();}).sort();
 if(JSON.stringify(actual)!==JSON.stringify(names.slice().sort()))throw Error('非專用隔離工作簿');
 var guard=book.getSheetByName('LabGuard');
 if(guard.getLastRow()!==1||guard.getLastColumn()!==1||guard.getRange(1,1,1,1).getValues()[0][0]!==marker||guard.getRange(1,1,1,1).getFormulas()[0][0])throw Error('隔離工作簿標記不符');
}
function wsBook_(){
 var c=wpArtworkIntegrationLabConfig_(),book=SpreadsheetApp.openById(c.sheetId);
 var names=['LabGuard','Employees','MonthIndex'];
 if(c.authMode==='roles')names.push('PermissionDirectory');
 wpArtworkLabGuard_(book,'workpulse:jie:artwork:integration-control:v1:'+c.namespace,names);
 return book;
}
function wpSheet_(book,name){
 if(name!=='Employees'&&name!=='MonthIndex')throw Error('非隔離名冊工作表');
 var sheet=book.getSheetByName(name);if(!sheet)throw Error('缺少隔離工作表');return sheet;
}
// 名冊欄位固定，至多100筆；月檔索引只能為空。測試專案不讀原網站月檔。
function wpRows_(sheet){
 var name=sheet.getName(),headers=name==='Employees'?['employeeId','email','role','active']:name==='MonthIndex'?['spreadsheetId']:null;
 if(!headers||sheet.getLastColumn()!==headers.length||sheet.getLastRow()<1||sheet.getLastRow()>101||(name==='MonthIndex'&&sheet.getLastRow()!==1))throw Error('隔離名冊或月檔格式不符');
 var range=sheet.getRange(1,1,sheet.getLastRow(),headers.length),rows=range.getValues(),formulas=range.getFormulas();
 if(formulas.some(function(r){return r.some(Boolean);})||JSON.stringify(rows[0])!==JSON.stringify(headers))throw Error('隔離名冊標頭或公式不符');
 return rows.slice(1).map(function(r){var item={};headers.forEach(function(h,i){item[h]=r[i];});return item;});
}
function wpFieldPause_(){return PropertiesService.getScriptProperties().getProperty('WP_ARTWORK_LAB_PAUSED')==='true';}
// 在候選儲存轉接器鎖內選取工作簿時執行；只核定專用世代標記、純文字流水。
function wpArtworkIntegrationLabValidateBook_(book,id){
 var c=wpArtworkIntegrationLabConfig_();if(id!==c.artworkId)throw Error('隔離工作簿已變更');
 wpArtworkLabGuard_(book,'workpulse:jie:artwork:integration-events:v1:'+c.namespace,['LabGuard','ArtworkEvents']);
 var sheet=book.getSheetByName('ArtworkEvents'),n=sheet.getLastRow();
 if(n<1||n>WorkPulseArtworkServer.ARTWORK_EVENT_LIMIT+1||sheet.getLastColumn()!==1)throw Error('隔離流水容量或格式不符');
 for(var offset=0;offset<n;offset+=100)if(sheet.getRange(offset+1,1,Math.min(100,n-offset),1).getFormulas().some(function(r){return r[0];}))throw Error('隔離流水不得含公式');
}
// 只在隔離 artifact 呼叫此轉接；既有身分、員工綁定及全域開關仍為必要條件。
function wpArtworkIntegrationLabAccess_(identity,cfg,props){
 var c=wpArtworkIntegrationLabConfig_();
 if(c.authMode==='legacy')return wpArtworkIntegrationAccess_(identity,cfg,props);
 var denied={allowed:false,writesEnabled:false};
 if(!identity||identity.allowed!==true)return denied;
 // 持有者保留原有能力及全域停寫，不讓角色目錄取得維護權。
 if(identity.actor===cfg.adminEmail)return wpArtworkIntegrationAccess_(identity,cfg,props);
 try{
  var bindings=JSON.parse(String(props.getProperty('WORKPULSE_ARTWORK_MEMBER_BINDINGS')||'[]'));
  var binding=bindings.find(function(b){return b.email===identity.actor;});
  if(!binding)return denied;
  var sheet=wsBook_().getSheetByName('PermissionDirectory');
  if(!sheet||sheet.getLastRow()!==2||sheet.getLastColumn()!==1)return denied;
  var range=sheet.getRange(1,1,2,1),rows=range.getValues(),formulas=range.getFormulas();
  if(formulas.some(function(r){return r.some(Boolean);})||rows[0][0]!=='workpulse:jie:permission-directory:v1:'+c.namespace)return denied;
  return WorkPulseArtworkPermission.resolveArtworkRoleAccess({directoryText:rows[1][0],actor:identity.actor,
    owner:cfg.adminEmail,domain:cfg.domain,employeeId:binding.employeeId,
    writeEnabled:props.getProperty('WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED')==='true'});
 }catch(error){return denied;}
}
// 公開名稱沿用六頁隔離前端的三個 RPC；拒絕時不暴露個資、工作簿 ID 或範圍。
function doGet(){
 wpArtworkIntegrationLabConfig_();
 if(!wpArtworkIntegrationStatus_('jie').allowed)throw Error('隔離驗收未授權');
 return HtmlService.createHtmlOutputFromFile('Index').setTitle('WorkPulse 美工員工隔離驗收').addMetaTag('viewport','width=device-width, initial-scale=1');
}
function wpArtworkLabStatus(){
 wpArtworkIntegrationLabConfig_();
 var status=wpArtworkIntegrationStatus_('jie');
 if(!status.allowed)throw Error('隔離驗收未授權');
 return {companyId:'jie',mode:'isolated-lab',scope:status.scope,writesEnabled:status.writesEnabled};
}
function wpArtworkLabRead(scope){return wpArtworkIntegrationRead_('jie',scope);}
function wpArtworkLabExecute(scope,input){return wpArtworkIntegrationExecute_('jie',scope,input);}
