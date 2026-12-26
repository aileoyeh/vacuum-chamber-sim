import{flange}from'./flanges.js';
// 材料庫、焊道評估、開口蓋板、抽氣曲線與判定準則(主執行緒與 worker 共用)
export const MATERIALS={
  sus304:{name:'SUS304 不鏽鋼',E:193000,nu:.29,Sy:205,Su:520,rho:7.93,q:2e-5,color:0xc9ccd0,rough:.33,note:'最常用的真空腔材料'},
  sus316l:{name:'SUS316L 不鏽鋼',E:193000,nu:.29,Sy:170,Su:485,rho:7.98,q:2e-5,color:0xc4c8cd,rough:.3,note:'耐蝕，超高真空常用'},
  a6061:{name:'鋁 A6061-T6',E:68900,nu:.33,Sy:240,Su:290,rho:2.7,q:4e-5,color:0xdfe2e4,rough:.42,weldK:.5,hazSy:105,note:'輕，熱影響區強度約剩一半'},
  a5083:{name:'鋁 A5083-H112',E:70300,nu:.33,Sy:125,Su:275,rho:2.66,q:4e-5,color:0xd9dcdf,rough:.45,weldK:.95,note:'焊後強度保持較佳'},
  ss400:{name:'SS400 碳鋼',E:206000,nu:.3,Sy:235,Su:400,rho:7.85,q:3e-4,color:0x8d9399,rough:.5,note:'便宜，出氣率高，需鍍鎳'},
  ti2:{name:'純鈦 Grade 2',E:103000,nu:.34,Sy:275,Su:345,rho:4.51,q:1e-5,color:0xb3aea6,rough:.36,note:'低出氣、輕量'},
  // 塑膠:Sy 填抗拉強度(沒有降伏可依靠);allow 長期容許應力,低於資料上限 10.4 MPa(1500 psi);creep 長時間剛性折減(假設值);出氣隨時間以 t^-0.5 變慢
  pmma:{name:'壓克力 PMMA（鑄造板）',E:3000,nu:.37,Sy:70,Su:70,allow:7,allowS:10,creep:.5,plastic:true,rho:1.19,q:1.3e-3,qn:.5,color:0xcfe6ee,rough:.06,note:'透明，粗真空用；怕酒精與高溫'},
  pc:{name:'聚碳酸酯 PC',E:2300,nu:.37,Sy:62,Su:62,allow:10,allowS:12,creep:.6,plastic:true,rho:1.2,q:1.3e-3,qn:.5,color:0xd3dfe6,rough:.08,note:'耐衝擊、不易碎裂；較軟、易刮'}};
/** 計算用材料:塑膠依使用時間折減剛性,容許應力可由使用者改 */
export const matOf=d=>{const m=MATERIALS[d.mat];return m.plastic?{...m,E:m.E*(d.press?.hold==='short'?1:m.creep),allow:d.lim?.al||(d.press?.hold==='short'?m.allowS:m.allow)}:m};
const alw=m=>m.allow||m.Sy/1.5;
export const GLASS={name:'石英玻璃',E:72000,nu:.17,allow:6.9}; /* 供應商建議設計應力 1000 psi(破裂強度約 48 MPa 的 1/7) */
export const PANES={quartz:GLASS,boro:{name:'硼矽玻璃',E:64000,nu:.2,allow:7},pmma:{name:'壓克力 PMMA',E:3000,nu:.37,allow:7},pc:{name:'聚碳酸酯 PC',E:2300,nu:.37,allow:10}};
/** 抽氣管路元件:等效長度 = L + k×內徑(估算值);fix = 直接給流導 L/s */
export const SEGS={pipe:{name:'直管',k:0,L:1},elbow:{name:'90° 彎頭',k:1.33},gate:{name:'閘閥(全開)',k:.4},angle:{name:'角閥',k:2},bellow:{name:'波紋管',k:0,L:1.5},fix:{name:'自訂流導'}};
export const NOWELD={type:'none',leg:0,eff:1,ratio:1};
export const WELD_TYPES={full:'全滲透對接',fillet2:'雙面角焊',fillet1:'單面角焊',stitch:'間斷角焊(雙面)',none:'一體成形，不是焊道',poly:'雙液聚合型接著劑',solv:'溶劑膠合',screw:'螺栓鎖合＋密封條'};
const PJ=['poly','solv','screw','none'];export const JEFF={poly:.7,solv:.5};
/** 依腔體材質可選的接合方式 */
export const joinTypes=m=>Object.entries(WELD_TYPES).filter(([k])=>k==='none'||PJ.includes(k)===!!m.plastic);
export const weldSet=m=>{const c=(type,leg,eff,ratio=1)=>({type,leg,eff,ratio});return m.plastic?{seam:c('poly',5,.7),nozzle:c('poly',4,.7),rib:{...c('poly',5,.7),seg:0},over:{}}:{seam:c('full',5,.85),nozzle:c('fillet2',4,.8),rib:{...c('stitch',5,.8,.5),seg:0},over:{}}};
export const PORT_TYPES={pump:'抽氣口',blank:'盲板',window:'觀察窗',door:'門/蓋板',off:'忽略(補平)'};
export const flg=p=>p?.fl==='custom'?{key:'custom',fam:'X',label:`自訂 Ø${p.cf.od}`,od:p.cf.od,t:p.cf.t,pcd:p.cf.pcd,n:p.cf.n,hole:p.cf.hole,bolt:'M'+Math.max(3,Math.round(p.cf.hole*.9)),id:p.cf.id,tube:p.cf.id+2*(p.tw||3),tw:p.tw||3,q:''}:flange(p?.fl);
const STD=[3,4,5,6,8,10,12,15,16,18,20,22,25,28,30,32,35,40,45,50,60,70,80,100];
/** 封板厚度:依簡支公式取最近的標準板厚 */
export const plateFor=(o,type,p,mat,min=3)=>{const e=coverEval(o,{type,t:10},p,mat);return STD.find(t=>t>=e.tmin&&t>=min)||Math.ceil(e.tmin)};
export const SURF={raw:['未清潔',5],clean:['一般清洗',1],ep:['電解拋光',.3],bake:['烘烤 150°C',.02]};

