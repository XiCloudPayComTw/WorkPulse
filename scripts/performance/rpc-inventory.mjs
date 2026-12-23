// 現行 unified 公開函式盤點，不是授權引擎；不得由此清冊授予權限。
// 每列為 [資料領域,操作類型,目前入口守衛線索,函式名稱列表]。
// 守衛線索只做靜態漂移檢查，不能證明所有執行分支皆經授權。
const groups=[
 ['portal','entry','wpSharedExecution_(',['doGet','wpAccessStatus']],
 ['portal','read-sensitive','wpPrimaryOwnerAssert_(',['wpPortalStartup']],
 ['portal','session','wpCodeSessionIssue_(',['wpAccessUnlock']],
 ['portal','session','wpCodeSessionVerify_(',['wpAccessBind','wpAccessRenew']],
 ['journal','read','wpFieldAccess_(',['wpSharedBootstrap','wpSharedLoadMonth']],
 ['journal','write','wpFixedTarget_(',['wpSharedSaveJournal']],
 ['report','read','wpPrimaryOwnerAssert_(',['wpSharedQueryReport']],
 ['attendance','read','wpFixedTarget_(',['wpAttendanceLoad','wpAttendanceRange']],
 ['attendance','write','wpFixedTarget_(',['wpAttendanceSave']],
 ['attendance','read','wsRequireOwner_(',['wpOwnerAnnualLeaveUsage']],
 ['personnel','read','wsRequireOwner_(',['wpOwnerBootstrap']],
 ['permissions','write-sensitive','wpPrimaryOwnerAssert_(',['wpOwnerAccessAdmin']],
 ['personnel','write-sensitive','wsRequireOwner_(',['wpOwnerSaveEmployee']],
 ['journal','delete-sensitive','wsRequireOwner_(',['wpOwnerDeleteJournal']],
 ['system','initialize-sensitive','workPulseInitializationCheck(',['workPulseInitialize']],
 ['system','initialize-check','Session.getActiveUser()', ['workPulseInitializationCheck']],
 ['system','migrate-sensitive','wpPrivateMigrateLegacyMonthly_(',['workPulseMigrateLegacy']],
 ['system','read-sensitive','wpOwnerAssert_(',['wpOwnerMaintenance','wpOwnerRecoveryPreview']],
 ['backup','write-sensitive','wpPrimaryOwnerAssert_(',['wpOwnerBackupWorkbook','wpOwnerPrepareBackupFolder','workPulseInstallDailyBackup','workPulseRemoveDailyBackup']],
 ['backup','read-sensitive','wpPrimaryOwnerAssert_(',['wpOwnerBackupPlan','wpOwnerCompareBackupCopies','wpOwnerRestoreIsolation','workPulseCompareRestoredMonth']],
 ['backup','export-sensitive','wpPrimaryOwnerAssert_(',['wpOwnerExportBackupJson']],
 ['system','write-sensitive','wpSetFieldPause_(',['workPulsePauseFieldWrites','workPulseResumeFieldWrites']],
 ['system','read-sensitive','wpPrimaryOwnerAssert_(',['workPulseDeploymentCheck','workPulseVerifyMonthFiles','wpOwnerMigrationPreflight','wpOwnerMonthIntegrity']],
 ['dispatch','read','wpDispatchCompany_(',['wpOwnerDispatchRoster','wpOwnerDispatchBrief','wpOwnerDispatchHistory']],
 ['dispatch','write','wpDispatchCompany_(',['wpOwnerSaveDispatchPerson','wpOwnerSaveDispatchBrief']],
 ['dispatch','read-sensitive','wpDispatchCompany_(',['wpOwnerDispatchMembers']],
 ['dispatch','write-sensitive','wpDispatchCompany_(',['wpOwnerSaveDispatchMember']],
 ['dispatch','identity-check','wpSharedExecution_(',['wpDispatchIdentityCheck']],
 ['dispatch','read-write','wpDispatchEmployeeGuard_(',['wpDispatchAccess']],
 ['design','read-write','wpDesignContext_(',['wpDesignAccess']],
 ['settings','write','wsRequireOwner_(',['wpOwnerSaveCategories','wpOwnerSaveProject']],
 ['attendance','read-sensitive','wpOwnerAssert_(',['wpOwnerAttendanceConfig']],
 ['attendance','write-sensitive','wpOwnerAssert_(',['wpOwnerSaveAttendanceConfig','wpOwnerSaveAttendanceSchedule','workPulseUpgradeAttendance']]
];
export const rpcInventory=Object.freeze(groups.flatMap(([domain,operation,guardHint,names])=>names.map(name=>Object.freeze({name,domain,operation,guardHint,delegation:'not-enabled'}))));
export function verifyRpcInventory(code,inventory=rpcInventory){
 const declarations=[...code.matchAll(/^function\s+(\w+)\s*\(/gm)];
 const actual=declarations.filter(m=>!m[1].endsWith('_')).map(m=>m[1]).sort();
 const listed=inventory.map(r=>r.name).sort();
 if(new Set(actual).size!==actual.length||new Set(listed).size!==listed.length||JSON.stringify(actual)!==JSON.stringify(listed))throw Error('公開函式清冊不一致：新增/移除/重複均須人工審查');
 for(let i=0;i<declarations.length;i++){
  const m=declarations[i],row=inventory.find(r=>r.name===m[1]);if(!row)continue;
  const source=code.slice(m.index,declarations[i+1]?.index??code.length);
  if(!row.guardHint||!source.includes(row.guardHint)||row.delegation!=='not-enabled')throw Error('公開函式守衛線索或授權狀態異常：'+row.name);
 }
 return {count:actual.length,entries:inventory,scope:'static source inventory only; no permission grant or runtime authorization proof'};
}
