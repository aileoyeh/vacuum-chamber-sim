// 打包成單一 HTML,雙擊(file://)即可使用:node tools/offline.mjs [輸出檔]
import{build}from'esbuild';import fs from'fs';import path from'path';import{gzipSync}from'zlib';
const root=path.join(import.meta.dirname,'..'),web=path.join(root,'web'),out=path.resolve(process.argv[2]||path.join(root,'dist/真空腔設計模擬_離線版.html'));
const rd=f=>fs.readFileSync(path.join(web,f),'utf8'),gz=f=>gzipSync(fs.readFileSync(path.join(web,f)),{level:9}).toString('base64');
const swap=(s,a,b,n=1)=>{if(s.split(a).length-1!==n)throw Error(`應有 ${n} 處,請更新打包程式:${a}`);return s.split(a).join(b)};
// file:// 下不能抓檔案,也不能開模組 worker:資料改由頁面內嵌,worker 由 Blob 建立
const edit={
  'app.js':s=>swap(swap(s,"new Worker(new URL('./worker.js',import.meta.url),{type:'module'})","new Worker(URL.createObjectURL(new Blob(['self.__WASM={occt:\"',__txt('occt'),'\",mani:\"',__txt('mani'),'\"};',__txt('worker')],{type:'text/javascript'})))"),
    "const r=await fetch(`samples/${id}.txt`);if(!r.ok)throw Error('範例檔讀取失敗');await openBuf(await r.arrayBuffer(),","await openBuf((await __un(__txt('s-'+id))).buffer,"),
  'worker.js':s=>swap(swap(s,"init({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href})","init({locateFile:f=>f,wasmBinary:await __un(self.__WASM.occt)})"),"initM({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href})","initM({locateFile:f=>f,wasmBinary:await __un(self.__WASM.mani)})")};
const un="const __un=async b=>{const s=atob(b.trim()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())};";
const plugin={name:'offline',setup(b){b.onLoad({filter:/web\/js\/(app|worker)\.js$/},a=>({contents:edit[path.basename(a.path)](fs.readFileSync(a.path,'utf8')),loader:'js'}))}};
const pack=async(f,pre)=>{const r=await build({entryPoints:[path.join(web,'js',f)],bundle:true,write:false,format:'iife',minify:true,charset:'utf8',target:'es2022',logLevel:'error',legalComments:'inline',alias:{three:path.join(web,'vendor/three.module.js')},define:{'import.meta.url':'"about:blank"'},external:['node:*','module','fs','path','url'],banner:{js:pre},plugins:[plugin]});return r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replace(/<!--/g,'<\\!--')};
const worker=await pack('worker.js',un),app=await pack('app.js',"const __txt=k=>document.getElementById('d-'+k).textContent;"+un);
const data=(k,t)=>`<script type="text/plain" id="d-${k}">${t}</script>\n`;
let h=rd('index.html');
h=h.replace(/<link rel="stylesheet" href="https:[^>]*>\n?/,'').replace(/<script type="importmap">.*?<\/script>/,'').replace(/<script id="nofile">.*?<\/script>\n?/s,'');
h=swap(h,'<link rel="stylesheet" href="style.css">',`<style>${rd('style.css')}</style>`);
const lic=['license.occt.txt','license.occt-import-js.txt','license.manifold.txt'].map(f=>f+'\n'+rd('vendor/'+f)).join('\n\n').replace(/<\/script/gi,'<\\/script');
const body=data('occt',gz('vendor/occt-import-js.wasm'))+data('mani',gz('vendor/manifold.wasm'))+['box','cylinder','door'].map(k=>data(`s-${k}_chamber`,gz(`samples/${k}_chamber.txt`))).join('')+data('worker',worker)+data('license',lic)+`<script>${app}</script>`;
h=swap(h,'<script type="module" src="js/app.js"></script>','@@BODY@@').split('@@BODY@@').join(body);
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,h);console.log(out,(h.length/1e6).toFixed(1)+' MB');