/**
 * 單位線力 → 焊道利用率。Q=[N,V,T,M]/mm;S 為基本容許應力(含熱影響區折減)。
 * 板端(焊趾)檢查所有型式都要過:膜應力 ≤ S、膜+彎曲 ≤ 1.5S。角焊再查喉部:容許 0.55S×焊腳面積;單面角焊的彎矩用 6M/a²,並加上 N 對板厚中心的偏心。
 * 因此全滲透永遠不會比角焊差。w.sec:V、M 由變形強迫產生(接管根部)。板端當二次應力,以 3S 為限(等於折半後比 1.5S);喉部延性差,用全值。
 */
export function weldEval(w,cfg,t,mat){
  // 塑膠膠合:整個板厚對接,脆性,彎曲不給塑性加成;膠合面在對方板的表面,離中面交線 toe = 對方板厚的一半,彎矩依剪力折算過去;容許 = 板材長期容許 × 接合效率
  if(mat.plastic){const U=new Float32Array(w.nodes.length);let mx=0,at=-1;if(!/poly|solv/.test(cfg.type))return{max:0,at,U};const S=mat.allow*cfg.eff,ks=w.sec?.5:1;for(let i=0;i<U.length;i++){const[N,V,T,M]=[0,1,2,3].map(j=>Math.abs(w.Q[4*i+j])),Mj=Math.max(M-V*(w.toe||0),M*.5),u=Math.hypot(N/t+ks*6*Mj/(t*t),Math.sqrt(3)*Math.hypot(ks*V,T)/t)/S;U[i]=u;if(u>mx){mx=u;at=i}}return{max:mx,at,U}}
  const S=Math.min(mat.Sy/1.5,mat.Su/3.5)*(mat.weldK||1)*cfg.eff,a=.707*cfg.leg,Sw=.55/.707*S,ks=w.sec?.5:1;let mx=0,at=-1;const U=new Float32Array(w.nodes.length);if(cfg.type==='none')return{max:0,at,U};
  const two=cfg.type!=='fillet1',k=two?2:1,r=cfg.type==='stitch'?cfg.ratio:1;
  for(let i=0;i<w.nodes.length;i++){const[N0,V0,T0,M0]=[0,1,2,3].map(j=>Math.abs(w.Q[4*i+j]));
    let u=Math.max(Math.hypot(N0/t,Math.sqrt(3)*Math.hypot(w.sec?0:V0,T0)/t)/S,Math.hypot(N0/t+ks*6*M0/(t*t),Math.sqrt(3)*Math.hypot(ks*V0,T0)/t)/(1.5*S));
    if(cfg.type!=='full'){const[N,V,T,M]=w.Qp&&cfg.type==='stitch'?[0,1,2,3].map(j=>Math.abs(w.Qp[4*i+j])):[N0,V0,T0,M0],fn=two?N/(2*a)+M/(a*(t+a)):N/a+6*(M+N*(t/2+cfg.leg/3))/(a*a);u=Math.max(u,Math.hypot(fn,V/(k*a),T/(k*a))/(Sw*r))}
    U[i]=u;if(u>mx){mx=u;at=i}}
  return{max:mx,at,U}}

