import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {PageHeader} from './components/PageHeader.jsx';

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
window.WorkPulseReact=Object.freeze({mountHeader,unmountHeader});
