// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// Operator-reported isolated acceptance only, NOT proof of real GAS or permission to deploy.
export const acceptanceChecks=Object.freeze([
  {
    "id": "J01",
    "company": "jie",
    "description": "管理員 Google 身分驗證；未登入員工不能進入管理員控制台"
  },
  {
    "id": "J02",
    "company": "jie",
    "description": "員工未登入 Google，管理員輸入測試金鑰、配對、核定，重新開啟入口仍有效"
  },
  {
    "id": "J03",
    "company": "jie",
    "description": "唯讀預檢通過，三個隔離簿且寫入旗標關閉"
  },
  {
    "id": "J04",
    "company": "jie",
    "description": "員工本人日誌及出勤讀寫；跨員工資料未授權拒絕"
  },
  {
    "id": "J05",
    "company": "jie",
    "description": "主管跨員工操作，稽核實際操作者與資料所屬不同"
  },
  {
    "id": "J06",
    "company": "jie",
    "description": "會計可核對與統計，不可讀日誌明細；Excel 薪資留本機"
  },
  {
    "id": "J07",
    "company": "jie",
    "description": "複數身分組、美工唯讀及編輯、撤權立即生效"
  },
  {
    "id": "J08",
    "company": "jie",
    "description": "管理員班表修改不覆寫既有出勤，員工讀取預計日別"
  },
  {
    "id": "J09",
    "company": "jie",
    "description": "原請求異常復原、資料不重複及操作稽核"
  },
  {
    "id": "D01",
    "company": "dian",
    "description": "管理員驗證與員工免 Google 登入、獨立裝置核定"
  },
  {
    "id": "D02",
    "company": "dian",
    "description": "工作簿唯讀預檢，寫入旗標關閉"
  },
  {
    "id": "D03",
    "company": "dian",
    "description": "工作單編輯、歷史、截圖、原請求重送及試算表讀回"
  },
  {
    "id": "D04",
    "company": "dian",
    "description": "工作單唯讀、撤權及錯誤公司憑證拒絕"
  },
  {
    "id": "X01",
    "company": "both",
    "description": "真 GAS iframe 儲存可用，重新開啟與裝置續期不要求重輸金鑰"
  },
  {
    "id": "X02",
    "company": "both",
    "description": "公司切換到各自 exec，未核定公司不能取得資料"
  },
  {
    "id": "X03",
    "company": "both",
    "description": "管理員及員工分別用實際瀏覽器驗證 active/effective 身分，無 owner fallback"
  },
  {
    "id": "X04",
    "company": "both",
    "description": "測試完成重新停寫、核對兩公司資料及待確認請求；未動正式資料"
  }
].map(Object.freeze));

export function emptyAcceptanceRecord(commit){
 if(typeof commit!=='string'||!/^[a-f0-9]{40}$/.test(commit))throw Error('commit-required');
 return {version:1,kind:'isolated-real-gas-operator-report',commit,checks:acceptanceChecks.map(x=>({id:x.id,status:'not-run'}))};
}
export function summarizeAcceptanceRecord(input,expectedCommit){
 const base=emptyAcceptanceRecord(expectedCommit);
 if(!input||Object.keys(input).sort().join(',')!=='checks,commit,kind,version'||input.kind!==base.kind||input.version!==1||input.commit!==base.commit||!Array.isArray(input.checks)||input.checks.length!==base.checks.length)throw Error('acceptance-envelope');
 const seen=new Set(),counts={pass:0,fail:0,'not-run':0,blocked:0};
 for(const c of input.checks){
  if(!c||Object.keys(c).sort().join(',')!=='id,status'||!base.checks.some(x=>x.id===c.id)||seen.has(c.id)||!Object.hasOwn(counts,c.status))throw Error('acceptance-item');
  seen.add(c.id);counts[c.status]++;
 }
 return {commit:input.commit,source:'operator-reported',total:base.checks.length,counts,allReportedPass:counts.pass===base.checks.length,productionApproved:false,unresolved:input.checks.filter(x=>x.status!=='pass').map(x=>x.id).sort()};
}