const BETA=[[1,.2874],[1.2,.3762],[1.4,.453],[1.6,.5172],[1.8,.5688],[2,.6102],[3,.7134],[4,.741],[5,.7476],[99,.75]];
const ALPHA=[.0444,.0616,.077,.0906,.1017,.111,.1335,.14,.1417,.1421]; // Roark 簡支矩形板變形係數,與 BETA 同一組長寬比
/** 蓋板的支承直徑:已知法蘭時取密封圈位置(內徑與螺栓圓或外徑的中間值),否則用開口直徑 */
export const sealD=(o,p)=>{const f=o.round&&flg(p);return f?Math.max(o.d,((f.id||o.d)+(f.pcd||f.od||o.d))/2):o.d};
/** 開口蓋板：以簡支平板(螺栓/O-ring 支承)公式評估，偏保守 */
export function coverEval(o,port,p,mat){mat=MATERIALS[port.cm]||mat;const G=PANES[port.gm]||GLASS,g=port.type==='window'?{E:G.E,nu:G.nu,al:G.allow}:{E:mat.E,nu:mat.nu,al:alw(mat)},t=port.t;let s,d;const k=port.type!=='window'&&o.win?.k;
  // 開窗孔的門:係數來自薄板有限元素(door.js,ν=0.3),以 (3+ν)/3.3 修正材料的帕松比。薄板不含橫向剪切,
  // 與二次厚殼元素(CalculiX S6,t/b=0.01–0.08)比對後加上餘裕:一般區域 ×1.1、孔角 ×1.3、變形 ×(1+2t/b)。孔角屬局部應力,上限取降伏(與接管根部同準則)
  if(k){const f=p/(t*t)*Math.max(1,(3+g.nu)/3.3);s=1.1*k.s*f;d=k.d*(1-g.nu**2)*p/(g.E*t**3)*(1+2*t/(o.round?o.d:o.b));const c=1.3*k.c*f,top=mat.plastic?mat.allow*1.5:mat.Sy;if(c/top>s/g.al)return{s:c,d,allow:top,u:c/top,tmin:t*Math.sqrt(c/top),corner:true}}
  else if(o.round){const r=sealD(o,port)/2;s=3*(3+g.nu)/8*p*r*r/(t*t);d=3*(1-g.nu)*(5+g.nu)*p*r**4/(16*g.E*t**3)}
  else{const k=Math.min(99,Math.max(1,o.a/o.b||1));let i=1;while(BETA[i][0]<k)i++;const f=(k-BETA[i-1][0])/(BETA[i][0]-BETA[i-1][0]),g1=Math.min(1,f),b=BETA[i-1][1]+g1*(BETA[i][1]-BETA[i-1][1]),al=ALPHA[i-1]+g1*(ALPHA[i]-ALPHA[i-1]);s=b*p*o.b**2/(t*t);d=al*p*o.b**4/(g.E*t**3)*(1-g.nu**2)/.91}
  if(Number.isNaN(s)||Number.isNaN(d))return{s:Infinity,d:Infinity,allow:g.al,u:Infinity,tmin:100}; // 尺寸不合理就不放行
  return{s,d,allow:g.al,u:s/g.al,tmin:t*Math.sqrt(s/g.al)}}

/** V[L], A[m²];pump: S1[m³/h] ult1[Pa] hv S2[L/s] ult2 sw[Pa] 管徑/長[mm] leak[Pa·L/s] q[Pa·m³/s·m² @1h] */
export function pumpdown(ch,u,P0=101325){
  const cond=(d,l,P)=>molC(d,l)+1.35*P*(d/10)**4/(l/10+1.33*d/10);let Pp=P0; // 黏滯流用管路兩端平均壓力;Pp = 泵浦入口壓力
  const legs=u.legs||[{d:u.dPipe,L:u.lPipe}],line=P=>{let r=1/cond(u.dPort,u.lPort,P);for(const s of legs)r+=s.C?1/s.C:s.L>0?1/cond(s.d,s.L,P):0;return r};
  let t=0,P=P0,tT=null,tS=null,hv=false;const out=[[.1,P0]];const end=u.tMax||86400;let Se=0;
  for(let i=0;i<40000&&t<end;i++){if(u.hv&&!hv&&P<=u.sw){hv=true;tS=t}
    const S=hv?u.S2:u.S1/3.6,pu=hv?u.ult2:u.ult1;let C;for(let k=0;k<4;k++){C=1/line((P+Pp)/2);Pp=.5*Pp+.5*(C*P+S*pu)/(C+S)}Se=1/(1/S+1/C);
    const Q=u.q*ch.A*1e3*(3600/Math.max(t,60))**(u.qn||1)+u.leak,dt=Math.max(Math.min(.04*ch.V/Se,2),.012*t),P1=(P+dt/ch.V*(Se*pu+Q))/(1+dt*Se/ch.V);
    if(tT===null&&P1<=u.target){const f=Math.log(P/u.target)/Math.log(P/P1);tT=t+dt*f}
    t+=dt;P=P1;if(t>out.at(-1)[0]*1.02)out.push([t,P])}
  return{curve:out,tTarget:tT,tSwitch:tS,Pend:P,Seff:Se}}
export function pressureAt(curve,t){if(t<=curve[0][0])return curve[0][1];let i=1;while(i<curve.length-1&&curve[i][0]<t)i++;const[a,p]=curve[i-1],[b,q]=curve[i],f=Math.min(1,Math.log(t/a)/Math.log(b/a));return p*(q/p)**f}

