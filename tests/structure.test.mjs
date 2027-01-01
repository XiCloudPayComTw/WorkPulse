import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import vm from 'node:vm';
import {DESIGN_NAV,designRouteAllowed} from '../src/features/artwork/production-ui.js';
import {resolveWorkspaceView,visibleNavigation,canPreviewCompany,DISPATCH_NAV,renderCompanySelector} from '../src/app/navigation.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=path=>readFileSync(resolve(root,path),'utf8');
const present=path=>existsSync(resolve(root,path));

test('front-end source files are categorized by responsibility',()=>{
 const expected=[
  'src/app.js','src/app/main.js','src/app/attendance-lifecycle.js',
  'src/shared/utils.js','src/shared/icons.js','src/shared/xlsx.js',
  'src/services/cloud.js',
  'src/features/journals/data.js','src/features/journals/quick-entry.js',
  'src/features/attendance/attendance.js',
  'src/features/attendance/attendance-state.js','src/features/attendance/attendance-ui.js',
  'src/features/payroll/payroll.js','src/features/payroll/payroll-ui.js',
  'src/features/payroll/payroll-xlsx.js',
  'src/features/reports/reports.js','src/features/reports/report-ui.js',
  'src/features/admin/admin.js'
 ];
 for(const path of expected)assert.ok(present(path),'Missing '+path);
 for(const old of ['src/data.js','src/attendance-ui.js','src/attendance-state.js',
    'src/payroll.js','src/cloud.js','src/admin.js','src/xlsx.js'])
  assert.equal(present(old),false,'Old flat source remains: '+old);
});
test('CSS browser imports and Apps Script inline CSS have identical ordering',()=>{
 const manifest=read('styles/index.css');
 const filenames=[...manifest.matchAll(/@import url\("\.\/([^"]+)"\);/g)].map(x=>x[1]);
 assert.deepEqual(filenames,[
  'base.css','cloud.css','admin.css','reports.css','stability.css',
  'legacy-review.css','attendance.css','payroll.css','field-mobile.css','daily-work.css'
 ]);
 const gas=read('scripts/build-gas.mjs');
 const declared=gas.match(/const styleFiles=(\[[^\]]+\]);/);
 assert.ok(declared,'Missing CSS order declaration');
 assert.deepEqual(JSON.parse(declared[1]),filenames.map(x=>'styles/'+x));
 assert.match(read('index.html'),/styles\/index\.css/);
 assert.match(read('scripts/build.mjs'),/'styles'/);
});
test('Apps Script public/private and legacy sources remain physically isolated',()=>{
 const required=[
  'apps-script/shared/Core.gs','apps-script/shared/Monthly.gs',
  'apps-script/journals/Simple.gs',
  'apps-script/attendance/Attendance.gs','apps-script/attendance/AttendanceSave.gs',
  'apps-script/attendance/AttendanceRange.gs',
  'apps-script/admin/Owner.gs','apps-script/admin/OwnerCategories.gs','apps-script/admin/OwnerProjects.gs','apps-script/admin/OwnerAttendance.gs',
  'apps-script/legacy/Code.gs','apps-script/legacy/Review.gs'
 ];
 for(const path of required)assert.ok(present(path),'Missing '+path);
 for(const old of ['apps-script/Core.gs','apps-script/Monthly.gs','apps-script/Owner.gs',
  'apps-script/AttendanceSave.gs','apps-script/Code.gs'])
   assert.equal(present(old),false,'Old flat source remains: '+old);
 const gas=read('scripts/build-gas.mjs');
 assert.match(gas,/apps-script\/admin\/Owner\.gs/);
 assert.match(gas,/apps-script\/admin\/OwnerProjects\.gs/);
 assert.match(gas,/apps-script\/admin\/OwnerCategories\.gs/);
 assert.match(read('apps-script/shared/Core.gs'),/function wsCategories_/);
 assert.doesNotMatch(read('apps-script/admin/OwnerCategories.gs'),/function wsCategories_/);
 assert.match(read('apps-script/admin/OwnerCategories.gs'),/function wpOwnerSaveCategories/);
 assert.match(gas,/if\(isOwner\)/);
 assert.doesNotMatch(gas,/readFile\('apps-script\/legacy\/(?:Code|Review)\.gs'/);
});


test('Excel export interaction module is loaded by both browser and GAS entries',()=>{
 assert.match(read('src/app.js'),/import ['"]\.\/features\/payroll\/payroll-ui\.js['"]/);
 assert.match(read('scripts/build-gas.mjs'),/src\/features\/payroll\/payroll-ui\.js/);
});

test('React/Vite migration is isolated and built for both deployment paths',()=>{
 const pkg=JSON.parse(read('package.json'));
 assert.match(pkg.scripts.dev,/^vite /);
 assert.ok(pkg.dependencies.react&&pkg.dependencies['react-dom']&&pkg.devDependencies.vite);
 for(const path of ['src/react/components/PageHeader.jsx','src/react/entry.jsx','vite.config.mjs','scripts/frontend/react-bundle.mjs'])assert.ok(present(path));
 assert.match(read('src/react/region-registry.js'),/createRoot\(host\)/);
 assert.match(read('src/react/entry.jsx'),/regions\.mount\('header'/);
 assert.match(read('src/app/main.js'),/WorkPulseReact\?\.mountHeader/);
 assert.match(read('scripts/build.mjs'),/buildApplicationBundle\(\)/);
 assert.match(read('scripts/build-gas.mjs'),/gasInlineScript\(application,/);
 assert.match(read('scripts/pwa-smoke.mjs'),/data-react-mounted/);
});
test('attendance DOM prioritizes actual editor before calendar, records and metrics',()=>{
 const source=read('src/features/attendance/attendance-ui.js');
 assert.ok(source.includes("'<div class=\"att-layout\">'+editor+calendar+'</div>'+table+metrics+exportPanel+law"));
 const main=read('src/app/main.js');
 assert.match(main,/wp-entry-context/);assert.match(main,/wp-history-filters/);
 assert.match(main,/expanded:new Set\(\)/);assert.match(main,/state\.expanded\.clear\(\);historyPages\.clear\(\);state\.expanded\.add\(date\)/);assert.doesNotMatch(main,/state\.expanded\.add\(groups\[0\]\.date\)/);
});

test('attendance React ownership and native control bridge preserve the legacy data pipeline',()=>{
 const ui=read('src/features/attendance/attendance-ui.js'),bridge=read('src/react/entry.jsx'),component=read('src/features/attendance/react/AttendanceEditor.jsx');
 assert.match(bridge,/regions\.mount\('attendance'/);
 assert.match(bridge,/<AttendanceEditor/);
 assert.match(ui,/renderLegacyAttendanceEditor/);
 assert.match(ui,/updateAttendance\(field,value\)/);
 assert.match(ui,/submitAttendance\(false,longWork\)/);
 assert.match(ui,/calendar\.outerHTML=renderAttendanceCalendar/);
 assert.match(component,/defaultValue=/);
 assert.match(component,/<SheetChoice/);assert.match(read('src/react/components/SheetChoice.jsx'),/select\.dispatchEvent\(new Event\('change'/);
 assert.match(read('src/app/mobile-workflow.js'),/select\.closest\('\[data-react-attendance=true\]'\)/);
 assert.match(read('scripts/browser-smoke.mjs'),/attendanceSaveCheck/);
});

test('journal React owns task cards while preserving the single draft and native event pipeline',()=>{
 const main=read('src/app/main.js'),bridge=read('src/react/entry.jsx'),work=read('src/features/journals/react/JournalWork.jsx');
 assert.match(bridge,/regions\.mount\('journal'/);
 assert.match(bridge,/<JournalWork/);
 assert.match(main,/journalReactKeys=new WeakMap/);
 assert.match(main,/refreshJournalWork\(\)/);
 assert.match(main,/prepareJournalSubmission/);
 assert.match(main,/saveQuickDraft/);
 assert.match(work,/memo\(function TaskCard/);
 assert.match(work,/key=\{t\.reactKey\}/);
 assert.match(work,/<SheetChoice/);assert.match(read('src/react/components/SheetChoice.jsx'),/select\.dispatchEvent\(new Event\('input'/);
 assert.match(read('scripts/browser-smoke.mjs'),/journalSaveCheck/);
});

test('history React owns results while the existing controller preserves filter and permission rules',()=>{
 const main=read('src/app/main.js'),bridge=read('src/react/entry.jsx'),history=read('src/features/journals/react/HistoryResults.jsx');
 assert.match(bridge,/regions\.mount\('history'/);
 assert.match(bridge,/<HistoryResults/);
 assert.match(main,/refreshHistoryResults\(\)/);
 assert.match(main,/clearTimeout\(historyQueryTimer\)/);
 assert.match(history,/memo\(function HistoryDay/);
 assert.match(history,/historyDetailPage\(group,page\)/);
 assert.match(history,/writeIds\?\.includes\(j\.employeeId\)/);
 assert.doesNotMatch(history,/dangerouslySetInnerHTML/);
 assert.match(read('scripts/browser-smoke.mjs'),/historyReactCheck/);
});

test('React navigation retains authenticated shell and keeps one route policy',()=>{
 const main=read('src/app/main.js'),bridge=read('src/react/entry.jsx'),nav=read('src/react/components/Navigation.jsx');
 assert.match(main,/const reusable=root\.querySelector\('\.shell\[data-wp-shell="react"\]'\)/);
 assert.match(main,/if\(!reusable\)/);
 assert.match(main,/content\.innerHTML=page/);
 assert.match(main,/function renderLegacyShell/);
 assert.match(main,/function renderAccessGate\(\)\{\s*clearShellMarkup\(\);\s*selectReport\.clear\(\);\s*cancelConfirmation\(\);\s*clearDispatch\(\)/);
 assert.match(main,/window\.WorkPulseReact\?\.unmountAll\(\)/);
 assert.match(main,/const desktop=workspaceMenu\(desktopNav\(\),state\.view\),mobile=workspaceMenu\(mobileNav\(\),state\.view\)/);
 assert.ok(main.indexOf("if(action==='admin-section')")<main.indexOf("if(action.startsWith('access-admin-'))"),'settings section event independent from access RPC');
 assert.match(main,/function desktopNav\(\)\{let items=desktopWorkspaceNavigation\(isCloud,state\.cloud\.user\?\.role,isMobileViewport\(\)\)\.filter\(item=>item\.id!=='history'\)\.map\(item=>item\.id==='entry'\?.*?\);if\(isUnifiedPortal&&isOwnerPortal&&state\.cloud\.user\?\.role==='admin'\)/);
 assert.match(main,/items\.filter\(item=>item\.id!=='settings'\)\.map\(item=>item\.id==='team'/);
 assert.match(main,/function workspaceView\(view\)\{return dispatchEmployee\(\)\?'dispatch':resolveWorkspaceView\(view,isCloud,state\.cloud\.user\?\.role,isMobileViewport\(\)\);\}/);
 assert.match(main,/function visibleNav\(\)\{if\(dispatchEmployee\(\)\)return DISPATCH_NAV;const routes=visibleNavigation\(isCloud,state\.cloud\.user\?\.role\),items=companyPreviewAllowed\(\)\?\[\.\.\.routes,\.\.\.DISPATCH_NAV\]:routes;return designAllowed\(\)\?\[\.\.\.items,DESIGN_NAV\]:items;\}/);
 assert.match(main,/function companyPreviewAllowed\(\)\{return dispatchEmployee\(\)&&state\.cloud\.phase==='ready'\|\|canPreviewCompany\(isCloud,isOwnerPortal,state\.cloud\.user\?\.role,state\.cloud\.phase\);\}/);
 assert.match(main,/if\(companySwitchBlocked\(view\)\)return;/);
 assert.match(main,/root\.innerHTML = \x60<div class="\$\{companyShellClasses\(\)\}"/);
 assert.match(main,/!visibleNav\(\)\.some\(n=>n\.id===view\)\|\|!allowedMobileView\(view\)/);
 const policy=read('src/app/navigation.js');
 assert.match(policy,/view==='overview'&&canShowWorkspaceReports\(isCloud,role,mobile\)\?'insights':view/);
 assert.match(policy,/return !isCloud\|\|role==='admin'/);
 assert.match(main,/function mobileNav\(\)\{return desktopNav\(\);\}/);
 assert.match(main,/view=workspaceView\(view\);if\(companySwitchBlocked\(view\)\)/);
 assert.match(bridge,/view=\{props\.mobileView\?\?props\.view\} mobile/);
 assert.match(main,/journalTabs\(\)\+renderHistory\(\)/);
 assert.match(policy,/workspaceNavigationView\(view\)\{return view==='history'\?'entry':view/);
 assert.match(main,/workspaceNavigationView\(state\.view\)/);
 assert.match(bridge,/key:'desktop'/);
 assert.match(bridge,/key:'mobile'/);
 assert.match(nav,/memo\(function NavButton/);
 assert.match(nav,/aria-current=\{selected\?'page':'false'\}/);
 assert.match(read('scripts/browser-smoke.mjs'),/shellCheck/);
});

test('React admin and reports retain role and query guards, bound list rendering and full export',()=>{
 const main=read('src/app/main.js'),bridge=read('src/react/entry.jsx'),admin=read('src/features/admin/react/AdminList.jsx'),report=read('src/features/reports/react/ReportResults.jsx');
 assert.match(main,/state\.cloud\.user\?\.role!=='admin'/);
 assert.match(main,/selectReport\.clear\(\)/);
 assert.match(bridge,/regions\.mount\('admin'/);
 assert.match(bridge,/regions\.mount\('report'/);
 assert.match(admin,/PAGE_SIZE=20/);
 assert.match(report,/DETAIL_SIZE=40/);
 assert.match(report,/data-action="report-export-xlsx"/);
 assert.doesNotMatch(admin+report,/dangerouslySetInnerHTML/);
});

test('route-owned lifecycle resources are released while durable writes retain existing guards',()=>{
 const main=read('src/app/main.js'),bridge=read('src/react/entry.jsx'),hook=read('src/react/hooks/useDeferredFocus.js'),mobile=read('src/app/mobile-workflow.js');
 assert.match(bridge,/regions\.mount\('overview'/);assert.match(bridge,/regions\.mount\('settings'/);
 assert.match(hook,/useLayoutEffect\(\(\)=>\(\)=>/);assert.match(hook,/cancelAnimationFrame/);
 assert.match(main,/reportRead\.abort\(\)/);assert.match(main,/selectHistoryGroups\.clear\(\)/);
 assert.match(main,/clearPageHighlights\(\)/);assert.match(mobile,/wpDockObserver\?\.disconnect\(\)/);
 assert.match(main,/if\(state\.dirty\)flushQuickDraft\(\)/);
});

test('remaining primary forms use React and shared sheet choice with explicit subscription disposal',()=>{
 const bridge=read('src/react/entry.jsx'),mobile=read('src/app/mobile-workflow.js'),sheet=read('src/react/components/SheetChoice.jsx'),main=read('src/app/main.js');
 assert.match(bridge,/regions\.mount\('adminEditor'/);assert.match(bridge,/regions\.mount\('reportFilters'/);
 assert.match(sheet,/useDeferredFocus\(ref\)/);assert.match(sheet,/select\.isConnected/);
 assert.match(mobile,/if\(wpMobileCleanup\)return wpMobileCleanup/);
 assert.match(mobile,/target\.removeEventListener\(type,handler\)/);
 assert.match(main,/if\(activeRoute==='team'\)\{cancelAdminRead\(\);designSetup\.reset\(\);adminSection='people';\}/);
 assert.match(main,/pagehide.*disposeMobileWorkflow/);
 assert.match(read('src/features/admin/react/AdminEditor.jsx'),/data-admin-field="canExportExcel"/);
 assert.match(read('src/features/reports/react/ReportFilters.jsx'),/data-report-filter/);
});

test('unified Vite entry orders React before app, and static package excludes source tree',()=>{
 const entry=read('src/production-entry.js'),build=read('scripts/build.mjs'),gas=read('scripts/build-gas.mjs'),config=read('vite.config.mjs');
 assert.ok(entry.indexOf("import './react/entry.jsx'")>=0&&entry.indexOf("import './react/entry.jsx'")<entry.indexOf("import './app.js'"));
 assert.match(config,/src\/production-entry\.js/);
 assert.match(build,/dist\/src\/workpulse-app\.js/);
 assert.doesNotMatch(build,/'favicon\.svg',\s*'src'/);
 assert.match(gas,/gasInlineScript\(application,/);
 assert.match(read('scripts/verify-frontend.mjs'),/assert\.equal\(decoded,application/);
});

test('shell optimization owns only noneditable slots and invalidates external lamp updates',()=>{
 const main=read('src/app/main.js'),pwa=read('src/app/pwa-ui.js');
 assert.match(main,/syncShellMarkup\(actionsHost,actions\)/);
 assert.match(main,/invalidateShellMarkup\(lamp\.closest\('\.top-actions'\)\)/);
 assert.match(main,/syncShellMarkup\(supportHost,support\)/);
 assert.match(pwa,/syncShellMarkup\(slot,pwaMarkup\(false\)\)/);
 assert.match(main,/content\.innerHTML=page/);
});

test('formal dispatch employee route policy preserves owner and legacy access without exposing other companies',()=>{
 const main=read('src/app/main.js');
 const names=['dispatchEmployee','dispatchCanWrite','workspaceView','companyPreviewAllowed','designAllowed','visibleNav'];
 const lines=main.split('\n');
 const declarations=names.map(name=>{
  const line=lines.find(x=>x.startsWith('function '+name+'('));assert.ok(line,'missing policy '+name);return line;
 }).join('\n');
 // Execute the actual production policy declarations, with the real navigation helpers.
 const context={isUnifiedPortal:true,isCloud:true,isOwnerPortal:false,state:{cloud:{phase:'ready',user:{role:'guest',company:'dian',capabilities:['dispatch.read']}}},fixed:true,mobile:false,
  resolveWorkspaceView,visibleNavigation,canPreviewCompany,DISPATCH_NAV,DESIGN_NAV,designRouteAllowed};
 context.wpFixedGuest=()=>context.fixed;
 context.isMobileViewport=()=>context.mobile;
 vm.createContext(context);vm.runInContext(declarations,context);
 const ids=()=>Array.from(context.visibleNav(),x=>x.id);
 for(const mobile of [false,true]){
  context.mobile=mobile;
  assert.equal(context.dispatchEmployee(),true);
  assert.equal(context.companyPreviewAllowed(),true);
  assert.equal(context.dispatchCanWrite(),false);
  assert.deepEqual(ids(),['dispatch']);
  for(const view of ['overview','team','attendance','entry','history','settings','insights','dispatch','design'])assert.equal(context.workspaceView(view),'dispatch');
 }
 context.state.cloud.user.capabilities.push('dispatch.write');assert.equal(context.dispatchCanWrite(),true);
 context.state.cloud.user={role:'guest',company:'jie',capabilities:['journal.read.self']};
 assert.equal(context.dispatchEmployee(),false);assert.equal(context.companyPreviewAllowed(),false);assert.equal(context.dispatchCanWrite(),false);
 assert.ok(!ids().includes('dispatch'));assert.ok(!ids().includes('team'));assert.ok(!ids().includes('design'));assert.equal(context.workspaceView('overview'),'overview');
 context.state.cloud.user.capabilities.push('design.read');assert.ok(ids().includes('design'));
 context.state.cloud.user={role:'admin'};context.isOwnerPortal=true;context.fixed=false;context.mobile=false;
 assert.equal(context.workspaceView('overview'),'insights');assert.equal(context.companyPreviewAllowed(),true);assert.equal(context.dispatchCanWrite(),true);assert.ok(ids().includes('team'));assert.ok(ids().includes('dispatch'));
 context.isCloud=false;context.isUnifiedPortal=false;context.isOwnerPortal=false;
 assert.equal(context.companyPreviewAllowed(),true);assert.equal(context.dispatchCanWrite(),true);
 const selector=renderCompanySelector('dispatch',true,'dian');
 const button=(id)=>selector.match(new RegExp('<button[^>]+data-company="'+id+'"[^>]*>'))?.[0]||'';
 assert.match(button('jie'),/ disabled/);assert.match(button('third'),/ disabled/);assert.doesNotMatch(button('dian'),/ disabled/);assert.match(button('dian'),/aria-pressed="true"/);
});
