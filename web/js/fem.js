// 三角形平板殼有限元素：膜 = ANDES/OPT(含鑽轉自由度)、彎曲 = DKT;多波前 Cholesky;線性挫曲(Lanczos)
import{sub,dot,cross,norm,len,get,add,mul,ekey}from'./geometry.js';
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
const TB=new Float64Array(9);
function toGlobal(kl,f,K=new Float64Array(324)){ // 18x18 局部→全域:每個 3x3 塊 RᵀkR,對稱故只算下半
  const[a,b,c]=f.e1,[d,e,g]=f.e2,[h,p,q]=f.n;
  for(let I=0;I<6;I++)for(let J=0;J<=I;J++){const o=I*54+J*3;
    for(let i=0;i<3;i++){const r=o+i*18,x=kl[r],y=kl[r+1],z=kl[r+2];TB[3*i]=x*a+y*d+z*h;TB[3*i+1]=x*b+y*e+z*p;TB[3*i+2]=x*c+y*g+z*q}
    for(let j=0;j<3;j++){const x=TB[j],y=TB[3+j],z=TB[6+j];K[o+j]=a*x+d*y+h*z;K[o+18+j]=b*x+e*y+p*z;K[o+36+j]=c*x+g*y+q*z}
    if(J<I){const t=J*54+I*3;for(let i=0;i<3;i++)for(let j=0;j<3;j++)K[t+j*18+i]=K[o+i*18+j]}}return K}
function elemK(f,m,t){const kl=new Float64Array(324);
  for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[MI[i]*18+MI[j]]=m.K[i*9+j];
  const k=t*t*t/12;for(const[a,b]of GP){const B=dktB(f.x,f.y,m.A,a,b),X=mm(tr(B,3,9),mm(m.D,B,3,3,9),9,3,9);for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[BI[i]*18+BI[j]]+=X[i*9+j]*k*m.A/3}
  return toGlobal(kl,f)}
function localU(u,T,e,f){const o=new Float64Array(18);for(let n=0;n<3;n++)for(let g=0;g<2;g++){const b=T[3*e+n]*6+g*3,v=[u[b],u[b+1],u[b+2]];o[n*6+g*3]=dot(v,f.e1);o[n*6+g*3+1]=dot(v,f.e2);o[n*6+g*3+2]=dot(v,f.n)}return o}

