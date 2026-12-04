/** Preserve the existing day on append. No silent rebase: server still checks expectedRevision. */
export function prepareJournalSubmission(draft,previous){
 if(previous&&(previous.date!==draft.date||previous.employeeId!==draft.employeeId))throw Error('日誌人員或日期不符');
 if((previous?.revision||0)!==(draft.revision||0))throw Error('CONFLICT: 此日誌已有更新，請先從歷史紀錄核對原內容');
 if(draft.editing&&!previous)throw Error('原日誌已不存在，請重新讀取');
 const merge=(before,added)=>{const a=String(before||''),b=String(added||'').trim();const result=b?(a?a+'\n'+b:b):a;if(result.length>2000)throw Error('每日補充超過 2000 字，請從歷史紀錄整理後再追加');return result;};
 const tasks=draft.editing?[...draft.tasks]:[...(previous?.tasks||[]),...draft.tasks];
 if(!tasks.length||tasks.length>100)throw Error('同一天最多可填寫 100 項工作');
 if(new Set(tasks.map(t=>t.id)).size!==tasks.length)throw Error('工作識別碼重複，請先核對歷史紀錄');
 if(tasks.some(t=>!Number.isFinite(Number(t.hours))||Number(t.hours)<0||Number(t.hours)>24)||tasks.reduce((n,t)=>n+Number(t.hours),0)>24)throw Error('每日總工時不可超過 24 小時（含已儲存工作）');
 return {...draft,tasks,note:draft.editing?draft.note:merge(previous?.note,draft.note),tomorrow:draft.editing?draft.tomorrow:merge(previous?.tomorrow,draft.tomorrow)};
}
