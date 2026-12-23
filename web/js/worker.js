// 背景計算:STEP 解析、網格、求解、板厚搜尋
import init from'../vendor/occt-import-js.js';
import initM from'../vendor/manifold.js';
import{extractSkin}from'./geometry.js';import{buildShell,quality}from'./remesh.js';import{solveShell}from'./fem.js';
import{variants}from'./improve.js';
import{regionMat,ribPositions,meshSize,summarize,checks}from'./rules.js';
let lastMs,occt,MF,skin,cache={};
const prog=id=>(msg,x)=>postMessage({id,progress:msg,x});
const need=(d)=>({faces:d.faces,ports:d.ports,extra:d.extra.map(e=>({...e})),ribs:(d.skip?.rib?[]:d.ribs).filter(r=>r.on!==false).map(r=>({...r,pos:ribPositions(r,skin.faces)}))});
function model(d,q,p){const g=need(d),h=meshSize(skin.area,q),key=JSON.stringify([g,h,d.mat]);if(cache.key===key)return cache.m;p('劃分網格',.02);const m=buildShell(skin,g,h,x=>p('劃分網格',x));cache={key,m};return m}
const fixSet=(d,m)=>{if(d.support!=='fixed'||!d.fix.length)return null;const s=new Set();for(let e=0;e<m.R.length;e++)if(d.fix.includes(m.regions[m.R[e]].face)&&m.regions[m.R[e]].type==='wall')for(let j=0;j<3;j++)s.add(m.T[3*e+j]);return s};
onmessage=async({data:{id,cmd,...a}})=>{const p=prog(id);try{
  if(cmd==='load'){p('載入 CAD 核心',.05);
    if(!occt)occt=await init({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href});
    p('解析 STEP，檔案較大時需要十幾秒',.3);const r=occt.ReadStepFile(new Uint8Array(a.buf),{linearUnit:'millimeter',linearDeflectionType:'absolute_value',linearDeflection:.6,angularDeflection:.25});
    if(!r.success||!r.meshes.length)throw Error('無法讀取這個 STEP 檔，請確認是 AP203/AP214/AP242 的實體模型');
    const ms=r.meshes.map(m=>({name:m.name,color:m.color,position:m.attributes.position.array,normal:m.attributes.normal?.array,index:m.index.array,faces:m.brep_faces}));
    p(ms.length>1?`合併 ${ms.length} 個零件並辨識腔體，大型組合件約需 10–30 秒`:'辨識真空側壁面與開口',.7);if(ms.length>1&&!MF)try{MF=await initM({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href});MF.setup()}catch{}
    lastMs=ms;skin=extractSkin(ms,MF,a.roles);cache={};postMessage({id,ok:{skin,meshes:ms}})}
  else if(cmd==='reskin'){p('依新的零件角色重新判讀',.3);const s=extractSkin(lastMs,MF,a.roles);if(skin.mode==='wall'&&(s.mode!=='wall'||s.faces.length<3||s.volume<skin.volume*.1))throw Error('這樣指定組不出封閉的腔體，已還原原本的角色');skin=s;cache={};postMessage({id,ok:{skin}})}
  else if(cmd==='mesh'){const m=model(a.design,a.design.mesh,p),len=w=>w.edges.reduce((s,[i,j])=>s+Math.hypot(m.P[3*i]-m.P[3*j],m.P[3*i+1]-m.P[3*j+1],m.P[3*i+2]-m.P[3*j+2]),0);postMessage({id,ok:{P:m.P,welds:m.welds.map(({elems,...w})=>({...w,len:len(w),t:w.t?w.t:w.face!==undefined?m.regions[w.face].t:m.regions[m.R[elems[0]]].t}))}})}
  else if(cmd==='solve'){const d=a.design,m=model(d,d.mesh,p),res=solveShell(m,regionMat(d),d.press.atm*1e-6,{fix:fixSet(d,m),progress:p});delete res.full;const{solver,...mm}=m;postMessage({id,ok:{model:mm,res,q:quality(m)}})}
  else if(cmd==='advise'){const V=[{label:'目前設計',d:a.design},...variants(a.design,skin)],rows=[];for(const[i,v]of V.entries()){p(`試算 ${v.label}（${i+1}/${V.length}）`,i/V.length);try{const d=v.d,m=buildShell(skin,need(d),meshSize(skin.area,'fast')),res=solveShell(m,regionMat(d),d.press.atm*1e-6,{fix:fixSet(d,m)}),s=summarize(m,res,skin,d),c=checks(s,res,m,skin,d,null).filter(x=>['yield','defl','buck','weld','local'].includes(x.id));
      rows.push({label:v.label,d:i?d:null,s:Math.max(s.main.v,s.rib.v),u:s.u.v,l:s.lambda,m:s.mass,w:Math.max(...c.map(x=>x.u)),bad:c.filter(x=>x.st==='bad').map(x=>x.name)})}catch(e){if(!i)throw e}}cache={};postMessage({id,ok:rows})}
  else if(cmd==='optimize'){const list=[2,3,4,5,6,8,10,12,15,18,20,25,30,40],rows=[];let lo=0,hi=list.length-1;const run=i=>{const d=structuredClone(a.design);d.faces.forEach((f,k)=>{if(a.faces.includes(k))f.t=list[i]});
      p(`試算板厚 ${list[i]} mm(第 ${rows.length+1} 次)`,rows.length/5);const m=buildShell(skin,need(d),meshSize(skin.area,'fast')),res=solveShell(m,regionMat(d),d.press.atm*1e-6,{fix:fixSet(d,m)}),s=summarize(m,res,skin,d),c=checks(s,res,m,skin,d,null).filter(x=>['yield','defl','buck','weld','local'].includes(x.id)),bad=c.filter(x=>x.st==='bad');
      rows.push({t:list[i],s:Math.max(s.main.v,s.rib.v),u:s.u.v,l:s.lambda,m:s.mass,pass:!bad.length,why:bad.map(x=>x.name)});return!bad.length};
    while(lo<hi){const k=(lo+hi)>>1;if(run(k))hi=k;else lo=k+1}if(!rows.some(r=>r.t===list[lo]))run(lo);rows.sort((x,y)=>x.t-y.t);postMessage({id,ok:{rows,best:rows.find(r=>r.t===list[lo]&&r.pass)?.t??null}})}
}catch(e){postMessage({id,error:e.message||String(e)})}};