export const ribPositions=(r,faces)=>{if(r.pos)return r.pos.map(x=>x+(+r.off||0));let lo=1e30,hi=-1e30;for(const f of r.faces){lo=Math.min(lo,faces[f].lo[r.axis]);hi=Math.max(hi,faces[f].hi[r.axis])}const n=r.count,c=(lo+hi)/2;return Array.from({length:n},(_,i)=>(r.sp>0?c+(i-(n-1)/2)*r.sp:lo+(hi-lo)*(i+1)/(n+1))+(+r.off||0)).filter(x=>x>lo+1&&x<hi-1)};
export const meshSize=(area,q)=>Math.sqrt(area/((q==='fast'?2600:q==='fine'?10500:5200)*.433));
/** 管路段 → 計算用管段;同管徑連續段合併,端部效應只計一次 */
export function legsOf(segs){const o=[];for(const s of segs||[]){if(s.k==='fix'){o.push({C:Math.max(.01,s.C||100)});continue}const q=SEGS[s.k],L=(q.L?s.L*q.L:0)+q.k*s.d,z=o.at(-1);if(z&&z.d===s.d)z.L+=L;else o.push({d:s.d,L})}return o}
/** 圓管分子流流導 L/s(空氣 20°C):開口流導 × 通過機率。Santeler 近似,與 Clausing 值差 1% 內 */
export const molC=(d,L)=>{const x=Math.max(0,L)/d,le=x*(1+1/(3+6*x/7));return 11.6*Math.PI*(d/20)**2/(1+.75*le)};
export const segC=s=>s.k==='fix'?s.C:molC(s.d,(SEGS[s.k].L?s.L*SEGS[s.k].L:0)+SEGS[s.k].k*s.d);
export const winOf=(o,p)=>o.win&&{a:o.win.a,b:o.win.b,round:o.win.round,t:p?.wt||o.win.t,gm:p?.wm||'quartz'};
export const regionMat=(design)=>{const m=matOf(design);return r=>r.type==='cap'&&(r.port!==undefined?design.ports[r.port]:design.extra[r.extra]).type==='window'?PANES[(r.port!==undefined?design.ports[r.port]:design.extra[r.extra]).gm]||GLASS:m};

/**
 * 板與板、板與肋的交線:殼模型在中面交線上的應力沒有收斂值(網格愈細愈高),而且那裡在實體接頭內部。
 * 回傳查詢函式 near(p,elem,k):點是否落在交線的排除範圍內。k=0 只排除到實際焊趾(對方板厚的一半);k=1 再加自身板厚的一半(等厚時共一個板厚)。
 */
