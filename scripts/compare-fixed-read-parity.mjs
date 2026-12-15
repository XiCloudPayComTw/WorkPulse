import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {compareFixedReadParity} from '../candidates/migration/fixed-read-parity.mjs';
let file;
try{
 const [flag,path,...rest]=process.argv.slice(2);if(flag!=='--copy'||!path?.endsWith('.json')||rest.length||/^[a-z]+:\/\//i.test(path))throw Error('usage');
 file=await open(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0));const stat=await file.stat();if(!stat.isFile()||stat.size<2||stat.size>32*1024*1024)throw Error('size');
 const bytes=Buffer.alloc(stat.size),r=await file.read(bytes,0,bytes.length,0);if(r.bytesRead!==bytes.length||(await file.stat()).size!==stat.size)throw Error('size');
 const report=compareFixedReadParity(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));process.stdout.write(JSON.stringify(report,null,2)+'\n');process.exitCode=report.passed?0:2;
}catch{process.stderr.write('Read parity could not be verified. Use --copy <local JSON file>.\n');process.exitCode=1;}finally{if(file)await file.close();}
