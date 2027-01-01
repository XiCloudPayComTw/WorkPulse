/**
 * v0.7.0: shared-name journals + verified-owner administration.
 * All ordinary visitors can read/edit records by selecting a name.
 * Never infer administrator rights from the selected name or browser state.
 */
function wsBook_(){return wpController_();}
function wsPeople_(book,includeInactive){
  return wpRows_(wpSheet_(book,'Employees')).filter(function(r){
    return String(r.role)!=='admin'&&(includeInactive||wpActive_(r.active));
  }).map(function(r){return {id:String(r.employeeId),name:wpPlainText_(r.name),
    active:wpActive_(r.active),revision:Number(r.revision)||0};});
}
function wsDeleted_(book){
  var result={};wpRows_(wpSheet_(book,'Audit')).forEach(function(r){
    if(String(r.action)==='journal.deleted')result[String(r.journalId)]=true;
  });return result;
}
function wsRecord_(j,tasks){
  return {id:String(j.journalId),date:String(j.date),employeeId:String(j.employeeId),
    revision:Number(j.revision)||0,updatedAt:String(j.updatedAt),
    note:wpPlainText_(j.note),tomorrow:wpPlainText_(j.tomorrow),
    tasks:tasks.filter(function(t){return String(t.journalId)===String(j.journalId)&&Number(t.revision)===Number(j.revision);})
      .sort(function(a,b){return Number(a.position)-Number(b.position);})
      .map(function(t){return {id:String(t.taskId),project:wpPlainText_(t.project),
        category:String(t.category),title:wpPlainText_(t.title),description:wpPlainText_(t.description),
        result:wpPlainText_(t.result),status:String(t.status),hours:Number(t.hours)||0};})};
}
function wsTaskIndex_(tasks){
  var result=new Map();tasks.forEach(function(task){var key=String(task.journalId),list=result.get(key);if(!list){list=[];result.set(key,list);}list.push(task);});return result;
}
function wsMonth_(control,month,fixed){
  var m=wpMonth_(month),book=wpMonthFile_(control,m,false);
  if(!book)return [];
  var deleted=wsDeleted_(book);
  var rows=wpRows_(wpSheet_(book,'Journals')).filter(function(j){
    return String(j.date).slice(0,7)===m&&!deleted[String(j.journalId)]&&(!fixed||String(j.employeeId)===fixed);
  });
  if(rows.length>1500)throw Error('月份日誌過多，請縮小範圍');
  var tasks=wsTaskIndex_(wpRows_(wpSheet_(book,'Tasks')));
  return rows.map(function(j){return wsRecord_(j,tasks.get(String(j.journalId))||[]);});
}
function wpSharedBootstrap(month,token){
  return wsSharedBootstrap_(month,token,wpFieldAccess_(token),false);
}
// 僅由已驗證入口呼叫；管理員啟動額外帶報表必要名冊（含停用人員），不帶管理設定。
function wsSharedBootstrap_(month,token,verified,initialReport){
  var started=Date.now(),shared=/^shared:[a-f0-9]{32}$/.test(verified);
  var offlineScope=String(PropertiesService.getScriptProperties().getProperty('WORKPULSE_OFFLINE_SCOPE')||'');
  if(shared||!verified||!/^[A-Za-z0-9_-]{16,80}$/.test(offlineScope))offlineScope='';
  // 舊月份字串維持完整日誌快照。出勤首頁選用明確的延後讀取契約。
  var home=month&&typeof month==='object'&&!Array.isArray(month)&&month.view==='attendance'?month:null;
  var m=wpMonth_(home?home.month:month),snapshot=initialReport||home?wpControllerSnapshot_():null,book=snapshot?snapshot.book:wsBook_(),controlMs=Date.now()-started,admin=wpUnified_()&&verified===wpConfig_().adminEmail;
  var reportRoster=initialReport&&!home&&admin&&!token?wsPeople_(book,true):null;
  // 同一次唯讀啟動重用有效名冊，角色與固定人員仍逐次驗證。
  var activePeople=reportRoster?reportRoster.filter(function(p){return p.active;}):wsPeople_(book,false);
  var fixed=wpFixedPerson_(token,book,activePeople),people=activePeople.filter(function(p){return !fixed||p.id===fixed;});
  var role=wpCoreRoleGuard_(token,book,null,fixed||undefined,activePeople);
  // Dedicated dispatch employee shell: never include journal, project or category records.
  if(role&&role.company==='dian'){
    if(role.keys.indexOf('dispatch.read')<0)throw Error('沒有工作交代功能權限');
    return {month:m,offlineScope:'',store:{version:1,mode:'cloud',employees:people.map(function(p){return {id:p.id,name:p.name};}),projects:[],categories:[],journals:[]},
      user:{id:'guest',name:people[0].name,role:'guest',email:'',canWriteIds:[fixed],company:'dian',capabilities:role.keys}};
  }
  var metaRows=snapshot?snapshot.meta:wpRows_(wpSheet_(book,'Meta'));
  var projects=home?[]:wsActiveProjects_(book),categories=wsCategoriesFromRows_(metaRows);
  var catalog=wsCategoryCatalogFromRows_(metaRows,categories);
  // Share only active category details with staff, not disabled master data.
  catalog={groups:catalog.groups.filter(function(g){return g.active;}),entries:catalog.entries.filter(function(e){return categories.indexOf(e.name)>=0;})};
  var rosterMs=Date.now()-started-controlMs,monthStarted=Date.now();
  var journals=home||role&&role.keys.indexOf('journal.read.self')<0?[]:wsMonth_(book,m,fixed);
  var payload={month:m,offlineScope:offlineScope,store:{version:1,mode:'cloud',
    employees:people.map(function(p){return {id:p.id,name:p.name};}),projects:projects,categories:categories,categoryCatalog:catalog,journals:journals},
    user:{id:admin?'admin':'guest',name:admin?'管理員':'共用填寫',role:admin?'admin':'guest',email:shared?'':verified,
      canWriteIds:people.map(function(p){return p.id;}),company:role?role.company:null,capabilities:role?role.keys:null}};
  if(home){
    // 未讀日誌不是空白日誌。人員偏好僅在授權名冊內採用，固定員工不能選別人。
    payload.journalDeferred=true;payload.projectsDeferred=true;
    var preferred=String(home.employeeId||''),person=people.find(function(p){return p.id===preferred;})||people[0];
    if(person&&(!role||role.keys.indexOf('attendance.read.self')>=0)){
      // person 來自上述已驗證、固定範圍的有效名冊；role 已核對固定 target 與 attendance.read.self。
      try{var attTiming={};payload.initialAttendance=wpAttReadAuthorized_(book,wpMonth_(home.attendanceMonth||m),person.id,true,token,verified,fixed,snapshot.meta,attTiming);}
      catch(error){/* 出勤單獨失敗時保留其他功能入口；原出勤 RPC 提供錯誤及重試。 */}
    }
    payload.timingMs={control:controlMs,roster:rosterMs,month:Date.now()-monthStarted,attendance:attTiming||{}};
  }
  if(reportRoster){
    payload.initialReport={month:m,employees:reportRoster.map(function(p){return {id:p.id,name:p.name,departmentId:''};}),generatedAt:new Date().toISOString()};
    // 僅回傳耗時，無姓名、ID、授權碼或日誌內容。
    payload.timingMs={control:controlMs,roster:rosterMs,month:Date.now()-monthStarted};
  }
  return payload;
}
function wsActiveProjects_(book){return wpRows_(wpSheet_(book,'Projects')).filter(function(p){return wpActive_(p.active);}).map(function(p){return wpPlainText_(p.name);});}
function wpSharedLoadMonth(input,token){
 wpFieldAccess_(token);var book=wsBook_(),fixed=wpFixedPerson_(token,book);wpCoreRoleGuard_(token,book,'journal.read.self',fixed||undefined);
 var metadata=input&&typeof input==='object'&&!Array.isArray(input)&&input.includeProjects===true;
 if(metadata&&Object.keys(input).some(function(k){return k!=='month'&&k!=='includeProjects';}))throw Error('月份查詢格式錯誤');
 var month=wpMonth_(metadata?input.month:input),result={month:month,journals:wsMonth_(book,month,fixed)};
 if(metadata)result.projects=wsActiveProjects_(book);
 return result;
}
function wsValidated_(input,book){
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('工作資料格式無效');
  var employeeId=String(input.employeeId||'');
  if(!wsPeople_(book,false).some(function(p){return p.id===employeeId;}))
    throw Error('請選擇有效的使用者');
  var date=wpDate_(input.date),requestId=String(input.requestId||'');
  var revision=Number(input.expectedRevision);
  if(!/^[a-zA-Z0-9_-]{12,120}$/.test(requestId)||!Number.isSafeInteger(revision)||revision<0)
    throw Error('儲存請求或版本無效');
  if(!Array.isArray(input.tasks)||input.tasks.length<1||input.tasks.length>100)
    throw Error('每天必須包含 1 至 100 個工作項目');
  var projects=wpRows_(wpSheet_(book,'Projects')).filter(function(p){return wpActive_(p.active);})
    .map(function(p){return wpPlainText_(p.name);});
  // Older journal revisions store the project name as text. When the company
  // renames/disables a project, allow its original selection only while editing
  // that exact existing journal. New journal entries must use an active name.
  var olderProjects=null;
  function preservedProjects_(){
   if(olderProjects!==null)return olderProjects;
   olderProjects=[];
   var previousBook=wpMonthFile_(book,date.slice(0,7),false);
   if(!previousBook)return olderProjects;
   var removed=wsDeleted_(previousBook);
   var record=wpRows_(wpSheet_(previousBook,'Journals')).find(function(row){
    return String(row.date)===date&&String(row.employeeId)===employeeId&&
      !removed[String(row.journalId)];
   });
   if(!record)return olderProjects;
   olderProjects=wpRows_(wpSheet_(previousBook,'Tasks')).filter(function(task){
    return String(task.journalId)===String(record.journalId)&&
      Number(task.revision)===Number(record.revision);
   }).map(function(task){return wpPlainText_(task.project);});
   return olderProjects;
  }
  var activeCategories=wsCategories_(book);
  function preservedCategories_(){
   var older=[];
   var prior=wpMonthFile_(book,date.slice(0,7),false);
   if(!prior)return older;
   var removed=wsDeleted_(prior);
   var record=wpRows_(wpSheet_(prior,'Journals')).find(function(row){
    return String(row.date)===date&&String(row.employeeId)===employeeId&&!removed[String(row.journalId)];
   });
   if(!record)return older;
   return wpRows_(wpSheet_(prior,'Tasks')).filter(function(task){
    return String(task.journalId)===String(record.journalId)&&Number(task.revision)===Number(record.revision);
   }).map(function(task){return String(task.category);});
  }
  var tasks=input.tasks.map(function(t){
    if(!t||typeof t!=='object')throw Error('工作項目格式無效');
    var project=wpText_(t.project,100),category=wpText_(t.category,100);
    var title=wpText_(t.title||category,160);
    var status=String(t.status||''),hours=Number(t.hours);
    if(!title||!category)throw Error('請選擇工作類型');
    if(project&&projects.indexOf(project)<0&&preservedProjects_().indexOf(project)<0)
      throw Error('專案尚未建立或已更名，請重新選擇');
    if(activeCategories.indexOf(category)<0&&preservedCategories_().indexOf(category)<0||
       WP_STATUS.indexOf(status)<0||!isFinite(hours)||hours<0||hours>24)
      throw Error('分類、狀態或投入工時無效');
    return {id:Utilities.getUuid(),title:title,project:project,category:category,status:status,hours:hours,
      description:wpText_(t.description,2000),result:wpText_(t.result,1000)};
  });
  if(tasks.reduce(function(a,t){return a+t.hours;},0)>24)throw Error('每日總工時不可超過 24');
  return {date:date,employeeId:employeeId,requestId:requestId,expectedRevision:revision,
    tasks:tasks,note:wpText_(input.note,2000),tomorrow:wpText_(input.tomorrow,2000)};
}
function wpSharedSaveJournal(payload,token){
  wpFieldAccess_(token);var lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    var verified=wpFieldAccess_(token),control=wsBook_();wpFieldWriteGuard_(control,token);wpFixedTarget_(token,null,payload&&payload.employeeId);wpCoreRoleGuard_(token,control,'journal.write.self',payload&&payload.employeeId);var p=wsValidated_(payload,control);
    var book=wpMonthFile_(control,p.date.slice(0,7),true),deleted=wsDeleted_(book);
    var sheet=wpSheet_(book,'Journals'),rows=wpRows_(sheet),allRequests=wpRows_(wpSheet_(book,'Requests'));
    var previous=allRequests.find(function(r){return String(r.requestId)===p.requestId;});
    if(previous){
      if(String(previous.actorEmail)!=='selected:'+p.employeeId)throw Error('請求識別碼已被使用');
      var item=rows.find(function(j){return String(j.journalId)===String(previous.journalId);});
      if(!item||deleted[String(item.journalId)])throw Error('原紀錄已刪除');
      if(String(item.employeeId)!==p.employeeId||String(item.date)!==p.date||Number(previous.revision)!==p.expectedRevision+1)throw Error('CONFLICT:原請求日期、人員或版本不符，請先核對雲端');
      if(Number(item.revision)!==Number(previous.revision)||String(item.requestId)!==p.requestId)throw Error('CONFLICT:原請求已儲存，但紀錄後續已更新，請重新讀取');
      return {ok:true,deduplicated:true,journal:wsRecord_(item,wpRows_(wpSheet_(book,'Tasks')))};
    }
    var existing=rows.find(function(j){
      return String(j.date)===p.date&&String(j.employeeId)===p.employeeId&&!deleted[String(j.journalId)];
    }),revision=existing?Number(existing.revision)||0:0;
    if(revision!==p.expectedRevision)throw Error('CONFLICT:同一天的內容已更新，請重新載入');
    var journalId=existing?String(existing.journalId):Utilities.getUuid(),next=revision+1,now=new Date().toISOString();
    var taskSheet=wpSheet_(book,'Tasks');
    // Append a single rectangular batch rather than one remote call per task.
    var taskValues=p.tasks.map(function(t,i){return [t.id,journalId,next,i,t.project,t.category,t.title,t.description,t.result,t.status,t.hours];});
    var firstTaskRow=taskSheet.getLastRow()+1,requiredLastRow=firstTaskRow+taskValues.length-1,maxRows=taskSheet.getMaxRows();
    if(requiredLastRow>maxRows)taskSheet.insertRowsAfter(maxRows,requiredLastRow-maxRows);
    taskSheet.getRange(firstTaskRow,1,taskValues.length,taskValues[0].length).setValues(taskValues);
    var values=[journalId,p.date,p.employeeId,next,now,'selected:'+p.employeeId,p.requestId,p.note,p.tomorrow];
    if(existing)sheet.getRange(existing.__row,1,1,values.length).setValues([values]);else sheet.appendRow(values);
    wpSheet_(book,'Requests').appendRow([p.requestId,'selected:'+p.employeeId,journalId,next,now]);
    wpSheet_(book,'Audit').appendRow([Utilities.getUuid(),now,wpFieldAuditActor_(verified,'selected:'+p.employeeId),
      existing?'journal.updated':'journal.created',journalId,next,p.requestId]);
    SpreadsheetApp.flush();
    return {ok:true,deduplicated:false,journal:wsRecord_(
      {journalId:journalId,date:p.date,employeeId:p.employeeId,revision:next,updatedAt:now,note:p.note,tomorrow:p.tomorrow},
      p.tasks.map(function(t,i){return {taskId:t.id,journalId:journalId,revision:next,position:i,
        project:t.project,category:t.category,title:t.title,description:t.description,result:t.result,
        status:t.status,hours:t.hours};}))};
  }finally{lock.releaseLock();}
}
function wpSharedQueryReport(criteria,token){
  wpFieldAccess_(token);if(wpUnified_())wpPrimaryOwnerAssert_();var book=wsBook_();
  if(!criteria||typeof criteria!=='object')throw Error('報表條件無效');
  var start=wpDate_(criteria.startDate),end=wpDate_(criteria.endDate);
  var span=(Date.parse(end+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000;
  if(span<0||span>365)throw Error('報表查詢不能超過 366 天');
  var employeeId=String(criteria.employeeId||'all'),project=String(criteria.project||'all'),
      category=String(criteria.category||'all'),status=String(criteria.status||'all');
  var fixed=wpFixedPerson_(token,book);
  if(fixed&&employeeId!=='all'&&employeeId!==fixed)throw Error('只能操作固定人員的資料');
  var people=wsPeople_(book,true).filter(function(p){return !fixed||p.id===fixed;}),ids=Object.create(null);people.forEach(function(p){ids[p.id]=true;});
  if(employeeId!=='all'&&!ids[employeeId])throw Error('找不到選取的使用者');
  if(project.length>100||category.length>100
    ||WP_STATUS.indexOf(status)<0&&status!=='all')throw Error('報表篩選格式錯誤');
  // 同次報表只讀月份索引一次；每份月份文件仍獨立核對版本與標籤。
  var journals=[],readIndex=wpMonthIndex_(book);
  wpMonthRange_(start,end).forEach(function(month){
    var monthBook=wpMonthFile_(book,month,false,readIndex);
    if(!monthBook)return;
    var removed=wsDeleted_(monthBook),monthTasks=wsTaskIndex_(wpRows_(wpSheet_(monthBook,'Tasks')));
    wpRows_(wpSheet_(monthBook,'Journals')).forEach(function(j){
      if(String(j.date)<start||String(j.date)>end||removed[String(j.journalId)]||
          !ids[String(j.employeeId)]||(employeeId!=='all'&&String(j.employeeId)!==employeeId))return;
      journals.push(wsRecord_(j,monthTasks.get(String(j.journalId))||[]));
    });
  });
  if(journals.length>1500)throw Error('報表資料量超過單次上限');
  var count=0;journals=journals.map(function(entry){
    entry.tasks=entry.tasks.filter(function(t){return (project==='all'||t.project===project)&&
      (category==='all'||t.category===category)&&(status==='all'||t.status===status);});
    count+=entry.tasks.length;return entry;
  }).filter(function(j){return j.tasks.length;});
  if(count>10000)throw Error('工作明細數量超過單次上限');
  return {from:start,to:end,scope:'shared',employees:people.map(function(p){return {
    id:p.id,name:p.name,departmentId:''};}),departments:[],
    projects:wpRows_(wpSheet_(book,'Projects')).filter(function(p){return wpActive_(p.active);})
      .map(function(p){return wpPlainText_(p.name);}),journals:journals,generatedAt:new Date().toISOString()};
}
