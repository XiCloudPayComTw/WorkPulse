import {defineConfig} from 'vite';
import {fileURLToPath} from 'node:url';

export default defineConfig({
 base:'./',
 plugins:[{
  name:'workpulse-react-dev-entry',apply:'serve',
  transformIndexHtml:{order:'pre',handler(){
   return [{tag:'script',attrs:{type:'module',src:'/src/react/entry.jsx'},injectTo:'head-prepend'}];
  }}
 }],
 build:{
  lib:{entry:fileURLToPath(new URL('./src/react/entry.jsx',import.meta.url)),name:'WorkPulseReactBundle',formats:['iife'],fileName:()=> 'workpulse-react.js'},
  target:'es2020',minify:true,sourcemap:false
 }
});