/** 多波前 Cholesky,幾何巢狀剖分排序；每節點 6 自由度 */
export class Solver{
  constructor(P,T){const n=P.length/3,ne=T.length/3,A=Array.from({length:n},()=>new Set());for(let e=0;e<ne;e++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(i!==j)A[T[3*e+i]].add(T[3*e+j]);const adj=A.map(s=>[...s]);
    this.ptr=new Int32Array(n+1);for(let v=0;v<n;v++)this.ptr[v+1]=this.ptr[v]+adj[v].length+1;this.col=new Int32Array(this.ptr[n]);for(let v=0;v<n;v++)this.col.set([v,...adj[v]],this.ptr[v]);
    this.n=n;this.T=T;const order=new Int32Array(n).fill(-1),fronts=[];let c=0;const tag=new Int32Array(n),rk=new Int32Array(n);let tg=0;
    const mk=(piv,ch)=>{for(const v of piv)order[v]=c++;fronts.push({piv,ch});return fronts.length-1},rank=s=>{tg++;for(let i=0;i<s.length;i++){tag[s[i]]=tg;rk[s[i]]=i}};
    // 沿 x/y/z 排序後,一次算出所有切點的分隔節點數,取「分隔最小、兩側大致平衡」的切法
    const rec=S=>{const N=S.length;if(!N)return-1;if(N<=9)return mk(S,[]);let best=null;
      for(let ax=0;ax<3;ax++){let lo=1e30,hi=-1e30;for(const v of S){const x=P[3*v+ax];if(x<lo)lo=x;if(x>hi)hi=x}if(hi-lo<1e-6)continue;
        const s=S.slice().sort((a,b)=>P[3*a+ax]-P[3*b+ax]||a-b);rank(s);const dL=new Int32Array(N+2),dR=new Int32Array(N+2);
        for(let i=0;i<N;i++){let m=i,q=i;for(const w of adj[s[i]])if(tag[w]===tg){const r=rk[w];if(r>m)m=r;if(r<q)q=r}dL[i+1]++;dL[m+1]--;dR[q+1]++;dR[i+1]--}
        for(let h=1,a=0,b=0,h1=Math.floor(N*.7);h<=h1;h++){a+=dL[h];b+=dR[h];if(h<N*.3)continue;const x=2*h/N-1,q=Math.min(a,b)*(1+2*x*x);if(!best||q<best.q)best={q,s,h,left:a<=b}}}
      if(!best)return mk(S,[]);const{s,h,left}=best;rank(s);const L=[],X=[],R=[];
      for(let i=0;i<N;i++){const l=i<h;let q=false;if(l===left)for(const w of adj[s[i]])if(tag[w]===tg&&(rk[w]<h)!==l){q=true;break}(q?X:l?L:R).push(s[i])}
      return mk(X,[rec(L),rec(R)].filter(i=>i>=0))};
    rec(Array.from({length:n},(_,i)=>i));this.order=order;this.fronts=fronts;this.max=0;
    const own=new Int32Array(n),seen=new Int32Array(n).fill(-1);fronts.forEach((f,i)=>f.piv.forEach(v=>own[v]=i));
    for(let i=0;i<fronts.length;i++){const f=fronts[i],s=[],lim=f.piv.length?order[f.piv.at(-1)]:Math.max(...f.ch.map(j=>fronts[j].last));f.last=lim;for(const v of f.piv)seen[v]=i;
      const put=w=>{if(seen[w]!==i){seen[w]=i;s.push(w)}};for(const v of f.piv)for(const w of adj[v])if(order[w]>lim)put(w);for(const j of f.ch)for(const w of fronts[j].bd)put(w);f.bd=s.sort((a,b)=>order[a]-order[b]);f.el=[];this.max=Math.max(this.max,f.piv.length+s.length);
      f.ix=new Int32Array((f.piv.length+s.length)*6);f.piv.concat(s).forEach((v,j)=>{for(let k=0;k<6;k++)f.ix[6*j+k]=6*v+k})}
    for(let e=0;e<ne;e++){let m=0;for(let i=1;i<3;i++)if(order[T[3*e+i]]<order[T[3*e+m]])m=i;fronts[own[T[3*e+m]]].el.push(e)}
    this.own=own;
  }
  /** Ke(e)->324;extra: Map(node → 6x6 對角塊) */
  factor(Ke,extra,progress){const{T,fronts}=this,pos=new Int32Array(this.n),buf=new Float64Array((6*this.max)**2);let done=0,flop=0;const tot=fronts.reduce((s,f)=>s+this.cost(f),0);
    for(const f of fronts){const m=f.ix.length,np=f.piv.length*6,A=buf.subarray(0,m*m).fill(0);for(let i=0;i<m;i+=6)pos[f.ix[i]/6]=i;
      for(const e of f.el){const K=Ke(e);for(let i=0;i<3;i++)for(let j=0;j<3;j++){const a=pos[T[3*e+i]],b=pos[T[3*e+j]];if(b>a)continue;for(let p=0;p<6;p++)for(let q=0;q<6;q++)A[(a+p)*m+b+q]+=K[(i*6+p)*18+j*6+q]}}
      for(const v of f.piv){const x=extra.get(v);if(x){const a=pos[v];for(let p=0;p<6;p++)for(let q=0;q<6;q++)A[(a+p)*m+a+q]+=x[p*6+q]}}
      // 子前沿的更新矩陣只存下三角(逐列緊密排列)
      for(const j of f.ch){const c=fronts[j],w=c.bd.length*6,U=c.U,ix=new Int32Array(w);for(let i=0;i<w;i++)ix[i]=pos[c.bd[(i/6)|0]]+i%6;let o=0;for(let a=0;a<w;a++){const r=ix[a]*m;for(let b=0;b<=a;b++)A[r+ix[b]]+=U[o+b];o+=a+1}c.U=null}
      if(np&&!partialChol(A,m,np))return false;
      const L=f.L=new Float64Array(m*np);for(let i=0;i<m;i++)L.set(A.subarray(i*m,i*m+Math.min(np,i+1)),i*np);
      const w=m-np,U=f.U=new Float64Array(w*(w+1)/2);for(let i=0,o=0;i<w;i++){U.set(A.subarray((np+i)*m+np,(np+i)*m+np+i+1),o);o+=i+1}
      flop+=this.cost(f);if(progress&&++done%16===0)progress(flop/tot)}
    fronts.at(-1).U=null;return true}
  cost(f){const a=f.piv.length,b=f.bd.length;return a*(a+b)*(a+b)+1}
  solve(b){const x=Float64Array.from(b),{fronts}=this,y=new Float64Array(6*this.max);
    for(const f of fronts){const ix=f.ix,m=ix.length,np=f.piv.length*6,L=f.L;if(!np)continue;
      for(let i=0;i<np;i++){let s=x[ix[i]];const r=i*np;for(let k=0;k<i;k++)s-=L[r+k]*y[k];x[ix[i]]=y[i]=s/L[r+i]}
      // 每次處理 6 列(一個節點)
      for(let i=np;i<m;i+=6){const a=i*np,b=a+np,c=b+np,d=c+np,e=d+np,g=e+np;let s0=0,s1=0,s2=0,s3=0,s4=0,s5=0;for(let k=0;k<np;k++){const v=y[k];s0+=L[a+k]*v;s1+=L[b+k]*v;s2+=L[c+k]*v;s3+=L[d+k]*v;s4+=L[e+k]*v;s5+=L[g+k]*v}
        const o=ix[i];x[o]-=s0;x[o+1]-=s1;x[o+2]-=s2;x[o+3]-=s3;x[o+4]-=s4;x[o+5]-=s5}}
    for(let q=fronts.length-1;q>=0;q--){const f=fronts[q],ix=f.ix,m=ix.length,np=f.piv.length*6,L=f.L;if(!np)continue;for(let i=0;i<np;i++)y[i]=x[ix[i]];
      for(let i=np;i<m;i+=6){const a=i*np,b=a+np,c=b+np,d=c+np,e=d+np,g=e+np,o=ix[i],v0=x[o],v1=x[o+1],v2=x[o+2],v3=x[o+3],v4=x[o+4],v5=x[o+5];for(let k=0;k<np;k++)y[k]-=L[a+k]*v0+L[b+k]*v1+L[c+k]*v2+L[d+k]*v3+L[e+k]*v4+L[g+k]*v5}
      for(let i=np-1;i>=0;i--){const r=i*np,v=y[i]/=L[r+i];for(let k=0;k<i;k++)y[k]-=L[r+k]*v}
      for(let i=0;i<np;i++)x[ix[i]]=y[i]}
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
export function solveShell(model,mat,p,{pitch=null,fix=null,buckling=true,loadStiff=true,progress=()=>{},pins=null,force=null,rigidDoor=false}={}){
  const{P,T,R,regions}=model,n=P.length/3,ne=R.length,S=model.solver??=new Solver(P,T);
  const isSkin=e=>regions[R[e]].type!=='rib',isDoor=e=>!rigidDoor&&regions[R[e]].cover,
    // 門與蓋板只靠密封面壓住,不參與腔壁受力:勁度縮到可忽略(只讓圖面跟著開口邊移動),壓力改由 doorLoad 放到開口邊
    par=e=>{const r=regions[R[e]],m=mat(r);return[r.t,isDoor(e)?m.E*1e-6:m.E,m.nu]};
  // 元素座標系與膜矩陣在組裝、應力、焊道三處共用
  const mem=new Array(ne),el=e=>{let q=mem[e];if(!q){const[t,E,nu]=par(e),f=frame(P,T[3*e],T[3*e+1],T[3*e+2]);q=mem[e]={f,m:membrane(f.x,f.y,t,E,nu)}}return q};
  const Ke=e=>{const[t]=par(e);const{f,m}=el(e);return elemK(f,m,t)};
  const f=new Float64Array(6*n);for(let e=0;e<ne;e++)if(isSkin(e)&&!isDoor(e)){const a=get(P,T[3*e]),c=cross(sub(get(P,T[3*e+1]),a),sub(get(P,T[3*e+2]),a));for(let j=0;j<3;j++)for(let k=0;k<3;k++)f[T[3*e+j]*6+k]-=p*c[k]/6}
  if(!rigidDoor)regions.forEach((r,i)=>{if(r.cover)doorLoad(model,i,p,f)});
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
  for(let e=0;e<ne;e++){const[t]=par(e),{f:fr,m}=el(e),ul=localU(u,T,e,fr),um=MI.map(i=>ul[i]),ub=BI.map(i=>ul[i]);
    const s0=mm(m.D,mm(m.Bb,um,3,9,1),3,3,1);Nm.set(s0,3*e);
    for(let c=0;c<3;c++){const sm=mm(m.D,mm(m.Bc[c],um,3,9,1),3,3,1),sb=mm(m.D,mm(dktB(fr.x,fr.y,m.A,...CP[c]),ub,3,9,1),3,3,1);for(let k=0;k<3;k++){top[9*e+3*c+k]=sm[k]+sb[k]*t/2;bot[9*e+3*c+k]=sm[k]-sb[k]*t/2}}}
  const vm=(s,o)=>Math.sqrt(Math.max(0,s[o]**2+s[o+1]**2-s[o]*s[o+1]+3*s[o+2]**2));
  // 依(節點，區域)平均，不跨越特徵線
  const slot=new Int32Array(3*ne),cnt=[];{const S=new Map();for(let i=0;i<3*ne;i++){const k=T[i]*4096+R[(i/3)|0];let x=S.get(k);if(x===undefined){x=S.size;S.set(k,x);cnt.push(0)}slot[i]=x;cnt[x]++}}
  const avg=g=>{const S=new Float64Array(cnt.length),o=new Float32Array(3*ne);for(let e=0;e<ne;e++)for(let c=0;c<3;c++)S[slot[3*e+c]]+=g(e,c);for(let i=0;i<3*ne;i++)o[i]=S[slot[i]]/cnt[slot[i]];return o};
  const sOut=avg((e,c)=>vm(top,9*e+3*c)),sIn=avg((e,c)=>vm(bot,9*e+3*c)),sMem=avg(e=>vm(Nm,3*e));
  // 焊道線力：側板元素節點力 / 分配長度
  progress('焊道受力',.6);
  const welds=model.welds.map(w=>{if(w.tube)return tubeWeld(model,w,mat,p,top,bot);const nd=new Map();for(const[a,b]of w.edges){const d=sub(get(P,b),get(P,a)),l=len(d);for(const v of[a,b]){let x=nd.get(v);if(!x)nd.set(v,x={L:0,F:[0,0,0],M:[0,0,0],s:[0,0,0],n:[0,0,0],g:[0,0,0]});x.L+=l/2;x.s=add(x.s,dot(x.s,d)<0?mul(d,-1):d)}}
    let len0=0;for(const[a,b]of w.edges)len0+=len(sub(get(P,b),get(P,a)));
    const list=[];if(w.elems)for(let e=w.elems[0];e<w.elems[1];e++)list.push(e);else for(let e=0;e<ne;e++)if(R[e]===w.face)list.push(e);
    for(const e of list){const vs=[0,1,2].map(j=>T[3*e+j]);if(!vs.some(v=>nd.has(v)))continue;const K=Ke(e),a=get(P,vs[0]),nn=cross(sub(get(P,vs[1]),a),sub(get(P,vs[2]),a));
      for(let j=0;j<3;j++){const x=nd.get(vs[j]);if(!x)continue;x.n=add(x.n,mul(nn,dot(x.n,nn)<0?-1:1));for(let i=0;i<6;i++){let s=0;for(let q=0;q<3;q++)for(let k=0;k<6;k++)s+=K[(j*6+i)*18+q*6+k]*u[vs[q]*6+k];if(i<3){if(isSkin(e))s+=p*nn[i]/6;x.F[i]+=s}else x.M[i-3]+=s}}}
    const nb=new Map();for(const[a,b]of w.edges){const l=len(sub(get(P,b),get(P,a)));(nb.get(a)||nb.set(a,[]).get(a)).push([b,l]);(nb.get(b)||nb.set(b,[]).get(b)).push([a,l])}
    // 沿焊道把切線方向排成一致,N、T、M 的正負號才能相加
    const seen=new Set();for(const v0 of nd.keys()){if(seen.has(v0))continue;seen.add(v0);const st=[v0];while(st.length){const v=st.pop();for(const[u]of nb.get(v)){if(seen.has(u))continue;seen.add(u);const d=sub(get(P,u),get(P,v)),x=nd.get(u);if(dot(x.s,d)*(Math.sign(dot(nd.get(v).s,d))||1)<0)x.s=mul(x.s,-1);st.push(u)}}}
    const val=new Map();for(const[v,x]of nd){const s=norm(x.s),nn=norm(sub(x.n,mul(s,dot(x.n,s)))),d=cross(s,nn);val.set(v,[dot(x.F,d),dot(x.F,nn),dot(x.F,s),dot(x.M,s)])}
    // 線力取固定長度(50 mm 或兩個板厚,取大者)內的平均:單一節點的尖峰會隨網格變細一直變大;銲道有延性,可在這個長度內重新分配(遠小於一般容許的 150 倍喉厚)
    const tw0=Math.max(25,regions[w.elems?R[w.elems[0]]:w.face].t),nodes=[...val.keys()],smooth=tw=>{const Q=new Float32Array(nodes.length*4);nodes.forEach((v,i)=>{const D=new Map([[v,0]]),st=[v],q=[0,0,0,0];let W=0;
      for(let z=0;z<st.length;z++){const a=st[z],d0=D.get(a);for(const[b,l]of nb.get(a))if(d0+l<tw*1.5+l/2&&!(D.get(b)<=d0+l)){st.push(b);D.set(b,d0+l)}}
      for(const[a,d]of D){const L=nd.get(a).L,h=L/2,o=a===v?Math.min(L,2*tw):Math.max(0,Math.min(tw,d+h)-Math.max(-tw,d-h));if(o<=0)continue;W+=o;const x=val.get(a);for(let k=0;k<4;k++)q[k]+=x[k]/L*o}
      for(let k=0;k<4;k++)Q[4*i+k]=q[k]/W});return Q},Q=smooth(tw0),pt=pitch?.(w)||0,Qp=pt>2*tw0?smooth(pt/2):null; // 已知每段焊長的間斷焊:一段承擔一個節距的受力
    return{key:w.key,kind:w.kind,rib:w.rib,faces:w.faces,face:w.face,region:w.elems?R[w.elems[0]]:w.face,length:len0,edges:w.edges,nodes,Q,...(Qp?{Qp,pitch:pt}:{})}});
  // 挫曲
  let modes=null;
  if(buckling){progress('挫曲特徵值分析',.65);const KL=new Float64Array(324),{ptr,col}=S,KG=new Float64Array(36*col.length); // 6x6 塊稀疏列
    let c0=[0,0,0];for(let v=0;v<n;v++)c0=add(c0,mul(get(P,v),1/n));
    for(let e=0;e<ne;e++){if(isDoor(e))continue;const[t]=par(e),fr=el(e).f,A=fr.x[1]*fr.y[2]/2,sx=Nm[3*e]*t,sy=Nm[3*e+1]*t,sxy=Nm[3*e+2]*t,kl=KL.fill(0);
      for(const[a,b]of GP){const[Hx,Hy]=dktH(fr.x,fr.y,a,b);for(let i=0;i<9;i++)for(let j=0;j<9;j++)kl[BI[i]*18+BI[j]]+=(sx*Hx[i]*Hx[j]+sy*Hy[i]*Hy[j]+sxy*(Hx[i]*Hy[j]+Hy[i]*Hx[j]))*A/3}
      const K=toGlobal(kl,fr);
      if(loadStiff&&isSkin(e)){const x=[0,1,2].map(j=>sub(get(P,T[3*e+j]),c0));for(const[i,j,k]of[[0,1,2],[1,2,0],[2,0,1]]){const q=x[k],W=[0,-q[2],q[1],q[2],0,-q[0],-q[1],q[0],0];for(let a=0;a<3;a++)for(let b=0;b<3;b++){const v=-p*W[a*3+b]/6;K[(i*6+a)*18+j*6+b]+=v;K[(j*6+b)*18+i*6+a]+=v}}}
      for(let i=0;i<3;i++){const a=T[3*e+i];for(let j=0;j<3;j++){const b=T[3*e+j];let z=ptr[a];while(col[z]!==b)z++;for(let p=0;p<6;p++)for(let q=0;q<6;q++)KG[36*z+p*6+q]+=K[(i*6+p)*18+j*6+q]}}}
    // 門面隨開口邊移動:以「開口邊 → 邊上節點平均點」的扇形面補上壓力隨動項,封閉曲面的壓力才是保守力
    const fans=!loadStiff||rigidDoor?[]:regions.flatMap((r,i)=>r.cover?[doorFan(model,i,p,c0)]:[]);
    const mulG=x=>{const y=new Float64Array(6*n);for(let v=0;v<n;v++)for(let z=ptr[v];z<ptr[v+1];z++){const c=6*col[z],x0=x[c],x1=x[c+1],x2=x[c+2],x3=x[c+3],x4=x[c+4],x5=x[c+5];for(let p=0,r=36*z;p<6;p++,r+=6)y[6*v+p]-=KG[r]*x0+KG[r+1]*x1+KG[r+2]*x2+KG[r+3]*x3+KG[r+4]*x4+KG[r+5]*x5}for(const g of fans)g(x,y);return y};
    const ds=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s};
    const q=[],Kq=[],al=[],be=[];let r=new Float64Array(6*n),seed=7;for(let i=0;i<r.length;i++){seed=(seed*16807)%2147483647;r[i]=i%6<3?seed/2147483647-.5:0}
    let v=S.solve(r),kv=r;let nr=Math.sqrt(ds(v,kv));const M=48;let last=0;
    for(let j=0;j<M;j++){q.push(v.map(x=>x/nr));Kq.push(kv.map(x=>x/nr));kv=mulG(q[j]);v=S.solve(kv);al.push(ds(v,Kq[j]));for(let z=0;z<2;z++)for(let i=0;i<=j;i++)ortho(v,kv,q[i],Kq[i]);
      nr=Math.sqrt(Math.max(0,ds(v,kv)));be.push(nr);progress('挫曲特徵值分析',.65+.33*j/M);
      if(j>14&&j%5===4){const e=triEig(al,be),m0=e.w[0];if(m0>0&&Math.abs(m0-last)<1e-5*m0)break;last=m0}if(nr<1e-14)break}
    const e=triEig(al,be),pos=e.w.filter(x=>x>1e-9);modes=pos.slice(0,3).map(x=>1/x);
    if(pos.length){const ph=new Float64Array(6*n);for(let j=0;j<al.length;j++){const c=e.V[j*al.length];for(let i=0;i<ph.length;i++)ph[i]+=c*q[j][i]}let mx=0;for(let v=0;v<n;v++)mx=Math.max(mx,Math.hypot(ph[6*v],ph[6*v+1],ph[6*v+2]));modes.shape=Float32Array.from({length:3*n},(_,i)=>ph[6*((i/3)|0)+i%3]/mx)}}
  // 自由支撐：扣除剛體運動
  if(!fix?.size&&!pins)u=removeRigid(P,u,wallW(model));
  const U=new Float32Array(3*n);for(let v=0;v<n;v++)for(let k=0;k<3;k++)U[3*v+k]=u[6*v+k];
  return{U,sOut,sIn,sMem,welds,lambda:modes?Array.from(modes):null,mode:modes?.shape||null,full:u};
}
/** 區域外圈的有向邊 */
const rimOf=({T,R},reg)=>{const E=new Map();for(let e=0;e<R.length;e++)if(R[e]===reg)for(let j=0;j<3;j++){const a=T[3*e+j],b=T[3*e+(j+1)%3],k=ekey(a,b);E.has(k)?E.set(k,null):E.set(k,[a,b])}return[...E.values()].filter(Boolean)};
function doorFan(m,reg,p,c0){const ed=rimOf(m,reg),N=[...new Set(ed.flat())],M=N.length,cen=mul(N.reduce((s,v)=>add(s,get(m.P,v)),[0,0,0]),1/M),q=v=>sub(v<0?cen:get(m.P,v),c0);
  return(x,y)=>{const uc=[0,0,0],fc=[0,0,0];for(const v of N)for(let k=0;k<3;k++)uc[k]+=x[6*v+k]/M;const u=v=>v<0?uc:[x[6*v],x[6*v+1],x[6*v+2]],put=(v,f)=>{for(let k=0;k<3;k++)v<0?fc[k]+=f[k]:y[6*v+k]+=f[k]};
    // K_ij = −p/6·[q_k]×,K_ji = K_ijᵀ;y −= K·x
    for(const[a,b]of ed)for(const[i,j,k]of[[a,b,-1],[b,-1,a],[-1,a,b]]){const Q=q(k);put(i,mul(cross(Q,u(j)),p/6));put(j,mul(cross(Q,u(i)),-p/6))}
    for(const v of N)for(let k=0;k<3;k++)y[6*v+k]+=fc[k]/M}}
/** 門板所受壓力換成開口邊的節點力:每塊面積的壓力交給最近的邊(45° 分配),再線性微調,使合力與合力矩和原壓力完全相同 */
export function doorLoad({P,T,R},reg,p,f){const tris=[];for(let e=0;e<R.length;e++)if(R[e]===reg)tris.push([T[3*e],T[3*e+1],T[3*e+2]]);
  const ed=rimOf({T,R},reg).map(([a,b])=>{const A=get(P,a),d=sub(get(P,b),A);return{a,b,A,d,L:dot(d,d)}});if(!ed.length)return;let F=[0,0,0];const w=new Map(),q=[],N=4;
  for(const t of tris){const[a,b,c]=t.map(v=>get(P,v)),u=sub(b,a),v=sub(c,a),n=mul(cross(u,v),-p/2);F=add(F,n);const g=len(n)/(N*N),put=(i,j)=>q.push([add(a,add(mul(u,i/N),mul(v,j/N))),g]);for(let i=0;i<N;i++)for(let j=0;j<N-i;j++){put(i+1/3,j+1/3);if(i+j<N-1)put(i+2/3,j+2/3)}}
  for(const[x,g]of q){let best=1e30,s0=0,e0;for(const e of ed){const s=Math.max(0,Math.min(1,dot(sub(x,e.A),e.d)/e.L)),r=sub(sub(x,e.A),mul(e.d,s)),d=dot(r,r);if(d<best){best=d;s0=s;e0=e}}w.set(e0.a,(w.get(e0.a)||0)+g*(1-s0));w.set(e0.b,(w.get(e0.b)||0)+g*s0)}
  const n=norm(F),W=q.reduce((s,x)=>s+x[1],0),c=mul(q.reduce((s,x)=>add(s,mul(x[0],x[1])),[0,0,0]),1/W),e1=norm(cross(n,Math.abs(n[0])<.7?[1,0,0]:[0,1,0])),e2=cross(n,e1),X=v=>{const r=sub(get(P,v),c);return[dot(r,e1),dot(r,e2)]};
  let s=[0,0,0,0,0,0];for(const[v,g]of w){const[x,y]=X(v);s=[s[0]+g,s[1]+g*x,s[2]+g*y,s[3]+g*x*x,s[4]+g*x*y,s[5]+g*y*y]}
  const D=s[0]*(s[3]*s[5]-s[4]**2)-s[1]*(s[1]*s[5]-s[4]*s[2])+s[2]*(s[1]*s[4]-s[3]*s[2]),Ft=len(F),k0=Ft*(s[3]*s[5]-s[4]**2)/D,k1=Ft*(s[2]*s[4]-s[1]*s[5])/D,k2=Ft*(s[1]*s[4]-s[2]*s[3])/D;
  for(const[v,g]of w){const[x,y]=X(v),z=g*(k0+k1*x+k2*y);for(let k=0;k<3;k++)f[6*v+k]+=n[k]*z}}
/** v、Kv 對 (q,Kq) 作 K 內積正交化 */
function ortho(v,kv,q,Kq){const n=v.length;let a=0,b=0,c=0,d=0;for(let k=0;k<n;k+=6){a+=v[k]*Kq[k]+v[k+4]*Kq[k+4];b+=v[k+1]*Kq[k+1]+v[k+5]*Kq[k+5];c+=v[k+2]*Kq[k+2];d+=v[k+3]*Kq[k+3]}const s=a+b+c+d;for(let k=0;k<n;k++){v[k]-=s*q[k];kv[k]-=s*Kq[k]}}
/**
 * 接管根部線力 [N,V,T,M](每單位長度)。腔壁開孔受均勻彎矩與膜力時孔邊會轉動、張開,短管以半無限長圓筒的邊緣剛度抵抗;加上外壓對封閉管端的推力。
 * sb、sm:孔附近腔壁的彎曲/膜應力;e:焊道離腔壁中面的距離。1.1 = 單向與雙向彎曲中取最不利者(以 von Mises 換算主彎矩)。
 */
export function tubeRoot({a,tw,tp,sb,sm,p,E,nu,e=tp/2,k=1.1}){const Dt=E*tw**3/(12*(1-nu*nu)),Dp=E*tp**3/(12*(1-nu*nu)),r=a-tw/2,b=(3*(1-nu*nu))**.25/Math.sqrt(r*tw),m=k*sb*tp*tp/6;
  const q=1+2*b*Dt*a/(Dp*(1-nu)),f=2*m*a/(Dp*(1-nu*nu))/q,w=2*sm*a/E+p*r*r/(E*tw)+f*e; // q:腔壁本身也會轉動而讓掉一部分
  return{N:p*a/2,V:2*b*b*Dt*f+4*b**3*Dt*w,M:2*b*Dt*f+2*b*b*Dt*w/q}}
function tubeWeld(model,w,mat,p,top,bot){const{P,T,R,regions}=model,{c,a,tw}=w.tube,g=regions[w.face],m=mat(g);let sb=0,sm=0;const lim=Math.max(3*a,a+1.2*model.h);
  for(let e=0;e<R.length;e++){if(R[e]!==w.face)continue;const q=[0,1,2].map(k=>(P[3*T[3*e]+k]+P[3*T[3*e+1]+k]+P[3*T[3*e+2]+k])/3-c[k]),d=len(q);if(d>lim+g.t)continue;const av=g=>{const s=[0,1,2].map(k=>(top[9*e+k]+top[9*e+3+k]+top[9*e+6+k]+g*(bot[9*e+k]+bot[9*e+3+k]+bot[9*e+6+k]))/6);return Math.sqrt(Math.max(0,s[0]**2+s[1]**2-s[0]*s[1]+3*s[2]**2))};sb=Math.max(sb,av(-1));sm=Math.max(sm,av(1))}
  // 彎矩與徑向剪力由腔壁變形強迫產生(sec),weldEval 分開處理:板端當二次應力,角焊喉部用全值
  const F=tubeRoot({a,tw,tp:g.t,sb,sm,p,E:m.E,nu:m.nu}),nodes=[...new Set(w.edges.flat())],Q=new Float32Array(nodes.length*4);nodes.forEach((v,i)=>Q.set([Math.abs(F.N),F.V,0,F.M],4*i));
  return{key:w.key,kind:w.kind,sec:true,port:w.port,face:w.face,region:w.face,t:tw,tube:{a,tw,guess:w.tube.guess,sb,sm},length:2*Math.PI*a,edges:w.edges,nodes,Q}}
/** xy 平面上的平板:各元素形心的彎矩 [Mxx,Myy,Mxy](每單位長度) */
export function plateMoments(model,E,nu,u){const{P,T,R,regions}=model,ne=R.length,o=new Float64Array(3*ne);for(let e=0;e<ne;e++){const f=frame(P,T[3*e],T[3*e+1],T[3*e+2]),A=f.x[1]*f.y[2]/2,ul=localU(u,T,e,f),t=regions[R[e]].t,c=E*t**3/(12*(1-nu*nu)),k=mm(dktB(f.x,f.y,A,1/3,1/3),BI.map(i=>ul[i]),3,9,1);
    const a=c*(k[0]+nu*k[1]),b=c*(nu*k[0]+k[1]),q=c*(1-nu)/2*k[2],x=f.e1[0],y=f.e1[1]; // 元素座標 → 全域
    const p=f.e2[0],w=f.e2[1];o[3*e]=a*x*x+b*p*p+2*q*x*p;o[3*e+1]=a*y*y+b*w*w+2*q*y*w;o[3*e+2]=a*x*y+b*p*w+q*(x*w+y*p)}return o}
function triEig(al,be){const n=al.length,A=new Float64Array(n*n),V=new Float64Array(n*n);for(let i=0;i<n;i++){A[i*n+i]=al[i];V[i*n+i]=1;if(i+1<n)A[i*n+i+1]=A[(i+1)*n+i]=be[i]}
  for(let sw=0;sw<40;sw++){let off=0;for(let i=0;i<n;i++)for(let j=0;j<i;j++)off+=A[i*n+j]**2;if(off<1e-24*(al[0]**2+1e-30))break;
    for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){const a=A[p*n+q];if(Math.abs(a)<1e-300)continue;const th=(A[q*n+q]-A[p*n+p])/(2*a),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<n;k++){const x=A[k*n+p],y=A[k*n+q];A[k*n+p]=c*x-s*y;A[k*n+q]=s*x+c*y}for(let k=0;k<n;k++){const x=A[p*n+k],y=A[q*n+k];A[p*n+k]=c*x-s*y;A[q*n+k]=s*x+c*y}for(let k=0;k<n;k++){const x=V[k*n+p],y=V[k*n+q];V[k*n+p]=c*x-s*y;V[k*n+q]=s*x+c*y}}}
  const id=Array.from({length:n},(_,i)=>i).sort((a,b)=>A[b*n+b]-A[a*n+a]),W=new Float64Array(n*n);id.forEach((c,j)=>{for(let k=0;k<n;k++)W[k*n+j]=V[k*n+c]});return{w:id.map(i=>A[i*n+i]),V:W}}
