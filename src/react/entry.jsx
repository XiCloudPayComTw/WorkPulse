import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {PageHeader} from './components/PageHeader.jsx';
import {Navigation} from './components/Navigation.jsx';
import {OverviewPage} from '../features/overview/react/OverviewPage.jsx';
import {SettingsPage} from '../features/settings/react/SettingsPage.jsx';
import {AdminEditor} from '../features/admin/react/AdminEditor.jsx';
import {ReportFilters} from '../features/reports/react/ReportFilters.jsx';
import {AdminList} from '../features/admin/react/AdminList.jsx';
import {ReportResults} from '../features/reports/react/ReportResults.jsx';
import {AttendanceEditor} from '../features/attendance/react/AttendanceEditor.jsx';
import {JournalWork} from '../features/journals/react/JournalWork.jsx';
import {HistoryResults} from '../features/journals/react/HistoryResults.jsx';

// Temporary boundary for incremental migration. Unmount before legacy shell replacement.
let headerRoot=null,headerHost=null;
function unmountHeader(){
 if(headerRoot){headerRoot.unmount();headerRoot=null;headerHost=null;}
}
function mountHeader(host,props){
 if(!host)return;
 if(headerHost!==host){unmountHeader();headerHost=host;headerRoot=createRoot(host);}
 flushSync(()=>headerRoot.render(<PageHeader {...props}/>));
 host.dataset.reactMounted='true';
}
let attendanceRoot=null,attendanceHost=null;
function unmountAttendance(){
 if(attendanceRoot){attendanceRoot.unmount();attendanceRoot=null;attendanceHost=null;}
}
function mountAttendance(host,props){
 if(!host)return false;
 if(attendanceHost!==host){unmountAttendance();attendanceHost=host;attendanceRoot=createRoot(host);}
 flushSync(()=>attendanceRoot.render(<AttendanceEditor {...props}/>));
 host.dataset.reactAttendance='true';
 return true;
}
let journalRoot=null,journalHost=null;
function unmountJournal(){
 if(journalRoot){journalRoot.unmount();journalRoot=null;journalHost=null;}
}
function mountJournal(host,props){
 if(!host)return false;
 if(journalHost!==host){unmountJournal();journalHost=host;journalRoot=createRoot(host);}
 flushSync(()=>journalRoot.render(<JournalWork {...props}/>));
 host.dataset.reactJournal='true';
 return true;
}
let historyRoot=null,historyHost=null;
function unmountHistory(){
 if(historyRoot){historyRoot.unmount();historyRoot=null;historyHost=null;}
}
function mountHistory(host,props){
 if(!host)return false;
 if(historyHost!==host){unmountHistory();historyHost=host;historyRoot=createRoot(host);}
 flushSync(()=>historyRoot.render(<HistoryResults {...props}/>));
 host.dataset.reactHistory='true';
 return true;
}
let desktopRoot=null,mobileRoot=null,desktopHost=null,mobileHost=null;
function unmountNavigation(){
 if(desktopRoot)desktopRoot.unmount();if(mobileRoot)mobileRoot.unmount();
 desktopRoot=null;mobileRoot=null;desktopHost=null;mobileHost=null;
}
function mountNavigation(desktop,mobile,props){
 if(!desktop||!mobile)return false;
 if(desktopHost!==desktop||mobileHost!==mobile){
  unmountNavigation();desktopHost=desktop;mobileHost=mobile;
  desktopRoot=createRoot(desktop);mobileRoot=createRoot(mobile);
 }
 flushSync(()=>{desktopRoot.render(<Navigation items={props.desktop} view={props.view}/>);mobileRoot.render(<Navigation items={props.mobile} view={props.view} mobile/>);});
 desktop.dataset.reactNavigation='true';mobile.dataset.reactNavigation='true';
 return true;
}
// These regions are unmounted before the controller replaces their host.
let adminRoot=null,adminHost=null,reportRoot=null,reportHost=null;
function unmountAdmin(){if(adminRoot)adminRoot.unmount();adminRoot=null;adminHost=null;}
function unmountReport(){if(reportRoot)reportRoot.unmount();reportRoot=null;reportHost=null;}
function mountAdmin(host,props){
 if(!host)return false;
 if(host!==adminHost){unmountAdmin();adminHost=host;adminRoot=createRoot(host);}
 flushSync(()=>adminRoot.render(<AdminList {...props}/>));host.dataset.reactAdmin='true';return true;
}
function mountReport(host,props){
 if(!host)return false;
 if(host!==reportHost){unmountReport();reportHost=host;reportRoot=createRoot(host);}
 flushSync(()=>reportRoot.render(<ReportResults {...props}/>));host.dataset.reactReport='true';return true;
}
let overviewRoot=null,overviewHost=null,settingsRoot=null,settingsHost=null;
function unmountOverview(){if(overviewRoot)overviewRoot.unmount();overviewRoot=null;overviewHost=null;}
function unmountSettings(){if(settingsRoot)settingsRoot.unmount();settingsRoot=null;settingsHost=null;}
function mountOverview(host,props){if(!host)return;if(overviewHost!==host){unmountOverview();overviewHost=host;overviewRoot=createRoot(host);}flushSync(()=>overviewRoot.render(<OverviewPage {...props}/>));host.dataset.reactOverview='true';}
function mountSettings(host,props){if(!host)return;if(settingsHost!==host){unmountSettings();settingsHost=host;settingsRoot=createRoot(host);}flushSync(()=>settingsRoot.render(<SettingsPage {...props}/>));host.dataset.reactSettings='true';}
let adminEditorRoot=null,adminEditorHost=null,reportFiltersRoot=null,reportFiltersHost=null;
function unmountAdminEditor(){if(adminEditorRoot)adminEditorRoot.unmount();adminEditorRoot=null;adminEditorHost=null;}
function unmountReportFilters(){if(reportFiltersRoot)reportFiltersRoot.unmount();reportFiltersRoot=null;reportFiltersHost=null;}
function mountAdminEditor(host,props){if(!host)return;if(adminEditorHost!==host){unmountAdminEditor();adminEditorHost=host;adminEditorRoot=createRoot(host);}flushSync(()=>adminEditorRoot.render(<AdminEditor {...props}/>));host.dataset.reactAdminEditor='true';}
function mountReportFilters(host,props){if(!host)return;if(reportFiltersHost!==host){unmountReportFilters();reportFiltersHost=host;reportFiltersRoot=createRoot(host);}flushSync(()=>reportFiltersRoot.render(<ReportFilters {...props}/>));host.dataset.reactReportFilters='true';}
window.WorkPulseReact=Object.freeze({mountAdminEditor,unmountAdminEditor,mountReportFilters,unmountReportFilters,mountHeader,unmountHeader,mountAttendance,unmountAttendance,mountJournal,unmountJournal,mountHistory,unmountHistory,mountNavigation,unmountNavigation,mountAdmin,unmountAdmin,mountReport,unmountReport,mountOverview,unmountOverview,mountSettings,unmountSettings});
