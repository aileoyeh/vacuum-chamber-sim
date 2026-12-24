// 求解器驗證:與閉合解比較
import{solveShell,tubeRoot}from'../web/js/fem.js';
const mat=()=>({E:193000,nu:.29}),E=193000,nu=.29;let fail=0;
const chk=(name,got,ref,tol)=>{const e=got/ref-1,ok=Math.abs(e)<=tol;if(!ok)fail++;console.log(`${ok?'PASS':'FAIL'}  ${name}: FEM ${got.toPrecision(5)}  理論 ${ref.toPrecision(5)}  誤差 ${(e*100).toFixed(2)}%`)};
function grid(nx,ny,f,wrap=false,type='wall'){const P=[],T=[];const id=(i,j)=>(wrap?i%nx:i)*(ny+1)+j;for(let i=0;i<(wrap?nx:nx+1);i++)for(let j=0;j<=ny;j++)P.push(...f(i/nx,j/ny));for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){const a=id(i,j),b=id(i+1,j),c=id(i+1,j+1),d=id(i,j+1);if((i+j)%2)T.push(a,b,c,a,c,d);else T.push(a,b,d,b,c,d)}
  return{P:Float64Array.from(P),T:Int32Array.from(T),R:new Int32Array(T.length/3),welds:[],nSkin:P.length/3,regions:[{type,t:1}],id}}
const X=[[1,0,0],[0,1,0],[0,0,1]];
{ // 面內彎曲懸臂(肋材腹板行為):高僅 2 元素
  const L=400,H=50,t=8,F=1000,g=grid(16,2,(u,v)=>[u*L,v*H,0],false,'rib');g.regions[0].t=t;const f=new Float64Array(g.P.length*2);for(let j=0;j<=2;j++)f[g.id(16,j)*6+1]=F*(j===1?.5:.25);
  const r=solveShell(g,mat,0,{buckling:false,force:f,pins:pen=>{for(let j=0;j<=2;j++){X.forEach(d=>{pen(g.id(0,j),d);pen(g.id(0,j),d,3)})}}});const I=t*H**3/12;chk('肋材面內彎曲 端部撓度',r.U[g.id(16,1)*3+1],F*L**3/(3*E*I)+1.2*F*L/(E/(2*(1+nu))*t*H),.03);
  let s=0,c=0;for(let e=0;e<g.R.length;e++)for(let k=0;k<3;k++)if(g.T[3*e+k]===g.id(8,0)){s=r.sOut[3*e+k]}chk('肋材面內彎曲 L/2 處外緣應力',s,F*L/2*(H/2)/I,.06)}
