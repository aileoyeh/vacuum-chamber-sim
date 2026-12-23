// 三角形平板殼有限元素：膜 = ANDES/OPT(含鑽轉自由度)、彎曲 = DKT;多波前 Cholesky;線性挫曲(Lanczos)
import{sub,dot,cross,norm,len,get,add,mul}from'./geometry.js';
const mm=(A,B,n,k,m)=>{const C=new Float64Array(n*m);for(let i=0;i<n;i++)for(let l=0;l<k;l++){const a=A[i*k+l];if(a)for(let j=0;j<m;j++)C[i*m+j]+=a*B[l*m+j]}return C};
const tr=(A,n,m)=>{const B=new Float64Array(n*m);for(let i=0;i<n;i++)for(let j=0;j<m;j++)B[j*n+i]=A[i*m+j];return B};
const MI=[0,1,5,6,7,11,12,13,17],BI=[2,3,4,8,9,10,14,15,16];

function frame(P,a,b,c){const p=get(P,a),e1=norm(sub(get(P,b),p)),d=sub(get(P,c),p),n=norm(cross(e1,d)),e2=cross(n,e1);return{e1,e2,n,x:[0,len(sub(get(P,b),p)),dot(d,e1)],y:[0,0,dot(d,e2)]}}
/** 膜元素：回傳 K(9x9) 與應變回復矩陣 Bc[3](3x9) */
function membrane(x,y,t,E,nu){
  const x12=x[0]-x[1],x23=x[1]-x[2],x31=x[2]-x[0],y12=y[0]-y[1],y23=y[1]-y[2],y31=y[2]-y[0],x21=-x12,x32=-x23,x13=-x31,y21=-y12,y32=-y23,y13=-y31;
  const A=(y21*x13-x21*y13)/2,c=E/(1-nu*nu),D=[c,c*nu,0,c*nu,c,0,0,0,c*(1-nu)/2],V=A*t,ab=1.5,b0=Math.max(.5*(1-4*nu*nu),.01),a6=ab/6,a3=ab/3,h=t/2;
  const L=Float64Array.from([y23,0,x32, 0,x32,y23, a6*y23*(y13-y21),a6*x32*(x31-x12),a3*(x31*y13-x12*y21), y31,0,x13, 0,x13,y31, a6*y31*(y21-y32),a6*x13*(x12-x23),a3*(x12*y21-x23*y32), y12,0,x21, 0,x21,y12, a6*y12*(y32-y13),a6*x21*(x23-x31),a3*(x23*y32-x31*y13)].map(v=>v*h));
  const Bb=tr(L,9,3).map(v=>v/V);let K=mm(tr(Bb,3,9),mm(D,Bb,3,3,9),9,3,9).map(v=>v*V);
  const l21=x21*x21+y21*y21,l32=x32*x32+y32*y32,l13=x13*x13+y13*y13,A4=1/(4*A*A);
  const Te=[y23*y13*l21,y31*y21*l32,y12*y32*l13, x23*x13*l21,x31*x21*l32,x12*x32*l13, (y23*x31+x32*y13)*l21,(y31*x12+x13*y21)*l32,(y12*x23+x21*y32)*l13].map(v=>v*A4);
  const Tt=[x32,y32,4*A,x13,y13,0,x21,y21,0, x32,y32,0,x13,y13,4*A,x21,y21,0, x32,y32,0,x13,y13,0,x21,y21,4*A].map(v=>v/(4*A));
  const b=[0,1,2,1,0,1,-1,-1,-1,-2],q=2*A/3,s=[l21,l21,l21,l32,l32,l32,l13,l13,l13],Q=I=>I.map((k,i)=>q*b[k]/s[i]);
  const Q1=Q([1,2,3,4,5,6,7,8,9]),Q2=Q([9,7,8,3,1,2,6,4,5]),Q3=Q([5,6,4,8,9,7,2,3,1]);
  const En=mm(tr(Te,3,3),mm(D,Te,3,3,3),3,3,3),Kt=new Float64Array(9);for(const[X,Y]of[[Q1,Q2],[Q2,Q3],[Q3,Q1]]){const q=X.map((v,i)=>(v+Y[i])/2),k=mm(tr(q,3,3),mm(En,q,3,3,3),3,3,3);for(let i=0;i<9;i++)Kt[i]+=k[i]*V}
  const Kh=mm(tr(Tt,3,9),mm(Kt,Tt,3,3,9),9,3,9);for(let i=0;i<81;i++)K[i]+=.75*b0*Kh[i];
  const f=1.5*Math.sqrt(b0),Bc=[Q1,Q2,Q3].map(q=>{const X=mm(mm(Te,q,3,3,3),Tt,3,3,9);return Bb.map((v,i)=>v+f*X[i])});
  return{K,Bb,Bc,D,A};
}
function dktB(x,y,A,xi,et){
  const x23=x[1]-x[2],x31=x[2]-x[0],x12=x[0]-x[1],y23=y[1]-y[2],y31=y[2]-y[0],y12=y[0]-y[1],l4=x23*x23+y23*y23,l5=x31*x31+y31*y31,l6=x12*x12+y12*y12;
  const P4=-6*x23/l4,P5=-6*x31/l5,P6=-6*x12/l6,t4=-6*y23/l4,t5=-6*y31/l5,t6=-6*y12/l6,q4=3*x23*y23/l4,q5=3*x31*y31/l5,q6=3*x12*y12/l6,r4=3*y23*y23/l4,r5=3*y31*y31/l5,r6=3*y12*y12/l6,X=1-2*xi,Y=1-2*et;
  const Hxx=[P6*X+(P5-P6)*et,q6*X-(q5+q6)*et,-4+6*(xi+et)+r6*X-et*(r5+r6),-P6*X+et*(P4+P6),q6*X-et*(q6-q4),-2+6*xi+r6*X+et*(r4-r6),-et*(P5+P4),et*(q4-q5),-et*(r5-r4)],
  Hyx=[t6*X+(t5-t6)*et,1+r6*X-et*(r5+r6),-q6*X+et*(q5+q6),-t6*X+et*(t4+t6),-1+r6*X+et*(r4-r6),-q6*X-et*(q4-q6),-et*(t4+t5),et*(r4-r5),-et*(q4-q5)],
  Hxe=[-P5*Y-xi*(P6-P5),q5*Y-xi*(q5+q6),-4+6*(xi+et)+r5*Y-xi*(r5+r6),xi*(P4+P6),xi*(q4-q6),-xi*(r6-r4),P5*Y-xi*(P4+P5),q5*Y+xi*(q4-q5),-2+6*et+r5*Y+xi*(r4-r5)],
  Hye=[-t5*Y-xi*(t6-t5),1+r5*Y-xi*(r5+r6),-q5*Y+xi*(q5+q6),xi*(t4+t6),xi*(r4-r6),-xi*(q4-q6),t5*Y-xi*(t4+t5),-1+r5*Y+xi*(r4-r5),-q5*Y-xi*(q4-q5)];
  const B=new Float64Array(27),s=1/(2*A);for(let j=0;j<9;j++){B[j]=s*(y31*Hxx[j]+y12*Hxe[j]);B[9+j]=-s*(x31*Hyx[j]+x12*Hye[j]);B[18+j]=s*(-x31*Hxx[j]-x12*Hxe[j]+y31*Hyx[j]+y12*Hye[j])}return B}
