// 依尺寸直接產生壓克力腔體(不需要 STEP):方形箱與圓筒
/** 常用起點。尺寸為內部尺寸 mm;t 腔壁、tl 蓋板、tb 底板 */
export const MAKES={
  box300:{name:'方形 300×300×300，前開門',use:'測漏、展示、小零件脫泡',s:{shape:'box',L:300,W:300,H:300,t:35,tl:35,tb:35,open:'front',mat:'pmma',p1:26,p2:16}},
  cyl300:{name:'圓形 Ø300×300，上開蓋',use:'樹脂、矽膠脫泡，最省板厚',s:{shape:'cyl',L:300,W:300,H:300,t:15,tl:30,tb:30,open:'top',mat:'pmma',p1:26,p2:16}},
  box400:{name:'方形 400×300×200，上開蓋',use:'托盤脫泡、扁平工件',s:{shape:'box',L:400,W:300,H:200,t:40,tl:40,tb:40,open:'top',mat:'pmma',p1:26,p2:16}}};
/** 台灣常見壓克力板厚(管材壁厚另依供應商) */
export const PLATES=[5,6,8,10,12,15,18,20,25,30,35,40,45,50,60,70,80];
export const nameOf=s=>`${s.mat==='pc'?'PC':'壓克力'}${s.shape==='cyl'?`圓筒腔 Ø${s.L}×${s.H}`:`方形腔 ${s.L}×${s.W}×${s.H}`}`;
/** 尺寸檢查;回傳錯誤文字或空字串 */
export function badSpec(s){for(const[k,n,a,b]of[['L',s.shape==='cyl'?'內徑':'內部寬',50,2000],['W','內部深',50,2000],['H','內部高',50,2000],['t','腔壁厚',3,120],['tl','蓋板厚',3,120],['tb','底板厚',3,120],['p1','抽氣口內徑',0,200],['p2','第二孔內徑',0,200]])if(!(s[k]>=a&&s[k]<=b)&&!(s.shape==='cyl'&&k==='W'))return`${n}請填 ${a}–${b} mm`;
  const w=s.shape==='cyl'?s.L*.7:s.L,h=s.shape==='cyl'?s.L:s.H;if(!s.p1)return'至少要有抽氣口';if(s.p1+s.p2+90>w||Math.max(s.p1,s.p2)+40>h)return'孔太大，放不進這個尺寸的板';return''}
/** 初估板厚。平板用簡支公式;開口旁的板一邊懸空,係數由本工具有限元素結果回歸(膠合面應力 k·p·a²/t²、變形 c·p·a⁴/Et³);圓筒開口端視為沒有支撐。之後仍以分析為準 */
export function suggestT(s,m,p,eff=.7){const E=m.E*m.creep,S=m.allow,up=x=>PLATES.find(q=>q>=x)||Math.ceil(x),dl=Math.max(.5,Math.round(Math.max(...(s.shape==='cyl'?[s.L]:[Math.min(s.L,s.W),Math.min(s.L,s.H),Math.min(s.W,s.H)]))/20)/10),
  rect=(a,b)=>{if(a<b)[a,b]=[b,a];const r=Math.min(a/b,3),be=.75-.4626*(r**-1.9),al=.1421-.0977*(r**-2.1);return Math.max(Math.sqrt(be*p*b*b/S),Math.cbrt(al*p*b**4/(E*dl)))},
  free=(a,b)=>Math.max(Math.sqrt((.26+.28*Math.min(1,b/a))*p*a*a/(S*eff)),Math.cbrt((b/a<.6?.045:.062)*p*a**4/(E*dl))),
  disc=d=>Math.max(Math.sqrt(3*(3+m.nu)/8*p*d*d/4/S),Math.cbrt(3*(1-m.nu)*(5+m.nu)*p*d**4/(256*E*dl)));
  if(s.shape==='cyl')return{t:up(Math.max(.05*s.L,.05*s.L*(3.4*s.H/(1.1*s.L*4.6)*1500/E)**(1/2.5),.05*s.L*Math.sqrt(.85*4.9/(S*eff)))),tl:up(disc(s.L)),tb:up(disc(s.L))};
  const F=s.open==='front',t=up(F?Math.max(free(s.L,s.W),free(s.H,s.W),rect(s.L,s.H)):Math.max(free(s.L,s.H),free(s.W,s.H)));
  return{t,tl:up(F?rect(s.L,s.H):rect(s.L,s.W)),tb:F?t:up(Math.max(rect(s.L,s.W),t*.8))}}
