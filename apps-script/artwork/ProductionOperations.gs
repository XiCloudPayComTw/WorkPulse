/** DT-b 正式美工交易入口：只進 unified 三檔，預設停用。
 * 身分由既有公司持有者雙驗證或固定員工角色取得；不接受前端 actor。
 * 須由持有者在 TEST 先建立私人獨立工作簿及範圍標記；不自動建表。
 */
function wpDesignDigest_(value){
 return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value,Utilities.Charset.UTF_8).map(function(b){return ('0'+((b+256)%256).toString(16)).slice(-2);}).join('');
}
function wpDesignContext_(input,token,write){
 if(!wpUnified_()||!input||input.companyId!=='jie')throw Error('公司範圍未授權');
 var cfg=wpSharedExecution_(),props=PropertiesService.getScriptProperties();
 if(props.getProperty('WORKPULSE_COMPANY_ID')!=='jie'||props.getProperty('WORKPULSE_DESIGN_ENABLED')!=='true')throw Error('美工正式服務尚未啟用');
 var actor;
 if(token===undefined||token===null||token===''){
  wpPrimaryOwnerAssert_();actor='owner';
 }else{
  wpFieldAccess_(token);
  var access=wpCodeConfig_();
  if(!access.personal||access.roleMode!=='core-v1'||access.company!=='jie')throw Error('美工員工授權未啟用');
  var ctx=wpCoreRoleContext_(token,wsBook_());
  if(!ctx||ctx.company!=='jie'||ctx.keys.indexOf('design.read')<0||write&&ctx.keys.indexOf('design.write')<0)throw Error('沒有美工功能權限');
  actor='employee:'+ctx.personId;
 }
 if(write&&props.getProperty('WORKPULSE_DESIGN_WRITES_ENABLED')!=='true')throw Error('美工正式寫入尚未啟用');
 var id=String(props.getProperty('WORKPULSE_DESIGN_SHEET_ID')||'').trim(),generation=String(props.getProperty('WORKPULSE_DESIGN_GENERATION')||'');
 if(!id||id===cfg.sheetId||!/^[-A-Za-z0-9_]{16,80}$/.test(generation))throw Error('美工正式資料庫尚未設定');
 var binding=wpDesignDigest_(JSON.stringify(['workpulse:jie:design:v1',cfg.sheetId,id,generation]));
 return {id:id,binding:binding,actor:actor,owner:cfg.adminEmail,scope:wpDesignDigest_(JSON.stringify([binding,actor]))};
}
function wpDesignResource_(ctx){
 var control=wsBook_();
 if(Object.values(wpMonthIndex_(control)).indexOf(ctx.id)>=0)throw Error('不可使用工作日誌月檔');
 // Private workbook ownership/sharing is checked before business data access.
 wpBackupAssertPrivate_(DriveApp.getFileById(ctx.id),ctx.owner);
 var book=SpreadsheetApp.openById(ctx.id),sheet=book.getSheetByName('DesignEvents');
 if(book.getId()!==ctx.id||book.getSheets().length!==1||!sheet||sheet.getLastRow()<1||sheet.getLastColumn()!==1||
 sheet.getRange(1,1,1,1).getValues()[0][0]!=='workpulse:jie:design:events:v1:'+ctx.binding)throw Error('美工正式流水表範圍或格式不符');
 return {control:control,sheet:sheet};
}
function wpDesignRows_(sheet){
 var n=sheet.getLastRow()-1,events=[],chars=0;
 if(!Number.isSafeInteger(n)||n<0||n>WorkPulseOperations.ARTWORK_EVENT_LIMIT)throw Error('流水容量超限');
 for(var offset=0;offset<n;offset+=100){
  sheet.getRange(offset+2,1,Math.min(100,n-offset),1).getValues().forEach(function(row){
   var raw=row[0];
   if(typeof raw!=='string'||raw.length>WorkPulseOperations.ARTWORK_EVENT_BYTES||raw.charAt(0)!=='{')throw Error('流水格式損毀');
   chars+=raw.length;if(chars>WorkPulseOperations.ARTWORK_TOTAL_CHARS)throw Error('流水總字元容量超限');
   events.push(JSON.parse(raw));
  });
 }
 return events;
}
function wpDesignService_(input,token,write,lockHeld){
 var initial=wpDesignContext_(input,token,write),resource=null,readRows=-1;
 if(input.scope!==initial.scope)throw Error('美工資料範圍不符，請重新讀取狀態');
 function current(){
  var c=wpDesignContext_(input,token,write);
  if(c.scope!==initial.scope||c.id!==initial.id)throw Error('美工資料範圍已變更');
  return c;
 }
 return WorkPulseOperations.createArtworkService({
  authorize:function(){return current().actor;},
  withLock:function(fn){if(lockHeld===true){current();return fn();}return wpDesignLocked_(function(){current();return fn();});},
  readEvents:function(){resource=wpDesignResource_(current());readRows=resource.sheet.getLastRow();return wpDesignRows_(resource.sheet);},
  appendEvent:function(event){
   var c=current();
   if(!write||!resource||c.actor!==event.actor)throw Error('美工寫入未授權');
   if(wpFieldPause_(resource.control))throw Error('維護中，暫停美工儲存');
   // Recheck resource and authorization before committing the single-cell event.
   var target=wpDesignResource_(current());
   if(target.sheet.getLastRow()!==readRows)throw Error('美工流水已變更');
   target.sheet.appendRow([JSON.stringify(event)]);SpreadsheetApp.flush();
  },
  now:function(){return new Date().toISOString();}
 });
}
/** Durable server-side single pending intent per actor and data generation.
 * No browser storage or bearer token in the journal; all actions use the same script lock as append.
 */