for(const[nm,cl]of[['固定邊',1],['簡支邊',0]]){const a=500,t=10,p=.101325,n=20,g=grid(n,n,(u,v)=>[u*a,v*a,0]);g.regions[0].t=t;
  const r=solveShell(g,mat,p,{buckling:false,pins:pen=>{for(let i=0;i<=n;i++)for(const v of[g.id(i,0),g.id(i,n),g.id(0,i),g.id(n,i)]){X.forEach(d=>pen(v,d));if(cl)X.forEach(d=>pen(v,d,3))}}});const D=E*t**3/(12*(1-nu*nu));chk('方板 '+nm+' 中心撓度',-r.U[g.id(n/2,n/2)*3+2],(cl?.001265:.004062)*p*a**4/D,.02);
  if(cl){const v=g.id(0,n/2);let s=0;for(let e=0;e<g.R.length;e++)for(let k=0;k<3;k++)if(g.T[3*e+k]===v)s=r.sOut[3*e+k];const sx=6*.0513*p*a*a/t/t;chk('方板 固定邊 邊緣 von Mises',s,sx*Math.sqrt(1-nu+nu*nu),.07)}}
{ // 圓筒:膜應力與挫曲
  const cyl=(R,L,t,nc,nl,ends)=>{const g=grid(nc,nl,(u,v)=>[R*Math.cos(2*Math.PI*u),R*Math.sin(2*Math.PI*u),v*L],true);g.regions[0].t=t;const p=.101325;
    return{g,p,r:solveShell(g,mat,p,{pins:ends?pen=>{for(let i=0;i<nc;i++)for(const j of[0,nl]){const v=g.id(i,j);pen(v,X[0]);pen(v,X[1])}pen(g.id(0,nl/2|0),X[2])}:null})}};
  {const R=250,t=5,{g,r,p}=cyl(R,250,t,64,10,false);chk('無限長圓管 挫曲 p_cr = 3D/R³',r.lambda[0]*p,E*t**3/(4*(1-nu*nu)*R**3),.05);chk('圓筒環向應力 pR/t',r.sMem.reduce((a,b)=>a+b)/r.sMem.length,p*R/t,.02)}
  {const R=250,t=3,L=700,{r,p}=cyl(R,L,t,72,20,true);let b=1e9,bn;const D=E*t**3/(12*(1-nu*nu)),lam=Math.PI*R/L;for(let n=2;n<14;n++){const q=n*n+lam*lam,pc=(D/R**3*q*q+E*t/R*lam**4/(q*q))/(n*n-1+.0*lam*lam);if(pc<b){b=pc;bn=n}}chk(`簡支圓筒 側壓挫曲(Donnell/Mises, n=${bn})`,r.lambda[0]*p,b,.08)}}
{ // 門只靠密封面壓住:開口方盒 + 可滑動的簡支門,對照 CalculiX S6 薄殼(bench/accuracy/ref_door.py,h=28)
  const{openBox}=await import('../bench/accuracy/openbox.mjs'),{buildShell}=await import('../web/js/remesh.js'),{doorLoad}=await import('../web/js/fem.js');const{skin,design}=openBox(),m=buildShell(skin,design,28),p=.101325,reg=m.regions.findIndex(r=>r.cover),f=new Float64Array(2*m.P.length);
  doorLoad(m,reg,p,f);const F=[0,0,0],M=[0,0,0];for(let v=0;v<m.P.length/3;v++){const a=f.subarray(6*v,6*v+3),x=m.P.subarray(3*v,3*v+3);for(let k=0;k<3;k++){F[k]+=a[k];M[k]+=x[(k+1)%3]*a[(k+2)%3]-x[(k+2)%3]*a[(k+1)%3]}}
  chk('門板壓力移到開口邊 合力',F[1],p*520*520,1e-6);chk('門板壓力移到開口邊 合力矩(歸一)',1+Math.hypot(...M)/(p*520**3),1,1e-6);
  const r=solveShell(m,mat,p,{buckling:false}),at=(x,k)=>{let b=1e9,o;for(let e=0;e<m.R.length;e++)if(m.regions[m.R[e]].type==='wall')for(let j=0;j<3;j++){const v=m.T[3*e+j],d=Math.hypot(m.P[3*v]-x[0],m.P[3*v+1]-x[1],m.P[3*v+2]-x[2]);if(d<b){b=d;o=k?Math.max(r.sOut[3*e+j],r.sIn[3*e+j]):r.U[3*v]}}return o};
  chk('密封門方盒 開口邊內縮',at([-260,0,0])-at([260,0,0]),.3165,.03);chk('密封門方盒 側壁中央應力',at([260,255,0],1),11.84,.04);chk('密封門方盒 背板中央應力',at([0,510,0],1),9.81,.04)}
{ // 外環肋方盒(內 600、板 8、肋 50×8):對照 CalculiX 實體 C3D20(bench/accuracy/REPORT.md)。應力取離交線一個板厚處與焊趾處
  const{loadF}=await import('../tools/dev/lib.mjs'),{extractSkin}=await import('../web/js/geometry.js'),{buildShell}=await import('../web/js/remesh.js'),{summarize}=await import('../web/js/rules.js');
  const s=extractSkin(await loadF(new URL('../bench/accuracy/models/C_ribbox.step',import.meta.url).pathname),null),D={mat:'sus304',faces:s.faces.map(()=>({t:8})),ports:[],extra:[],ribs:[0,1,2].map(axis=>({id:axis,axis,pos:[-100,100],h:50,t:8,type:'flat',faces:s.faces.filter(f=>Math.abs(f.n[axis])<.3).map(f=>f.id)}))},g=h=>{const m=buildShell(s,D,h),r=solveShell(m,mat,.101325);return{u:summarize(m,r,s,D),m,r}};
  const A=g(44),B=g(31);chk('肋盒 變形(對照 S6 薄殼)',B.u.u.v,.1545,.03);chk('肋盒 板應力 離交線 1t(對照實體)',B.u.main.v,45,.12);chk('肋盒 焊趾應力(對照實體)',B.u.joint.v,68,.08);chk('肋盒 肋外緣應力(對照實體)',B.u.rib.v,34.1,.05);chk('肋盒 肋局部挫曲(對照 S6)',B.u.lambda,203,.08);
  chk('肋盒 快速/標準網格 板應力一致',A.u.main.v,B.u.main.v,.1);const W=x=>Math.max(...x.r.welds.filter(w=>w.kind==='rib').flatMap(w=>w.nodes.map((_,i)=>Math.abs(w.Q[4*i]))));chk('肋盒 快速/標準網格 肋焊道線力一致',W(A),W(B),.1);
  const al=()=>{const D2={...D,mat:'a6061',weld:{seam:{type:'full',eff:1},nozzle:{type:'none'},rib:{type:'fillet2',leg:5,eff:1},over:{}}};return summarize(B.m,B.r,s,D2)},hz=al().haz.v,hk=hz>B.u.main.v*.8&&hz<=B.u.joint.v+1e-6;if(!hk)fail++;console.log(`${hk?'PASS':'FAIL'}  6061 焊道旁應力有取到:${hz.toFixed(1)} MPa`);
  let tip=0;for(let e=0;e<B.m.R.length;e++)for(let j=0;j<3;j++){const v=B.m.T[3*e+j],q=[0,1,2].map(k=>Math.abs(B.m.P[3*v+k])).sort((a,b)=>b-a);if(q[0]>357&&q[1]>357)tip=Math.max(tip,B.r.sOut[3*e+j])}const ok=tip<8;if(!ok)fail++;console.log(`${ok?'PASS':'FAIL'}  肋環外角尖端不受力:${tip.toFixed(1)} MPa(實體約 2)`)}
{ // 焊道:手算值與型式排序
  const{weldEval,MATERIALS}=await import('../web/js/rules.js'),M=MATERIALS.sus304,S=205/1.5,u=(Q,cfg,t=10,x={})=>weldEval({nodes:[0],Q,...x},{leg:5,eff:1,ratio:.5,...cfg},t,M).max,a=.707*5;
  chk('全滲透 純膜 N/t = S',u([10*S,0,0,0],{type:'full'}),1,1e-3);chk('全滲透 純彎 6M/t² = 1.5S',u([0,0,0,1.5*S*100/6],{type:'full'}),1,1e-3);chk('雙面角焊 0.55S×焊腳面積',u([.55*S*10,0,0,0],{type:'fillet2'}),1,1e-3);
  chk('單面角焊 彎矩 6M/a²',u([0,0,0,300],{type:'fillet1'}),6*300/a**2/(.55/.707*S),1e-3);chk('單面角焊 偏心 N',u([50,0,0,0],{type:'fillet1'}),(50/a+6*50*(5+5/3)/a**2)/(.55/.707*S),1e-3);
  chk('接管根部 二次彎矩(板端 3S)',u([0,0,0,3*S*100/6],{type:'full'},10,{sec:true}),1,1e-3);
  let bad=0,seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<4000;i++){const Q=[rnd()*800,rnd()*200,rnd()*400,rnd()*3000],t=2+rnd()*18,x={sec:rnd()<.3},L=['full','fillet2','stitch'].map(type=>u(Q,{type},t,x));if(L[0]>L[1]+1e-6||L[1]>L[2]+1e-6||L[1]>u(Q,{type:'fillet1'},t,x)+1e-6)bad++}
  if(bad)fail++;console.log(`${bad?'FAIL':'PASS'}  焊道型式排序(全滲透 ≤ 雙面角焊 ≤ 間斷/單面):違反 ${bad}/4000`)}
{ // 蓋板變形(Navier 級數)、密封直徑、流導、黏滯流平均壓力
  const{coverEval,sealD,molC,pumpdown,PANES}=await import('../web/js/rules.js'),series=k=>{let w=0;for(let i=1;i<120;i+=2)for(let j=1;j<120;j+=2)w+=16*12*.91/(Math.PI**6*i*j*((i/k)**2+j*j)**2)*(((i+j)/2-1)%2?-1:1);return w};
  for(const k of[1,1.5,2,3,5])chk(`矩形蓋板變形 長寬比 ${k}`,coverEval({round:false,a:k*1000,b:1000},{type:'blank',t:10},.1,{E:2e5,nu:.3,Sy:205}).d,series(k)*.1*1e12/(2e5*1e3),.01);
  chk('ISO-F160 盲板支承直徑(密封圈約 171)',sealD({round:true,d:150},{fl:'F160'}),171,.04);chk('未知法蘭用開口直徑',sealD({round:true,d:150},{fl:''}),150,0);chk('石英容許應力 1000 psi',PANES.quartz.allow,6.895,.01);
  for(const[x,W]of[[.1,.9092],[1,.5136],[5,.191],[50,.02529]])chk(`圓管分子流流導 L/D=${x}(Clausing)`,molC(100,100*x),11.6*Math.PI*25*W,.01);
  chk('細長管抽氣(scipy,平均壓力)',pumpdown({V:200,A:2.5},{S1:100,ult1:1,hv:false,dPort:40,lPort:60,legs:[{d:40,L:2000}],leak:1e-5,q:2e-5,target:5}).tTarget,103.34,.03)}
{ // 抽氣:定速、無出氣 → 指數下降
  const{pumpdown}=await import('../web/js/rules.js');const r=pumpdown({V:100,A:0},{S1:36,ult1:0,hv:false,dPort:1e4,lPort:1,dPipe:1e4,lPipe:0,leak:0,q:0,target:100},101325);chk('抽氣時間 (V/S)ln(P0/P1)',r.tTarget,100/10*Math.log(1013.25),.03)}
{ // 開窗孔的門板:同心圓孔有閉合解(簡支外緣、孔邊承受視窗反力);方孔以 CalculiX S6 薄板(t=4,b=500)為獨立對照
  const{plateK}=await import('../web/js/door.js');const v=.3,R=250,b=75,k=plateK({x:0,y:0,d:2*R},[{x:0,y:0,d:2*b}]);chk('環形門板 孔邊應力',k.ks,6*((3+v)*R*R+(1-v)*b*b)/8,.03);
  const D=1/(12),c1=-(3+v)*(R*R+b*b)/(32*D*(1+v)),c2=-(3+v)*R*R*b*b/(16*D*(1-v)),w=r=>r**4/(64*D)+c1*r*r+c2*Math.log(r);chk('環形門板 變形',k.kd,w(b)-w(R),.02);chk('環形門板 反力平衡',k.react,k.load,.005);
  const s=plateK({x:0,y:0,a:500,b:500,r:0},[]);chk('無孔方板 應力(Timoshenko .2874)',s.ks,.2874*500**2,.02);
  const q=plateK({x:0,y:0,a:702,b:500,r:20},[{x:0,y:90,a:400,b:220,r:12.5}],25),u=16/.101325;chk('偏心方孔門板 應力(對照 CalculiX)',q.ks,1686.82*u,.1);chk('偏心方孔門板 孔角(對照 CalculiX)',q.kc,2537.97*u,.1);chk('偏心方孔門板 變形(對照 CalculiX)',q.kd,104.005*193000*64/(.101325*.91),.03)}
{ // 接管根部:板中央接一支管,外緣加均勻彎矩或面內拉力,殼有限元素的管根彎矩對照 tubeRoot(e=0:焊道在板中面)
  const run=({a,tw,tp,Ro,Lt,m0=0,s0=0,uni})=>{const nc=48,nr=26,nl=16,P=[],T=[],R=[],ring=(r,z)=>{for(let j=0;j<nc;j++)P.push(r*Math.cos(2*Math.PI*j/nc),r*Math.sin(2*Math.PI*j/nc),z)},at=(i,j)=>i*nc+j%nc,tb=(i,j)=>(i?nr+i:0)*nc+j%nc;
    for(let i=0;i<=nr;i++)ring(a*(Ro/a)**(i/nr),0);for(let i=1;i<=nl;i++)ring(a,Lt*(i/nl)**1.6);const q=(A,B,C,D,g,k)=>{k%2?T.push(A,B,C,A,C,D):T.push(A,B,D,B,C,D);R.push(g,g)};
    for(let i=0;i<nr;i++)for(let j=0;j<nc;j++)q(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),0,i+j);const e0=R.length;for(let i=0;i<nl;i++)for(let j=0;j<nc;j++)q(tb(i,j),tb(i,j+1),tb(i+1,j+1),tb(i+1,j),1,i+j);
    const f=new Float64Array(2*P.length),dl=2*Math.PI*Ro/nc,edges=[];for(let j=0;j<nc;j++){const c=Math.cos(2*Math.PI*j/nc),s=Math.sin(2*Math.PI*j/nc),v=6*at(nr,j);f[v]=s0*tp*c*dl;f[v+1]=s0*tp*s*dl;f[v+3]=-(uni?0:m0*s)*dl;f[v+4]=m0*c*dl;edges.push([at(0,j),at(0,j+1)])}
    const w=solveShell({P:Float64Array.from(P),T:Int32Array.from(T),R:Int32Array.from(R),regions:[{type:'wall',t:tp},{type:'rib',t:tw}],welds:[{key:'x',kind:'nozzle',edges,elems:[e0,R.length]}],nSkin:(nr+1)*nc},mat,0,{buckling:false,force:f}).welds[0];
    let M=0;for(let i=0;i<w.nodes.length;i++)M=Math.max(M,Math.abs(w.Q[4*i+3]));return[M,tubeRoot({a:a+tw/2,tw,tp,sb:6*m0/tp**2,sm:s0,p:0,E,nu,e:0,k:1}).M]};
  chk('接管根部彎矩(板受均勻彎曲)',...run({a:50,tw:3,tp:12,Ro:600,Lt:120,m0:1000}),.07);chk('接管根部彎矩(板受面內拉力)',...run({a:50,tw:3,tp:12,Ro:600,Lt:120,s0:100}),.1);
  const[u,r]=run({a:50,tw:3,tp:12,Ro:600,Lt:120,m0:1000,uni:1}),ok=u<=r;if(!ok)fail++;console.log(`${ok?'PASS':'FAIL'}  接管根部彎矩(單向彎曲):公式偏保守 FEM ${u.toFixed(0)} ≤ ${r.toFixed(0)}`)}
{ // 壓克力腔:對照 CalculiX 實體元素(bench/accuracy/ref_acrylic.py,不含小孔);建議板厚要能通過
  const V='../web/vendor/',{default:Mo}=await import(V+'manifold.js'),{make,MAKES,suggestT}=await import('../web/js/make.js'),G=await import('../web/js/geometry.js'),K=await import('../web/js/rules.js'),{buildShell}=await import('../web/js/remesh.js'),M=await Mo({locateFile:f=>new URL(V+f,import.meta.url).pathname});M.setup();
  const go=s=>{const k=G.extractSkin(make(s,M),M),m=K.MATERIALS[s.mat],d={mat:s.mat,faces:k.faces.map(f=>({t:Math.round(f.t0*10)/10})),ports:k.openings.map(o=>o.cover?{type:'door',t:s.tl}:{type:'blank',t:10}),extra:[],ribs:[],weld:K.weldSet(m),press:{atm:101325,target:100,hold:'long'},lim:{sf:1.5,buck:3,defl:Math.max(.5,Math.round(Math.max(...(s.shape==='cyl'?[s.L]:[Math.min(s.L,s.W),Math.min(s.L,s.H),Math.min(s.W,s.H)]))/20)/10),time:30,al:m.allow},skip:{}},b=buildShell(k,d,K.meshSize(k.area,'fast')),q=solveShell(b,K.regionMat(d),.101325,{}),u=K.summarize(b,q,k,d);return{u,c:K.checks(u,q,b,k,d,null)}};
  const say=(ok,t)=>{if(!ok)fail++;console.log(`${ok?'PASS':'FAIL'}  ${t}`)},b=go(MAKES.box300.s),c=go(MAKES.cyl300.s);
  say(b.u.u.v>.639*.97&&b.u.u.v<.639*1.15,`壓克力方形腔 變形 ${b.u.u.v.toFixed(3)} mm(實體 0.639)`);say(b.u.joint.v>3.41*.95&&b.u.joint.v<3.41*1.25,`壓克力方形腔 轉角應力 ${b.u.joint.v.toFixed(2)} MPa(實體 3.41)`);say(c.u.u.v>.466*.97&&c.u.u.v<.466*1.35,`壓克力圓筒 變形 ${c.u.u.v.toFixed(3)} mm(實體 0.466)`);say(c.u.joint.v>3.12*.85&&c.u.joint.v<3.12*1.2,`壓克力圓筒 底部接合應力 ${c.u.joint.v.toFixed(2)} MPa(實體 3.12)`);
  for(const s of[{...MAKES.box300.s,L:500,W:400,H:400},{...MAKES.box400.s,L:300,W:200,H:200},{...MAKES.cyl300.s,L:200,H:250},{...MAKES.cyl300.s,L:500,H:600},{...MAKES.cyl300.s,mat:'pc'}]){const q={...s,...suggestT(s,K.MATERIALS[s.mat],.101325)},r=go(q).c.filter(x=>x.st==='bad');say(!r.length,`建議板厚可通過 ${q.mat} ${q.shape} ${q.L}×${q.shape==='cyl'?'':q.W+'×'}${q.H}:${q.t}/${q.tl}/${q.tb} ${r.map(x=>x.name+x.val).join()}`)}
}
console.log(fail?`${fail} 項未通過`:'全部通過');process.exit(fail?1:0);