/** 腔體的板件清單,網格與 STEP 匯出共用。方板 {lo,hi},圓件 {r,z0,z1};ax 是孔的軸向,holes 為貫穿圓孔。T 可給各面目前的板厚 */
export function parts(s,T={}){const t=k=>T[k]??s.t,tl=T.tl??s.tl,tb=T.zm??s.tb,h=s.H/2,L=[],box=(name,x0,x1,y0,y1,z0,z1,ax=2,holes=[])=>L.push({name,ax,lo:[x0,y0,z0],hi:[x1,y1,z1],holes});
  const two=(c,span)=>{const q=Math.min(span*.25,Math.max(s.p1,s.p2)/2+60);return[{c:c(s.p2?-q:0),d:s.p1},...(s.p2?[{c:c(q),d:s.p2}]:[])]};
  if(s.shape==='cyl'){const R=s.L/2,o=t('r');L.push({name:'圓筒',ax:2,r:R+o,z0:-h,z1:h,holes:[{c:[0,0,0],d:2*R}]},{name:'底板',ax:2,r:R+o+15,z0:-h-tb,z1:-h,holes:two(x=>[x,0,0],s.L*.8)},{name:'上蓋',ax:2,r:R+o+15,z0:h,z1:h+tl,holes:[]});return L}
  const X=s.L/2,Y=s.W/2,F=s.open==='front',xm=-X-t('xm'),xp=X+t('xp'),yp=Y+t('yp'),y0=F?-Y:-Y-t('ym'),zt=h+t('zp');
  // 板與板以平接:底、頂蓋住四周,左右夾後板,接縫都是整片板厚
  box('底板',xm,xp,y0,yp,-h-tb,-h);if(F)box('頂板',xm,xp,y0,yp,h,zt);
  box('左板',xm,-X,y0,yp,-h,h);box('右板',X,xp,y0,yp,-h,h);box('後板',-X,X,Y,yp,-h,h,1,two(x=>[x,0,0],s.L));
  if(F)box('前門',xm,xp,-Y-tl,-Y,-h-tb,zt);else{box('前板',-X,X,y0,-Y,-h,h);box('上蓋',xm,xp,y0,yp,h,h+tl)}
  return L}
/** M:manifold 模組。回傳和 STEP 解析相同格式的零件網格 */
export function make(s,M){const{Manifold:C}=M,out=[],col=[.75,.88,.93];
  const hole=(c,ax,d,L)=>{let q=C.cylinder(L,d/2,d/2,Math.max(24,Math.min(64,Math.round(d))),true);if(ax===1)q=q.rotate([90,0,0]);return q.translate(c)};
  const put=(name,body,cuts=[])=>{let m=body;for(const c of cuts)m=m.subtract(c);const g=m.getMesh(),np=g.numProp,P=[],N=[],T=g.triVerts,V=i=>[0,1,2].map(k=>g.vertProperties[np*i+k]);
    const G=new Map();let r=0;for(let t=0;t<T.length/3;t++){while(3*t>=g.runIndex[r+1])r++;const[a,b,c]=[0,1,2].map(j=>V(T[3*t+j])),u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...n)||1,k=n.findIndex(x=>Math.abs(x)/l>.99999),flat=k>=0&&(cylAx.get(g.runOriginalID[r])===undefined||cylAx.get(g.runOriginalID[r])===k);
      const key=g.runOriginalID[r]+(flat?`|${k}|${Math.round(a[k]*100)}`:`|side|${cylAx.get(g.runOriginalID[r])==='tube'?Math.round(Math.hypot((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3)):0}`);if(!G.has(key))G.set(key,{v:[],n:flat?n.map(x=>Math.round(x/l)):null,ax:cylAx.get(g.runOriginalID[r]),f:n});G.get(key).v.push(T[3*t],T[3*t+1],T[3*t+2])}
    const index=[],faces=[];for(const{v:L,n,ax,f}of G.values()){faces.push({first:index.length/3,last:(index.length+L.length)/3-1,color:null});
      // 每面各用自己的頂點:平面用面法線,圓柱面用徑向法線,畫面才平滑
      const Q=L.map(V),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const q of Q)q.forEach((x,k)=>{lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x)});const c=lo.map((x,k)=>(x+hi[k])/2),rd=q=>{const d=q.map((x,k)=>k===ax?0:x-c[k]),l=Math.hypot(...d)||1;return d.map(x=>x/l)},m=Q[0].map((x,k)=>(x+Q[1][k]+Q[2][k])/3),sg=n?1:Math.sign(rd(m).reduce((s,x,k)=>s+x*f[k],0))||1;
      for(const q of Q){index.push(P.length/3);P.push(...q);N.push(...(n||rd(q).map(x=>x*sg)))}}out.push({name,color:col,position:P,normal:N,index,faces})};
  const cylAx=new Map(),cy=(c,ax,d,L)=>{const q=hole(c,ax,d,L);const id=q.getMesh().runOriginalID[0];cylAx.set(id,ax);return q};
  for(const p of parts(s)){const disc=p.r!==undefined,a=p.ax,z0=disc?p.z0:p.lo[a],z1=disc?p.z1:p.hi[a],mid=(z0+z1)/2;
    const rod=(r,x0,x1)=>{const N=Math.max(64,Math.min(120,Math.round((p.holes[0]?.d>s.p1+.1&&disc?p.holes[0].d/2:s.L/2)*.4))),q=C.cylinder(x1-x0,r,r,N,false).translate([0,0,x0]);cylAx.set(q.getMesh().runOriginalID[0],2);return q};
    const bore=q=>disc&&q.d===s.L&&p.name==='圓筒'?rod(q.d/2,z0-1,z1+1):cy(q.c.map((x,k)=>k===a?mid:x),a,q.d,z1-z0+20);
    put(p.name,disc?rod(p.r,z0,z1):C.cube(p.hi.map((x,k)=>x-p.lo[k])).translate(p.lo),p.holes.map(bore))}
  return out}
