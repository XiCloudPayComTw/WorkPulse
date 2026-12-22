import {APP_VERSION} from '../../src/shared/release.js';
import {execFileSync} from 'node:child_process';

// 在 HTML 層標識實際建置提交，不改變共用應用程式 IIFE 的內容。
export function releaseCommit(){
 const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 if(!/^[a-f0-9]{40}$/.test(commit))throw Error('Invalid WorkPulse release commit');
 return commit;
}
export function releaseStamp(){
 return '<script>window.WORKPULSE_BUILD_COMMIT="'+releaseCommit()+'";window.WORKPULSE_BUILD_VERSION='+JSON.stringify(APP_VERSION)+';</script>';
}