/** 節點權重 = 所屬壁面面積(正規化);門蓋與肋不算,平移基準才不會隨網格疏密改變 */
function wallW({P,T,R,regions}){const W=new Float64Array(P.length/3);let S=0;for(const only of[true,false]){for(let e=0;e<R.length;e++){const y=regions[R[e]]?.type;if(only?y!=='wall':y==='rib')continue;const a=get(P,T[3*e]),A=len(cross(sub(get(P,T[3*e+1]),a),sub(get(P,T[3*e+2]),a)));S+=A;for(let j=0;j<3;j++)W[T[3*e+j]]+=A/3}if(S)break}return W.map(w=>w/S)}
function removeRigid(P,u,W){const N=W.length;let c=[0,0,0],m=[0,0,0];for(let v=0;v<N;v++)if(W[v])for(let k=0;k<3;k++){c[k]+=P[3*v+k]*W[v];m[k]+=u[6*v+k]*W[v]}
  const I=[0,0,0,0,0,0,0,0,0],h=[0,0,0];for(let v=0;v<N;v++){if(!W[v])continue;const r=[0,1,2].map(k=>P[3*v+k]-c[k]),d=[0,1,2].map(k=>u[6*v+k]-m[k]),x=cross(r,d),q=dot(r,r);for(let i=0;i<3;i++){h[i]+=x[i]*W[v];for(let j=0;j<3;j++)I[i*3+j]+=((i===j?q:0)-r[i]*r[j])*W[v]}}
  const c0=cross(I.slice(3,6),I.slice(6,9)),D=dot(I.slice(0,3),c0),c1=cross(I.slice(6,9),I.slice(0,3)),c2=cross(I.slice(0,3),I.slice(3,6)),w=[0,1,2].map(k=>(c0[k]*h[0]+c1[k]*h[1]+c2[k]*h[2])/D);
  const o=Float64Array.from(u);for(let v=0;v<u.length/6;v++){const r=[0,1,2].map(k=>P[3*v+k]-c[k]),x=cross(w,r);for(let k=0;k<3;k++){o[6*v+k]-=m[k]+x[k];o[6*v+3+k]-=w[k]}}return o}
