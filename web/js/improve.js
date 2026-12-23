// 改善方案產生器與輸入合理性提醒
import{ribPositions,ribClash}from'./rules.js';
export const STDT=[1.5,2,3,4,5,6,8,10,12,15,16,18,20,22,25,28,30,32,35,40,45,50];
const up=(t,n=1)=>{const L=STDT.filter(x=>x>t+.05);return L[n-1]??Math.ceil(t*1.2)};
const fmt=t=>Math.round(t*10)/10;const r5=x=>Math.ceil(x/5)*5;
/** 實際道數(STEP 位置、等距與偏移都算進去) */
export const ribN=(r,skin)=>ribPositions(r,skin.faces).length;
/** 把會碰到接管或法蘭的肋移到最近的空位;找不到空位的留在原處。extra 為想新增的位置,沒有空位就不加 */
export function avoidPorts(r,skin,D,extra=[]){let lo=1e30,hi=-1e30;for(const f of r.faces){lo=Math.min(lo,skin.faces[f].lo[r.axis]);hi=Math.max(hi,skin.faces[f].hi[r.axis])}
  const hit=x=>ribClash({...r,pos:[x],off:0,on:true},skin,D).length>0,P=ribPositions(r,skin.faces),keep=P.filter(x=>!hit(x)),out=keep.slice(),gap=Math.max(20,r.t*3);let moved=0,stuck=0,added=0;
  const find=(x,lim)=>{for(let d=0;d<=lim;d+=5)for(const s of d?[1,-1]:[1]){const y=Math.round(x+s*d);if(y>lo+gap/2&&y<hi-gap/2&&!hit(y)&&out.every(z=>Math.abs(z-y)>=gap))return y}return null};
  for(const x of P)if(!keep.includes(x)){const y=find(x,(hi-lo)/3);if(y===null){out.push(x);stuck++}else{out.push(y);moved++}}
  for(const[x,lim]of extra){const y=find(x,lim);if(y!==null){out.push(y);added++}}
  return{pos:out.sort((x,y)=>x-y),moved,stuck,added}}
/** 全部肋材碰到開口的處數 */
export const clashes=(D,skin)=>D.skip?.rib?0:D.ribs.reduce((n,r)=>n+(r.on===false?0:ribClash(r,skin,D).length),0);
/** 與主板同一片折彎的圓角(厚度要跟著走) */
export const bends=(skin,ids)=>{const T=new Set(ids.map(i=>skin.faces[i].t0));return skin.faces.filter(f=>!f.main&&!f.tube&&f.R&&f.t0&&[...T].some(t=>Math.abs(t-f.t0)<.3)).map(f=>f.id)};
/** 一組面裡真的在外轉角相鄰的平板對([a,b]);肋要有這種轉角,才有「相接/切角」可選 */
const adjC=new WeakMap;export function adjacent(skin){let M=adjC.get(skin);if(M)return M;M=new Map();const v=new Map(),key=k=>[0,1,2].map(j=>Math.round(skin.P[3*k+j]*20)).join();for(let t=0;t<skin.F.length;t++)for(let j=0;j<3;j++){const k=key(skin.T[3*t+j]);if(!v.has(k))v.set(k,new Set);v.get(k).add(skin.F[t])}
  for(const s of v.values())if(s.size>1)for(const a of s){if(!M.has(a))M.set(a,new Set);for(const b of s)if(b!==a)M.get(a).add(b)}adjC.set(skin,M);return M}
