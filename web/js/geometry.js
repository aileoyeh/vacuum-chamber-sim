import{doorFactors}from'./door.js';
import{unite,tidy,innards,devices,findRibs,fitTubes,doubts,boltHoles,boltPairs,patterns}from'./assembly.js';
// 幾何處理:BVH、由 STEP 實體抽出「真空側內壁」、開口偵測、厚度量測
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>hyp(a[0],a[1],a[2]);
/** 三維長度:縮放 + Kahan 補償,與 V8 的 Math.hypot 逐位元相同但快一倍(網格的合併順序對末位捨入敏感,不可換成一般 sqrt) */
export function hyp(x,y,z){x=Math.abs(x);y=Math.abs(y);z=Math.abs(z);const m=x>y?(x>z?x:z):(y>z?y:z);if(m===0)return 0;x/=m;y/=m;z/=m;const a=x*x,s=y*y,b=a+s;return Math.sqrt(b+(z*z-(b-a-s)))*m}
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const get=(P,i)=>[P[3*i],P[3*i+1],P[3*i+2]];

/** 三角形 BVH:最近點與射線查詢。節點與三角形座標攤平成 typed array,查詢時不配置物件 */
const STK=new Int32Array(256),DST=new Float64Array(256),CP3=new Float64Array(3);
export class BVH{
  /** 第一次查詢時才建樹;建構後不可再改動 P、T 的既有內容 */
  constructor(P,T,ids){this.P=P;this.T=T;this.src=[P,T,ids];this.n=ids?ids.length:T.length/3}
  init(){
    const[P,T,ids]=this.src,n=this.n;this.src=null;this.ids=ids?Int32Array.from(ids):Int32Array.from({length:n},(_,i)=>i);
    const c=new Float64Array(T.length);for(const t of this.ids)for(let k=0;k<3;k++)c[3*t+k]=(P[3*T[3*t]+k]+P[3*T[3*t+1]+k]+P[3*T[3*t+2]+k])/3;
    // bb:每節點 6 值;L/R:子節點(葉節點 L=-1,三角形範圍 A..B);tv:依葉節點順序排列的三頂點
    const N=Math.max(1,n);this.bb=new Float64Array(12*N);this.L=new Int32Array(2*N).fill(-1);this.R=new Int32Array(2*N);this.A=new Int32Array(2*N);this.B=new Int32Array(2*N);this.nn=0;
    if(n)this.build(0,n,P,T,c);const V=this.tv=new Float64Array(9*n);for(let i=0;i<n;i++)for(let j=0;j<3;j++){const v=3*T[3*this.ids[i]+j];V[9*i+3*j]=P[v];V[9*i+3*j+1]=P[v+1];V[9*i+3*j+2]=P[v+2]}
  }
  build(a,b,P,T,c){
    const ids=this.ids,me=this.nn++;let x0=1e30,y0=1e30,z0=1e30,x1=-1e30,y1=-1e30,z1=-1e30;
    for(let i=a;i<b;i++)for(let j=0;j<3;j++){const v=3*T[3*ids[i]+j],x=P[v],y=P[v+1],z=P[v+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z}
    this.bb.set([x0,y0,z0,x1,y1,z1],6*me);this.A[me]=a;this.B[me]=b;if(b-a<=6)return me;
    const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=a;i<b;i++)for(let k=0;k<3;k++){const x=c[3*ids[i]+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
    let ax=0;for(let k=1;k<3;k++)if(hi[k]-lo[k]>hi[ax]-lo[ax])ax=k;
    ids.subarray(a,b).sort((x,y)=>c[3*x+ax]-c[3*y+ax]);const m=(a+b)>>1;
    const l=this.build(a,m,P,T,c),r=this.build(m,b,P,T,c);this.L[me]=l;this.R[me]=r;return me;
  }
  /** 點到節點包圍盒距離平方 */
  d2(m,x,y,z){const b=this.bb,o=6*m,u=x<b[o]?b[o]-x:x>b[o+3]?x-b[o+3]:0,v=y<b[o+1]?b[o+1]-y:y>b[o+4]?y-b[o+4]:0,w=z<b[o+2]?b[o+2]-z:z>b[o+5]?z-b[o+5]:0;return u*u+v*v+w*w}
  closest(p){
    if(!this.n)return null;if(this.src)this.init();const{L,R,A,B,tv}=this,x=p[0],y=p[1],z=p[2];let best=1e30,bi=-1,bx=0,by=0,bz=0,sp=1;STK[0]=0;DST[0]=this.d2(0,x,y,z);
    while(sp){const m=STK[--sp];if(DST[sp]>=best)continue;
      if(L[m]<0){for(let i=A[m];i<B[m];i++){closestTri(x,y,z,tv,9*i);const u=x-CP3[0],v=y-CP3[1],w=z-CP3[2],s=u*u+v*v+w*w;if(s<best){best=s;bi=i;bx=CP3[0];by=CP3[1];bz=CP3[2]}}}
      else{const l=L[m],r=R[m],dl=this.d2(l,x,y,z),dr=this.d2(r,x,y,z);if(dl<dr){STK[sp]=r;DST[sp++]=dr;STK[sp]=l;DST[sp++]=dl}else{STK[sp]=l;DST[sp++]=dl;STK[sp]=r;DST[sp++]=dr}}}
    return{p:bi<0?null:[bx,by,bz],d:Math.sqrt(best),t:bi<0?-1:this.ids[bi]};
  }
  /** 射線進入節點包圍盒的距離;沒碰到或比 best 遠則 -1 */
  enter(m,ox,oy,oz,ix,iy,iz,best){const b=this.bb,o=6*m;let t0=0,t1=best,u=(b[o]-1e-7-ox)*ix,v=(b[o+3]+1e-7-ox)*ix;if(u>v){const x=u;u=v;v=x}if(u>t0)t0=u;if(v<t1)t1=v;
    u=(b[o+1]-1e-7-oy)*iy;v=(b[o+4]+1e-7-oy)*iy;if(u>v){const x=u;u=v;v=x}if(u>t0)t0=u;if(v<t1)t1=v;
    u=(b[o+2]-1e-7-oz)*iz;v=(b[o+5]+1e-7-oz)*iz;if(u>v){const x=u;u=v;v=x}if(u>t0)t0=u;if(v<t1)t1=v;return t0>t1?-1:t0}
  /** any=true 時碰到任一三角形就回傳其索引,否則找最近者;距離放在 this.hit */
  cast(ox,oy,oz,dx,dy,dz,eps,max,any){
    if(!this.n)return-1;if(this.src)this.init();const{L,R,A,B,tv}=this,ix=1/(dx||1e-300),iy=1/(dy||1e-300),iz=1/(dz||1e-300);let best=max,bi=-1,sp=0;const e0=this.enter(0,ox,oy,oz,ix,iy,iz,best);if(e0<0)return-1;STK[0]=0;DST[0]=e0;sp=1;
    while(sp){const m=STK[--sp];if(DST[sp]>best)continue;
      if(L[m]<0){for(let i=A[m];i<B[m];i++){const q=9*i,ax=tv[q],ay=tv[q+1],az=tv[q+2],ux=tv[q+3]-ax,uy=tv[q+4]-ay,uz=tv[q+5]-az,vx=tv[q+6]-ax,vy=tv[q+7]-ay,vz=tv[q+8]-az,
          hx=dy*vz-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy-dy*vx,det=ux*hx+uy*hy+uz*hz;if(Math.abs(det)<1e-14)continue;
          const sx=ox-ax,sy=oy-ay,sz=oz-az,u=(sx*hx+sy*hy+sz*hz)/det;if(u<-1e-9||u>1+1e-9)continue;
          const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dy*qy+dz*qz)/det;if(v<-1e-9||u+v>1+1e-9)continue;
          const w=(vx*qx+vy*qy+vz*qz)/det;if(w>eps&&w<best){best=w;bi=i;if(any){this.hit=w;return this.ids[i]}}}}
      else{const l=L[m],r=R[m],a=this.enter(l,ox,oy,oz,ix,iy,iz,best),b=this.enter(r,ox,oy,oz,ix,iy,iz,best);
        if(a>=0&&b>=0){if(a<b){STK[sp]=r;DST[sp++]=b;STK[sp]=l;DST[sp++]=a}else{STK[sp]=l;DST[sp++]=a;STK[sp]=r;DST[sp++]=b}}else if(a>=0){STK[sp]=l;DST[sp++]=a}else if(b>=0){STK[sp]=r;DST[sp++]=b}}}
    this.hit=best;return bi<0?-1:this.ids[bi];
  }
  /** 最近交點 {t:距離(> eps),tri},無則 null */
  ray(o,d,eps=1e-6,max=1e30){const i=this.cast(o[0],o[1],o[2],d[0],d[1],d[2],eps,max,false);return i<0?null:{t:this.hit,tri:i}}
}
/** 點 (x,y,z) 到三角形 V[q..q+8] 的最近點,寫入 CP3 */
function closestTri(x,y,z,V,q){
  const ax=V[q],ay=V[q+1],az=V[q+2],bx=V[q+3],by=V[q+4],bz=V[q+5],cx=V[q+6],cy=V[q+7],cz=V[q+8],ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,px=x-ax,py=y-ay,pz=z-az,set=(a,b,c)=>{CP3[0]=a;CP3[1]=b;CP3[2]=c};
  const d1=ux*px+uy*py+uz*pz,d2=vx*px+vy*py+vz*pz;if(d1<=0&&d2<=0)return set(ax,ay,az);
  const rx=x-bx,ry=y-by,rz=z-bz,d3=ux*rx+uy*ry+uz*rz,d4=vx*rx+vy*ry+vz*rz;if(d3>=0&&d4<=d3)return set(bx,by,bz);
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0){const k=d1/(d1-d3);return set(ax+ux*k,ay+uy*k,az+uz*k)}
  const sx=x-cx,sy=y-cy,sz=z-cz,d5=ux*sx+uy*sy+uz*sz,d6=vx*sx+vy*sy+vz*sz;if(d6>=0&&d5<=d6)return set(cx,cy,cz);
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0){const k=d2/(d2-d6);return set(ax+vx*k,ay+vy*k,az+vz*k)}
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const k=(d4-d3)/(d4-d3+d5-d6);return set(bx+(cx-bx)*k,by+(cy-by)*k,bz+(cz-bz)*k)}
  const k=1/(va+vb+vc),g=vb*k,h=vc*k;return set(ax+(ux*g+vx*h),ay+(uy*g+vy*h),az+(uz*g+vz*h));
}
export const ekey=(a,b)=>a<b?a*67108864+b:b*67108864+a;

