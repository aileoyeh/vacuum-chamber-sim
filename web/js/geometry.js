import{unite,tidy,findRibs,fitTubes,boltHoles,boltPairs,patterns}from'./assembly.js';
// 幾何處理:BVH、由 STEP 實體抽出「真空側內壁」、開口偵測、厚度量測
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]);
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const get=(P,i)=>[P[3*i],P[3*i+1],P[3*i+2]];

/** 三角形 BVH:最近點與射線查詢 */
export class BVH{
  constructor(P,T,ids){
    this.P=P;this.T=T;const n=ids?ids.length:T.length/3;this.ids=ids?Int32Array.from(ids):Int32Array.from({length:n},(_,i)=>i);
    this.nodes=[];const c=new Float64Array(T.length);
    for(const t of this.ids)for(let k=0;k<3;k++)c[3*t+k]=(P[3*T[3*t]+k]+P[3*T[3*t+1]+k]+P[3*T[3*t+2]+k])/3;
    this.c=c;if(n)this.build(0,n);
  }
  build(a,b){
    const{P,T,ids,c,nodes}=this,me=nodes.length,bb=[1e30,1e30,1e30,-1e30,-1e30,-1e30];nodes.push(null);
    for(let i=a;i<b;i++)for(let j=0;j<3;j++){const v=T[3*ids[i]+j];for(let k=0;k<3;k++){const x=P[3*v+k];if(x<bb[k])bb[k]=x;if(x>bb[k+3])bb[k+3]=x}}
    if(b-a<=6){nodes[me]={bb,a,b};return me}
    const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=a;i<b;i++)for(let k=0;k<3;k++){const x=c[3*ids[i]+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
    let ax=0;for(let k=1;k<3;k++)if(hi[k]-lo[k]>hi[ax]-lo[ax])ax=k;
    ids.subarray(a,b).sort((x,y)=>c[3*x+ax]-c[3*y+ax]);const m=(a+b)>>1;
    const l=this.build(a,m),r=this.build(m,b);nodes[me]={bb,l,r};return me;
  }
  closest(p){
    let best=1e30,bp=null,bt=-1;if(!this.nodes.length)return null;const st=[0];
    const d2=bb=>{let s=0;for(let k=0;k<3;k++){const v=p[k]<bb[k]?bb[k]-p[k]:p[k]>bb[k+3]?p[k]-bb[k+3]:0;s+=v*v}return s};
    while(st.length){const n=this.nodes[st.pop()];if(d2(n.bb)>=best)continue;
      if(n.l===undefined){for(let i=n.a;i<n.b;i++){const t=this.ids[i],q=closestTri(p,get(this.P,this.T[3*t]),get(this.P,this.T[3*t+1]),get(this.P,this.T[3*t+2])),d=sub(p,q),s=dot(d,d);if(s<best){best=s;bp=q;bt=t}}}
      else{const L=this.nodes[n.l],R=this.nodes[n.r];if(d2(L.bb)<d2(R.bb))st.push(n.r,n.l);else st.push(n.l,n.r)}}
    return{p:bp,d:Math.sqrt(best),t:bt};
  }
  /** 最近交點距離(> eps),無則 null */
  ray(o,d,eps=1e-6,max=1e30){
    let best=max,bt=-1;if(!this.nodes.length)return null;const st=[0],inv=d.map(x=>1/(x||1e-300));
    while(st.length){const n=this.nodes[st.pop()],bb=n.bb;let t0=0,t1=best;
      for(let k=0;k<3;k++){let a=(bb[k]-1e-7-o[k])*inv[k],b=(bb[k+3]+1e-7-o[k])*inv[k];if(a>b){const x=a;a=b;b=x}if(a>t0)t0=a;if(b<t1)t1=b}
      if(t0>t1)continue;
      if(n.l===undefined){for(let i=n.a;i<n.b;i++){const t=this.ids[i],a=get(this.P,this.T[3*t]),e1=sub(get(this.P,this.T[3*t+1]),a),e2=sub(get(this.P,this.T[3*t+2]),a),h=cross(d,e2),det=dot(e1,h);
        if(Math.abs(det)<1e-14)continue;const s=sub(o,a),u=dot(s,h)/det;if(u<-1e-9||u>1+1e-9)continue;const q=cross(s,e1),v=dot(d,q)/det;if(v<-1e-9||u+v>1+1e-9)continue;const w=dot(e2,q)/det;if(w>eps&&w<best){best=w;bt=t}}}
      else st.push(n.l,n.r)}
    return bt<0?null:{t:best,tri:bt};
  }
}
function closestTri(p,a,b,c){
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;
  const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;
  const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return add(a,mul(ab,d1/(d1-d3)));
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;
  const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return add(a,mul(ac,d2/(d2-d6)));
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return add(b,mul(sub(c,b),(d4-d3)/(d4-d3+d5-d6)));
  const k=1/(va+vb+vc);return add(a,add(mul(ab,vb*k),mul(ac,vc*k)));
}
export const ekey=(a,b)=>a<b?a*67108864+b:b*67108864+a;

/** 將 occt 輸出的單一實體頂點焊合 */
function weld(m,tol){
  const p=m.position,map=new Map(),P=[],re=new Int32Array(p.length/3),q=1/tol;
  for(let i=0;i<re.length;i++){const x=p[3*i],y=p[3*i+1],z=p[3*i+2],X=Math.floor(x*q),Y=Math.floor(y*q),Z=Math.floor(z*q);let f=-1;
    for(let a=-1;a<2&&f<0;a++)for(let b=-1;b<2&&f<0;b++)for(let c=-1;c<2;c++){const k=map.get((X+a)+','+(Y+b)+','+(Z+c));if(k!==undefined&&Math.hypot(P[3*k]-x,P[3*k+1]-y,P[3*k+2]-z)<tol){f=k;break}}
    if(f<0){f=P.length/3;P.push(x,y,z);map.set(X+','+Y+','+Z,f)}re[i]=f}
  const T=[],F=[];m.faces.forEach((fc,k)=>{for(let t=fc.first;t<=fc.last;t++){const a=re[m.index[3*t]],b=re[m.index[3*t+1]],c=re[m.index[3*t+2]];if(a!==b&&b!==c&&a!==c){T.push(a,b,c);F.push(k)}}});
  return{P,T,F};
}
const triN=(P,T,t)=>{const a=get(P,T[3*t]);return cross(sub(get(P,T[3*t+1]),a),sub(get(P,T[3*t+2]),a))};
const wmedian=(arr)=>{arr.sort((a,b)=>a[0]-b[0]);const s=arr.reduce((x,y)=>x+y[1],0);let c=0;for(const[v,w]of arr){c+=w;if(c>=s/2)return v}return arr.length?arr.at(-1)[0]:0};
/** 三角形內取樣點(大三角形取較多) */
function samples(P,T,t,cell){const a=get(P,T[3*t]),b=get(P,T[3*t+1]),c=get(P,T[3*t+2]),A=len(triN(P,T,t))/2,n=Math.min(6,Math.max(1,Math.round(Math.sqrt(A)/cell))),o=[];
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){const u=(i+1/3)/n,v=(j+1/3)/n;o.push(add(a,add(mul(sub(b,a),u),mul(sub(c,a),v))))}return o.map(p=>[p,A/o.length])}

