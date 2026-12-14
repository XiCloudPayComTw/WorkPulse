// WORKPULSE_PERMISSION_POLICY_CANDIDATE_V1
// 只供新建、獨立、繫結的空白驗收試算表。不可部署為網頁應用程式。
function runPermissionStorageLab() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book || book.getName() !== 'WorkPulse 權限儲存驗收（隔離）') throw Error('僅允許專用驗收工作簿');
  const lock = LockService.getDocumentLock();
  if (!lock || !lock.tryLock(3000)) throw Error('未取得文件鎖，未寫入');
  try {
    const sheets = book.getSheets();
    if (sheets.length !== 1 || sheets[0].getName() !== 'PermissionLab') throw Error('僅允許單一驗收分頁');
    const sheet = sheets[0];
    if (sheet.getRange('A1').getValue() !== 'WORKPULSE_SYNTHETIC_STORAGE_LAB_V1' ||
        sheet.getRange('A1').getFormula() !== '' || sheet.getLastRow() !== 1 || sheet.getLastColumn() !== 1 ||
        !sheet.getRange('A2').isBlank()) throw Error('驗收工作表必須只有標記，A2 必須空白');
    const cell = sheet.getRange('A2'), timings = [];
    // 只寫入無個資、無權限意義的合成文字；不讀取正式目錄。
    const samples = [1000, 10000, 40000];
    for (const count of samples) {
      const prefix = 'WP_LAB:';
      const payload = prefix + '測'.repeat(count - prefix.length);
      const started = Date.now();
      cell.setValue(payload);
      SpreadsheetApp.flush();
      const exact = cell.getValue() === payload && cell.getFormula() === '';
      if (!exact) throw Error('寫入讀回不符，保留驗收內容供人工核對');
      timings.push({chars:count,writeReadMs:Date.now()-started});
      // 只清除已確認為本輪寫入的合成文字。
      if (cell.getValue() !== payload) throw Error('資料已變更，不清除');
      cell.clearContent();
      SpreadsheetApp.flush();
      if (!cell.isBlank()) throw Error('清除後未確認空白');
    }
    const report = {synthetic:true,passed:true,lockScope:'document',samples:timings};
    console.log(JSON.stringify(report));
    return report;
  } finally {
    lock.releaseLock();
  }
}
