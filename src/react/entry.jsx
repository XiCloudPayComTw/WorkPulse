import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {PageHeader} from './components/PageHeader.jsx';
import {AttendanceEditor} from '../features/attendance/react/AttendanceEditor.jsx';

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
window.WorkPulseReact=Object.freeze({mountHeader,unmountHeader,mountAttendance,unmountAttendance});