function dktH(x,y,xi,et){
  const S=[[1,2],[2,0],[0,1]].map(([i,j])=>{const X=x[i]-x[j],Y=y[i]-y[j],l=X*X+Y*Y;return{a:-X/l,b:.75*X*Y/l,c:(.25*X*X-.5*Y*Y)/l,d:-Y/l,e:(.25*Y*Y-.5*X*X)/l}});
  const z=1-xi-et,N=[z*(2*z-1),xi*(2*xi-1),et*(2*et-1)],M=[4*xi*et,4*et*z,4*xi*z],Hx=[],Hy=[];
  for(const[i,k,m]of[[0,2,1],[1,0,2],[2,1,0]]){const s=S[k],r=S[m],a=M[k],b=M[m];const h2=r.b*b+s.b*a;Hx.push(1.5*(s.a*a-r.a*b),h2,N[i]-r.c*b-s.c*a);Hy.push(1.5*(s.d*a-r.d*b),-N[i]+r.e*b+s.e*a,-h2)}return[Hx,Hy]}
const GP=[[.5,0],[.5,.5],[0,.5]],CP=[[0,0],[1,0],[0,1]];
function toGlobal(kl,f){ // 18x18 局部→全域
  const R=[...f.e1,...f.e2,...f.n],K=new Float64Array(324);
  for(let I=0;I<6;I++)for(let J=0;J<6;J++){const b=new Float64Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++){let s=0;for(let k=0;k<3;k++)s+=kl[(I*3+i)*18+J*3+k]*R[k*3+j];b[i*3+j]=s}
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){let s=0;for(let k=0;k<3;k++)s+=R[k*3+i]*b[k*3+j];K[(I*3+i)*18+J*3+j]=s}}return K}
function elemK(P,T,e,t,E,nu){const f=frame(P,T[3*e],T[3*e+1],T[3*e+2]),m=membrane(f.x,f.y,t,E,nu),kl=new Float64Array(324);
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[MI[i]*18+MI[j]]=m.K[i*9+j];
  const k=t*t*t/12;for(const[a,b]of GP){const B=dktB(f.x,f.y,m.A,a,b),X=mm(tr(B,3,9),mm(m.D,B,3,3,9),9,3,9);for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[BI[i]*18+BI[j]]+=X[i*9+j]*k*m.A/3}
  return toGlobal(kl,f)}