/** 將 occt 輸出的單一實體頂點焊合 */
function weld(m,tol){
  const p=m.position,n=p.length/3,P=[],re=new Int32Array(n),q=1/tol;
  // 格點雜湊(開鏈):每個格子只留最後放入的頂點
  let cap=16;while(cap<2*n)cap*=2;const head=new Int32Array(cap).fill(-1),next=new Int32Array(n),val=new Int32Array(n),C=new Float64Array(3*n),mask=cap-1;let ne=0;
  const hash=(x,y,z)=>(Math.imul(x|0,73856093)^Math.imul(y|0,19349663)^Math.imul(z|0,83492791))&mask,find=(x,y,z,h)=>{for(let e=head[h];e>=0;e=next[e])if(C[3*e]===x&&C[3*e+1]===y&&C[3*e+2]===z)return e;return-1};
  for(let i=0;i<n;i++){const x=p[3*i],y=p[3*i+1],z=p[3*i+2],X=Math.floor(x*q),Y=Math.floor(y*q),Z=Math.floor(z*q);let f=-1;
    for(let a=-1;a<2&&f<0;a++)for(let b=-1;b<2&&f<0;b++)for(let c=-1;c<2;c++){const e=find(X+a,Y+b,Z+c,hash(X+a,Y+b,Z+c));if(e<0)continue;const k=val[e];if(Math.hypot(P[3*k]-x,P[3*k+1]-y,P[3*k+2]-z)<tol){f=k;break}}
    if(f<0){f=P.length/3;P.push(x,y,z);const h=hash(X,Y,Z);let e=find(X,Y,Z,h);if(e<0){e=ne++;C[3*e]=X;C[3*e+1]=Y;C[3*e+2]=Z;next[e]=head[h];head[h]=e}val[e]=f}re[i]=f}
  const T=[],F=[];m.faces.forEach((fc,k)=>{for(let t=fc.first;t<=fc.last;t++){const a=re[m.index[3*t]],b=re[m.index[3*t+1]],c=re[m.index[3*t+2]];if(a!==b&&b!==c&&a!==c){T.push(a,b,c);F.push(k)}}});
  return{P,T,F};
}
const triN=(P,T,t)=>{const a=get(P,T[3*t]);return cross(sub(get(P,T[3*t+1]),a),sub(get(P,T[3*t+2]),a))};
const wmedian=(arr,q=.5)=>{arr.sort((a,b)=>a[0]-b[0]);const s=arr.reduce((x,y)=>x+y[1],0);let c=0;for(const[v,w]of arr){c+=w;if(c>=s*q)return v}return arr.length?arr.at(-1)[0]:0};
/** 三角形內取樣點(大三角形取較多) */
function samples(P,T,t,cell){const a=get(P,T[3*t]),b=get(P,T[3*t+1]),c=get(P,T[3*t+2]),A=len(triN(P,T,t))/2,n=Math.min(6,Math.max(1,Math.round(Math.sqrt(A)/cell))),o=[];
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){const u=(i+1/3)/n,v=(j+1/3)/n;o.push(add(a,add(mul(sub(b,a),u),mul(sub(c,a),v))))}return o.map(p=>[p,A/o.length])}

