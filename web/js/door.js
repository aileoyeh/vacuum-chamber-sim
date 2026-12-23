// 開窗孔的門板:沿密封線簡支、孔邊承受視窗反力的平板有限元素,換算成與板厚無關的係數
import{buildShell}from'./remesh.js';import{solveShell,plateMoments}from'./fem.js';
const NU=.3,E=2e5;
/** 圓角矩形或圓的多邊形(逆時針)。s={x,y,a,b,r} 或 {x,y,d} */
export function outline(s){const o=[],arc=(x,y,r,a0,a1,n)=>{for(let i=0;i<n;i++){const a=a0+(a1-a0)*i/n;o.push([x+r*Math.cos(a),y+r*Math.sin(a)])}};if(s.d){arc(s.x,s.y,s.d/2,0,2*Math.PI,240);return o}
  const A=s.a/2,B=s.b/2,r=Math.min(s.r||0,A*.999,B*.999);if(r<1e-6)return[[A,B],[-A,B],[-A,-B],[A,-B]].map(p=>[p[0]+s.x,p[1]+s.y]);
  [[1,1],[-1,1],[-1,-1],[1,-1]].forEach(([p,q],k)=>{const c=[s.x+p*(A-r),s.y+q*(B-r)];arc(c[0],c[1],r,k*Math.PI/2,(k+1)*Math.PI/2,20);const a=(k+1)*Math.PI/2;o.push([c[0]+r*Math.cos(a),c[1]+r*Math.sin(a)])});return o}
const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
/** 含孔多邊形 → 三角形(孔以橋接線併入外框後切耳) */
export function triangulate(outer,holes){const V=outer.slice();let ring=outer.map((_,i)=>i);
  const segs=()=>ring.map((v,i)=>[v,ring[(i+1)%ring.length]]),hit=(a,b,c,d)=>{const e=1e-9,x=cr(a,b,c),y=cr(a,b,d),z=cr(c,d,a),w=cr(c,d,b);return((x>e&&y<-e)||(x<-e&&y>e))&&((z>e&&w<-e)||(z<-e&&w>e))};
  const left=holes.map(h=>{const q=h.slice().reverse().map(p=>V.push(p)-1);return q});
  while(left.length){let best=null;const S=[...segs(),...left.flatMap(q=>q.map((v,i)=>[v,q[(i+1)%q.length]]))];
    left.forEach((q,k)=>q.forEach((v,i)=>ring.forEach((u,j)=>{const d=Math.hypot(V[u][0]-V[v][0],V[u][1]-V[v][1]);if((!best||d<best.d)&&!S.some(([a,b])=>a!==u&&b!==u&&a!==v&&b!==v&&hit(V[u],V[v],V[a],V[b])))best={d,k,i,j}})));
    if(!best)return null;const q=left.splice(best.k,1)[0];ring.splice(best.j+1,0,...q.slice(best.i),...q.slice(0,best.i+1),ring[best.j])}
  const T=[],L=ring.slice(),inT=(p,a,b,c)=>cr(a,b,p)>=-1e-9&&cr(b,c,p)>=-1e-9&&cr(c,a,p)>=-1e-9;
  while(L.length>3){let bi=-1,bq=-1;const n=L.length; // 每次切形狀最好的耳朵
    for(let i=0;i<n;i++){const u=L[(i+n-1)%n],v=L[i],w=L[(i+1)%n],a=V[u],b=V[v],c=V[w],A=cr(a,b,c);if(A<=1e-9)continue;const q=A/(Math.hypot(a[0]-b[0],a[1]-b[1])**2+Math.hypot(b[0]-c[0],b[1]-c[1])**2+Math.hypot(c[0]-a[0],c[1]-a[1])**2);if(q<=bq)continue;
      if(L.some(x=>x!==u&&x!==v&&x!==w&&!(V[x][0]===a[0]&&V[x][1]===a[1])&&inT(V[x],a,b,c)))continue;bq=q;bi=i}
    if(bi<0)return null;const n2=L.length;T.push(L[(bi+n2-1)%n2],L[bi],L[(bi+1)%n2]);L.splice(bi,1)}
  T.push(...L);return{V,T}}