function wpDesignLocked_(fn){
 var lock=LockService.getScriptLock();lock.waitLock(20000);
 try{return fn();}finally{lock.releaseLock();}
}
function wpDesignSameInput_(a,b){
 function stable(v){return JSON.stringify(v,function(k,x){return x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(function(key){return [key,x[key]];})):x;});}
 return stable(a)===stable(b);
}
function wpDesignIntentKey_(ctx){return 'WORKPULSE_DESIGN_PENDING_'+ctx.scope;}
function wpDesignIntentLoad_(ctx){
 var raw=PropertiesService.getScriptProperties().getProperty(wpDesignIntentKey_(ctx));
 if(!raw)return null;
 var record=JSON.parse(raw);
 if(!record||Object.keys(record).sort().join(',')!=='createdAt,input,intentId,scope,version'||record.version!==1||record.scope!==ctx.scope||!Number.isSafeInteger(record.createdAt)||record.createdAt<1||!(/^[a-f0-9]{32}$/.test(record.intentId||''))||!record.input||typeof record.input.requestId!=='string')throw Error('美工待確認紀錄損毀，請管理員核對');
 return record;
}
function wpDesignIntentSave_(ctx,record){
 var raw=JSON.stringify(record),props=PropertiesService.getScriptProperties(),key=wpDesignIntentKey_(ctx);
 // Conservative per-property UTF-8 size, below the GAS 9KB property limit.
 if(encodeURIComponent(raw).replace(/%[0-9A-F]{2}/g,'x').length>7000)throw Error('待確認交易超過容量，請縮小單次操作');
 props.setProperty(key,raw);
 if(props.getProperty(key)!==raw)throw Error('待確認交易保存未確認');
}
function wpDesignIntentView_(ctx,record,service){
 if(!record)return {companyId:'jie',scope:ctx.scope,pending:null};
 var receipt=service.inspect({companyId:'jie'},record.input);
 return {companyId:'jie',scope:ctx.scope,pending:{intentId:record.intentId,createdAt:record.createdAt,input:record.input,receipt:receipt}};
}
function wpDesignIntentAction_(input,token){
 return wpDesignLocked_(function(){
  var action=input.action,write=action==='prepare'||action==='execute';
  var ctx=wpDesignContext_(input,token,write);
  if(input.scope!==ctx.scope)throw Error('美工資料範圍不符');
  wpDesignResource_(ctx);
  var record=wpDesignIntentLoad_(ctx),service=wpDesignService_(input,token,write,true),business={companyId:'jie'};
  if(action==='pending')return wpDesignIntentView_(ctx,record,service);
  if(action==='prepare'){
   if(record){
    if(!wpDesignSameInput_(record.input,input.input))throw Error('已有待確認交易，請先核對');
    return wpDesignIntentView_(ctx,record,service);
   }
   var receipt=service.inspect(business,input.input);
   if(receipt.state==='committed')throw Error('此交易已提交，請重新讀取');
   if(receipt.revision!==input.input.expectedRevision)throw Error('CONFLICT:美工資料已更新，請重新讀取');
   var intentId=Utilities.getUuid().replace(/-/g,'');if(!/^[a-f0-9]{32}$/.test(intentId))throw Error('交易識別碼產生失敗');
   record={version:1,scope:ctx.scope,intentId:intentId,createdAt:Date.now(),input:input.input};
   wpDesignIntentSave_(ctx,record);
   return wpDesignIntentView_(ctx,record,service);
  }
  if(!record)throw Error('沒有待確認交易，請重新讀取');
  if(input.intentId!==record.intentId)throw Error('待確認交易世代不符，請重新讀取');
  if(action==='execute'){
   // Commit only the server-staged command, never a caller-supplied replacement.
   // Preserve the intent even on success or explicit rejection until the actor acknowledges.
   var result=service.execute(business,record.input,{structured:true});
   return Object.assign({kind:'committed',scope:ctx.scope},result);
  }
  if(action==='resolve'){
   if(input.requestId!==record.input.requestId)throw Error('待確認交易識別碼不符');
   var check=service.inspect(business,record.input);
   if(input.decision!==(check.state==='committed'?'ack-committed':'discard-uncommitted'))throw Error('交易結果已變更，請重新核對');
   // Atomic with respect to commit: any delayed execute must re-read the now-absent intent.
   var props=PropertiesService.getScriptProperties(),key=wpDesignIntentKey_(ctx);
   props.deleteProperty(key);
   if(props.getProperty(key))throw Error('待確認交易清除未確認');
   return {companyId:'jie',scope:ctx.scope,resolved:check};
  }
  throw Error('美工請求無效');
 });
}
// Private editor helper, no write, no exposed resource identifier. Prepare in TEST only.
function wpDesignHeader_(){
 wpPrimaryOwnerAssert_();var ctx=wpDesignContext_({companyId:'jie'},null,false);
 return 'workpulse:jie:design:events:v1:'+ctx.binding;
}
/** 僅編輯器執行：確認私人獨立工作簿、空表或既有正確流水；不寫入儲存格、不開啟寫入。 */
function wpDesignSetupCheck_(){
 wpPrimaryOwnerAssert_();
 var ctx=wpDesignContext_({companyId:'jie'},null,false);
 if(PropertiesService.getScriptProperties().getProperty('WORKPULSE_DESIGN_WRITES_ENABLED')==='true')throw Error('請先停用美工寫入，再執行設定檢查');
 if(Object.values(wpMonthIndex_(wsBook_())).indexOf(ctx.id)>=0)throw Error('不可使用工作日誌月檔');
 wpBackupAssertPrivate_(DriveApp.getFileById(ctx.id),ctx.owner);
 var book=SpreadsheetApp.openById(ctx.id),sheet=book.getSheetByName('DesignEvents');
 if(book.getId()!==ctx.id||book.getSheets().length!==1||!sheet)throw Error('必須是只有 DesignEvents 的私人獨立工作簿');
 var header='workpulse:jie:design:events:v1:'+ctx.binding;
 if(sheet.getLastRow()===0&&sheet.getLastColumn()===0){
  console.log('空表檢查通過。請在私人 DesignEvents!A1 貼上純文字：'+header);
  return 'empty';
 }
 wpDesignResource_(ctx);
 if(sheet.getRange(1,1).getFormula())throw Error('A1 必須為純文字，不得使用公式');
 wpDesignRows_(sheet);
 console.log('既有流水範圍與資料格式檢查通過。請保持停寫，先在網站重新讀取驗收。');
 return 'ready';
}
/**
 * 僅 GAS 編輯器手動執行：全新美工資料庫一次建置；不重建、不啟用寫入。
 * 存在任何既有/部分美工設定時停止，避免覆寫及分裂資料。
 */