export function junctions(model){const{P,T,R,regions}=model,N=R.length,E=new Map(),en=new Float64Array(3*N);
  for(let e=0;e<N;e++){const[a,b,c]=[0,1,2].map(j=>3*T[3*e+j]),u=[0,1,2].map(k=>P[b+k]-P[a+k]),v=[0,1,2].map(k=>P[c+k]-P[a+k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1;for(let k=0;k<3;k++)en[3*e+k]=n[k]/l;if(regions[R[e]].cover)continue;
    for(let j=0;j<3;j++){const a=T[3*e+j],b=T[3*e+(j+1)%3],k=a<b?a*67108864+b:b*67108864+a;(E.get(k)||E.set(k,[]).get(k)).push(e)}}
  const cs=(e,f)=>Math.abs(en[3*e]*en[3*f]+en[3*e+1]*en[3*f+1]+en[3*e+2]*en[3*f+2]),seg=[];
  for(const[k,L]of E){if(L.length<2||(L.length===2&&(R[L[0]]===R[L[1]]||cs(L[0],L[1])>.906)))continue;const a=Math.floor(k/67108864),b=k-a*67108864;seg.push({a:[P[3*a],P[3*a+1],P[3*a+2]],b:[P[3*b],P[3*b+1],P[3*b+2]],L})}
  const tm=regions.reduce((m,r)=>Math.max(m,r.t),0),cell=Math.max(model.h||0,tm)*1.5,G=new Map(),ix=x=>Math.floor(x/cell),key=(i,j,k)=>((i+512)*1024+j+512)*1024+k+512;
  seg.forEach((s,q)=>{const lo=[0,1,2].map(k=>ix(Math.min(s.a[k],s.b[k])-tm)),hi=[0,1,2].map(k=>ix(Math.max(s.a[k],s.b[k])+tm));for(let i=lo[0];i<=hi[0];i++)for(let j=lo[1];j<=hi[1];j++)for(let k=lo[2];k<=hi[2];k++){const z=key(i,j,k);(G.get(z)||G.set(z,[]).get(z)).push(q)}});
  return(p,e,k)=>{for(const q of G.get(key(ix(p[0]),ix(p[1]),ix(p[2])))||[]){const{a,b,L}=seg[q];let to=0;for(const f of L)if(f!==e&&cs(e,f)<=.906)to=Math.max(to,regions[R[f]].t);const lim=to/2+k*regions[R[e]].t/2;if(!to)continue;
      let l=0,t=0;for(let i=0;i<3;i++){l+=(b[i]-a[i])**2;t+=(p[i]-a[i])*(b[i]-a[i])}t=Math.max(0,Math.min(1,t/l));let d=0;for(let i=0;i<3;i++)d+=(p[i]-a[i]-t*(b[i]-a[i]))**2;if(d<lim*lim*.9998)return true}return false}}
/**
 * 由結果彙整指標(滿載)。main/rib:離交線一個板厚以外的最大應力(網格收斂、可和許用應力比);joint:焊趾處(離交線半個板厚)的結構應力,raw 為網格節點最高值,只供參考;
 * local:接管根部;haz:銲道旁 25 mm 內(熱處理鋁合金)。整個區域都在排除範圍內的小板面改取焊趾值,不會漏掉。
 */
export function summarize(model,res,skin,design){
  const mat=MATERIALS[design.mat],{R,T,P,regions}=model,n=R.length,o={main:{v:0},joint:{v:0,raw:0},local:{v:0},haz:{v:0},rib:{v:0},u:{v:0}};let mass=0;
  // 接管根部：中面交線位於實體接頭內部，應力內插到實際外露處(距交線 t/2)
  const wallT=new Map();for(let e=0;e<n;e++){const r=regions[R[e]];if(r.type==='wall'&&!skin.faces[r.face].tube)for(let c=0;c<3;c++)wallT.set(T[3*e+c],r.t)}
  const by=new Map(),sg=(e,j)=>Math.max(res.sOut[3*e+j],res.sIn[3*e+j]);
  for(let e=0;e<n;e++){const r=regions[R[e]],a=3*T[3*e],b=3*T[3*e+1],c=3*T[3*e+2],ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];
    if(r.type!=='cap')mass+=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2*r.t*mat.rho*1e-6;if(r.type==='cap')continue;
    const k=r.type==='rib'?'rib':r.type==='tube'||skin.faces[r.face].tube?'local':'main';
    for(let j=0;j<3;j++){const v=T[3*e+j];if(k==='local'&&wallT.has(v)){const g=i=>sg(e,i);for(let i=0;i<3;i++){const w=T[3*e+i];if(wallT.has(w))continue;const L=Math.hypot(P[3*v]-P[3*w],P[3*v+1]-P[3*w+1],P[3*v+2]-P[3*w+2]),s=g(j)+(g(i)-g(j))*Math.min(1,wallT.get(v)/2/L);if(s>o.local.v)o.local={v:s,node:v,elem:e,region:R[e]}}}
      else if(k==='local'&&sg(e,j)>o.local.v)o.local={v:sg(e,j),node:v,elem:e,region:R[e]};
      if(k!=='rib'){const d=Math.hypot(res.U[3*v],res.U[3*v+1],res.U[3*v+2]);if(d>o.u.v)o.u={v:d,node:v,elem:e,region:R[e]}}}
    if(k!=='local'){let q=by.get(R[e]);if(!q)by.set(R[e],q=[]);q.push([Math.max(sg(e,0),sg(e,1),sg(e,2)),e])}}
  const near=junctions(model),K=8,B=[];for(let i=0;i<=K;i++)for(let j=0;j<=K-i;j++)B.push([i/K,j/K,1-(i+j)/K]);
  // 元素由高到低逐一找;元素最高值已不超過目前結果就停
  const find=(L,k,ok)=>{const b={v:0};for(const[mx,e]of L){if(mx<=b.v)break;for(const w of B){const v=w[0]*sg(e,0)+w[1]*sg(e,1)+w[2]*sg(e,2);if(v<=b.v)continue;const p=[0,1,2].map(c=>w[0]*P[3*T[3*e]+c]+w[1]*P[3*T[3*e+1]+c]+w[2]*P[3*T[3*e+2]+c]);if(near(p,e,k)||ok&&!ok(p))continue;b.v=v;b.p=p;b.elem=e;b.region=R[e];b.node=T[3*e+w.indexOf(Math.max(...w))]}}return b};
  const hot=mat.hazSy&&!design.skip?.weld?weldNear(model,design,25):null;
  for(const[reg,L]of by){L.sort((a,b)=>b[0]-a[0]);const k=regions[reg].type==='rib'?'rib':'main',toe=find(L,0);let far=find(L,1);if(!far.v)far=toe.v?toe:{v:L[0][0],elem:L[0][1],region:reg,node:T[3*L[0][1]]};if(far.v>o[k].v)o[k]=far;
    if(toe.v>o.joint.v)o.joint={...toe,raw:o.joint.raw};o.joint.raw=Math.max(o.joint.raw,L[0][0]);if(hot){const z=find(L,0,hot);if(z.v>o.haz.v)o.haz=z}}
  // 塑膠沒有延性:圓孔邊緣的應力集中另外估。取孔中心 1–1.6 倍孔徑處的板應力 × 2(雙向彎曲的集中係數上限,實體元素對照約 1.6)
  if(mat.plastic)for(const x of portList(skin,design)){const q=x.o;if(!q.round||q.cover||x.p.type==='off')continue;for(const hi of[1.6,2.4]){let hit=false;for(let e=0;e<n;e++){const g=regions[R[e]];if(g.type!=='wall'||skin.faces[g.face].tube||!skin.faces[g.face].planar||Math.abs(skin.faces[g.face].n.reduce((a,v,k)=>a+v*q.n[k],0))<.9)continue;const c=[0,1,2].map(k=>(P[3*T[3*e]+k]+P[3*T[3*e+1]+k]+P[3*T[3*e+2]+k])/3-q.c[k]),z=c[0]*q.n[0]+c[1]*q.n[1]+c[2]*q.n[2],r=Math.sqrt(Math.max(0,c[0]*c[0]+c[1]*c[1]+c[2]*c[2]-z*z));if(Math.abs(z)>g.t*1.5+5||r<q.d||r>q.d*hi)continue;hit=true;const v=2*(sg(e,0)+sg(e,1)+sg(e,2))/3;if(v>(o.hole?.v||0))o.hole={v,node:T[3*e],elem:e,region:R[e],name:portName(x)}}if(hit)break}}
  o.mass=mass;o.lambda=res.lambda?.[0]??null;return o}
/** 點是否在焊道旁 d mm 內 */
function weldNear(model,design,d){const{P}=model,S=[];for(const w of model.welds)if(weldCfg(design,w).type!=='none')for(const[a,b]of w.edges)S.push([3*a,3*b]);return p=>S.some(([a,b])=>{let l=0,t=0;for(let i=0;i<3;i++){l+=(P[b+i]-P[a+i])**2;t+=(p[i]-P[a+i])*(P[b+i]-P[a+i])}t=Math.max(0,Math.min(1,t/l));let x=0;for(let i=0;i<3;i++)x+=(p[i]-P[a+i]-t*(P[b+i]-P[a+i]))**2;return x<d*d})}
/** 間斷焊已知每段焊長時的節距(段長 ÷ 焊接比例);未填回傳 0 */
export const pitchOf=design=>w=>{const c=weldCfg(design,w);return c.type==='stitch'&&c.seg>0?c.seg/c.ratio:0};
export function weldCfg(design,w){return design.skip?.weld?NOWELD:design.weld.over[w.key]||(w.one||w.bolt?NOWELD:design.weld[w.kind])}
export function checks(sum,res,model,skin,design,pd){
  const mat=matOf(design),X=mat.plastic,L=design.lim,p=design.press.atm*1e-6,c=[],pc=x=>x<=1?(x>.85?'warn':'ok'):'bad';
  const add=(id,name,val,lim,u,hint)=>c.push({id,name,val,lim,u,st:pc(u),hint});
  const s1=Math.max(sum.main.v,sum.rib.v);const al=X?mat.allow:mat.Sy/L.sf;add('yield',X?'板材強度（塑膠容許應力）':'主壁與肋材強度',`${s1.toFixed(1)} MPa`,`≤ ${X?al:al.toFixed(0)} MPa`,s1/al,'加厚板材，或在應力集中的板面加肋');
  const top=X?mat.allow*1.5:mat.hazSy&&!design.skip?.weld?mat.hazSy:mat.Sy;if(sum.joint.v)add('joint',X?'轉角接合處局部應力':'板與肋交接處局部應力',`${sum.joint.v.toFixed(1)} MPa`,`≤ ${top} MPa`,sum.joint.v/top,`${X?'壓克力沒有延性，轉角應力高容易產生細裂紋':'焊趾位置的應力'}。網格節點最高 ${sum.joint.raw.toFixed(0)} MPa，會隨網格變細而升高，不用來判定。加厚或在轉角加補強`);
  if(sum.haz.v)add('haz','焊道旁熱影響區強度',`${sum.haz.v.toFixed(1)} MPa`,`≤ ${(mat.hazSy/L.sf).toFixed(0)} MPa`,sum.haz.v/(mat.hazSy/L.sf),'這種鋁材焊後會變軟，焊道旁 25 mm 內改用焊後降伏強度。加厚，或改用 A5083');
  if(sum.local.v)add('local','接管根部局部應力',`${sum.local.v.toFixed(1)} MPa`,`≤ ${X?top:mat.Sy} MPa`,sum.local.v/(X?top:mat.Sy),'加厚接管，或在接管旁加補強板/肋材');
  if(sum.hole?.v)add('hole','開孔邊緣應力（估算）',`${sum.hole.v.toFixed(1)} MPa`,`≤ ${top} MPa`,sum.hole.v/top,`${sum.hole.name} 的孔邊容易起裂。把孔移到靠近板邊、縮小孔徑，或加厚；孔邊要倒角拋光`);
  add('defl',X&&design.press.hold!=='short'?'最大變形（長時間後）':'最大變形',`${sum.u.v.toFixed(3)} mm`,`≤ ${L.defl} mm`,sum.u.v/L.defl,X?'加厚最有效：板厚加 25%，變形約減半':'加高肋材最有效：剛性與肋高三次方成正比');
  if(sum.lambda)add('buck','挫曲安全倍數',`${sum.lambda>999?'> 999':sum.lambda.toFixed(1)} 倍`,`≥ ${L.buck} 倍`,L.buck/sum.lambda,'縮短無支撐長度：增加環肋數量');
  let w=null;for(const x of res.welds){if(X&&x.kind==='seam'&&!x.tube)x.toe=Math.max(0,...(x.faces||[]).filter(f=>f!==(model.regions[x.region]||{}).face).map(f=>design.faces[f]?.t||0))/2;const e=weldEval(x,weldCfg(design,x),x.t||model.regions[x.region].t,mat);x.ev=e;if(!w||e.max>w.ev.max)w=x}
  if(w&&!design.skip?.weld)add('weld',X?'膠合處強度利用率':'焊道利用率',`${(w.ev.max*100).toFixed(0)} %`,'≤ 100 %',w.ev.max,X?'加厚板材，或改用雙液聚合型接著劑。膠合強度受施工影響很大，請做試片拉力測試':`加大焊腳、提高間斷焊比例，或改全滲透。${w.Qp?`喉部受力以一個節距 ${Math.round(w.pitch)} mm 平均，肋的兩端都要有焊段`:'受力取 50 mm 長度平均，這是本工具的假設值，請由焊接人員確認'}`);
  const same=new Map();portList(skin,design).forEach(x=>{if(x.p.type==='pump'||x.p.type==='off'||design.skip?.port&&!x.o.cover||design.skip?.cover&&x.o.cover)return;const e=coverEval(x.o,x.p,p,mat),pl=x.o.cover&&x.p.type!=='window'&&(MATERIALS[x.p.cm]||mat).plastic;if(pl)add('cdef-'+x.ref,`${portName(x)} 變形`,`${e.d.toFixed(2)} mm`,`≤ ${L.defl} mm`,e.d/L.defl,`厚度至少 ${Math.ceil(x.p.t*Math.cbrt(e.d/L.defl))} mm，變形太大密封條會漏`);const k=[portName(x),x.p.t,e.s.toFixed(1)].join(),h=same.get(k);if(h){h.k++;h.c.name=h.base+' ×'+h.k;return}same.set(k,{k:1,base:`${portName(x)} 厚 ${x.p.t}${x.o.win?.k&&x.p.type!=='window'?e.corner?'（窗孔角落）':'（含視窗孔）':''}`});add('port-'+x.ref,same.get(k).base,`${e.s.toFixed(1)} MPa`,`≤ ${e.allow.toFixed(0)} MPa`,e.u,`${e.corner?'加大窗孔圓角，或':''}厚度至少 ${Math.ceil(e.tmin)} mm${sealD(x.o,x.p)>x.o.d+.5?`（以密封圈直徑 ${sealD(x.o,x.p).toFixed(0)} mm 計算）`:''}`);same.get(k).c=c.at(-1)});
  skin.openings.forEach((o,i)=>{const w=winOf(o,design.ports[i]);if(!w||design.skip?.cover)return;const e=coverEval({round:w.round,d:w.a,a:w.a,b:w.b},{type:'window',t:w.t,gm:w.gm},p,mat);add('win',`門上視窗(${PANES[w.gm].name}) ${w.round?'Ø'+w.a:w.a+'×'+w.b} 厚 ${w.t}`,`${e.s.toFixed(1)} MPa`,`≤ ${e.allow} MPa`,e.u,`視窗厚度至少 ${Math.ceil(e.tmin)} mm`)});
  if(pd)add('pump','抽氣到目標壓力',pd.tTarget?fmtT(pd.tTarget):'達不到',`≤ ${L.time} 分`,pd.tTarget?pd.tTarget/60/L.time:9,'加大抽速或管徑、縮短管長、改善表面處理');
  return c}
export const fmtT=s=>s<60?`${s.toFixed(1)} 秒`:s<3600?`${(s/60).toFixed(1)} 分`:`${(s/3600).toFixed(1)} 小時`;

/** 肋材會碰到的開口(法蘭外徑約 1.27 倍內徑) */
export const ribClash=(r,skin,D)=>{const out=[];ribPositions(r,skin.faces).forEach((x,i)=>{for(const{o,p}of portList(skin,D))if(Math.abs(o.n[r.axis])<.5&&Math.abs(o.c[r.axis]-x)<(o.round?(flg(p)?.od||o.fod||o.d*1.27)/2+r.t/2:o.a*.56)&&r.faces.some(f=>{const q=skin.faces[f];return !q.planar||q.n.reduce((s,v,k)=>s+v*o.n[k],0)>.9}))out.push([i+1,o])});return out};
const portO=(o,p)=>p.di&&o.round||p.nz?{...o,d:p.di||o.d,out:(o.out||0)+(p.nz?p.L:0)}:o;
export const portList=(skin,D)=>[...skin.openings.map((o,i)=>({o:portO(o,D.ports[i]),p:D.ports[i],path:'ports/'+i,ref:'p'+i})),...D.extra.map((e,i)=>({o:{c:e.c.map((x,k)=>x+e.n[k]*((e.L||60)+(D.faces[e.face]?.t||0))),n:e.n,d:e.d,round:true,area:Math.PI*e.d*e.d/4,a:e.d,b:e.d,fod:0},p:e,path:'extra/'+i,ref:'x'+i}))];
export const portName=x=>`${PORT_TYPES[x.p.type]} ${flg(x.p)?.label||(x.o.round?'Ø'+Math.round(x.o.d):Math.round(x.o.a)+'×'+Math.round(x.o.b))}`;
/** 業界慣例檢查：不影響強度判定，只提出建議。src 為佐證連結 */
const S_WELD=['MTM 焊接接頭設計','https://mtm-inc.com/vacuum-chamber-design-weld-joint-design.html'],S_PF=['Pfeiffer 真空焊接指南','https://know-how-book.pfeiffer-vacuum.com/en/mechanical-components-in-vacuum/connections/non-detachable-connections/welding/index.html'],S_SEAL=['KF／ISO／CF 比較','https://www.vacuumchamber.com/blog/comparing-kf-iso-cf-and-asa-flanges/'],S_CODE=['Fermilab 真空容器安全規範 5033','https://indico.fnal.gov/event/12223/attachments/8624/10987/FESHM_Chapter_5033_-_Vacuum_Vessel_Safety_-_March_2013.pdf'];
export function advice(skin,D,pd){const a=[],L=portList(skin,D),P=D.press.target,add=(st,t,tab,src)=>a.push({st,t,tab,src}),fam=x=>flg(x.p)?.fam;
  const el=L.filter(x=>fam(x)&&fam(x)!=='CF');if(P<1e-6&&el.length)add('warn',`目標壓力低於 O-ring 接頭常見極限(約 10⁻⁶ Pa),但有 ${el.length} 處是 O-ring 法蘭，建議改 CF`,'port',S_SEAL);
  if(D.pump.surf==='bake'&&el.length)add('warn','設定了 150°C 烘烤:FKM O-ring 一般上限約 150°C，建議 CF 或降低烘烤溫度','port',S_SEAL);
  const S=D.pump.hv?D.pump.S2:D.pump.S1/3.6;if(pd&&pd.Seff<S*.5)add('warn',`管路與抽氣口只留下 ${(pd.Seff/S*100).toFixed(0)}% 的泵浦抽速。加大口徑或縮短管長，比換大泵有效`,'pump');
  const M=MATERIALS[D.mat];if(M.plastic){add('warn','破裂時會往內爆裂並噴出碎片：請加防護罩或貼防爆膜，操作時戴護目鏡；有刮傷、白霧或細裂紋就停用','model');add(M===MATERIALS.pmma?'warn':'info',`${M===MATERIALS.pmma?'不可用酒精、丙酮擦拭，會產生細裂紋':'避免丙酮與鹼性清潔劑'}；用清水加中性清潔劑。使用溫度建議 40°C 以下`,'plate');if(P<1)add('warn','塑膠會持續放出水氣，目標低於 1 Pa 通常很難達到，建議改金屬腔體','pump');add('info','容許應力、長時間剛性折減與膠合效率是初步設計值，請以板材與接著劑供應商資料確認，並先做耐壓試驗','plate')}
  if(!M.plastic&&D.weld.seam.type!=='full')add('warn','板接縫不是全滲透，真空側容易留下夾縫(虛漏)','weld',S_WELD);
  if(!M.plastic&&D.ribs.some(r=>r.on!==false)&&['fillet2','full'].includes(D.weld.rib.type))add('info','外側補強焊建議用間斷焊：方便氦氣測漏，也不會封住氣體','weld',S_PF);
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const x=L[i],y=L[j],f=flg(x.p),g=flg(y.p);if(!f||!g||x.o.n.reduce((s,v,k)=>s+v*y.o.n[k],0)<.9)continue;const d=Math.hypot(...x.o.c.map((v,k)=>v-y.o.c[k])),gap=d-(f.od+g.od)/2;if(gap<15)add('warn',`${portName(x)} 與 ${portName(y)} ${gap<0?'法蘭重疊 '+(-gap).toFixed(0):'間隙只有 '+gap.toFixed(0)} mm，扳手或卡箍放不進去`,'port')}
  D.extra.forEach((e,i)=>{const f=flg(e),q=skin.faces[e.face];if(f)for(let k=0;k<3;k++)if(Math.abs(q.n[k])<.3&&(e.c[k]-f.od/2<q.lo[k]||e.c[k]+f.od/2>q.hi[k])){add('info',`新增接管 ${i+1} 的法蘭外徑超出板面，請確認不會與轉角或鄰面干涉`,'port');break}});
  const un=L.filter(x=>x.o.round&&!flg(x.p)&&!x.o.cover&&x.p.type!=='off');if(un.length)add('info',`${un.length} 個圓形開口還沒指定標準法蘭`,'port');
  if(D.mat==='ss400'&&P<1e-3)add('warn','碳鋼出氣率高，高真空建議不鏽鋼或鋁','plate');
  // 沒有剛性接管的大孔:計算時以封板補平,實體元素對照變形最多低估約三成(tools/solid,題庫 24)
  const bigH=L.filter(x=>x.o.round&&!x.o.cover&&x.o.flush&&!x.p.nz&&skin.faces.some(f=>f.main&&f.planar&&f.n.reduce((s,v,k)=>s+v*x.o.n[k],0)>.9&&x.o.d>.25*[0,1,2].map(k=>f.hi[k]-f.lo[k]).sort((a,b)=>b-a)[1]));if(bigH.length)add('info',`${bigH.map(portName).join('、')} 的孔超過板寬的四分之一。若沒有裝剛性接管或厚盲板，實際變形可能比計算值大到約三成`,'port');
  D.ribs.forEach((r,i)=>{if(r.on!==false&&ribClash(r,skin,D).length)add('warn',`肋材 ${i+1} 會碰到開口的接管或法蘭`,'rib')});
  add('info','真空腔屬於外壓容器，必須同時檢查強度與挫曲；ASME 對 15 psi 以下外壓雖非強制，設計規則仍可採用','model',S_CODE);return a}