export function corners(skin,faces){const M=adjacent(skin),L=[];faces.forEach((a,i)=>faces.slice(i+1).forEach(b=>{const p=skin.faces[a],q=skin.faces[b];if(p?.planar&&q?.planar&&M.get(a)?.has(b)&&Math.abs(p.n.reduce((s,v,k)=>s+v*q.n[k],0))<.71)L.push([a,b])}));return L}
/** 依現況產生幾個可比較的加強方案。hint={face,rib,kind,u}:控制設計的板面(或肋材)、判定項目與利用率,有給就先針對它 */
export function variants(D,skin,hint){hint??=D.hint;const sig=d=>JSON.stringify([d.faces,d.ribs,d.skip,d.weld]),seen=new Set([sig(D)]),V=[],add=(label,f)=>{const d=structuredClone(D);delete d.hint;if(f(d)===false)return;const k=sig(d);if(seen.has(k))return;seen.add(k);V.push({label,d})};
  const mains=skin.faces.filter(f=>f.main&&!f.tube),tm=Math.min(...mains.map(f=>D.faces[f.id].t)),thin=mains.filter(f=>D.faces[f.id].t<=tm*1.6).map(f=>f.id),R=D.skip?.rib?[]:D.ribs.filter(r=>r.on!==false);
  const thick=(d,n)=>[...thin,...bends(skin,thin)].forEach(i=>d.faces[i].t=up(d.faces[i].t,n)),high=(d,k)=>d.ribs.forEach(r=>{r.h=r5(r.h*k);if(r.h/r.t>8)r.t=Math.ceil(r.h/8)}),
   more=d=>{let c=0;d.ribs.forEach(r=>{if(r.on===false)return;const p=ribPositions(r,skin.faces).sort((a,b)=>a-b);if(!r.pos){const q={...r,count:r.count+1};if(q.sp>0)q.sp=Math.round(q.sp*(q.count-2)/(q.count-1));if(!ribClash(q,skin,d).length){Object.assign(r,q);c++;return}}
     if(p.length<2)return;let g=0;for(let i=1;i<p.length;i++)g=Math.max(g,p[i]-p[i-1]);const q=[];for(let i=1;i<p.length;i++)if(p[i]-p[i-1]>g*.8)q.push([(p[i]+p[i-1])/2,(p[i]-p[i-1])*.3]);const a=avoidPorts(r,skin,d,q);if(!a.added)return;
     // 原有的肋不動,只加入避得開的新肋
     const keep=new Set(p.map(x=>Math.round(x*10)/10)),nw=a.pos.filter(x=>!p.some(y=>Math.abs(x-y)<1)&&q.some(([m,l])=>Math.abs(x-m)<=l+1));if(!nw.length)return;r.pos=[...keep,...nw].sort((x,y)=>x-y);r.off=0;r.sp=0;r.count=r.pos.length;c++});return c>0};
  // 控制設計的板:依利用率估需要的厚度(變形∝1/t³、應力∝1/t²)
  const gf=skin.faces[hint?.face],G=gf?.main&&!gf.tube?gf:null,need=(t,u=hint.u,kind=hint.kind)=>{const x=Math.max(1.05,(u||1.3)*1.1),k=Math.min(2,x**(kind==='defl'?1/3:1/2));return STDT.find(q=>q>=t*k&&q>t+.05)??Math.ceil(t*k)};
  const off=f=>Math.hypot(...f.c.map((v,k)=>(v-G.c[k])*(1-Math.abs(G.n[k]))));
  const opp=G&&mains.filter(f=>f.id!==G.id&&D.faces[f.id].t<need(D.faces[G.id].t)-.05&&f.planar&&G.planar&&f.n.reduce((s,v,k)=>s+v*G.n[k],0)<-.9).sort((a,b)=>off(a)-off(b))[0];
  // 折彎件的平面與圓角是同一片板,只能整片一起換厚度
  const bd=G?bends(skin,[G.id]):[],sheet=bd.length?[...mains.filter(f=>f.t0&&Math.abs(f.t0-G.t0)<.3).map(f=>f.id),...bd]:null;
  const pl=(d,both)=>{for(const i of sheet||[G.id,...(both&&opp?[opp.id]:[])])d.faces[i].t=Math.max(d.faces[i].t,need(D.faces[G.id].t))};
  const n0=sheet&&sheet.length-bd.length,gl=G&&sheet?`加厚折彎板件（${n0} 個平面與圓角）${fmt(D.faces[G.id].t)} → ${need(D.faces[G.id].t)} mm`:G&&`加厚 ${G.name} ${fmt(D.faces[G.id].t)} → ${need(D.faces[G.id].t)} mm`,both=G&&opp?`加厚 ${G.name}與對側 ${opp.name}到 ${need(D.faces[G.id].t)} mm`:'';
  // 變形超標的不只一片時,各依自己的超標程度一起加厚(只加厚一片,最大變形會跳到下一片)
  const ov=(hint?.over||[]).filter(o=>mains.some(f=>f.id===o.face)),grp=o=>{const f=skin.faces[o.face],b=bends(skin,[f.id]);return b.length?[...mains.filter(q=>q.t0&&Math.abs(q.t0-f.t0)<.3).map(q=>q.id),...b]:[f.id]},all=d=>ov.forEach(o=>{const t=need(D.faces[o.face].t,o.u,'defl');for(const i of grp(o))d.faces[i].t=Math.max(d.faces[i].t,t)}),nOv=new Set(ov.flatMap(grp)).size,many=G&&nOv>(sheet||[1,...(opp?[1]:[])]).length;
  if(G){add(gl,d=>pl(d));if(opp&&!sheet)add(both,d=>pl(d,1));if(many)add(`變形超標的板都加厚（${ov.length} 片）`,all)}
  const bt=G?(sheet?'折彎板件加厚':opp?'兩側板加厚':`${G.name}加厚`):'主板加厚一級',tk=(d)=>G?pl(d,1):thick(d,1);
  if(R.length){add('肋高加 50%',d=>high(d,1.5));add('肋間加密',more);if(!G)add(`主板加厚一級(${fmt(tm)} → ${up(tm)} mm)`,d=>thick(d,1));add(many?`肋高加 50% + 變形超標的板都加厚`:`肋高加 50% + ${bt}`,d=>{high(d,1.5);tk(d);if(many)all(d)});if(!G)add('肋高加倍 + 肋間加密',d=>{high(d,2);return more(d)});add(`肋高加倍 + 肋間加密 + ${G?'所有主板':'主板'}加厚一級`,d=>{high(d,2);thick(d,1);if(G)pl(d,1);if(many)all(d);return more(d)||!!G})}
  else{const nr=(d,n)=>{const ex=[0,1,2].map(k=>skin.hi[k]-skin.lo[k]),k=ex.indexOf(Math.max(...ex)),fs=mains.filter(f=>!f.planar||Math.abs(f.n[k])<.3).map(f=>f.id);if(!fs.length)return false;const h=Math.max(20,r5(skin.D*.05)),t=Math.max(5,Math.round(tm*.9)),r={id:Date.now()%1e8|0,on:true,faces:fs,axis:k,count:n,sp:0,off:0,h,t,type:'flat',fw:Math.round(h*.6),ft:t};if(ribClash(r,skin,d).length){r.pos=avoidPorts(r,skin,d).pos;r.count=r.pos.length}d.skip={...d.skip,rib:false};d.ribs=[...d.ribs.filter(r=>r.on!==false),r]};
    add('加 2 道環肋',d=>nr(d,2));add('加 3 道環肋',d=>nr(d,3));add(`主板加厚一級(${fmt(tm)} → ${up(tm)} mm)`,d=>thick(d,1));if(!G)add(`主板加厚兩級(${fmt(tm)} → ${up(tm,2)} mm)`,d=>thick(d,2));add('加 3 道環肋 + 主板加厚一級',d=>{if(nr(d,3)===false)return false;thick(d,1)})}
  return V}
