import {build} from 'vite';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';

// Exactly the same self-contained production React region for Pages and GAS HTMLService.
export async function buildReactBundle(){
 const configFile=fileURLToPath(new URL('../../vite.config.mjs',import.meta.url));
 // Vite library builds preserve process.env by default. Eliminate React's development branch.
 const result=await build({configFile,mode:'production',define:{'process.env.NODE_ENV':JSON.stringify('production')},logLevel:'warn',build:{write:false,emptyOutDir:false}});
 const outputs=(Array.isArray(result)?result:[result]).flatMap(r=>r.output||[]);
 if(outputs.length!==1||outputs[0].type!=='chunk'||outputs[0].imports.length||outputs[0].dynamicImports.length)
  throw Error('Expected one self-contained React IIFE');
 const code=outputs[0].code;
 if(!code.includes('WorkPulseReact'))throw Error('React bridge missing from bundle');
 const bytes=Buffer.byteLength(code,'utf8'),gzipBytes=gzipSync(code).byteLength;
 console.log('PERF Vite React bundle bytes: '+bytes+'; gzip bytes: '+gzipBytes);
 if(bytes>350000)console.warn('PERF warning: React bridge exceeds 350 KB raw budget; investigate before expanding migration');
 return code;
}
export function injectReactBundle(html,src){
 const marker='<script type="module"';
 if(html.split(marker).length!==2||!/^[/a-zA-Z0-9_.-]+$/.test(src))throw Error('Invalid React script insertion');
 return html.replace(marker,'<script src="'+src+'"></script>\n  '+marker);
}