/** 斜放的模型轉到主要平面的方向:就地改寫網格座標(重複呼叫不會再轉),回傳旋轉矩陣(列向量)或 null */
export function align(meshes){
  if(meshes[0]?.rot!==undefined)return meshes[0].rot;const G=[];let tot=0;const AX=[[1,0,0],[0,1,0],[0,0,1]];
  for(const m of meshes){const p=m.position,q=m.index;for(const f of m.faces){let x=0,y=0,z=0,A=0;for(let t=f.first;t<=f.last;t++){const a=3*q[3*t],b=3*q[3*t+1],c=3*q[3*t+2],ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;x+=nx;y+=ny;z+=nz;A+=Math.hypot(nx,ny,nz)}
    tot+=A;const l=Math.hypot(x,y,z);if(!(l>.99999*A)||!A)continue;const n=[x/l,y/l,z/l];let g=G.find(g=>Math.abs(dot(g.n,n))>.9999995);if(!g)G.push(g={n,A:0,s:[0,0,0]});g.A+=A;g.s=add(g.s,mul([x,y,z],dot(g.n,n)<0?-1:1))}}
  const score=E=>G.reduce((s,g)=>s+(E.some(e=>Math.abs(dot(e,g.n))>.9999995)?g.A:0),0),s0=score(AX);let best=null;G.sort((a,b)=>b.A-a.A);meshes[0].rot=null;
  for(const g of G.slice(0,6)){const a=norm(g.s),h=G.find(h=>Math.abs(dot(norm(h.s),a))<1e-3);let b=h?norm(h.s):AX.slice().sort((x,y)=>Math.abs(dot(x,a))-Math.abs(dot(y,a)))[0];b=norm(sub(b,mul(a,dot(a,b))));const E=[a,b,cross(a,b)],s=score(E);if(!best||s>best.s*1.001)best={s,E}}
  // 四面牆都斜(增加三成以上),或連最大的平面方向都斜才轉;圓筒上斜 45° 的接管、支腳不算
  const off=G[0]&&!AX.some(e=>Math.abs(dot(e,norm(G[0].s)))>.9999995);if(!best||!(best.s-s0>.3*tot||(off&&best.s>2*s0&&best.s-s0>.1*tot)))return null;
  // 對應到最接近的整體座標軸,轉動量最小
  let R=null,tr=-9;for(const o of[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]])for(const i of[1,-1])for(const j of[1,-1]){const x=mul(best.E[o[0]],i),y=mul(best.E[o[1]],j),z=cross(x,y),q=x[0]+y[1]+z[2];if(q>tr){tr=q;R=[x,y,z]}}
  for(const m of meshes)for(const k of['position','normal']){const p=m[k];if(p)for(let i=0;i<p.length;i+=3){const v=[p[i],p[i+1],p[i+2]];for(let j=0;j<3;j++)p[i+j]=dot(R[j],v)}}
  return meshes[0].rot=R;
}

