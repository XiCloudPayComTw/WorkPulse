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

import {createRegionRegistry} from './region-registry.js';

// The controller still owns routes, drafts and permissions; this owns React roots only.
const regions=createRegionRegistry({createRoot,flushSync});
const mountHeader=(host,props)=>regions.mount('header',host,<PageHeader {...props}/>,{scope:'shell',marker:'reactMounted'});
const mountAttendance=(host,props)=>regions.mount('attendance',host,<AttendanceEditor {...props}/>,{marker:'reactAttendance'});
const mountJournal=(host,props)=>regions.mount('journal',host,<JournalWork {...props}/>,{marker:'reactJournal'});
const mountHistory=(host,props)=>regions.mount('history',host,<HistoryResults {...props}/>,{marker:'reactHistory'});
const mountAdmin=(host,props)=>regions.mount('admin',host,<AdminList {...props}/>,{marker:'reactAdmin'});
const mountReport=(host,props)=>regions.mount('report',host,<ReportResults {...props}/>,{marker:'reactReport'});
const mountOverview=(host,props)=>regions.mount('overview',host,<OverviewPage {...props}/>,{marker:'reactOverview'});
const mountSettings=(host,props)=>regions.mount('settings',host,<SettingsPage {...props}/>,{marker:'reactSettings'});
const mountAdminEditor=(host,props)=>regions.mount('adminEditor',host,<AdminEditor {...props}/>,{marker:'reactAdminEditor'});
const mountReportFilters=(host,props)=>regions.mount('reportFilters',host,<ReportFilters {...props}/>,{marker:'reactReportFilters'});
function mountNavigation(desktop,mobile,props){
 if(!desktop||!mobile)return false;
 return regions.mountMany([
  {key:'desktop',host:desktop,element:<Navigation items={props.desktop} view={props.view}/>,scope:'shell',marker:'reactNavigation'},
  {key:'mobile',host:mobile,element:<Navigation items={props.mobile} view={props.mobileView??props.view} mobile/>,scope:'shell',marker:'reactNavigation'}
 ]);
}
window.WorkPulseReact=Object.freeze({
 mountHeader,mountAttendance,mountJournal,mountHistory,mountAdmin,mountReport,mountOverview,mountSettings,mountAdminEditor,mountReportFilters,mountNavigation,
 unmountAttendance:()=>regions.unmount('attendance'),
 unmountPage:()=>regions.unmountScope('page'),
 unmountShell:()=>regions.unmountScope('shell'),
 unmountAll:()=>regions.unmountAll(),
 activeRegions:()=>regions.activeKeys()
});