/** 輸入值雖可用但不尋常時的提醒;回傳字串或空字串 */
export function odd(p,v,D,skin){const a=p.split('/');if(typeof v!=='number')return'';
  if(a[0]==='faces'){const t0=skin.faces[+a[1]]?.t0;if(t0&&(v>t0*3||v<t0/3))return`和 STEP 量到的 ${t0} mm 差很多，請確認單位是 mm`;if(v<1.5)return'低於 1.5 mm 很難焊接且容易挫曲'}
  if(a[0]==='ribs'){const r=D.ribs[+a[1]];if(!r)return'';if(a[2]==='h'&&v>r.t*12||a[2]==='t'&&r.h>v*12)return'肋高超過肋厚 12 倍，肋本身容易側向挫曲';if(a[2]==='t'){const t=Math.max(...r.faces.map(f=>D.faces[f]?.t||0));if(v>t*2.5)return'肋比板厚很多，焊接容易變形'}if(a[2]==='off'&&ribPositions(r,skin.faces).length<(r.pos?.length||r.count))return'偏移後有肋超出板面，超出的肋不會列入計算'}
  if(a[0]==='weld'&&a.at(-1)==='leg'){const T=fs=>Math.min(...fs.map(f=>D.faces[f.id].t)),pl=T(skin.faces.filter(f=>f.main&&!f.tube)),R=D.ribs.filter(r=>r.on!==false);
    if(a[1]==='nozzle'){const t=Math.min(T(skin.faces.filter(f=>f.tube)),...D.extra.map(e=>e.tw));return v>t*2?`焊腳超過管壁（${fmt(t)} mm）的 2 倍，容易燒穿或變形`:''}
    if(v>(a[1]==='rib'&&R.length?Math.min(T(skin.faces.filter(f=>R.some(r=>r.faces.includes(f.id)))),...R.map(r=>r.t)):pl))return'焊腳大於板厚，容易燒穿或變形'}
  if(a[0]==='pump'&&a[1]==='segs'&&a[3]==='d'){const i=D.ports.findIndex(q=>q.type==='pump'),d=i>=0?D.ports[i].di||skin.openings[i].d:0;if(d&&v<d*.6)return'比抽氣口小很多，會成為瓶頸'}
  if(p==='press/atm'&&v>111500)return'高於一大氣壓，請確認是否要模擬加壓測試';if(p==='press/target'&&v>1e4)return'這個目標接近大氣壓，請確認單位是 Pa';return''}
/** 錯誤訊息 → 原因與可以做的事 */
export function explain(m,open){const L=[[/未連接|奇異/,'模型有沒接上的部分','通常是零件角色判錯，或肋材沒有貼到板面。',['parts','rib']],[/封閉|封不起來|組不出/,'找不到封閉的腔體','請把構成腔體的板件都指定為「腔壁」。',['parts']],[/切入壁面|抽氣口/,'接管位置放不進去','把接管移離轉角、肋材或其他開口，或改小一號。',['port']],[/記憶體|memory|allocation/i,'模型太大','先把網格精度改成「快速」，或把附件設為忽略。',['mesh']],[/讀取|STEP/,'檔案讀不進來','請從 CAD 重新匯出 AP214 或 AP242 的實體（不是曲面或網格）。',[]]];const x=L.find(l=>l[0].test(m));if(open&&(!x||x[3][0]==='mesh'&&!/記憶體|memory|allocation/i.test(m)||/讀取|STEP/.test(m)))return{t:'檔案沒有開啟',d:'檔案可能不完整（沒有下載完或傳輸中斷），或不是實體模型。請確認檔案能在 CAD 開啟，再重新匯出 AP214 或 AP242 的實體。',go:[],m};return x?{t:x[1],d:x[2],go:x[3],m}:{t:'計算沒有完成',d:'可以先復原上一步，或把網格改成「快速」再試一次。',go:['undo','mesh'],m}}