/** 主流程：從多實體網格抽出真空側壁面 */
export function extractSkin(meshes,M,Ro={},focus=null){
  // focus:整機匯入時已經找到腔體,只看它附近的零件,其餘一律當附件
  const Ru=Ro;if(focus){Ro={...Ro};meshes.forEach((_,i)=>{if(!focus.has(i))Ro[i]='extra'})}
  const warnings=[],rot=align(meshes);if(rot)warnings.push(`模型在檔案裡是斜放的，已自動轉正 ${Math.round(Math.acos(Math.max(-1,Math.min(1,(rot[0][0]+rot[1][1]+rot[2][2]-1)/2)))*1800/Math.PI)/10}° 對齊 X／Y／Z 軸後再判讀。畫面、尺寸位置都以轉正後的座標顯示，和原 STEP 座標不同；形狀與大小沒有改變。`);let lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
  meshes.forEach((m,q)=>{if(!focus||focus.has(q))for(let i=0;i<m.position.length;i++){const k=i%3,x=m.position[i];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}});
  const D=len(sub(hi,lo)),tol=D*2e-6,cell=D/25;
  const solids=meshes.map(m=>{const w=weld(m,tol);
    let vol=0;const cnt=new Map();for(let t=0;t<w.F.length;t++){vol+=dot(get(w.P,w.T[3*t]),cross(get(w.P,w.T[3*t+1]),get(w.P,w.T[3*t+2])))/6;for(let j=0;j<3;j++){const k=ekey(w.T[3*t+j],w.T[3*t+(j+1)%3]);cnt.set(k,(cnt.get(k)||0)+1)}}
    let open=0;for(const c of cnt.values())if(c===1)open++;
    return{...w,name:m.name,vol,open:open/cnt.size>0.002,nf:m.faces.length}});
  let best=null,asm=null;
  const flipIn=s=>{if(s.vol<0)for(let t=0;t<s.F.length;t++){const x=s.T[3*t+1];s.T[3*t+1]=s.T[3*t+2];s.T[3*t+2]=x}};
  const inside=(s,si)=>{const hit=new Float64Array(s.nf),area=new Float64Array(s.nf),tot=new Float64Array(s.nf),sure=new Int8Array(s.nf),many=solids.length>1,eps=tol*5,R=new Float64Array(21);
    for(let t=0;t<s.F.length;t++)tot[s.F[t]]+=len(triN(s.P,s.T,t))/2;
    for(let t=0;t<s.F.length;t++){const f=s.F[t];if(sure[f])continue;const n=norm(triN(s.P,s.T,t)),u=norm(cross(n,Math.abs(n[0])<.7?[1,0,0]:[0,1,0])),v=cross(n,u);
      for(let j=0;j<3;j++)R[j]=n[j];for(let k=0;k<6;k++){const a=.866*Math.cos(k*Math.PI/3+.3),b=.866*Math.sin(k*Math.PI/3+.3);for(let j=0;j<3;j++)R[3*k+3+j]=n[j]*.5+(u[j]*a+v[j]*b)}
      // 被包圍程度：法向 + 6 條傾斜射線打到自身的比例
      for(const[p,w]of samples(s.P,s.T,t,many?cell*2:cell)){area[f]+=w;let h=0,ms=0;for(let d=0;d<21;d+=3){if(s.bvh.cast(p[0],p[1],p[2],R[d],R[d+1],R[d+2],eps,1e30,true)>=0)h++;else if(++ms>3&&many)break}hit[f]+=w*h/7}
      // 剩下的取樣已不可能改變「命中 > 60%」的結論時,這個面就不必再算
      if(hit[f]>tot[f]*.600001)sure[f]=1;else if(hit[f]+tot[f]-area[f]<tot[f]*.599999)sure[f]=2}
    const inner=Array.from(hit,(h,i)=>sure[i]?sure[i]===1:h>area[i]*0.6);
    // 內壁面的連通元件
    const e2f=new Map(),par=Array.from({length:s.nf},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
    for(let t=0;t<s.F.length;t++)if(inner[s.F[t]])for(let j=0;j<3;j++){const k=ekey(s.T[3*t+j],s.T[3*t+(j+1)%3]),o=e2f.get(k);if(o===undefined)e2f.set(k,s.F[t]);else par[find(o)]=find(s.F[t])}
    const comp=new Map();for(let f=0;f<s.nf;f++)if(inner[f]){const r=find(f);if(!comp.has(r))comp.set(r,{fs:[]});comp.get(r).fs.push(f)}
    for(const c of comp.values()){ // 以包圍體積(有向體積)挑出腔體
      const set=new Set(c.fs);let v=0,o=[0,0,0],n=0;for(let t=0;t<s.F.length;t++)if(set.has(s.F[t])){o=add(o,get(s.P,s.T[3*t]));n++}o=mul(o,1/n);
      for(let t=0;t<s.F.length;t++)if(set.has(s.F[t]))v-=dot(sub(get(s.P,s.T[3*t]),o),cross(sub(get(s.P,s.T[3*t+1]),o),sub(get(s.P,s.T[3*t+2]),o)))/6;
      if(c.fs.length>1||v>0){if(!best||v>best.v)best={v,set,si}}}
  };
  solids.forEach((s,si)=>{if(!s.open)flipIn(s);s.bvh=new BVH(s.P,s.T);if(s.open)return;if((Ro[si]&&Ro[si]!=='wall')||Object.values(Ro).filter(r=>r==='wall').length>1)return;if(solids.length>1){const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<s.P.length;i++){const k=i%3;lo[k]=Math.min(lo[k],s.P[i]);hi[k]=Math.max(hi[k],s.P[i])}const z=sub(hi,lo);if(len(z)<D*.3||Math.min(...z)<D*.05)return;
    const c=mul(add(lo,hi),.5);let h=0;for(let i=0;i<20;i++){const y=1-(i+.5)/10,q=Math.sqrt(1-y*y),a=i*2.39996;if(s.bvh.ray(c,[q*Math.cos(a),y,q*Math.sin(a)]))h++}if(h<11)return}inside(s,si)});
  const bigV=(hi[0]-lo[0])*(hi[1]-lo[1])*(hi[2]-lo[2]);let mode,src,keep,flip=1;
  let loose1=false;const single=best,gaps=[],inn=new Set(),dev=new Set(),H=solids.length>1||best?boltHoles(solids):[],BP=solids.length>1?boltPairs(H):new Set();
  if(solids.length>1&&M){let u=unite(solids,M,D,Ro,inn,gaps);if(u){best=null;u.bvh=new BVH(u.P,u.T);inside(u,-1);
    // 腔內的層架、加熱器、載台等不是腔壁,拿掉後重做一次
    if(best&&best.v>bigV*.04){for(const i of innards(u,best.set,solids,Ro))inn.add(i);for(const i of devices(u,best.set,solids,Ro))dev.add(i);if(inn.size+dev.size){const b0=best,u0=u;gaps.length=0;u=unite(solids,M,D,Ro,new Set([...inn,...dev]),gaps);best=null;if(u){u.bvh=new BVH(u.P,u.T);inside(u,-1)}if(!best||best.v<b0.v*.8){best=b0;u=u0;inn.clear();dev.clear()}}}
    if(best&&!focus)loose1=openness(u,best.set)>.06;if(best&&best.v>bigV*.04&&!(single&&single.v>best.v*1.02))asm=tidy(u,best.set,solids,D,Ro,single&&single.v>bigV*.04?single.si:-1,BP);else best=single}}
  if(!asm&&best&&best.v>bigV*.04){const q=solids[best.si];q.own=new Int32Array(q.nf).fill(best.si);asm=tidy(q,best.set,solids,D,Ro)}
  // 機台外罩、機架圍出的空間通常比腔體大但到處是開口,真空腔則除了接管口以外是封閉的:找不到腔體或找到的空間敞開時,逐群再找一次
  if(!focus&&solids.length>5&&M&&(!asm||loose1)){const R=[],W=Object.keys(Ro).filter(i=>Ro[i]==='wall').map(Number);for(const g of nests(solids,D)){if(W.some(i=>!g.has(i)))continue;let s;try{s=extractSkin(meshes,M,Ru,g)}catch{continue}if(s.mode==='wall'&&s.volume>5e5&&s.openings.length&&!s.doubt.some(d=>/plate|loop|open/.test(d.code))&&(!asm||s.volume>best.v*.02))R.push([s,g.size])}
    R.sort((a,b)=>b[0].volume-a[0].volume);if(R.length){const[s,n]=R[0];s.warnings.unshift(`這是整機模型：已選出其中封閉的腔體（約 ${(s.volume/1e6).toFixed(0)} L）來分析，機架、外罩等其他 ${meshes.length-n} 個零件只當附件顯示。若選錯，請在零件頁指定腔壁。`);if(R[1]&&R[1][0].volume>s.volume*.4)s.doubt.push({code:'choice',text:`檔案裡有 ${R.length} 個可能的腔體，目前選了最大的一個，請確認。`,solids:s.parts.filter(p=>p.role==='wall').map(p=>p.i)});return s}
    }
  if(asm){mode='wall';src=asm.src;keep=asm.keep;flip=-1}
  else if(best&&best.v>bigV*0.04){mode='wall';src=solids[best.si];keep=best.set;flip=-1}
  else{const op=solids.filter(s=>s.open).sort((a,b)=>b.F.length-a.F.length)[0];
    if(op){mode='surface';src=op;if(op.vol<0)flip=-1}else{mode='envelope';src=solids.slice().sort((a,b)=>Math.abs(b.vol)-Math.abs(a.vol))[0]}
    keep=new Set(Array.from({length:src.nf},(_,i)=>i));
    if(mode==='envelope')warnings.push('模型沒有偵測到內部空腔，已把外形當作腔體外表面，並依設定厚度向內薄殼化。若原檔是分開的板件，請先在 CAD 布林合併成一個實體再匯出。');
    if(mode==='surface')warnings.push('模型是曲面(非實體),厚度無法量測，請自行輸入。')}
  // 重新編號：法向一律朝腔外
  const own=[],P=[],T=[],F=[],vm=new Map(),fm=new Map();const vi=v=>{let k=vm.get(v);if(k===undefined){k=P.length/3;vm.set(v,k);P.push(src.P[3*v],src.P[3*v+1],src.P[3*v+2])}return k};
  for(let t=0;t<src.F.length;t++)if(keep.has(src.F[t])){const f=src.F[t];if(!fm.has(f))fm.set(f,fm.size);const a=vi(src.T[3*t]),b=vi(src.T[3*t+1]),c=vi(src.T[3*t+2]);if(flip>0)T.push(a,b,c);else T.push(a,c,b);F.push(fm.get(f));own.push(asm?asm.src.own2[t]:-1)}
  const faces=Array.from({length:fm.size},(_,i)=>({id:i,area:0,n:[0,0,0],c:[0,0,0],th:[],tk:[],lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30],curv:[]}));
  let thick=0,thickVar=0,totA=0;
  for(let t=0;t<F.length;t++){const f=faces[F[t]],nn=triN(P,T,t),A=len(nn)/2,n=norm(nn);f.area+=A;f.n=add(f.n,mul(nn,.5));
    for(let j=0;j<3;j++){const p=get(P,T[3*t+j]);f.c=add(f.c,mul(p,A/3));for(let k=0;k<3;k++){f.lo[k]=Math.min(f.lo[k],p[k]);f.hi[k]=Math.max(f.hi[k],p[k])}}
    if(mode==='wall')for(const[p,w]of samples(P,T,t,cell)){const r=(asm?solids[own[t]]:src).bvh.ray(p,n,asm?.02:tol*5);if(r){f.th.push([r.t,w]);if(asm)f.tk.push([p,r.t,w])}}}
  // 曲率半徑
  const em=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3],k=ekey(a,b),o=em.get(k);if(o===undefined)em.set(k,t);else if(F[o]===F[t]){
    const n1=norm(triN(P,T,o)),n2=norm(triN(P,T,t)),s=Math.min(1,len(sub(n1,n2))/2),ang=2*Math.asin(s);if(ang>0.02){const e=norm(sub(get(P,b),get(P,a)));let d=sub(cen(P,T,t),cen(P,T,o));d=sub(d,mul(e,dot(d,e)));f0(faces[F[t]],len(d)/ang*1.5,len(sub(get(P,b),get(P,a))))}}}
  function f0(f,R,w){f.curv.push([R,w])}
  // 半徑:位置對法向的迴歸 p = c + R·n(圓柱、球面都成立)
  const ft=faces.map(()=>[]);F.forEach((f,t)=>ft[f].push(t));const rfit=f=>{let W=0,mp=[0,0,0],mn=[0,0,0];const L=ft[f.id].map(t=>{const n=triN(P,T,t),w=len(n);return[norm(n),cen(P,T,t),w]});for(const[n,p,w]of L){W+=w;mp=add(mp,mul(p,w));mn=add(mn,mul(n,w))}mp=mul(mp,1/W);mn=mul(mn,1/W);let a=0,b=0;for(const[n,p,w]of L)for(let k=0;k<3;k++){a+=w*(n[k]-mn[k])*(p[k]-mp[k]);b+=w*(n[k]-mn[k])**2}return b>W*1e-5?Math.abs(a/b):wmedian(f.curv)};
  for(const f of faces){totA+=f.area;f.c=mul(f.c,1/f.area);const pl=len(f.n)/f.area;f.planar=pl>0.9995;f.n=norm(f.n);
    f.R=f.planar?null:rfit(f);f.kind=f.planar?'平面':'曲面';
    f.t0=null;if(f.th.length){const m=wmedian(f.th),q=wmedian(f.th,.35);f.t0=Math.round((q<m*.6?q:m)*100)/100} /* 厚薄各半時取薄的 */if(f.t0)for(const[v,w]of f.th)if(v>1.6*f.t0)thickVar+=w;delete f.th;delete f.curv}
  // 小面(倒角、凸緣側面)的厚度不超過相鄰主板,避免把側向量到的長度當板厚
  {const nb=faces.map(()=>0);const area=faces.reduce((a,f)=>a+f.area,0);for(let t=0,e=new Map();t<F.length;t++)for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=e.get(k);if(o===undefined)e.set(k,t);else if(F[o]!==F[t]){const a=faces[F[o]],b=faces[F[t]];if(b.area>area*.02)nb[a.id]=Math.max(nb[a.id],b.t0||0);if(a.area>area*.02)nb[b.id]=Math.max(nb[b.id],a.t0||0)}}for(const f of faces)if(f.area<area*.02&&nb[f.id]&&f.t0>nb[f.id])f.t0=nb[f.id]}
  // 開口環
  const dir=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3],k=ekey(a,b);if(dir.has(k))dir.set(k,null);else dir.set(k,[a,b])}
  const nx=new Map();for(const e of dir.values())if(e)nx.set(e[0],e[1]);const loops=[];
  while(nx.size){const s=nx.keys().next().value;let v=s;const L=[];while(nx.has(v)){L.push(v);const w=nx.get(v);nx.delete(v);v=w}if(v===s&&L.length>2)loops.push(L)}
  const covIdx=new Set(),srcIdx=asm?null:solids.indexOf(src);
  const openings=loops.map(L=>{const pts=L.map(v=>get(P,v));let per=0,c=[0,0,0];pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],l=len(sub(q,p));per+=l;c=add(c,mul(add(p,q),l/2))});c=mul(c,1/per);
    let a=[0,0,0];pts.forEach((p,i)=>a=add(a,cross(sub(p,c),sub(pts[(i+1)%pts.length],c))));const A=len(a)/2,n=mul(norm(a),-1),r=pts.map(p=>len(sub(p,c))),rm=r.reduce((x,y)=>x+y)/r.length;
    const eq=Math.max(...r)-Math.min(...r)<0.04*rm&&A>2.6*rm*rm;let u=norm(sub(pts[1],pts[0])),w=cross(n,u);
    // 矩形門用最長邊方向估長寬
    let bl=0;pts.forEach((p,i)=>{const e=sub(pts[(i+1)%pts.length],p),l=len(e);if(l>bl){bl=l;u=norm(e);w=cross(n,u)}});const round=eq&&bl<.62*rm;const ex=d=>{const x=pts.map(p=>dot(p,d));return Math.max(...x)-Math.min(...x)};
    const ex3=k=>[Math.max(...pts.map(p=>p[k]))-Math.min(...pts.map(p=>p[k]))];const s=[ex(u),ex(w)].sort((x,y)=>y-x),ua=ex(u)>=ex(w)?u:w;let cover=null,win,gap;const wt=faces.reduce((b,f)=>f.planar&&dot(f.n,n)>.99&&Math.abs(dot(sub(f.c,c),n))<1?f.t0||0:b,0);
    if(asm){const q=asm.covers.filter(x=>dot(x.n,n)>.98&&!x.on&&(-dot(c,n)-x.at<=wt+4||(-dot(c,n)-x.at<=x.depth+4&&[0,1,2].every(k=>Math.abs(n[k])>.9||solids[x.solid].box.size[k]<=2.2*Math.max(...ex3(k))+60)))&&[0,1,2].every(k=>Math.abs(n[k])>.9||(c[k]>=x.lo[k]-1&&c[k]<=x.hi[k]+1))).sort((x,y)=>y.at-x.at)[0];if(q){cover=q.t;gap=-dot(c,n)-q.at;win=q.win&&{...q.win,n:q.nwin};if(win){const m=pts.map(p=>[dot(p,ua),dot(p,cross(n,ua))]),mid=k=>(Math.min(...m.map(x=>x[k]))+Math.max(...m.map(x=>x[k])))/2,c0=round?[dot(c,ua),dot(c,cross(n,ua))]:[mid(0),mid(1)];
      // 窗孔在開口平面上的位置與大小(可見玻璃面的投影)
      win.holes=q.wins.map(g=>{const U=g.pv.map(p=>dot(p,ua)),V=g.pv.map(p=>dot(p,cross(n,ua))),[u0,u1,v0,v1]=[Math.min(...U),Math.max(...U),Math.min(...V),Math.max(...V)],x=(u0+u1)/2-c0[0],y=(v0+v1)/2-c0[1],a=u1-u0,b=v1-v0;return g.round?{x,y,d:(a+b)/2}:{x,y,a,b,r:Math.sqrt(Math.max(0,a*b-g.A)/(4-Math.PI))}})}covIdx.add(q.solid);for(const x of asm.covers)if(x.on===q)covIdx.add(x.solid)}}
    if(cover===null&&solids.length>1)solids.forEach((o,oi)=>{if(o===src||(asm&&(asm.src.own2.includes(oi)||inn.has(oi)||dev.has(oi)||asm.covers.some(c=>c.solid===oi)))||(Ro[oi]&&!/cover|glass/.test(Ro[oi])))return;const back=sub(c,mul(n,1)),h=o.bvh.ray(back,n,1e-6,asm?wt+4:rm*2+60);if(h){const h2=o.bvh.ray(add(back,mul(n,h.t+tol*20)),n,1e-6);if(h2&&h2.t<Math.max(40,rm*2.4)){cover=Math.round((h2.t+tol*20)*100)/100;covIdx.add(oi)}}});
    return{verts:L,c,n,area:A,round,d:round?2*rm:2*Math.sqrt(A/Math.PI),a:s[0],b:s[1],ua,cover,win,wt,gap}});
  // 門框:開口邊緣外伸的法蘭斷面 {w 外伸寬, t 厚}。門不幫忙撐,開口邊的剛性要靠它
  if(asm){const tn=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3],k=ekey(a,b);tn.has(k)?tn.set(k,-1):tn.set(k,t)}
    const body=solids.filter((_,i)=>!covIdx.has(i)),deep=(p,d)=>{let t=.2;for(let it=0;it<12;it++){let far=0;const q=add(p,mul(d,t+.05));for(const s of body){const h=s.bvh.ray(q,d,1e-6);if(h&&dot(triN(s.P,s.T,h.tri),d)>0)far=Math.max(far,h.t)}if(!far)break;t+=far+.05}return t},med=a=>a.sort((x,y)=>x-y)[a.length-1>>1];
    for(const o of openings){if(!o.cover)continue;const m=o.verts.length,E=o.verts.map((v,i)=>[v,o.verts[(i+1)%m]]).map(([a,b])=>({a:get(P,a),b:get(P,b),t:tn.get(ekey(a,b))})).filter(e=>e.t>=0).sort((x,y)=>len(sub(y.b,y.a))-len(sub(x.b,x.a))).slice(0,16),W=[],H=[];let c=0;
      for(const e of E){const f=faces[F[e.t]],nw=norm(triN(P,T,e.t));if(Math.abs(dot(nw,o.n))>.5)continue;for(const q of E.length<9?[.23,.41,.77]:[.5]){c++;const p=add(e.a,mul(sub(e.b,e.a),q)),t0=f.t0||0,g=z=>deep(add(p,mul(o.n,z)),nw)-t0,ok=z=>g(z)>=8;let z0=null;for(const z of[-1,1,-3,3,-5,5])if(ok(z)){z0=z;break}if(z0===null)continue;let lo=z0,hi=z0;while(hi<90&&ok(hi+2))hi+=2;while(lo>-90&&ok(lo-2))lo-=2;H.push(hi-lo+2);W.push(g((lo+hi)/2))}}
      if(c&&W.length>=c*.6)o.frame={w:Math.min(250,Math.round(med(W)*10)/10),t:Math.min(80,Math.round(med(H)))}}}
  // 量測開口端面外徑，用來辨識標準法蘭
  const tubes=asm&&solids.length>1?fitTubes(solids,openings,new Set([...own,...covIdx,...inn,...dev]),Ro):[];
  // 接管零件末端蓋著的小盲板或視窗片
  if(tubes.length)for(const o of openings){if(o.cover||!o.hole)continue;const p=add(o.c,add(mul(o.n,o.out-1),mul(norm(cross(o.n,[.3,.5,.8])),.01)));for(let i=0;i<solids.length;i++){const s=solids[i];if(tubes.includes(i)||own.includes(i)||covIdx.has(i)||Ro[i]||!s.box||Math.max(...s.box.size)>(o.fod||o.d*2)*1.5+20)continue;const b=[0,1,2].map(k=>(s.box.lo[k]+s.box.hi[k])/2-o.c[k]);if(len(sub(b,mul(o.n,dot(b,o.n))))>3)continue;let h=s.bvh.ray(p,o.n,1e-6,4),q=p;if(!h){q=sub(p,mul(o.n,Math.min(32,o.out*.7)));h=s.bvh.ray(q,o.n,1e-6,36)}if(!h)continue;const e=s.bvh.ray(add(q,mul(o.n,h.t+.01)),o.n,1e-6);if(e&&e.t<Math.max(20,o.d*.5)){o.cover=Math.round((e.t+.01)*100)/100;covIdx.add(i);break}}}
