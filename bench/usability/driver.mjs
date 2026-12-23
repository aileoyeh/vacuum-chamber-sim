// 互動式測試驅動:node driver.mjs [desk|phone] [dark] ;以 POST http://127.0.0.1:9333 送入 JS 片段操作同一頁面
import http from'http';import{createRequire}from'module';import fs from'fs';
const{chromium}=createRequire('/')('playwright');const phone=process.argv.includes('phone'),dark=process.argv.includes('dark');
const SHOTS=process.env.SHOTS||'/tmp/claude-0/s/087187613861/scratchpad/uxshots';const S=process.env.SNAP||'/home/user/vcs-snapshot';const URL_=process.env.URL_||'http://127.0.0.1:8090/';
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const ctx=await b.newContext({viewport:phone?{width:390,height:844}:{width:1366,height:768},hasTouch:phone,isMobile:phone,deviceScaleFactor:phone?2:1,colorScheme:dark?'dark':'light',acceptDownloads:true,locale:'zh-TW'});
const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push('c:'+m.text()));const dl=[];p.on('download',async d=>{const f='/tmp/claude-0/s/087187613861/scratchpad/'+d.suggestedFilename();await d.saveAs(f);dl.push(f)});
let dlg=[];p.on('dialog',d=>{dlg.push(d.type()+':'+d.message());d.accept()});
let clicks=0;const c=async(s,o)=>{clicks++;await p.click(s,{timeout:4000,...o})};
const st=G=>{G.n=clicks;return G};
const shot=n=>p.screenshot({path:`${SHOTS}/${n}.png`});const ev=(f,a)=>p.evaluate(f,a);const w=ms=>p.waitForTimeout(ms);
const text=async s=>p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent).map(e=>e.innerText).join('\n---\n'),s);
const idle=async(t=90000)=>{const a=Date.now();await p.waitForFunction(()=>window.__app?.out,null,{timeout:t}).catch(e=>console.log(e.message));return Date.now()-a};
await p.goto(URL_);
const AF=Object.getPrototypeOf(async function(){}).constructor;
http.createServer((q,r)=>{let s='';q.on('data',d=>s+=d).on('end',async()=>{try{const v=await new AF('p','ctx','c','shot','ev','w','text','idle','errs','dl','dlg','S','fs','cl',s)(p,ctx,c,shot,ev,w,text,idle,errs,dl,dlg,S,fs,()=>clicks);r.end((typeof v==='string'?v:JSON.stringify(v,null,1)??'')+`\n[clicks ${clicks}]`)}catch(e){r.end('ERR '+e.message.slice(0,900)+`\n[clicks ${clicks}]`)}})}).listen(9333,'127.0.0.1');console.log('up');
