import {verifyAcceptanceKit} from '../candidates/migration/verify-acceptance-kit.mjs';
try{
 const [root,commit,...extra]=process.argv.slice(2);
 if(!root||!commit||extra.length)throw Error('usage');
 console.log(JSON.stringify(await verifyAcceptanceKit(root,commit),null,2));
}catch{console.error('Acceptance kit verification failed. Check exact commit, file list, hashes and isolated defaults.');process.exitCode=1;}
