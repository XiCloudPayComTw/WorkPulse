// Run locally, only on an offline copy. Do not paste source data into CI or issues.
import {open} from 'node:fs/promises';
import {constants} from 'node:fs';
import {inspectMigrationBytes} from '../candidates/migration/fixed-copy-preflight.mjs';
let handle;
try{
 const args=process.argv.slice(2);
 if(args.length!==2||args[0]!=='--copy'||!args[1].endsWith('.json')||/^[a-z]+:\/\//i.test(args[1]))throw Error('usage');
 handle=await open(args[1],constants.O_RDONLY|(constants.O_NOFOLLOW||0));
 const stat=await handle.stat();if(!stat.isFile()||stat.size<2||stat.size>32*1024*1024)throw Error('copy-size');
 const bytes=Buffer.alloc(stat.size),r=await handle.read(bytes,0,bytes.length,0);
 if(r.bytesRead!==bytes.length||(await handle.stat()).size!==stat.size)throw Error('copy-changed');
 const report=inspectMigrationBytes(bytes);
 process.stdout.write(JSON.stringify(report,null,2)+'\n');process.exitCode=report.ready?0:2;
}catch{
 // Never output paths, data, payroll, raw exception text or employee identifiers.
 process.stderr.write('Migration preflight could not verify the offline copy. Use --copy <local JSON file>.\n');process.exitCode=1;
}finally{if(handle)await handle.close();}
