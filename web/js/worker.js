// 背景計算:STEP 解析、網格、求解、板厚搜尋
import init from'../vendor/occt-import-js.js';
import initM from'../vendor/manifold.js';
import{extractSkin}from'./geometry.js';import{buildShell,quality}from'./remesh.js';import{solveShell}from'./fem.js';
import{variants}from'./improve.js';import{make}from'./make.js';
import{MATERIALS,pitchOf,regionMat,ribPositions,meshSize,summarize,checks}from'./rules.js';
let lastMs,occt,MF,skin,cache={};
const prog=id=>(msg,x)=>postMessage({id,progress:msg,x});
const need=(d)=>({faces:d.faces,ports:d.ports,extra:d.extra.map(e=>({...e})),ribs:(d.skip?.rib?[]:d.ribs).filter(r=>r.on!==false).map(r=>({...r,pos:ribPositions(r,skin.faces)}))});
function model(d,q,p){const g=need(d),h=meshSize(skin.area,q),key=JSON.stringify([g,h,d.mat]);if(cache.key===key)return cache.m;p('劃分網格',.02);const m=buildShell(skin,g,h,x=>p('劃分網格',x));cache={key,m};return m}
const fixSet=(d,m)=>{if(d.support!=='fixed'||!d.fix.length)return null;const s=new Set();for(let e=0;e<m.R.length;e++)if(d.fix.includes(m.regions[m.R[e]].face)&&m.regions[m.R[e]].type==='wall')for(let j=0;j<3;j++)s.add(m.T[3*e+j]);return s};
/** 單次試算:回傳應力、變形、挫曲、質量、最大利用率與未通過項目 */
const trial=(d,mesh,tryWeld)=>{const m=buildShell(skin,need(d),meshSize(skin.area,mesh)),res=solveShell(m,regionMat(d),d.press.atm*1e-6,{pitch:pitchOf(d),fix:fixSet(d,m)}),s=summarize(m,res,skin,d),chk=q=>checks(s,res,m,skin,q,null).filter(x=>['yield','joint','haz','defl','buck','weld','local','hole'].includes(x.id));let c=chk(d),wn;
  // 只差焊道時,順便找能過的焊法(不必重算有限元素)
  const bad=c.filter(x=>x.st==='bad');if(tryWeld&&!MATERIALS[d.mat].plastic&&bad.length===1&&bad[0].id==='weld'){const leg=Math.max(d.weld.rib.leg||5,5);for(const[t,l,n]of[['fillet2',leg,`肋材改雙面連續角焊 ${leg} mm`],['fillet2',Math.max(6,leg),`肋材改雙面連續角焊 ${Math.max(6,leg)} mm`],['full',leg,'肋材改全滲透焊']]){const q=structuredClone(d);q.weld.rib={...q.weld.rib,type:t,leg:l,ratio:1};const e=chk(q);if(!e.some(x=>x.st==='bad')){c=e;wn={rib:q.weld.rib,n};break}}}
  return{s:Math.max(s.main.v,s.rib.v),u:s.u.v,l:s.lambda,m:s.mass,w:Math.max(...c.map(x=>x.u)),bad:c.filter(x=>x.st==='bad').map(x=>x.name),...(wn?{weld:wn}:{})}};
