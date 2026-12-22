import packageInfo from '../../package.json' with {type:'json'};

// 所有介面及離線報表共用 package.json 的發行版本。
// Vite 正式建置將版本編譯成常數，不把 package.json 的其他欄位帶入應用程式。
export const APP_VERSION=typeof __WORKPULSE_APP_VERSION__==='string'?__WORKPULSE_APP_VERSION__:'v'+packageInfo.version;
export function assertAppRelease(expected,root){
 if(expected===undefined||expected===APP_VERSION)return;
 if(root){root.setAttribute('role','alert');root.textContent='WorkPulse 版本不一致，請儲存其他分頁的工作、關閉網站分頁後重新開啟。未清除本機資料。';}
 throw Error('WorkPulse release mismatch: '+expected+' / '+APP_VERSION);
}