function localU(u,T,e,f){const o=new Float64Array(18);for(let n=0;n<3;n++)for(let g=0;g<2;g++){const b=T[3*e+n]*6+g*3,v=[u[b],u[b+1],u[b+2]];o[n*6+g*3]=dot(v,f.e1);o[n*6+g*3+1]=dot(v,f.e2);o[n*6+g*3+2]=dot(v,f.n)}return o}

/** 多波前 Cholesky,幾何巢狀剖分排序；每節點 6 自由度 */
export class Solver{
  constructor(P,T){const n=P.length/3,ne=T.length/3,adj=Array.from({length:n},()=>new Set());for(let e=0;e<ne;e++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)adj[T[3*e+i]].add(T[3*e+j]);
    this.n=n;this.T=T;const order=new Int32Array(n).fill(-1),fronts=[];let c=0;const tag=new Int32Array(n);let tg=0;
    const rec=S=>{if(!S.length)return-1;if(S.length<=9){return mk(S,[])}
      let lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(const v of S)for(let k=0;k<3;k++){const x=P[3*v+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}let best=null;
      for(let ax=0;ax<3;ax++){if(hi[ax]-lo[ax]<1e-6)continue;const s=S.slice().sort((a,b)=>P[3*a+ax]-P[3*b+ax]||a-b),h=s.length>>1;tg++;for(let i=h;i<s.length;i++)tag[s[i]]=tg;const L=[],X=[];for(let i=0;i<h;i++){let q=false;for(const w of adj[s[i]])if(tag[w]===tg){q=true;break}(q?X:L).push(s[i])}if(!best||X.length<best.X.length)best={L,X,R:s.slice(h)}}
      if(!best)return mk(S,[]);const a=rec(best.L),b=rec(best.R);if(!best.X.length&&a>=0&&b>=0){return mk([],[a,b])}return mk(best.X,[a,b].filter(i=>i>=0))};
    const mk=(piv,ch)=>{for(const v of piv)order[v]=c++;fronts.push({piv,ch});return fronts.length-1};
    rec(Array.from({length:n},(_,i)=>i));this.order=order;this.fronts=fronts;this.max=0;
    const own=new Int32Array(n);fronts.forEach((f,i)=>f.piv.forEach(v=>own[v]=i));
    for(let i=0;i<fronts.length;i++){const f=fronts[i],s=new Set(),top=f.piv.length?order[f.piv.at(-1)]:-1;const lim=f.piv.length?top:Math.max(...f.ch.map(j=>fronts[j].last));f.last=lim;const pv=new Set(f.piv);
      for(const v of f.piv)for(const w of adj[v])if(order[w]>lim)s.add(w);for(const j of f.ch)for(const w of fronts[j].bd)if(!pv.has(w))s.add(w);f.bd=[...s].sort((a,b)=>order[a]-order[b]);f.el=[];this.max=Math.max(this.max,f.piv.length+f.bd.length)}
    for(let e=0;e<ne;e++){let m=0;for(let i=1;i<3;i++)if(order[T[3*e+i]]<order[T[3*e+m]])m=i;fronts[own[T[3*e+m]]].el.push(e)}
    this.own=own;
  }
  /** Ke(e)->324;extra: Map(node → 6x6 對角塊) */
  factor(Ke,extra,progress){const{T,fronts}=this,pos=new Int32Array(this.n);let done=0,flop=0;const tot=fronts.reduce((s,f)=>s+this.cost(f),0);
    for(const f of fronts){const nodes=f.piv.concat(f.bd),m=nodes.length*6,np=f.piv.length*6,A=new Float64Array(m*m);nodes.forEach((v,i)=>pos[v]=i);
      for(const e of f.el){const K=Ke(e);for(let i=0;i<3;i++)for(let j=0;j<3;j++){const a=pos[T[3*e+i]]*6,b=pos[T[3*e+j]]*6;if(b>a)continue;for(let p=0;p<6;p++)for(let q=0;q<6;q++)A[(a+p)*m+b+q]+=K[(i*6+p)*18+j*6+q]}}
      for(const v of f.piv){const x=extra.get(v);if(x){const a=pos[v]*6;for(let p=0;p<6;p++)for(let q=0;q<6;q++)A[(a+p)*m+a+q]+=x[p*6+q]}}
      for(const j of f.ch){const c=fronts[j],w=c.bd.length*6,U=c.U,ix=new Int32Array(w);c.bd.forEach((v,i)=>{for(let k=0;k<6;k++)ix[i*6+k]=pos[v]*6+k});for(let a=0;a<w;a++){const r=ix[a]*m,o=a*w;for(let b=0;b<=a;b++)A[r+ix[b]]+=U[o+b]}c.U=null}
      if(np&&!partialChol(A,m,np))return false;
      const L=new Float64Array(m*np);for(let i=0;i<m;i++)L.set(A.subarray(i*m,i*m+Math.min(np,i+1)),i*np);f.L=L;
      const w=m-np,U=new Float64Array(w*w);for(let i=0;i<w;i++)U.set(A.subarray((np+i)*m+np,(np+i)*m+np+i+1),i*w);f.U=U;
      flop+=this.cost(f);if(progress&&++done%16===0)progress(flop/tot)}
    fronts.at(-1).U=null;return true}
  cost(f){const a=f.piv.length,b=f.bd.length;return a*(a+b)*(a+b)+1}
  solve(b){const x=Float64Array.from(b),{fronts}=this;
    for(const f of fronts){const np=f.piv.length*6;if(!np)continue;const nd=f.piv.concat(f.bd),m=nd.length*6,L=f.L,y=new Float64Array(np);
      for(let i=0;i<np;i++){let s=x[f.piv[(i/6)|0]*6+i%6];const r=i*np;for(let k=0;k<i;k++)s-=L[r+k]*y[k];y[i]=s/L[r+i]}
      for(let i=0;i<np;i++)x[f.piv[(i/6)|0]*6+i%6]=y[i];
      for(let i=np;i<m;i++){let s=0;const r=i*np;for(let k=0;k<np;k++)s+=L[r+k]*y[k];x[nd[(i/6)|0]*6+i%6]-=s}}
    for(let q=fronts.length-1;q>=0;q--){const f=fronts[q],np=f.piv.length*6;if(!np)continue;const nd=f.piv.concat(f.bd),m=nd.length*6,L=f.L,y=new Float64Array(np);for(let i=0;i<np;i++)y[i]=x[f.piv[(i/6)|0]*6+i%6];
      for(let i=np;i<m;i++){const v=x[nd[(i/6)|0]*6+i%6],r=i*np;if(v)for(let k=0;k<np;k++)y[k]-=L[r+k]*v}
      for(let i=np-1;i>=0;i--){const r=i*np,v=y[i]/=L[r+i];for(let k=0;k<i;k++)y[k]-=L[r+k]*v}
      for(let i=0;i<np;i++)x[f.piv[(i/6)|0]*6+i%6]=y[i]}
    return x}
}
function partialChol(A,m,np){const NB=48,W=new Float64Array(m*NB);
  for(let k0=0;k0<np;k0+=NB){const k1=Math.min(np,k0+NB),nb=k1-k0;
    for(let j=k0;j<k1;j++){const rj=j*m;let d=A[rj+j];for(let k=k0;k<j;k++)d-=A[rj+k]*A[rj+k];if(!(d>0))return false;d=Math.sqrt(d);A[rj+j]=d;const iv=1/d;
      for(let i=j+1;i<m;i++){const r=i*m;let s=A[r+j];for(let k=k0;k<j;k++)s-=A[r+k]*A[rj+k];A[r+j]=s*iv}}
    for(let i=k1;i<m;i++)for(let k=0;k<nb;k++)W[i*nb+k]=A[i*m+k0+k];
    let i=k1;for(;i+1<m;i+=2){const a=i*nb,b=a+nb,ra=i*m,rb=ra+m;let j=k1;
      for(;j+1<=i;j+=2){const c=j*nb,d=c+nb;let s0=0,s1=0,s2=0,s3=0;for(let k=0;k<nb;k++){const x=W[a+k],y=W[b+k],u=W[c+k],v=W[d+k];s0+=x*u;s1+=x*v;s2+=y*u;s3+=y*v}A[ra+j]-=s0;A[ra+j+1]-=s1;A[rb+j]-=s2;A[rb+j+1]-=s3}
      for(;j<=i+1;j++){const c=j*nb;let s0=0,s2=0;for(let k=0;k<nb;k++){s0+=W[a+k]*W[c+k];s2+=W[b+k]*W[c+k]}if(j<=i)A[ra+j]-=s0;A[rb+j]-=s2}}
    for(;i<m;i++){const a=i*nb,ra=i*m;for(let j=k1;j<=i;j++){const c=j*nb;let s=0;for(let k=0;k<nb;k++)s+=W[a+k]*W[c+k];A[ra+j]-=s}}}
  return true}

/**
 * model: {P,T,R,regions,nSkin,welds}, mat(region)->{E,nu}, p[MPa] 外壓-內壓, fix:null|Set(節點)
 */
export function solveShell(model,mat,p,{fix=null,buckling=true,loadStiff=true,progress=()=>{},pins=null,force=null}={}){
  const{P,T,R,regions}=model,n=P.length/3,ne=R.length,S=model.solver??=new Solver(P,T);
  const isSkin=e=>regions[R[e]].type!=='rib',par=e=>{const r=regions[R[e]],m=mat(r);return[r.t,m.E,m.nu]};
  const Ke=e=>{const[t,E,nu]=par(e);return elemK(P,T,e,t,E,nu)};
  const f=new Float64Array(6*n);for(let e=0;e<ne;e++)if(isSkin(e)){const a=get(P,T[3*e]),c=cross(sub(get(P,T[3*e+1]),a),sub(get(P,T[3*e+2]),a));for(let j=0;j<3;j++)for(let k=0;k<3;k++)f[T[3*e+j]*6+k]-=p*c[k]/6}
  if(force)for(let i=0;i<f.length;i++)f[i]+=force[i];
  const extra=new Map(),big=210000*1e5,pen=(v,d,o=0)=>{let x=extra.get(v);if(!x)extra.set(v,x=new Float64Array(36));for(let i=0;i<3;i++)for(let j=0;j<3;j++)x[(i+o)*6+j+o]+=big*d[i]*d[j]};
  const X=[[1,0,0],[0,1,0],[0,0,1]];if(pins)pins(pen);else if(fix?.size){for(const v of fix)for(const d of X){pen(v,d);pen(v,d,3)}}
  else{let c=[0,0,0];const N=model.nSkin;for(let v=0;v<N;v++)c=add(c,mul(get(P,v),1/N));const far=g=>{let b=0,bv=-1;for(let v=0;v<N;v++){const s=g(get(P,v));if(s>bv){bv=s;b=v}}return b};
    const a=far(q=>len(sub(q,c))),pa=get(P,a),b=far(q=>len(sub(q,pa))),e=norm(sub(get(P,b),pa)),k=far(q=>len(cross(sub(q,pa),e))),nn=norm(cross(e,sub(get(P,k),pa))),w=cross(nn,e);for(const d of X)pen(a,d);pen(b,nn);pen(b,w);pen(k,nn)}
  progress('組裝與分解勁度矩陣',.02);
  if(!S.factor(Ke,extra,x=>progress('組裝與分解勁度矩陣',x)))throw Error('勁度矩陣奇異：模型可能有未連接的部分');
  let u=S.solve(f);
  // 各元素應力回復
  progress('計算應力',.5);
  const top=new Float64Array(9*ne),bot=new Float64Array(9*ne),Nm=new Float64Array(3*ne);
  for(let e=0;e<ne;e++){const[t,E,nu]=par(e),fr=frame(P,T[3*e],T[3*e+1],T[3*e+2]),m=membrane(fr.x,fr.y,t,E,nu),ul=localU(u,T,e,fr),um=MI.map(i=>ul[i]),ub=BI.map(i=>ul[i]);
    const s0=mm(m.D,mm(m.Bb,um,3,9,1),3,3,1);Nm.set(s0,3*e);
    for(let c=0;c<3;c++){const sm=mm(m.D,mm(m.Bc[c],um,3,9,1),3,3,1),sb=mm(m.D,mm(dktB(fr.x,fr.y,m.A,...CP[c]),ub,3,9,1),3,3,1);for(let k=0;k<3;k++){top[9*e+3*c+k]=sm[k]+sb[k]*t/2;bot[9*e+3*c+k]=sm[k]-sb[k]*t/2}}}
  const vm=(s,o)=>Math.sqrt(Math.max(0,s[o]**2+s[o+1]**2-s[o]*s[o+1]+3*s[o+2]**2));
  // 依(節點，區域)平均，不跨越特徵線
  const avg=g=>{const S=new Map(),o=new Float32Array(3*ne);for(let e=0;e<ne;e++)for(let c=0;c<3;c++){const k=T[3*e+c]*4096+R[e];let x=S.get(k);if(!x)S.set(k,x=[0,0]);x[0]+=g(e,c);x[1]++}for(let e=0;e<ne;e++)for(let c=0;c<3;c++){const x=S.get(T[3*e+c]*4096+R[e]);o[3*e+c]=x[0]/x[1]}return o};
  const sOut=avg((e,c)=>vm(top,9*e+3*c)),sIn=avg((e,c)=>vm(bot,9*e+3*c)),sMem=avg(e=>vm(Nm,3*e));
  // 焊道線力：側板元素節點力 / 分配長度
  progress('焊道受力',.6);
  const welds=model.welds.map(w=>{const nd=new Map();for(const[a,b]of w.edges){const d=sub(get(P,b),get(P,a)),l=len(d);for(const v of[a,b]){let x=nd.get(v);if(!x)nd.set(v,x={L:0,F:[0,0,0],M:[0,0,0],s:[0,0,0],n:[0,0,0],g:[0,0,0]});x.L+=l/2;x.s=add(x.s,dot(x.s,d)<0?mul(d,-1):d)}}
    let len0=0;for(const[a,b]of w.edges)len0+=len(sub(get(P,b),get(P,a)));
    const list=[];if(w.elems)for(let e=w.elems[0];e<w.elems[1];e++)list.push(e);else for(let e=0;e<ne;e++)if(R[e]===w.face)list.push(e);
    for(const e of list){const vs=[0,1,2].map(j=>T[3*e+j]);if(!vs.some(v=>nd.has(v)))continue;const K=Ke(e),a=get(P,vs[0]),nn=cross(sub(get(P,vs[1]),a),sub(get(P,vs[2]),a));
      for(let j=0;j<3;j++){const x=nd.get(vs[j]);if(!x)continue;x.n=add(x.n,mul(nn,dot(x.n,nn)<0?-1:1));for(let i=0;i<6;i++){let s=0;for(let q=0;q<3;q++)for(let k=0;k<6;k++)s+=K[(j*6+i)*18+q*6+k]*u[vs[q]*6+k];if(i<3){if(isSkin(e))s+=p*nn[i]/6;x.F[i]+=s}else x.M[i-3]+=s}}}
    const val=new Map();for(const[v,x]of nd){const s=norm(x.s),nn=norm(sub(x.n,mul(s,dot(x.n,s)))),d=cross(s,nn);val.set(v,[dot(x.F,d),dot(x.F,nn),dot(x.F,s),dot(x.M,s)].map(q=>q/x.L))}
    const nb=new Map();for(const[a,b]of w.edges){(nb.get(a)||nb.set(a,[]).get(a)).push(b);(nb.get(b)||nb.set(b,[]).get(b)).push(a)}
    const nodes=[...val.keys()],Q=new Float32Array(nodes.length*4);nodes.forEach((v,i)=>{const N=nb.get(v);for(let k=0;k<4;k++){let s=val.get(v)[k]*2,c=2;for(const w2 of N){s+=Math.sign(val.get(w2)[k])===Math.sign(val.get(v)[k])||k<3?val.get(w2)[k]:0;c++}Q[4*i+k]=s/c}});
    return{key:w.key,kind:w.kind,rib:w.rib,faces:w.faces,face:w.face,region:w.elems?R[w.elems[0]]:w.face,length:len0,edges:w.edges,nodes,Q}});
  // 挫曲
  let modes=null;
  if(buckling){progress('挫曲特徵值分析',.65);const KG=new Float64Array(ne*324);let c0=[0,0,0];for(let v=0;v<n;v++)c0=add(c0,mul(get(P,v),1/n));
    for(let e=0;e<ne;e++){const[t]=par(e),fr=frame(P,T[3*e],T[3*e+1],T[3*e+2]),A=fr.x[1]*fr.y[2]/2,sx=Nm[3*e]*t,sy=Nm[3*e+1]*t,sxy=Nm[3*e+2]*t,kl=new Float64Array(324);
      for(const[a,b]of GP){const[Hx,Hy]=dktH(fr.x,fr.y,a,b);for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[BI[i]*18+BI[j]]+=(sx*Hx[i]*Hx[j]+sy*Hy[i]*Hy[j]+sxy*(Hx[i]*Hy[j]+Hy[i]*Hx[j]))*A/3}
      const K=toGlobal(kl,fr);
      if(loadStiff&&isSkin(e)){const x=[0,1,2].map(j=>sub(get(P,T[3*e+j]),c0));for(const[i,j,k]of[[0,1,2],[1,2,0],[2,0,1]]){const q=x[k],W=[0,-q[2],q[1],q[2],0,-q[0],-q[1],q[0],0];for(let a=0;a<3;a++)for(let b=0;b<3;b++){const v=-p*W[a*3+b]/6;K[(i*6+a)*18+j*6+b]+=v;K[(j*6+b)*18+i*6+a]+=v}}}
      KG.set(K,e*324)}
    const mulG=x=>{const y=new Float64Array(6*n),xe=new Float64Array(18);for(let e=0;e<ne;e++){const o=e*324;for(let j=0;j<3;j++)for(let k=0;k<6;k++)xe[j*6+k]=x[T[3*e+j]*6+k];for(let j=0;j<3;j++)for(let k=0;k<6;k++){let s=0;const r=o+(j*6+k)*18;for(let q=0;q<18;q++)s+=KG[r+q]*xe[q];y[T[3*e+j]*6+k]-=s}}return y};
    const ds=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
    const q=[],Kq=[],al=[],be=[];let r=new Float64Array(6*n),seed=7;for(let i=0;i<r.length;i++){seed=(seed*16807)%2147483647;r[i]=i%6<3?seed/2147483647-.5:0}
    let v=S.solve(r),kv=r;let nr=Math.sqrt(ds(v,kv));const M=48;let last=0;
    for(let j=0;j<M;j++){q.push(v.map(x=>x/nr));Kq.push(kv.map(x=>x/nr));kv=mulG(q[j]);v=S.solve(kv);al.push(ds(v,Kq[j]));for(let z=0;z<2;z++)for(let i=0;i<=j;i++){const c=ds(v,Kq[i]);for(let k=0;k<v.length;k++){v[k]-=c*q[i][k];kv[k]-=c*Kq[i][k]}}
      nr=Math.sqrt(Math.max(0,ds(v,kv)));be.push(nr);progress('挫曲特徵值分析',.65+.33*j/M);
      if(j>14&&j%5===4){const e=triEig(al,be),m0=e.w[0];if(m0>0&&Math.abs(m0-last)<1e-5*m0)break;last=m0}if(nr<1e-14)break}
    const e=triEig(al,be),pos=e.w.filter(x=>x>1e-9);modes=pos.slice(0,3).map(x=>1/x);
    if(pos.length){const ph=new Float64Array(6*n);for(let j=0;j<al.length;j++){const c=e.V[j*al.length];for(let i=0;i<ph.length;i++)ph[i]+=c*q[j][i]}let mx=0;for(let v=0;v<n;v++)mx=Math.max(mx,Math.hypot(ph[6*v],ph[6*v+1],ph[6*v+2]));modes.shape=Float32Array.from({length:3*n},(_,i)=>ph[6*((i/3)|0)+i%3]/mx)}}
  // 自由支撐：扣除剛體運動
  if(!fix?.size&&!pins)u=removeRigid(P,u,model.nSkin);
  const U=new Float32Array(3*n);for(let v=0;v<n;v++)for(let k=0;k<3;k++)U[3*v+k]=u[6*v+k];
  return{U,sOut,sIn,sMem,welds,lambda:modes?Array.from(modes):null,mode:modes?.shape||null,full:u};
}
function triEig(al,be){const n=al.length,A=new Float64Array(n*n),V=new Float64Array(n*n);for(let i=0;i<n;i++){A[i*n+i]=al[i];V[i*n+i]=1;if(i+1<n)A[i*n+i+1]=A[(i+1)*n+i]=be[i]}
  for(let sw=0;sw<40;sw++){let off=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++)off+=A[i*n+j]**2;if(off<1e-24*(al[0]**2+1e-30))break;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){const a=A[p*n+q];if(Math.abs(a)<1e-300)continue;const th=(A[q*n+q]-A[p*n+p])/(2*a),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<n;k++){const x=A[k*n+p],y=A[k*n+q];A[k*n+p]=c*x-s*y;A[k*n+q]=s*x+c*y}for(let k=0;k<n;k++){const x=A[p*n+k],y=A[q*n+k];A[p*n+k]=c*x-s*y;A[q*n+k]=s*x+c*y}for(let k=0;k<n;k++){const x=V[k*n+p],y=V[k*n+q];V[k*n+p]=c*x-s*y;V[k*n+q]=s*x+c*y}}}
  const id=Array.from({length:n},(_,i)=>i).sort((a,b)=>A[b*n+b]-A[a*n+a]),W=new Float64Array(n*n);id.forEach((c,j)=>{for(let k=0;k<n;k++)W[k*n+j]=V[k*n+c]});return{w:id.map(i=>A[i*n+i]),V:W}}