function wpDesignInitialize_(){
 if(!wpUnified_())throw Error('僅單一正式入口可建立美工資料庫');
 wpPrimaryOwnerAssert_();
 return wpDesignLocked_(function(){
  var cfg=wpPrimaryOwnerAssert_(),props=PropertiesService.getScriptProperties();
  var company=props.getProperty('WORKPULSE_COMPANY_ID');
  if(company&&company!=='jie')throw Error('公司範圍不符，不得建立資料庫');
  var id=props.getProperty('WORKPULSE_DESIGN_SHEET_ID'),generation=props.getProperty('WORKPULSE_DESIGN_GENERATION');
  if(id||generation||props.getProperty('WORKPULSE_DESIGN_ENABLED')==='true'||props.getProperty('WORKPULSE_DESIGN_WRITES_ENABLED')==='true'||props.getProperty('WORKPULSE_ARTWORK_SHEET_ID')||props.getProperty('WORKPULSE_DESIGN_SETUP_PENDING')){
   throw Error('已有美工資料或設定，禁止重建；請保留既有設定並執行 wpDesignSetupCheck_ 核對');
  }
  // 先核對既有控制檔，僅建立一份私人美工工作簿。
  var control=wsBook_(),months=Object.values(wpMonthIndex_(control));
  props.setProperty('WORKPULSE_DESIGN_SETUP_PENDING','true');
  var book=SpreadsheetApp.create('WorkPulse_潔而樂_美工');
  var newId=book.getId();
  if(!newId||newId===cfg.sheetId||months.indexOf(newId)>=0)throw Error('新工作簿範圍不符');
  wpBackupAssertPrivate_(DriveApp.getFileById(newId),cfg.adminEmail);
  var sheets=book.getSheets();
  if(sheets.length!==1||sheets[0].getLastRow()!==0||sheets[0].getLastColumn()!==0)throw Error('新工作簿不是空表');
  var sheet=sheets[0];sheet.setName('DesignEvents');
  var gen=Utilities.getUuid().replace(/-/g,'');
  if(!/^[a-fA-F0-9]{32}$/.test(gen))throw Error('資料世代產生失敗');
  var binding=wpDesignDigest_(JSON.stringify(['workpulse:jie:design:v1',cfg.sheetId,newId,gen]));
  var header='workpulse:jie:design:events:v1:'+binding;
  sheet.getRange(1,1,1,1).setValues([[header]]);SpreadsheetApp.flush();
  if(sheet.getRange(1,1,1,1).getValues()[0][0]!==header||sheet.getLastRow()!==1||sheet.getLastColumn()!==1)throw Error('新工作簿綁定未確認');
  // 只有在私人工作簿與綁定完成後發布設定；先停寫，最後才啟用讀取。
  props.setProperty('WORKPULSE_DESIGN_WRITES_ENABLED','false');
  props.setProperty('WORKPULSE_DESIGN_SHEET_ID',newId);
  props.setProperty('WORKPULSE_DESIGN_GENERATION',gen);
  if(!company)props.setProperty('WORKPULSE_COMPANY_ID','jie');
  props.setProperty('WORKPULSE_DESIGN_ENABLED','true');
  wpDesignResource_(wpDesignContext_({companyId:'jie'},null,false));
  props.deleteProperty('WORKPULSE_DESIGN_SETUP_PENDING');
  console.log('美工私人工作簿建立完成，正式讀取已啟用，寫入仍停用。請先在網站驗收，再由持有者啟用寫入。');
  return 'ready';
 });
}
/** 持有者專用狀態，不暴露工作簿 ID、綁定、原始錯誤或資料。 */
function wpDesignSetupStatus_(){
 if(!wpUnified_())throw Error('僅支援單一入口');
 wpPrimaryOwnerAssert_();
 var props=PropertiesService.getScriptProperties(),company=props.getProperty('WORKPULSE_COMPANY_ID');
 var result={companyId:'jie',state:'blocked',writesEnabled:false};
 if(company&&company!=='jie'){result.state='wrong-company';return result;}
 var id=props.getProperty('WORKPULSE_DESIGN_SHEET_ID'),generation=props.getProperty('WORKPULSE_DESIGN_GENERATION'),
     enabled=props.getProperty('WORKPULSE_DESIGN_ENABLED')==='true',writes=props.getProperty('WORKPULSE_DESIGN_WRITES_ENABLED')==='true';
 if(props.getProperty('WORKPULSE_DESIGN_SETUP_PENDING')||props.getProperty('WORKPULSE_ARTWORK_SHEET_ID'))return result;
 if(!id&&!generation&&!enabled&&!writes){result.state='new';return result;}
 if(!id||!generation||company!=='jie')return result;
 if(!enabled){result.state='disabled';return result;}
 try{
  var ctx=wpDesignContext_({companyId:'jie'},null,false);
  wpDesignResource_(ctx);
  result.state='ready';result.writesEnabled=writes;
 }catch(e){result.state='invalid';}
 return result;
}
/** The only public artwork entry; strict action schemas, no caller-supplied actor, workbook or function. */
function wpDesignAccess(input,token){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('美工請求無效');
 var keys=Object.keys(input).sort().join(','),action=input.action;
 // JSON 傳輸保留 null、空陣列及收據結構；舊 action 保持相容。
 if(input.format==='json-v1'&&['workspace','status','read','pending','prepare','execute','resolve'].indexOf(action)>=0){
  var original=Object.assign({},input);delete original.format;
  return JSON.stringify(wpDesignAccess(original,token));
 }
 if(action==='setup'&&keys==='action,companyId'&&input.companyId==='jie'&&!token)return wpDesignSetupStatus_();
 if(action==='initialize'&&keys==='action,companyId,confirm'&&input.companyId==='jie'&&!token&&input.confirm==='create-private-workbook'){
  wpPrimaryOwnerAssert_();
  wpDesignInitialize_(); // 原鎖及既有/部分/中斷設定守衛；不啟用寫入。
  return wpDesignSetupStatus_();
 }
 // 同一把鎖、同一授權範圍下取得首頁資料與待確認交易；保留舊 action 相容性。
 if(action==='workspace'&&keys==='action,companyId'){
  wpDesignContext_(input,token,false); // 未授權者不可占用交易鎖。
  return wpDesignLocked_(function(){
   var ctx=wpDesignContext_(input,token,false),write=false;
   try{write=wpDesignContext_(input,token,true).scope===ctx.scope;}catch(e){}
   var scoped={companyId:'jie',scope:ctx.scope},
       service=wpDesignService_(scoped,token,false,true),
       record=wpDesignIntentLoad_(ctx),
       snapshot=service.read({companyId:'jie'}),
       pending=wpDesignIntentView_(ctx,record,service).pending;
   if(pending&&pending.receipt.revision!==snapshot.revision)throw Error('美工流水已變更，請重新讀取');
   return Object.assign({scope:ctx.scope,writesEnabled:write,pending:pending},snapshot);
  });
 }
 if(action==='status'&&keys==='action,companyId'){
  var ctx=wpDesignContext_(input,token,false),write=false;
  try{wpDesignContext_(input,token,true);write=true;}catch(e){}
  // Status validates the configured workbook but returns no resource IDs or private data.
  wpDesignResource_(ctx);
  return {companyId:'jie',scope:ctx.scope,writesEnabled:write};
 }
 if(action==='read'&&keys==='action,companyId,scope'){
  wpDesignContext_(input,token,false);
  return Object.assign({scope:input.scope},wpDesignService_(input,token,false).read({companyId:'jie'}));
 }
 if(action==='prepare'&&keys==='action,companyId,input,scope'||
    action==='execute'&&keys==='action,companyId,intentId,scope'&&typeof input.intentId==='string'||
    action==='pending'&&keys==='action,companyId,scope'||
    action==='resolve'&&keys==='action,companyId,decision,intentId,requestId,scope'&&typeof input.intentId==='string'&&typeof input.requestId==='string'&&['ack-committed','discard-uncommitted'].indexOf(input.decision)>=0){
  wpDesignContext_(input,token,false);
  return wpDesignIntentAction_(input,token);
 }
 throw Error('美工請求無效');
}