/** 主流程：從多實體網格抽出真空側壁面 */
export function extractSkin(meshes,M,Ro={}){
  const warnings=[];let lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
  for(const m of meshes)for(let i=0;i<m.position.length;i++){const k=i%3,x=m.position[i];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
  const D=len(sub(hi,lo)),tol=D*2e-6,cell=D/25;
  const solids=meshes.map(m=>{const w=weld(m,tol);
    let vol=0;const cnt=new Map();for(let t=0;t<w.F.length;t++){vol+=dot(get(w.P,w.T[3*t]),cross(get(w.P,w.T[3*t+1]),get(w.P,w.T[3*t+2])))/6;for(let j=0;j<3;j++){const k=ekey(w.T[3*t+j],w.T[3*t+(j+1)%3]);cnt.set(k,(cnt.get(k)||0)+1)}}
    let open=0;for(const c of cnt.values())if(c===1)open++;
    return{...w,name:m.name,vol,open:open/cnt.size>0.002,nf:m.faces.length}});
  let best=null,asm=null;
  const flipIn=s=>{if(s.vol<0)for(let t=0;t<s.F.length;t++){const x=s.T[3*t+1];s.T[3*t+1]=s.T[3*t+2];s.T[3*t+2]=x}};
  const inside=(s,si)=>{const hit=new Float64Array(s.nf),area=new Float64Array(s.nf);
    for(let t=0;t<s.F.length;t++){const n=norm(triN(s.P,s.T,t)),u=norm(cross(n,Math.abs(n[0])<.7?[1,0,0]:[0,1,0])),v=cross(n,u),
      rays=[n];for(let k=0;k<6;k++)rays.push(add(mul(n,.5),add(mul(u,.866*Math.cos(k*Math.PI/3+.3)),mul(v,.866*Math.sin(k*Math.PI/3+.3)))));
      // 被包圍程度：法向 + 6 條傾斜射線打到自身的比例
      for(const[p,w]of samples(s.P,s.T,t,solids.length>1?cell*2:cell)){area[s.F[t]]+=w;let h=0,ms=0;for(const d of rays){if(s.bvh.ray(p,d,tol*5))h++;else if(++ms>3&&solids.length>1)break}hit[s.F[t]]+=w*h/7}}
    const inner=Array.from(hit,(h,i)=>h>area[i]*0.6);
    // 內壁面的連通元件
    const e2f=new Map(),par=Array.from({length:s.nf},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i};
    for(let t=0;t<s.F.length;t++)if(inner[s.F[t]])for(let j=0;j<3;j++){const k=ekey(s.T[3*t+j],s.T[3*t+(j+1)%3]),o=e2f.get(k);if(o===undefined)e2f.set(k,s.F[t]);else par[find(o)]=find(s.F[t])}
    const comp=new Map();for(let f=0;f<s.nf;f++)if(inner[f]){const r=find(f);if(!comp.has(r))comp.set(r,{fs:[],area:0});const c=comp.get(r);c.fs.push(f);c.area+=area[f]}
    for(const c of comp.values()){ // 以包圍體積(有向體積)挑出腔體
      const set=new Set(c.fs);let v=0,o=[0,0,0],n=0;for(let t=0;t<s.F.length;t++)if(set.has(s.F[t])){o=add(o,get(s.P,s.T[3*t]));n++}o=mul(o,1/n);
      for(let t=0;t<s.F.length;t++)if(set.has(s.F[t]))v-=dot(sub(get(s.P,s.T[3*t]),o),cross(sub(get(s.P,s.T[3*t+1]),o),sub(get(s.P,s.T[3*t+2]),o)))/6;
      if(c.fs.length>1||v>0){if(!best||v>best.v)best={v,set,si}}}
  };
  solids.forEach((s,si)=>{s.bvh=new BVH(s.P,s.T);if(s.open)return;flipIn(s);if((Ro[si]&&Ro[si]!=='wall')||Object.values(Ro).filter(r=>r==='wall').length>1)return;if(solids.length>1){const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<s.P.length;i++){const k=i%3;lo[k]=Math.min(lo[k],s.P[i]);hi[k]=Math.max(hi[k],s.P[i])}const z=sub(hi,lo);if(len(z)<D*.3||Math.min(...z)<D*.05)return;
    const c=mul(add(lo,hi),.5);let h=0;for(let i=0;i<20;i++){const y=1-(i+.5)/10,q=Math.sqrt(1-y*y),a=i*2.39996;if(s.bvh.ray(c,[q*Math.cos(a),y,q*Math.sin(a)]))h++}if(h<11)return}inside(s,si)});
  const bigV=(hi[0]-lo[0])*(hi[1]-lo[1])*(hi[2]-lo[2]);let mode,src,keep,flip=1;
  const single=best;
  if(solids.length>1&&M){const u=unite(solids,M,D,Ro);if(u){best=null;u.bvh=new BVH(u.P,u.T);inside(u,-1);if(best&&best.v>bigV*.04&&!(single&&single.v>best.v*1.02))asm=tidy(u,best.set,solids,D,Ro,single&&single.v>bigV*.04?single.si:-1);else best=single}}
  if(!asm&&best&&best.v>bigV*.04){const q=solids[best.si];q.own=new Int32Array(q.nf).fill(best.si);asm=tidy(q,best.set,solids,D,Ro)}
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
  const faces=Array.from({length:fm.size},(_,i)=>({id:i,area:0,n:[0,0,0],c:[0,0,0],th:[],lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30],curv:[]}));
  let thick=0,thickVar=0,totA=0;
  for(let t=0;t<F.length;t++){const f=faces[F[t]],nn=triN(P,T,t),A=len(nn)/2,n=norm(nn);f.area+=A;f.n=add(f.n,mul(nn,.5));
    for(let j=0;j<3;j++){const p=get(P,T[3*t+j]);f.c=add(f.c,mul(p,A/3));for(let k=0;k<3;k++){f.lo[k]=Math.min(f.lo[k],p[k]);f.hi[k]=Math.max(f.hi[k],p[k])}}
    if(mode==='wall')for(const[p,w]of samples(P,T,t,cell)){const r=(asm?solids[own[t]]:src).bvh.ray(p,n,asm?.02:tol*5);if(r)f.th.push([r.t,w])}}
  // 曲率半徑
  const em=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3],k=ekey(a,b),o=em.get(k);if(o===undefined)em.set(k,t);else if(F[o]===F[t]){
    const n1=norm(triN(P,T,o)),n2=norm(triN(P,T,t)),s=Math.min(1,len(sub(n1,n2))/2),ang=2*Math.asin(s);if(ang>0.02){const e=norm(sub(get(P,b),get(P,a)));let d=sub(cen(P,T,t),cen(P,T,o));d=sub(d,mul(e,dot(d,e)));f0(faces[F[t]],len(d)/ang*1.5,len(sub(get(P,b),get(P,a))))}}}
  function f0(f,R,w){f.curv.push([R,w])}
  // 半徑:位置對法向的迴歸 p = c + R·n(圓柱、球面都成立)
  const ft=faces.map(()=>[]);F.forEach((f,t)=>ft[f].push(t));const rfit=f=>{let W=0,mp=[0,0,0],mn=[0,0,0];const L=ft[f.id].map(t=>{const n=triN(P,T,t),w=len(n);return[norm(n),cen(P,T,t),w]});for(const[n,p,w]of L){W+=w;mp=add(mp,mul(p,w));mn=add(mn,mul(n,w))}mp=mul(mp,1/W);mn=mul(mn,1/W);let a=0,b=0;for(const[n,p,w]of L)for(let k=0;k<3;k++){a+=w*(n[k]-mn[k])*(p[k]-mp[k]);b+=w*(n[k]-mn[k])**2}return b>W*1e-5?Math.abs(a/b):wmedian(f.curv)};
  for(const f of faces){totA+=f.area;f.c=mul(f.c,1/f.area);const pl=len(f.n)/f.area;f.planar=pl>0.9995;f.n=norm(f.n);
    f.R=f.planar?null:rfit(f);f.kind=f.planar?'平面':'曲面';
    f.t0=f.th.length?Math.round(wmedian(f.th)*100)/100:null;if(f.t0)for(const[v,w]of f.th)if(v>1.6*f.t0)thickVar+=w;delete f.th;delete f.curv}
  // 小面(倒角、凸緣側面)的厚度不超過相鄰主板,避免把側向量到的長度當板厚
  {const nb=faces.map(()=>0);const area=faces.reduce((a,f)=>a+f.area,0);for(let t=0,e=new Map();t<F.length;t++)for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=e.get(k);if(o===undefined)e.set(k,t);else if(F[o]!==F[t]){const a=faces[F[o]],b=faces[F[t]];if(b.area>area*.02)nb[a.id]=Math.max(nb[a.id],b.t0||0);if(a.area>area*.02)nb[b.id]=Math.max(nb[b.id],a.t0||0)}}for(const f of faces)if(f.area<area*.02&&nb[f.id]&&f.t0>nb[f.id])f.t0=nb[f.id]}
  // 開口環
  const dir=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3],k=ekey(a,b);if(dir.has(k))dir.set(k,null);else dir.set(k,[a,b])}
  const nx=new Map();for(const e of dir.values())if(e)nx.set(e[0],e[1]);const loops=[];
  while(nx.size){const s=nx.keys().next().value;let v=s;const L=[];while(nx.has(v)){L.push(v);const w=nx.get(v);nx.delete(v);v=w}if(v===s&&L.length>2)loops.push(L)}
  const covIdx=new Set(),srcIdx=asm?null:solids.indexOf(src),H=asm?boltHoles(solids):[],BP=asm&&solids.length>1?boltPairs(H):new Set();
  const openings=loops.map(L=>{const pts=L.map(v=>get(P,v));let per=0,c=[0,0,0];pts.forEach((p,i)=>{const q=pts[(i+1)%pts.length],l=len(sub(q,p));per+=l;c=add(c,mul(add(p,q),l/2))});c=mul(c,1/per);
    let a=[0,0,0];pts.forEach((p,i)=>a=add(a,cross(sub(p,c),sub(pts[(i+1)%pts.length],c))));const A=len(a)/2,n=mul(norm(a),-1),r=pts.map(p=>len(sub(p,c))),rm=r.reduce((x,y)=>x+y)/r.length;
    const round=Math.max(...r)-Math.min(...r)<0.04*rm&&A>2.6*rm*rm;let u=norm(sub(pts[1],pts[0])),w=cross(n,u);
    // 矩形門用最長邊方向估長寬
    let bl=0;pts.forEach((p,i)=>{const e=sub(pts[(i+1)%pts.length],p),l=len(e);if(l>bl){bl=l;u=norm(e);w=cross(n,u)}});const ex=d=>{const x=pts.map(p=>dot(p,d));return Math.max(...x)-Math.min(...x)};
    const s=[ex(u),ex(w)].sort((x,y)=>y-x),ua=ex(u)>=ex(w)?u:w;let cover=null,win;const wt=faces.reduce((b,f)=>f.planar&&dot(f.n,n)>.99&&Math.abs(dot(sub(f.c,c),n))<1?f.t0||0:b,0);
    if(asm){const q=asm.covers.filter(x=>dot(x.n,n)>.98&&!x.on&&-dot(c,n)-x.at<=wt+4&&[0,1,2].every(k=>Math.abs(n[k])>.9||(c[k]>=x.lo[k]-1&&c[k]<=x.hi[k]+1))).sort((x,y)=>y.at-x.at)[0];if(q){cover=q.t;win=q.win;covIdx.add(q.solid);for(const x of asm.covers)if(x.on===q)covIdx.add(x.solid)}}
    if(cover===null&&solids.length>1)solids.forEach((o,oi)=>{if(o===src||(asm&&(asm.src.own2.includes(oi)||asm.covers.some(c=>c.solid===oi)))||(Ro[oi]&&!/cover|glass/.test(Ro[oi])))return;const back=sub(c,mul(n,1)),h=o.bvh.ray(back,n,1e-6,asm?wt+4:rm*2+60);if(h){const h2=o.bvh.ray(add(back,mul(n,h.t+tol*20)),n,1e-6);if(h2){cover=Math.round((h2.t+tol*20)*100)/100;covIdx.add(oi)}}});
    return{verts:L,c,n,area:A,round,d:round?2*rm:2*Math.sqrt(A/Math.PI),a:s[0],b:s[1],ua,cover,win}});
  // 量測開口端面外徑，用來辨識標準法蘭
  const tubes=asm&&solids.length>1?fitTubes(solids,openings,new Set([...own,...covIdx]),Ro):[];if(asm)for(const o of openings)if(o.out===undefined)o.out=Math.max(0,faces.reduce((b,f)=>f.planar&&dot(f.n,o.n)>.99&&Math.abs(dot(sub(f.c,o.c),o.n))<1?f.t0||0:b,0));
  for(const o of openings)if(o.round&&!o.fod){let R=0;const oc=add(o.c,mul(o.n,o.out||0));for(let i=0;i<src.P.length;i+=3){const d=sub([src.P[i],src.P[i+1],src.P[i+2]],oc),x=dot(d,o.n);if(x<-7||x>2)continue;const r=Math.sqrt(Math.max(0,dot(d,d)-x*x));if(r<o.d*1.1+45&&r>R)R=r}o.fod=R>o.d*.54?Math.round(R*20)/10:0;const q=patterns(o,H);if(q.length)o.pat=q}
  // 接管內徑直接取自圓形開口
  const v2f=new Map();for(let t=0;t<F.length;t++)for(let j=0;j<3;j++){const v=T[3*t+j];if(!v2f.has(v))v2f.set(v,new Set());v2f.get(v).add(F[t])}
  for(const o of openings)if(o.round)for(const f of v2f.get(o.verts[0]))if(!faces[f].planar&&faces[f].R>o.d*.35&&faces[f].area<8*o.d*o.d){faces[f].R=o.d/2;faces[f].tube=true}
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
  const bolts=BP.size;if(asm&&solids.length>1){const w=new Set(own),n=covIdx.size;warnings.push(`由 ${w.size} 個零件組成腔體（共 ${solids.length} 個實體）。${bolts?'有螺栓孔對位的零件之間視為螺栓鎖合，其餘接縫視為焊接。':w.size>1?'零件之間視為全滲透焊接。':''}${n?`另有 ${n} 個零件視為門、蓋板或視窗。`:''}`);if(asm.covers.some(c=>c.win))warnings.push('門板上有視窗孔，門板強度以整塊實心板估算，會偏樂觀，請另外確認。')}
  // 厚實加工件:薄殼假設(厚/跨距 < 1/10)不成立時提醒
  {const m=faces.filter(f=>f.main&&f.t0),A=m.reduce((x,f)=>x+f.area,0),q=m.reduce((x,f)=>x+f.area*f.t0/Math.max(1,f.R?Math.min(2*f.R,1e9):[0,1,2].map(k=>f.hi[k]-f.lo[k]).sort((a,b)=>b-a)[1]),0)/(A||1);thick=q>.1?Math.round(q*100)/100:0;if(thick)warnings.push(`壁厚約為跨距的 ${Math.round(thick*100)}%，屬於厚實加工件。本工具用薄殼模型，厚壁的應力只能當參考（通常強度餘裕很大，重點改看蓋板、視窗與抽氣）。`)}
  if(!asm&&best&&solids.length>1)warnings.push(`組合件共 ${solids.length} 個實體：以「${src.name||'主體'}」為腔體，其餘視為蓋板/附件(有蓋住開口者已量取厚度)。`);
  solids.forEach(s=>{if(!s.box){const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<s.P.length;i++){const k=i%3;lo[k]=Math.min(lo[k],s.P[i]);hi[k]=Math.max(hi[k],s.P[i])}s.box={lo,hi,size:sub(hi,lo)}}});
  const fown0=faces.map(()=>-1);if(asm)F.forEach((f,t)=>fown0[f]=own[t]);
  const walls=new Set(asm?own:[srcIdx]),rb=asm?findRibs(solids,{P,T,F,faces,D},new Set([...walls,...covIdx]),Ro,fown0):null;if(rb?.ribs.length)warnings.push(`外部肋條已轉成 ${rb.ribs.length} 組可修改的肋材（獨立零件 ${rb.idx.length} 支，與板一體 ${rb.whole} 道）。`);
  const isG=i=>/glass|window|viewport|quartz|玻璃|視窗|觀察/i.test(solids[i].name||''),glass=new Set([...covIdx].filter(i=>isG(i)||asm?.covers.some(c=>c.solid===i&&c.on))),ribS=new Set(rb?.idx||[]),tubeS=new Set(tubes);
  const parts=solids.map((s,i)=>({i,size:s.box.size.map(x=>Math.round(x*10)/10),lo:s.box.lo,hi:s.box.hi,name:s.name,role:walls.has(i)?'wall':glass.has(i)||(covIdx.has(i)&&Ro[i]==='glass')?'glass':covIdx.has(i)?'cover':ribS.has(i)?'rib':tubeS.has(i)?'tube':'extra',user:!!Ro[i]}));
  for(const o of openings)if(o.cover){let b=null;for(const i of covIdx){const s=solids[i],c=mul(add(s.box.lo,s.box.hi),.5),d=sub(c,o.c),x=Math.abs(dot(d,o.n));if(len(sub(d,mul(o.n,dot(d,o.n))))<o.d*.6+5&&(!b||x<b.x))b={x,i}}if(b&&glass.has(b.i))o.glass=true}
  for(const p of parts)if(p.user&&Ro[p.i]!==p.role&&!(Ro[p.i]==='tube'&&p.role==='extra'))warnings.push(`零件 ${p.i+1} 指定為${{wall:'腔壁',cover:'門/蓋板',glass:'視窗',rib:'肋材'}[Ro[p.i]]||'附件'}，但幾何上接不到腔體，這次沒有採用。`);
  // 不同零件之間的共平面接縫 = 對接焊道
  const jm=new Map(),joints=new Set(),bolted=new Set(),fown=faces.map(()=>srcIdx??-1);if(asm)for(let t=0;t<F.length;t++){fown[F[t]]=own[t];for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=jm.get(k);if(o===undefined)jm.set(k,t);else if(F[o]!==F[t]&&own[o]!==own[t]){const k=[F[o],F[t]].sort((a,b)=>a-b).join('_');joints.add(k);if(BP.has(Math.min(own[o],own[t])+'_'+Math.max(own[o],own[t]))||(single&&single.v>bigV*.04&&(own[o]===single.si||own[t]===single.si)))bolted.add(k)}}}
  const core=asm&&new Set([...walls,...covIdx,...ribS,...tubeS]);
  return{asm:!!asm&&walls.size>1,thick,parts,joints:[...joints],bolted:[...bolted],fown,ribs:rb?.ribs||[],ribMesh:rb?.idx||[],extraMesh:asm?solids.map((_,i)=>i).filter(i=>!core.has(i)):[],glass:parts.filter(p=>p.role==='glass').map(p=>p.i),reach:rb?.ribs.length?Math.max(...rb.ribs.map(r=>r.h))+8:0,P,T,F,faces,openings,mode,warnings,volume:Math.abs(V),area:totA,lo,hi,D};
}
const cen=(P,T,t)=>mul(add(add(get(P,T[3*t]),get(P,T[3*t+1])),get(P,T[3*t+2])),1/3);
