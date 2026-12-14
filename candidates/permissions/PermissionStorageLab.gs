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
    const marker = sheet.getRange('A1').getValue();
    if (!['WORKPULSE_SYNTHETIC_STORAGE_LAB_V1','WORKPULSE_SYNTHETIC_STORAGE_LAB_V2'].includes(marker) ||
        sheet.getRange('A1').getFormula() !== '' || sheet.getLastRow() !== 1 || sheet.getLastColumn() !== 1 ||
        !sheet.getRange('A2').isBlank()) throw Error('驗收工作表必須只有標記，A2 必須空白');
    if (marker === 'WORKPULSE_SYNTHETIC_STORAGE_LAB_V2') return runPublicationLab();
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

    // V2：固定合成資料、兩個只追加區段及單一發布邊界。不是正式權限儲存器。
    function runPublicationLab() {
      const pointer = sheet.getRange('A2');
      const boundary = n => 'WP_LAB_V2_BOUNDARY:' + n;
      const timings = [];
      const specs = [1000,40000].map((count,i) => {
        const prefix = 'WP_LAB_V2_SEGMENT:' + (i+1) + ':';
        const text = prefix + '測'.repeat(count-prefix.length-2) + '😀';
        return {n:i+1, text, manifest:'WP_LAB_V2_MANIFEST:'+(i+1)+':'+count,
          payloadCell:sheet.getRange('A'+(3+i)), manifestCell:sheet.getRange('B'+(3+i))};
      });
      function exact(cell,text) {
        return cell.getFormula() === '' && cell.getValue() === text;
      }
      function writeChecked(cell,text) {
        cell.setValue(text); SpreadsheetApp.flush();
        if (!exact(cell,text)) throw Error('V2 寫入讀回不符，保留資料');
      }
      function ensure(cell,text) {
        if (exact(cell,text)) return;
        if (cell.getFormula() !== '' || !cell.isBlank()) throw Error('V2 已有未知內容，不覆寫');
        writeChecked(cell,text);
      }
      function verify(n) {
        if (!exact(pointer,boundary(n))) throw Error('V2 發布邊界不符');
        for (const item of specs.slice(0,n)) {
          if (!exact(item.payloadCell,item.text) || !exact(item.manifestCell,item.manifest))
            throw Error('V2 已發布區段不符');
        }
      }
      function stage(item) {
        ensure(item.payloadCell,item.text); ensure(item.manifestCell,item.manifest);
        if (!exact(item.payloadCell,item.text) || !exact(item.manifestCell,item.manifest))
          throw Error('V2 暫存區段不符');
      }
      function append(expected,item) {
        if (exact(pointer,boundary(item.n))) { verify(item.n); return 'reused'; }
        if (item.n !== expected+1) throw Error('V2 非連續區段');
        verify(expected);
        stage(item);
        verify(expected);
        writeChecked(pointer,boundary(item.n));
        verify(item.n);
        return 'published';
      }
      // 空白前置條件已由入口確認；任何未知內容皆保留，沒有清除操作。
      ensure(pointer,boundary(0));
      let started=Date.now();
      if (append(0,specs[0])!=='published') throw Error('V2 首次發布不符');
      timings.push({segment:1,chars:specs[0].text.length,writeReadMs:Date.now()-started});
      // 模擬發布前中斷：先寫完整暫存，確認指標仍停留於前一區段。
      started=Date.now();
      stage(specs[1]); verify(1);
      if (append(1,specs[1])!=='published') throw Error('V2 暫存重試不符');
      timings.push({segment:2,chars:specs[1].text.length,writeReadMs:Date.now()-started});
      // 模擬發布成功但回應遺失：重送相同區間只能核對，不再寫入。
      if (append(1,specs[1])!=='reused') throw Error('V2 重送不符');
      verify(2);
      const result={synthetic:true,passed:true,format:2,lockScope:'document',
        throughRevision:2,beforePublishRetry:true,afterPublishReplay:true,samples:timings,
        retainedSyntheticCells:5};
      console.log(JSON.stringify(result));
      return result;
    }
  } finally {
    lock.releaseLock();
  }
}
