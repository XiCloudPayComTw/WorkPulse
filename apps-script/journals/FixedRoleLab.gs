/** WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
 * Isolated journal RPC. One explicitly configured fake month, no production controller.
 */
function wpFixedJournalLabResource_(){
 wpConfig_();
 var p=PropertiesService.getScriptProperties(),id=String(p.getProperty('WP_FIXED_LAB_JOURNAL_BOOK')||''),month=wpMonth_(p.getProperty('WP_FIXED_LAB_JOURNAL_MONTH')),ns=String(p.getProperty('WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE')||'');
 if(p.getProperty('WP_FIXED_LAB_JOURNAL_ENABLED')!=='true'||p.getProperty('WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED')!=='true'||!/^[A-Za-z0-9_-]{8,200}$/.test(id)||!/^[a-f0-9]{32}$/.test(ns))throw Error('日誌隔離設定不完整');
 return {id:id,month:month,namespace:ns,books:wpFixedRangeResource_(month,id,p.getProperty('WP_FIXED_LAB_JOURNAL_EXTRA_BOOKS'))};
}
function wpMonthFile_(control,month,create){
 if(control!==true||create!==false)throw Error('禁止建立或存取正式月份');
 var c=wpFixedJournalLabResource_();
 var selected=c.books.find(function(x){return x.month===wpMonth_(month);});if(!selected)throw Error('僅允許指定測試月份');
 var book=SpreadsheetApp.openById(selected.id);
 if(book.getId()!==selected.id)throw Error('工作簿不符');
 wpFixedJournalValidateBook_(book,month,c.namespace);
 return book;
}
function wpSheet_(book,name){
 if(book===true){if(name!=='Projects')throw Error('禁止存取控制表');return 'fixed-lab-projects';}
 if(['Journals','Tasks','Requests','Audit'].indexOf(name)<0)throw Error('非日誌隔離資料表');
 return wpFixedJournalLabSheet_(book,name);
}
function wpRows_(sheet){
 if(sheet==='fixed-lab-projects')return [{name:'測試專案',active:true}];
 return wpFixedJournalLabRows_(sheet);
}
function wsCategories_(book){if(book!==true)throw Error('禁止存取控制表');return WP_CATEGORIES.slice();}
function wpFieldPause_(book){
 if(book!==true)throw Error('禁止存取控制表');
 return PropertiesService.getScriptProperties().getProperty('WP_FIXED_LAB_JOURNAL_PAUSED')==='true';
}
function wpFixedLabJournalStatus(token){
 try{
  var c=wpFixedJournalLabResource_(),lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var s=wpFixedJournalStatus_('jie',token);if(!s.allowed)return {companyId:'jie',allowed:false};
   var p=PropertiesService.getScriptProperties(),book=wsBook_();
   var writes=p.getProperty('WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES')==='true'&&!wpFieldPause_(book);
   return {companyId:'jie',mode:'isolated-journal-lab',allowed:true,scope:s.scope,month:c.month,employeeId:s.employeeId,
     people:wsPeople_(book,false).filter(function(r){return s.canReadIds.indexOf(r.id)>=0;}).map(function(r){return {id:r.id,name:r.name};}),
     canReadIds:s.canReadIds,canWriteIds:writes?s.canWriteIds:[],projects:['測試專案'],categories:wsCategories_(book)};
  }finally{lock.releaseLock();}
 }catch(e){return {companyId:'jie',allowed:false};}
}
function wpFixedLabJournalRead(token,scope,month,target){
 try{var c=wpFixedJournalLabResource_();if(month!==c.month)throw Error('month');wpFixedAuditDecision_('journal',token,scope,target,'read');return wpFixedJournalRead_('jie',token,scope,month,target);}
 catch(e){throw Error('日誌讀取未確認，請核對權限與隔離設定');}
}
function wpFixedLabJournalSave(token,scope,payload){
 try{
  var c=wpFixedJournalLabResource_();
  if(!payload||typeof payload.date!=='string'||wpDate_(payload.date).slice(0,7)!==c.month)throw Error('month');
  wpFixedAuditDecision_('journal',token,scope,payload.employeeId,'write');return Object.assign({scope:scope},wpFixedJournalSave_('jie',token,scope,payload));
 }catch(e){throw Error('日誌儲存未確認，請保留原請求並聯絡管理員核對');}
}

function doGet(e){
 var view=e&&e.parameter&&e.parameter.view;
 if(view==='owner-audit'){var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);return HtmlService.createHtmlOutput(WP_FIXED_AUDIT_HTML).setTitle('WorkPulse 日誌操作稽核');}
 if(view==='report'||view==='owner-report'){
  wpFixedJournalLabResource_();var r=wpFixedDeviceContext_(),reportOwner=view==='owner-report';if(reportOwner)wpFixedDeviceOwner_(r);
  return HtmlService.createHtmlOutput(WP_FIXED_REPORT_HTML.replace('WP_FIXED_REPORT_SCOPE_PLACEHOLDER',r.scope).replace('WP_FIXED_REPORT_OWNER_PLACEHOLDER',reportOwner?'true':'false')).setTitle('WorkPulse 統計分析隔離驗收');
 }
 if(view!=='journal'&&view!=='owner-journal')return wpFixedJournalBasePage_(e);
 wpFixedJournalLabResource_();var d=wpFixedDeviceContext_(),owner=view==='owner-journal';
 if(owner)wpFixedDeviceOwner_(d);
 return HtmlService.createHtmlOutput(WP_FIXED_JOURNAL_HTML.replace('WP_FIXED_JOURNAL_SCOPE_PLACEHOLDER',d.scope).replace('WP_FIXED_JOURNAL_OWNER_PLACEHOLDER',owner?'true':'false')).setTitle('WorkPulse 固定員工日誌隔離驗收');
}

function wpFixedLabJournalAudit(token,scope,month){
 try{
  if(token!==null)throw Error('owner only');
  var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
   var d=wpFixedDeviceContext_();wpFixedDeviceOwner_(d);
   var c=wpFixedJournalContext_('jie',null);if(c.scope!==scope)throw Error('scope');
   var control=wsBook_(),book=wpMonthFile_(control,month,false);
   var rows=wpFixedAuditRows_(wpRows_(wpSheet_(book,'Audit')),wpFixedJournalIndexRows_(book),'journal');
   wpFixedDeviceOwner_(wpFixedDeviceContext_());if(wpFixedJournalContext_('jie',null).scope!==scope)throw Error('scope');
   return {companyId:'jie',module:'journal',scope:scope,month:month,records:rows,denials:wpFixedAuditDenials_('journal')};
  }finally{lock.releaseLock();}
 }catch(e){throw Error('稽核讀取未確認');}
}