/** 孔邊一點分到的受壓深度:沿內法線走到與另一邊等距處(45° 分配);圓孔為 r/2 */
const depth=(s,x,y)=>{if(s.d)return s.d/4;const A=s.a/2,B=s.b/2,X=A-Math.abs(x-s.x),Y=B-Math.abs(y-s.y);return Math.max(0,Y<X?Math.min(B,X):Math.min(A,Y))};
/**
 * seal:密封線外框;holes:視窗孔;td:門板厚(界定孔角局部範圍)。回傳 ks、kc、kd(σ = ks·p/t²,孔角局部 σ = kc·p/t²,δ = kd·(1−ν²)·p/(E·t³))。視窗面積上的壓力由孔邊承受,依 45° 分配。
 */
export function plateK(seal,holes,td=0,n=2200){
  const tri=triangulate(outline(seal),holes.map(outline));if(!tri)return null;const P=tri.V.flatMap(p=>[p[0],p[1],0]),T=tri.T,nT=T.length/3;let area=0;for(let t=0;t<nT;t++)area+=cr(...[0,1,2].map(j=>tri.V[T[3*t+j]]))/2;
  const W=seal.d||seal.a,H=seal.d||seal.b,h=Math.sqrt(area/(n*.433)),t=Math.min(W,H)/40,F=new Array(nT).fill(0);
  const face={id:0,planar:true,main:true,n:[0,0,1],c:[seal.x,seal.y,0],area,R:null,lo:[seal.x-W/2,seal.y-H/2,0],hi:[seal.x+W/2,seal.y+H/2,0]};
  // 孔角加密:每個圓角約 13 段
  const fine=holes.flatMap(s=>s.d?[{c:[s.x,s.y,0],r:s.d/2,s:Math.min(h,s.d*.04)}]:[[1,1],[1,-1],[-1,1],[-1,-1]].map(([p,q])=>({c:[s.x+p*(s.a/2-s.r*.3),s.y+q*(s.b/2-s.r*.3),0],r:0,s:Math.min(h,s.r*.12)})));
  const m=buildShell({P,T,F,faces:[face],openings:[],D:Math.hypot(W,H),mode:'surface'},{faces:[{t}],ports:[],ribs:[],extra:[],fine},h);
  // 邊界:含最外側節點的那一圈是密封線
  const cnt=new Map(),N=m.P.length/3;for(let e=0;e<m.R.length;e++)for(let j=0;j<3;j++){const a=m.T[3*e+j],b=m.T[3*e+(j+1)%3],k=Math.min(a,b)*N+Math.max(a,b);cnt.set(k,(cnt.get(k)||0)+1)}
  const B=[...cnt].filter(x=>x[1]===1).map(([k])=>[Math.floor(k/N),k%N]),par=Int32Array.from({length:N},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};for(const[a,b]of B)par[find(a)]=find(b);
  let far=-1,fx=-1e30;for(const[a]of B)if(m.P[3*a]>fx){fx=m.P[3*a];far=a}const root=find(far),rim=new Set(),load=new Float64Array(6*N),byH=holes.map(()=>[]);
  for(const[a,b]of B){if(find(a)===root){rim.add(a);rim.add(b);continue}const x=(m.P[3*a]+m.P[3*b])/2,y=(m.P[3*a+1]+m.P[3*b+1])/2,k=holes.map((s,i)=>[Math.hypot(x-s.x,y-s.y)-(s.d||Math.max(s.a,s.b))/2,i]).sort((p,q)=>p[0]-q[0])[0][1];byH[k].push([a,b,x,y])}
  const p=1;let total=0;holes.forEach((s,k)=>{const L=byH[k].map(([a,b,x,y])=>[a,b,Math.hypot(m.P[3*a]-m.P[3*b],m.P[3*a+1]-m.P[3*b+1])*depth(s,x,y)]),S=L.reduce((q,e)=>q+e[2],0),A=s.d?Math.PI*s.d*s.d/4:s.a*s.b-(4-Math.PI)*(s.r||0)**2;total+=p*A;for(const[a,b,w]of L)for(const v of[a,b])load[6*v+2]-=p*A*w/S/2});
  const R=[...rim],o=R.reduce((q,v)=>m.P[3*v]<m.P[3*q]?v:q),q=R.reduce((q,v)=>m.P[3*v]>m.P[3*q]?v:q),X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
  const r=solveShell(m,()=>({E,nu:NU}),p,{buckling:false,force:load,pins:pen=>{for(const v of R)pen(v,Z);pen(o,X);pen(o,Y);pen(q,Y)}});
  // 密封線上的節點不取(簡支邊彎矩為 0);矩形角落的扭矩來自「角落被壓住」的假設,實際門角會微微翹起,也不取
  const cz=seal.d?0:.2*Math.min(W,H),skip=v=>rim.has(v)||(cz&&W/2-Math.abs(m.P[3*v]-seal.x)<cz&&H/2-Math.abs(m.P[3*v+1]-seal.y)<cz);
  // 孔的圓角附近(圓角外半個門板厚以內)另計為局部應力
  const near=v=>holes.some(q=>!q.d&&Math.hypot(Math.abs(m.P[3*v]-q.x)-(q.a/2-q.r),Math.abs(m.P[3*v+1]-q.y)-(q.b/2-q.r))<q.r+td/2);
  // 應力回復:以節點周圍兩圈元素的形心彎矩作線性最小平方,再外插到節點(孔邊比直接取元素角點準)
  const M=plateMoments(m,E,NU,r.full),nt=Array.from({length:N},()=>[]);for(let i=0;i<m.T.length;i++)nt[m.T[i]].push((i/3)|0);
  let s=0,d=0,at=0,sc=0,ac=0;for(let v=0;v<N;v++){d=Math.max(d,Math.abs(r.U[3*v+2]));if(skip(v)||!nt[v].length)continue;const L=new Set(nt[v].flatMap(e=>[0,1,2].flatMap(j=>nt[m.T[3*e+j]]))),A=[0,0,0,0,0,0],b=[0,0,0,0,0,0,0,0,0],x0=m.P[3*v],y0=m.P[3*v+1];
    for(const e of L){const q=[0,1,2].map(j=>3*m.T[3*e+j]),x=(m.P[q[0]]+m.P[q[1]]+m.P[q[2]])/3-x0,y=(m.P[q[0]+1]+m.P[q[1]+1]+m.P[q[2]+1])/3-y0;A[0]++;A[1]+=x;A[2]+=y;A[3]+=x*x;A[4]+=x*y;A[5]+=y*y;for(let k=0;k<3;k++){const c=M[3*e+k];b[3*k]+=c;b[3*k+1]+=c*x;b[3*k+2]+=c*y}}
    const c0=A[3]*A[5]-A[4]**2,c1=A[2]*A[4]-A[1]*A[5],c2=A[1]*A[4]-A[2]*A[3],D=A[0]*c0+A[1]*c1+A[2]*c2,[a,c,q]=[0,1,2].map(k=>(c0*b[3*k]+c1*b[3*k+1]+c2*b[3*k+2])/D),w=6/(t*t)*Math.sqrt(Math.max(0,a*a+c*c-a*c+3*q*q));
    if(w>sc&&near(v)){sc=w;ac=v}if(w>s&&!near(v)){s=w;at=v}}
  // 支承反力 = 懲罰勁度 × 位移,供平衡檢查
  let re=0;for(const v of R)re+=-r.full[6*v+2]*2.1e10;
  return{ks:s*t*t/p,kc:sc*t*t/p,ac:[m.P[3*ac],m.P[3*ac+1]],kd:d*E*t**3/(p*(1-NU*NU)),at:[m.P[3*at],m.P[3*at+1]],n:m.R.length,react:re,load:total+p*area}}
