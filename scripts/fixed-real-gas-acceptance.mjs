import {readFile,lstat} from 'node:fs/promises';
import {emptyAcceptanceRecord,summarizeAcceptanceRecord} from '../candidates/migration/fixed-real-gas-acceptance.mjs';
try{
 const [action,commit,path,...rest]=process.argv.slice(2);if(rest.length)throw Error('usage');
 if(action==='template'&&!path){console.log(JSON.stringify(emptyAcceptanceRecord(commit),null,2));}
 else if(action==='summarize'&&path){const stat=await lstat(path);if(!stat.isFile()||stat.size>16000)throw Error('file');const r=summarizeAcceptanceRecord(JSON.parse(await readFile(path,'utf8')),commit);console.log(JSON.stringify(r,null,2));process.exitCode=r.allReportedPass?0:2;}
 else throw Error('usage');
}catch{console.error('Acceptance record invalid. Use template <commit> or summarize <commit> <local JSON>.');process.exitCode=1;}
