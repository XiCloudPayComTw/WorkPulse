/**
 * WorkPulse BJ — temporary ONLINE initializer for NEW isolated GAS projects.
 * Paste into a blank project's Code.gs. Run only from the editor, never deploy this file.
 * Replace the IDs for the company being initialized; do not use production IDs.
 * After success replace this entire file with the matching BJ Code.gs.
 */
const TEST_BOOK_IDS = {
  journal: '',
  attendance: '',
  artwork: '',
  dispatch: ''
};

function setupJieTest() { wpOnlineSetup_('jie'); }
function setupDianTest() { wpOnlineSetup_('dian'); }

function wpOnlineSetup_(company) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const p = PropertiesService.getScriptProperties();
    if (Object.keys(p.getProperties()).length !== 0)
      throw new Error('此專案已有 Script Properties，禁止覆寫；請停止並核對是否為新測試專案。');
    const owner = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
    if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(owner) || owner !== effective)
      throw new Error('請在新測試專案編輯器以自己的管理員 Google 帳號執行。');
    const month = '2026-12'; // Exact BJ acceptance-kit month.
    const uuid = () => Utilities.getUuid().replace(/-/g, '').toLowerCase();
    // Test-only values. Never reuse these in production.
    const ns = {journal:uuid(),attendance:uuid(),artwork:uuid(),dispatch:uuid()};
    const requests = ['requestId','actorEmail','journalId','revision','createdAt'];
    const audit = ['auditId','occurredAt','actorEmail','action','journalId','revision','requestId'];
    const specs = {
      journal:{name:'WorkPulse-TEST-潔而樂-工作日誌',tabs:{
        LabGuard:['workpulse:jie:journal:fixed-role:v1:'+ns.journal+':'+month],
        Journals:['journalId','date','employeeId','revision','updatedAt','updatedBy','requestId','note','tomorrow'],
        Tasks:['taskId','journalId','revision','position','project','category','title','description','result','status','hours'],
        Requests:requests,Audit:audit,
        FixedJournalRequests:['requestId','actor','employeeId','date','journalId','revision','digest']}},
      attendance:{name:'WorkPulse-TEST-潔而樂-出勤管理',tabs:{
        LabGuard:['workpulse:jie:attendance:fixed-role:v1:'+ns.attendance+':'+month],
        Attendance:['attendanceId','date','employeeId','dayType','startTime','endTime','breakMinutes','workedMinutes','overtimeMinutes','leaveType','leaveMinutes','overtimePay','notes','revision','updatedAt','requestId'],
        Requests:requests,Audit:audit,
        FixedAttendanceRequests:['requestId','actor','employeeId','date','attendanceId','revision','digest']}},
      artwork:{name:'WorkPulse-TEST-潔而樂-美工管理',tabs:{
        LabGuard:['workpulse:jie:artwork:fixed-role:v1:'+ns.artwork],
        ArtworkEvents:['workpulse:jie:artwork:events:v1']}},
      dispatch:{name:'WorkPulse-TEST-點石成金-工作交代',tabs:{
        LabGuard:['workpulse:dian:dispatch:fixed-role:v1:'+ns.dispatch+':'+month],
        BriefDocuments:['date','part','text']}}
    };
    const keys = company === 'jie' ? ['journal','attendance','artwork'] : company === 'dian' ? ['dispatch'] : [];
    if (!keys.length || !keys.every(k => /^[A-Za-z0-9_-]{8,200}$/.test(TEST_BOOK_IDS[k])) ||
        new Set(keys.map(k => TEST_BOOK_IDS[k])).size !== keys.length)
      throw new Error('請填入對應公司新建空白試算表的 ID，且不得重複。');
    const books = {};
    // All inputs preflighted before the first sheet mutation.
    keys.forEach(k => {
      const b = SpreadsheetApp.openById(TEST_BOOK_IDS[k]), sheets = b.getSheets();
      if (b.getName() !== specs[k].name || sheets.length !== 1 ||
          sheets[0].getLastRow() !== 0 || sheets[0].getLastColumn() !== 0)
        throw new Error('測試簿 '+k+' 名稱不符或非單一空白分頁，禁止修改。');
      books[k] = b;
    });
    const prefix = company === 'jie' ? 'WP_FIXED_LAB_' : 'WP_FIXED_DIAN_LAB_';
    const access = uuid()+uuid(), signing = uuid()+uuid();
    if (access === signing) throw new Error('測試金鑰產生異常');
    const props = {
      [prefix+'ENABLED']:'true',[prefix+'OWNER']:owner,[prefix+'NAMESPACE']:uuid(),
      [prefix+'ACCESS_MODE']:'shared-code',[prefix+'ACCESS_CODE']:access,[prefix+'SIGNING_KEY']:signing,
      [prefix+'ROSTER']:JSON.stringify([{id:'test-a',name:'測試員工 A',active:true},{id:'test-b',name:'測試員工 B',active:true}])
    };
    Object.assign(props,company === 'jie' ? {
      WORKPULSE_FIXED_DEVICE_CANDIDATE_ENABLED:'true',
      WP_FIXED_LAB_JOURNAL_ENABLED:'true',WP_FIXED_LAB_JOURNAL_BOOK:TEST_BOOK_IDS.journal,WP_FIXED_LAB_JOURNAL_MONTH:month,
      WORKPULSE_JOURNAL_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_JOURNAL_FIXED_ROLE_TEST_NAMESPACE:ns.journal,
      WP_FIXED_LAB_ATTENDANCE_ENABLED:'true',WP_FIXED_LAB_ATTENDANCE_BOOK:TEST_BOOK_IDS.attendance,WP_FIXED_LAB_ATTENDANCE_MONTH:month,
      WORKPULSE_ATTENDANCE_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_WRITES:'false',WORKPULSE_ATTENDANCE_FIXED_ROLE_TEST_NAMESPACE:ns.attendance,WP_FIXED_LAB_ATTENDANCE_SCHEDULE_WRITES:'false',
      WP_FIXED_LAB_ARTWORK_ENABLED:'true',WORKPULSE_ARTWORK_FIXED_ROLE_CANDIDATE_ENABLED:'true',WORKPULSE_ARTWORK_SHEET_ID:TEST_BOOK_IDS.artwork,
      WORKPULSE_ARTWORK_INTEGRATION_NAMESPACE:ns.artwork,WORKPULSE_ARTWORK_INTEGRATION_WRITES_ENABLED:'false',WP_FIXED_LAB_DIAN_PORTAL_URL:''
    } : {
      WORKPULSE_DIAN_FIXED_DEVICE_CANDIDATE_ENABLED:'true',WP_FIXED_DIAN_LAB_DISPATCH_ENABLED:'true',
      WP_FIXED_DIAN_LAB_DISPATCH_MONTH:month,WP_FIXED_DIAN_LAB_DISPATCH_WRITES:'false',
      WP_FIXED_DIAN_LAB_DISPATCH_STORAGE:'sheet',WP_FIXED_DIAN_LAB_DISPATCH_BOOK:TEST_BOOK_IDS.dispatch,
      WP_FIXED_DIAN_LAB_DISPATCH_NAMESPACE:ns.dispatch,WP_FIXED_DIAN_LAB_JIE_PORTAL_URL:''
    });
    keys.forEach(k => {
      const b = books[k], tabs = specs[k].tabs;
      const first = b.getSheets()[0]; first.setName('LabGuard');
      Object.keys(tabs).forEach(name => {
        const sheet = name === 'LabGuard' ? first : b.insertSheet(name);
        const row = tabs[name];
        sheet.getRange(1,1,1,row.length).setNumberFormat('@').setValues([row]);
      });
    });
    SpreadsheetApp.flush();
    keys.forEach(k => {
      const b=books[k],tabs=specs[k].tabs;
      if (b.getSheets().length !== Object.keys(tabs).length) throw new Error('測試簿分頁核對失敗');
      Object.keys(tabs).forEach(name => {
        const sheet=b.getSheetByName(name),row=tabs[name];
        if (!sheet || sheet.getLastRow()!==1 || sheet.getLastColumn()!==row.length ||
            JSON.stringify(sheet.getRange(1,1,1,row.length).getValues()[0])!==JSON.stringify(row) ||
            sheet.getRange(1,1,1,row.length).getFormulas()[0].some(Boolean))
          throw new Error('測試簿欄位核對失敗');
      });
    });
    p.setProperties(props,false);
    if (Object.keys(props).some(k => p.getProperty(k)!==props[k])) throw new Error('設定讀回核對失敗');
    console.log('初始化完成：'+company+'，'+keys.length+' 個測試工作簿，所有業務寫入旗標關閉。請移除初始化程式，再貼入 BJ 正式候選包。');
  } finally { lock.releaseLock(); }
}