/** 依判讀出的開口與窗孔(o.win.holes,開口平面座標)算係數,寫入 o.win.k;算不出來時不寫 */
export function doorFactors(openings,log=()=>{}){for(const o of openings){const w=o.win;if(!w?.holes)continue;const seal=o.round?{x:0,y:0,d:o.d}:{x:0,y:0,a:o.a,b:o.b,r:Math.sqrt(Math.max(0,o.a*o.b-o.area)/(4-Math.PI))};
    if(!o.round&&seal.r>o.b*.49)seal.r=o.b*.49;
    const gap=s=>{const q=outline(s);return Math.min(...q.map(([x,y])=>o.round?o.d/2-Math.hypot(x,y):Math.min(o.a/2-Math.abs(x),o.b/2-Math.abs(y))))};w.gap=Math.min(...w.holes.map(gap));if(w.gap<Math.max(3,(o.round?o.d:o.b)*.01))continue;
    // 銳角孔以「半個門板厚」的圓角計算:薄板理論在銳角處應力無限大,沒有物理意義
    const H=w.holes.map(s=>s.d?s:{...s,r:Math.min(Math.max(s.r,(o.cover||10)/2),Math.min(s.a,s.b)*.49)});
    try{const k=plateK(seal,H,o.cover||10);if(k&&isFinite(k.ks)&&Math.abs(k.react/k.load-1)<.02)w.k={s:k.ks,c:k.kc,d:k.kd}}catch(e){log(e)}}}
