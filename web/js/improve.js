// 改善方案產生器與輸入合理性提醒
import{ribPositions}from'./rules.js';
export const STDT=[1.5,2,3,4,5,6,8,10,12,15,16,18,20,22,25,28,30,32,35,40,45,50];
const up=(t,n=1)=>{const L=STDT.filter(x=>x>t+.05);return L[n-1]??Math.ceil(t*1.2)};
const r5=x=>Math.ceil(x/5)*5;
/** 依現況產生幾個可比較的加強方案 */
export function variants(D,skin){const V=[],add=(label,f)=>{const d=structuredClone(D);if(f(d)!==false)V.push({label,d})};
  const mains=skin.faces.filter(f=>f.main&&!f.tube),tm=Math.min(...mains.map(f=>D.faces[f.id].t)),thin=mains.filter(f=>D.faces[f.id].t<=tm*1.6).map(f=>f.id),R=D.skip?.rib?[]:D.ribs.filter(r=>r.on!==false);
  const thick=(d,n)=>thin.forEach(i=>d.faces[i].t=up(d.faces[i].t,n)),high=(d,k)=>d.ribs.forEach(r=>{r.h=r5(r.h*k);if(r.h/r.t>8)r.t=Math.ceil(r.h/8)}),
   more=d=>{let c=0;d.ribs.forEach(r=>{if(r.pos){const p=r.pos.slice().sort((a,b)=>a-b);if(p.length<2)return;let g=0,at=0;for(let i=1;i<p.length;i++)if(p[i]-p[i-1]>g){g=p[i]-p[i-1];at=i}const q=[];for(let i=1;i<p.length;i++)if(p[i]-p[i-1]>g*.8)q.push(Math.round((p[i]+p[i-1])/2));r.pos=[...p,...q].sort((a,b)=>a-b);c++}else{r.count+=1;if(r.sp>0)r.sp=Math.round(r.sp*(r.count-2)/(r.count-1));c++}});return c>0};
  if(R.length){add('肋高加 50%',d=>high(d,1.5));add('肋間加密',more);add(`主板加厚一級(${tm} → ${up(tm)} mm)`,d=>thick(d,1));add('肋高加 50% + 主板加厚一級',d=>{high(d,1.5);thick(d,1)});add('肋高加倍 + 肋間加密',d=>{high(d,2);return more(d)});add('肋高加倍 + 肋間加密 + 主板加厚一級',d=>{high(d,2);thick(d,1);return more(d)})}
  else{const nr=(d,n)=>{const ex=[0,1,2].map(k=>skin.hi[k]-skin.lo[k]),k=ex.indexOf(Math.max(...ex)),fs=mains.filter(f=>!f.planar||Math.abs(f.n[k])<.3).map(f=>f.id);if(!fs.length)return false;const h=Math.max(20,r5(skin.D*.05)),t=Math.max(5,Math.round(tm*.9));d.skip={...d.skip,rib:false};d.ribs=[...d.ribs.filter(r=>r.on!==false),{id:Date.now()%1e8|0,on:true,faces:fs,axis:k,count:n,sp:0,off:0,h,t,type:'flat',fw:Math.round(h*.6),ft:t}]};
    add('加 2 道環肋',d=>nr(d,2));add('加 3 道環肋',d=>nr(d,3));add(`主板加厚一級(${tm} → ${up(tm)} mm)`,d=>thick(d,1));add(`主板加厚兩級(${tm} → ${up(tm,2)} mm)`,d=>thick(d,2));add('加 3 道環肋 + 主板加厚一級',d=>{if(nr(d,3)===false)return false;thick(d,1)})}
  return V}
/** 輸入值雖可用但不尋常時的提醒;回傳字串或空字串 */
export function odd(p,v,D,skin){const a=p.split('/');if(typeof v!=='number')return'';
  if(a[0]==='faces'){const t0=skin.faces[+a[1]]?.t0;if(t0&&(v>t0*3||v<t0/3))return`和 STEP 量到的 ${t0} mm 差很多，請確認單位是 mm`;if(v<1.5)return'低於 1.5 mm 很難焊接且容易挫曲'}
  if(a[0]==='ribs'){const r=D.ribs[+a[1]];if(!r)return'';if(a[2]==='h'&&v>r.t*12||a[2]==='t'&&r.h>v*12)return'肋高超過肋厚 12 倍，肋本身容易側向挫曲';if(a[2]==='t'){const t=Math.max(...r.faces.map(f=>D.faces[f]?.t||0));if(v>t*2.5)return'肋比板厚很多，焊接容易變形'}if(a[2]==='off'&&ribPositions(r,skin.faces).length<(r.pos?.length||r.count))return'偏移後有肋超出板面'}
  if(a[0]==='weld'&&a.at(-1)==='leg'&&v>Math.min(...skin.faces.filter(f=>f.main).map(f=>D.faces[f.id].t)))return'焊腳大於板厚，容易燒穿或變形';
  if(a[0]==='pump'&&a[1]==='segs'&&a[3]==='d'){const i=D.ports.findIndex(q=>q.type==='pump'),d=i>=0?D.ports[i].di||skin.openings[i].d:0;if(d&&v<d*.6)return'比抽氣口小很多，會成為瓶頸'}
  if(p==='press/atm'&&v>111500)return'高於一大氣壓，請確認是否要模擬加壓測試';if(p==='press/target'&&v>1e4)return'這個目標接近大氣壓，請確認單位是 Pa';return''}
/** 錯誤訊息 → 原因與可以做的事 */
export function explain(m){const L=[[/未連接|奇異/,'模型有沒接上的部分','通常是零件角色判錯，或肋材沒有貼到板面。',['parts','rib']],[/封閉|封不起來|組不出/,'找不到封閉的腔體','請把構成腔體的板件都指定為「腔壁」。',['parts']],[/切入壁面|抽氣口/,'接管位置放不進去','把接管移離轉角、肋材或其他開口，或改小一號。',['port']],[/記憶體|memory|allocation/i,'模型太大','先把網格精度改成「快速」，或把附件設為忽略。',['mesh']],[/讀取|STEP/,'檔案讀不進來','請從 CAD 重新匯出 AP214 或 AP242 的實體（不是曲面或網格）。',[]]];const x=L.find(l=>l[0].test(m));return x?{t:x[1],d:x[2],go:x[3],m}:{t:'計算沒有完成',d:'可以先復原上一步，或把網格改成「快速」再試一次。',go:['undo','mesh'],m}}