function removeRigid(P,u,N){let c=[0,0,0],m=[0,0,0];for(let v=0;v<N;v++)for(let k=0;k<3;k++){c[k]+=P[3*v+k]/N;m[k]+=u[6*v+k]/N}
  const I=[0,0,0,0,0,0,0,0,0],h=[0,0,0];for(let v=0;v<N;v++){const r=[0,1,2].map(k=>P[3*v+k]-c[k]),d=[0,1,2].map(k=>u[6*v+k]-m[k]),x=cross(r,d),q=dot(r,r);for(let i=0;i<3;i++){h[i]+=x[i];for(let j=0;j<3;j++)I[i*3+j]+=(i===j?q:0)-r[i]*r[j]}}
  const c0=cross(I.slice(3,6),I.slice(6,9)),D=dot(I.slice(0,3),c0),c1=cross(I.slice(6,9),I.slice(0,3)),c2=cross(I.slice(0,3),I.slice(3,6)),w=[0,1,2].map(k=>(c0[k]*h[0]+c1[k]*h[1]+c2[k]*h[2])/D);
  const o=Float64Array.from(u);for(let v=0;v<u.length/6;v++){const r=[0,1,2].map(k=>P[3*v+k]-c[k]),x=cross(w,r);for(let k=0;k<3;k++){o[6*v+k]-=m[k]+x[k];o[6*v+3+k]-=w[k]}}return o}