onmessage=async({data:{id,cmd,...a}})=>{const p=prog(id);try{
  if(cmd==='load'){const u8=new Uint8Array(a.buf),spec=u8[0]===123?JSON.parse(new TextDecoder().decode(u8)).make:null;p('載入 CAD 核心',.05);
    const mf=async()=>{if(!MF)try{const m=await initM({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href});m.setup();MF=m}catch(e){throw Error('零件合併核心載入失敗，請重新整理後再開一次檔案（'+(e?.message||e)+'）')}};
    if(spec){p('依尺寸建立腔體',.4);await mf();const ms=make(spec,MF);skin=extractSkin(ms,MF,a.roles);skin.warnings=skin.warnings.map(w=>w.replace('零件之間視為全滲透焊接','板件之間視為膠合'));for(const f of skin.faces)if(f.t0)f.t0=Math.round(f.t0*10)/10;lastMs=ms;cache={};return postMessage({id,ok:{skin,meshes:ms}})}
    if(!occt)occt=await init({locateFile:f=>new URL('../vendor/'+f,import.meta.url).href});
    p('解析 STEP，檔案較大時需要十幾秒',.3);const r=occt.ReadStepFile(u8,{linearUnit:'millimeter',linearDeflectionType:'absolute_value',linearDeflection:.6,angularDeflection:.25});
    if(!r.success||!r.meshes.length)throw Error('無法讀取這個 STEP 檔，請確認是 AP203/AP214/AP242 的實體模型');
    const ms=r.meshes.map(m=>({name:m.name,color:m.color,position:m.attributes.position.array,normal:m.attributes.normal?.array,index:m.index.array,faces:m.brep_faces}));
    p(ms.length>1?`合併 ${ms.length} 個零件並辨識腔體，大型組合件約需 10–30 秒`:'辨識真空側壁面與開口',.7);if(ms.length>1)await mf();
    skin=extractSkin(ms,MF,a.roles);lastMs=ms;cache={};postMessage({id,ok:{skin,meshes:ms}})}
  else if(cmd==='reskin'){p('依新的零件角色重新判讀',.3);const s=extractSkin(lastMs,MF,a.roles);if(skin.mode==='wall'&&(s.mode!=='wall'||s.faces.length<3||s.volume<skin.volume*.1))throw Error('這樣指定組不出封閉的腔體，已還原原本的角色');skin=s;cache={};postMessage({id,ok:{skin}})}
  else if(cmd==='mesh'){const m=model(a.design,a.design.mesh,p),len=w=>w.edges.reduce((s,[i,j])=>s+Math.hypot(m.P[3*i]-m.P[3*j],m.P[3*i+1]-m.P[3*j+1],m.P[3*i+2]-m.P[3*j+2]),0);postMessage({id,ok:{P:m.P,welds:m.welds.map(({elems,...w})=>({...w,len:len(w),t:w.t?w.t:w.face!==undefined?m.regions[w.face].t:m.regions[m.R[elems[0]]].t}))}})}
  else if(cmd==='solve'){const d=a.design,m=model(d,d.mesh,p),res=solveShell(m,regionMat(d),d.press.atm*1e-6,{pitch:pitchOf(d),fix:fixSet(d,m),progress:p});delete res.full;const{solver,...mm}=m;postMessage({id,ok:{model:mm,res,q:quality(m)}})}
  else if(cmd==='advise'){const V=[{label:'目前設計',d:a.design},...variants(a.design,skin,a.hint)],rows=[];for(const[i,v]of V.entries()){p(`試算 ${v.label}（${i+1}/${V.length}）`,i/V.length*.6);try{const r=trial(v.d,'fast',i>0);if(r.weld)v.d.weld.rib=r.weld.rib;rows.push({label:v.label+(r.weld?' + '+r.weld.n:''),d:i?v.d:null,...r})}catch(e){if(!i)throw e}}
    // 快速網格算過的方案,用使用者的網格複核後才算通過
    const q=a.design.mesh,L=rows.filter(r=>!r.bad.length);for(const[i,r]of L.entries()){p(`以分析網格複核 ${r.label}（${i+1}/${L.length}）`,.6+.4*i/L.length);if(q!=='fast')Object.assign(r,trial(r.d||a.design,q));r.verified=true}for(const r of rows)r.verified??=false;cache={};postMessage({id,ok:rows})}
  else if(cmd==='optimize'){const list=[2,3,4,5,6,8,10,12,15,18,20,25,30,40],rows=[],q=a.design.mesh;let lo=0,hi=list.length-1;
    const run=(i,mesh)=>{const d=structuredClone(a.design);d.faces.forEach((f,k)=>{if(a.faces.includes(k))f.t=list[i]});p(mesh==='fast'?`試算板厚 ${list[i]} mm（第 ${rows.length+1} 次）`:`以分析網格複核板厚 ${list[i]} mm`,Math.min(.95,rows.length/6));
      const{bad,w,...r}=trial(d,mesh),x={t:list[i],...r,pass:!bad.length,why:bad,verified:mesh===q},o=rows.findIndex(y=>y.t===x.t);o<0?rows.push(x):rows[o]=x;return x.pass};
    while(lo<hi){const k=(lo+hi)>>1;if(run(k,'fast'))hi=k;else lo=k+1}
    // 選定的板厚一定用使用者的網格複核;不通過就往上一級,直到通過或用完
    let best=null;for(let i=lo;i<list.length;i++){const o=rows.find(r=>r.t===list[i]&&r.verified);if(o?o.pass:run(i,q)){best=list[i];break}}
    rows.sort((x,y)=>x.t-y.t);postMessage({id,ok:{rows,best}})}
}catch(e){postMessage({id,error:e.message||String(e)})}};