if(asm)for(const o of openings)if(o.out===undefined)o.out=Math.max(0,faces.reduce((b,f)=>f.planar&&dot(f.n,o.n)>.99&&Math.abs(dot(sub(f.c,o.c),o.n))<1?f.t0||0:b,0));
  for(const o of openings)if(o.round&&!o.fod){let R=0;const oc=add(o.c,mul(o.n,o.out||0)),C=new Map();for(let i=0;i<src.P.length;i+=3){const d=sub([src.P[i],src.P[i+1],src.P[i+2]],oc),x=dot(d,o.n);if(x<-7||x>8)continue;const r=Math.sqrt(Math.max(0,dot(d,d)-x*x));if(r<o.d*1.1+45){const k=Math.round(r*2);const q=C.get(k)||[0,0];q[0]++;q[1]=Math.max(q[1],r);C.set(k,q)}}for(const[k,[n,r]]of C)if(n+(C.get(k-1)?.[0]||0)>9&&r>R)R=r;o.fod=R>o.d*.54?Math.round(R*20)/10:0;const q=asm?patterns(o,H):[];if(q.length)o.pat=q}
  // 接管內徑直接取自圓形開口
  const v2f=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const v=T[3*t+j];if(!v2f.has(v))v2f.set(v,new Set());v2f.get(v).add(F[t])}
  for(const o of openings)if(o.round)for(const f of v2f.get(o.verts[0]))if(!faces[f].planar&&faces[f].R>o.d*.35&&faces[f].area<8*o.d*o.d&&!(faces[f].area>totA*.3&&o.d>D*.3)){faces[f].R=o.d/2;faces[f].tube=true}
  for(const o of openings)o.flush=o.round&&!o.hole&&!o.cover&&![...v2f.get(o.verts[0])].some(f=>faces[f].tube);
  const A0=faces.slice().sort((a,b)=>b.area-a.area);
  A0.forEach((f,i)=>{const ax=['X','Y','Z'],k=[0,1,2].sort((a,b)=>Math.abs(f.n[b])-Math.abs(f.n[a]))[0];f.main=f.area>totA*0.02;
    f.name=f.tube?`接管 Ø${Math.round(f.R*2)}`:f.planar?`${Math.abs(f.n[k])>.99?ax[k]+(f.n[k]>0?'+':'−')+' ':''}${f.main?'板':'小平面'}`:f.main?`筒身/曲面 R${Math.round(f.R)}`:`管壁/圓角 R${Math.round(f.R*10)/10}`;f.rank=i});
  const seen={};for(const f of A0){seen[f.name]=(seen[f.name]||0)+1;f.k=seen[f.name]}for(const f of faces)if(seen[f.name]>1)f.name+=' #'+f.k;
  if(thickVar>totA*0.06)warnings.push('STEP 內有局部加厚(法蘭、既有外部肋條等)。每個面採用該面的主要厚度計算，加厚處不計入，結果偏保守。');
  // 過小的開口(螺絲孔等)也一併封閉但不列出
  let V=0;for(let t=0;t<F.length;t++)V+=dot(get(P,T[3*t]),cross(get(P,T[3*t+1]),get(P,T[3*t+2])))/6;
  for(const o of openings)for(let i=0;i<o.verts.length;i++){V+=dot(o.c,cross(get(P,o.verts[(i+1)%o.verts.length]),get(P,o.verts[i])))/6}
  if(openings.length>40)warnings.push('開口數量偏多，請確認模型是否完整封閉。');
  doorFactors(openings);
  const bolts=BP.size;if(asm&&solids.length>1){const w=new Set(own),n=covIdx.size;warnings.push(`由 ${w.size} 個零件組成腔體（共 ${solids.length} 個實體）。${bolts?'有螺栓孔對位的零件之間視為螺栓鎖合，其餘接縫視為焊接。':w.size>1?'零件之間視為全滲透焊接。':''}${n?`另有 ${n} 個零件視為門、蓋板或視窗。`:''}`);if(openings.some(o=>o.win&&!o.win.k))warnings.push('門板上有視窗孔，但孔太靠近密封線或形狀無法計算，門板強度以整塊實心板估算，會偏樂觀，請另外確認。');if(openings.some(o=>o.win?.n>1))warnings.push('同一片門上有多個視窗：門板已計入所有窗孔，視窗玻璃只檢查跨距對厚度比最大的一片。')}
  // 厚實加工件:薄殼假設(厚/跨距 < 1/10)不成立時提醒
  {const m=faces.filter(f=>f.main&&f.t0),A=m.reduce((x,f)=>x+f.area,0),q=m.reduce((x,f)=>x+f.area*f.t0/Math.max(1,f.R?Math.min(2*f.R,1e9):[0,1,2].map(k=>f.hi[k]-f.lo[k]).sort((a,b)=>b-a)[1]),0)/(A||1);thick=q>.1?Math.round(q*100)/100:0;if(thick)warnings.push(`壁厚約為跨距的 ${Math.round(thick*100)}%，屬於厚實加工件。本工具用薄殼模型，厚壁的應力只能當參考（通常強度餘裕很大，重點改看蓋板、視窗與抽氣）。`)}
  if(!asm&&best&&solids.length>1)warnings.push(`組合件共 ${solids.length} 個實體：以「${src.name||'主體'}」為腔體，其餘視為蓋板/附件(有蓋住開口者已量取厚度)。`);
  solids.forEach(s=>{if(!s.box){const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<s.P.length;i++){const k=i%3;lo[k]=Math.min(lo[k],s.P[i]);hi[k]=Math.max(hi[k],s.P[i])}s.box={lo,hi,size:sub(hi,lo)}}});
  const fown0=faces.map(()=>-1);if(asm)F.forEach((f,t)=>fown0[f]=own[t]);
  const walls=new Set(asm?own:[srcIdx]),rb=asm?findRibs(solids,{P,T,F,faces,D},new Set([...walls,...covIdx]),Ro,fown0,openings,new Set([...inn,...dev,...tubes])):null;if(rb?.ribs.length)warnings.push(`外部肋條已轉成 ${rb.ribs.length} 組可修改的肋材（獨立零件 ${rb.idx.length} 支，與板一體 ${rb.whole} 道）。`);
  const isG=i=>/glass|window|viewport|quartz|acrylic|pmma|玻璃|視窗|觀察|石英|壓克力|亞克力/i.test(solids[i].name||''),glass=new Set([...covIdx].filter(i=>isG(i)||asm?.covers.some(c=>c.solid===i&&c.on))),ribS=new Set(rb?.idx||[]),tubeS=new Set([...tubes,...(rb?.flanges||[])]);
  const label=i=>`「${(solids[i].name||'零件 '+(i+1)).slice(0,24)}」${solids[i].box.size.map(x=>Math.round(x)).sort((a,b)=>b-a).join('×')}`,list=(L,n=4)=>L.slice(0,n).join('、')+(L.length>n?` 等 ${L.length} 件`:'');
  if(asm){const kind=rb.kinds;if(kind.length)warnings.push(`肋材斷面換算：${kind.join('；')}。`);
    for(let i=gaps.length-1;i>=0;i--)if(!walls.has(gaps[i].a)||!walls.has(gaps[i].b))gaps.splice(i,1);if(gaps.length)warnings.push(`有 ${gaps.length} 處零件間隙已視為焊合再判讀：${list(gaps.slice().sort((a,b)=>b.g-a.g).map(q=>`${label(q.a)} 與 ${label(q.b)} 間隙 ${q.g.toFixed(1)} mm`),3)}。請確認這些接縫實際會焊接或密封。`);
    if(inn.size)warnings.push(`腔內有 ${inn.size} 個零件不算腔壁也不計強度：${list([...inn].map(label))}。`);
    if(dev.size)warnings.push(`接在接管外的設備不算腔體，容積與強度都不含：${list([...dev].map(label))}。`);
    if(rb.lost.length)warnings.push(`有 ${rb.lost.length} 個長型零件貼在腔壁外側，但沒有轉成肋材，強度計算不含它們：${list(rb.lost.map(label))}。若是補強件，請自行在該板面新增相當的肋材。`);
    if(rb.sup.length)warnings.push(`有 ${rb.sup.length} 支長桿伸出腔體之外，當成機架或支撐，不計入強度：${list(rb.sup.map(label))}。`);
    if(rb.fused.length)warnings.push(`這些面的外側有一體的加厚或肋狀材料沒有轉成肋材，計算不含它們，結果可能偏保守（支腳、吊耳可不理會）：${list(rb.fused.map(f=>`${faces[f].name}（法向 ${faces[f].n.map(x=>x.toFixed(1)).join(', ')}）`))}。`);
    for(const[a,b]of rb.domes)if(walls.has(a))warnings.push(`${label(a)} 以法蘭面與 ${label(b)} 相接，形狀是圓頂，已併入腔體用薄殼計算（視為固接），不會另外列成門或蓋板。`);
    // 夠大卻接不上腔體的板件
const hole=openings.some(o=>!o.cover&&!o.round&&o.b>D*.12),far=!hole?[]:solids.map((_,i)=>i).filter(i=>!walls.has(i)&&!covIdx.has(i)&&!ribS.has(i)&&!tubeS.has(i)&&!inn.has(i)&&!Ro[i]&&solids[i].box.size.filter(x=>x>D*.2).length>1);if(far.length)warnings.push(`有 ${far.length} 個大型板件沒有接到腔體：${list(far.map(label))}。可能是零件間隙超過 1.5 mm 或位置不對，請檢查容積與開口是否正確。`)}
  const parts=solids.map((s,i)=>({i,size:s.box.size.map(x=>Math.round(x*10)/10),lo:s.box.lo,hi:s.box.hi,name:s.name,role:walls.has(i)?'wall':glass.has(i)||(covIdx.has(i)&&Ro[i]==='glass')?'glass':covIdx.has(i)?'cover':ribS.has(i)?'rib':tubeS.has(i)?'tube':'extra',user:!!Ru[i]}));
  for(const o of openings)if(o.cover){let b=null;for(const i of covIdx){const s=solids[i],c=mul(add(s.box.lo,s.box.hi),.5),d=sub(c,o.c),x=Math.abs(dot(d,o.n));if(len(sub(d,mul(o.n,dot(d,o.n))))<o.d*.6+5&&(!b||x<b.x))b={x,i}}if(b&&glass.has(b.i))o.glass=true}
  for(const p of parts)if(p.user&&Ru[p.i]!==p.role&&!(Ru[p.i]==='tube'&&p.role==='extra'))warnings.push(`零件 ${p.i+1} 指定為${{wall:'腔壁',cover:'門/蓋板',glass:'視窗',rib:'肋材'}[Ru[p.i]]||'附件'}，但幾何上接不到腔體，這次沒有採用。`);
  const doubt=doubts(solids,{P,T,faces},openings,i=>parts[i].role,Ro,{mode,lost:rb?.lost||[],label,colors:meshes.map(m=>m.color)});
  // 不同零件之間的共平面接縫 = 對接焊道
  const jm=new Map(),joints=new Set(),bolted=new Set(),fown=faces.map(()=>srcIdx??-1);if(asm)for(let t=0;t<F.length;t++){fown[F[t]]=own[t];for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=jm.get(k);if(o===undefined)jm.set(k,t);else if(F[o]!==F[t]&&own[o]!==own[t]){const k=[F[o],F[t]].sort((a,b)=>a-b).join('_');joints.add(k);if(BP.has(Math.min(own[o],own[t])+'_'+Math.max(own[o],own[t]))||(single&&single.v>bigV*.04&&(own[o]===single.si||own[t]===single.si)))bolted.add(k)}}}
  for(const f of faces)delete f.tk;const core=asm&&new Set([...walls,...covIdx,...ribS,...tubeS]);
  if(focus)for(const m of meshes)for(let i=0;i<m.position.length;i++){const k=i%3,x=m.position[i];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
  return{asm:!!asm&&walls.size>1,thick,parts,joints:[...joints],bolted:[...bolted],fown,ribs:rb?.ribs||[],ribMesh:rb?.idx||[],extraMesh:asm?solids.map((_,i)=>i).filter(i=>!core.has(i)):[],glass:parts.filter(p=>p.role==='glass').map(p=>p.i),reach:rb?.ribs.length?Math.max(...rb.ribs.map(r=>r.h))+8:0,P,T,F,faces,openings,mode,warnings,volume:Math.abs(V),area:totA,lo,hi,D,rot,doubt};
}
/** 真空面的邊界環(開口)總面積佔表面積的比例 */
function openness(u,set){const e=new Map();let A=0;for(let t=0;t<u.F.length;t++)if(set.has(u.F[t])){A+=len(triN(u.P,u.T,t))/2;for(let j=0;j<3;j++){const a=u.T[3*t+j],b=u.T[3*t+(j+1)%3],k=ekey(a,b);e.set(k,e.has(k)?null:[a,b])}}const nx=new Map();for(const q of e.values())if(q)nx.set(q[0],q[1]);let O=0;while(nx.size){const s=nx.keys().next().value;let v=s;const L=[];while(nx.has(v)){L.push(v);const w=nx.get(v);nx.delete(v);v=w}const o=get(u.P,L[0]);let a=[0,0,0];for(let i=0;i<L.length;i++)a=add(a,cross(sub(get(u.P,L[i]),o),sub(get(u.P,L[(i+1)%L.length]),o)));O+=len(a)/2}return O/A}
/** 整機模型:扣掉跨滿全機的機架與外罩板,剩下的零件依相鄰關係分群 */
function nests(solids,D){const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30],B=solids.map(s=>{const lo1=[1e30,1e30,1e30],hi1=[-1e30,-1e30,-1e30];for(let i=0;i<s.P.length;i++){const k=i%3,x=s.P[i];if(x<lo1[k])lo1[k]=x;if(x>hi1[k])hi1[k]=x}for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],lo1[k]);hi[k]=Math.max(hi[k],hi1[k])}return{lo:lo1,hi:hi1,z:sub(hi1,lo1)}}),ex=sub(hi,lo);
  const L=B.map((b,i)=>i).filter(i=>{const z=B[i].z;return!z.some((x,k)=>x>ex[k]*.78)&&!(Math.min(...z)<D*.015&&z.filter((x,k)=>x>ex[k]*.35).length>1&&Math.min(...z)<6)}),par=new Map(L.map(i=>[i,i])),find=i=>{while(par.get(i)!==i)i=par.get(i);return i};if(L.length===solids.length)return[];
  for(let a=0;a<L.length;a++)for(let b=0;b<a;b++){const p=B[L[a]],q=B[L[b]];if([0,1,2].every(k=>p.lo[k]<q.hi[k]+2&&p.hi[k]>q.lo[k]-2))par.set(find(L[a]),find(L[b]))}
  const G=new Map();for(const i of L){const r=find(i);if(!G.has(r))G.set(r,new Set());G.get(r).add(i)}
  return[...G.values()].filter(g=>[...g].some(i=>len(B[i].z)>D*.12)).sort((a,b)=>[...b].reduce((m,i)=>Math.max(m,len(B[i].z)),0)-[...a].reduce((m,i)=>Math.max(m,len(B[i].z)),0)).slice(0,5)}
const cen=(P,T,t)=>mul(add(add(get(P,T[3*t]),get(P,T[3*t+1])),get(P,T[3*t+2])),1/3);
