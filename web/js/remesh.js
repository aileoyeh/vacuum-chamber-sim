// 等向性三角網格重劃 + 特徵線保留 + 肋材擠出 → 殼元素網格
import{flange}from'./flanges.js';
import{hyp,sub,add,mul,dot,len,cross,norm,get,ekey,BVH}from'./geometry.js';

class Mesh{
  constructor(P,T,F){this.P=P.slice();this.T=T.slice();this.F=F.slice();this.feat=new Map();this.vt=[];this.rebuild()}
  rebuild(){this.vt=Array.from({length:this.P.length/3},()=>[]);for(let t=0;t<this.F.length;t++)if(this.F[t]>=0)for(let j=0;j<3;j++)this.vt[this.T[3*t+j]].push(t)}
  pt(v){return get(this.P,v)}
  addV(p){this.P.push(p[0],p[1],p[2]);this.vt.push([]);return this.P.length/3-1}
  addT(a,b,c,f){const t=this.F.length;this.T.push(a,b,c);this.F.push(f);this.vt[a].push(t);this.vt[b].push(t);this.vt[c].push(t);return t}
  kill(t){for(let j=0;j<3;j++){const L=this.vt[this.T[3*t+j]],i=L.indexOf(t);if(i>=0)L.splice(i,1)}this.F[t]=-1}
  has(t,v){return this.T[3*t]===v||this.T[3*t+1]===v||this.T[3*t+2]===v}
  opp(t,a,b){for(let j=0;j<3;j++){const v=this.T[3*t+j];if(v!==a&&v!==b)return v}}
  et(a,b){const o=[],T=this.T;for(const t of this.vt[a])if(T[3*t]===b||T[3*t+1]===b||T[3*t+2]===b)o.push(t);return o}
  /** 兩頂點距離 */
  d(a,b){const P=this.P;return hyp(P[3*a]-P[3*b],P[3*a+1]-P[3*b+1],P[3*a+2]-P[3*b+2])}
  /** 所有邊(依三角形順序,每邊一次):只在編號最小的相鄰三角形上收錄,不必用 Set 去重 */
  edges(){const o=[],{T,F,vt}=this;for(let t=0;t<F.length;t++)if(F[t]>=0)for(let j=0;j<3;j++){const a=T[3*t+j],b=T[3*t+(j+1)%3];let first=true;for(const u of vt[a])if(u<t&&(T[3*u]===b||T[3*u+1]===b||T[3*u+2]===b)){first=false;break}if(first)o.push(ekey(a,b))}return o}
  n(t){const{P,T}=this,a=3*T[3*t],b=3*T[3*t+1],c=3*T[3*t+2],x=P[a],y=P[a+1],z=P[a+2],ux=P[b]-x,uy=P[b+1]-y,uz=P[b+2]-z,vx=P[c]-x,vy=P[c+1]-y,vz=P[c+2]-z;return[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx]}
  /** 以新頂點 m 分割邊 ab */
  split(a,b,m){const fid=this.feat.get(ekey(a,b));for(const t of this.et(a,b)){const T=[this.T[3*t],this.T[3*t+1],this.T[3*t+2]],f=this.F[t];this.kill(t);
      this.addT(...T.map(v=>v===a?m:v),f);this.addT(...T.map(v=>v===b?m:v),f)}
    if(fid!==undefined){this.feat.delete(ekey(a,b));this.feat.set(ekey(a,m),fid);this.feat.set(ekey(m,b),fid)}}
}
const split2=k=>{const a=Math.floor(k/67108864);return[a,k-a*67108864]};

/**
 * design: {faces:[{t}], ribs:[{id,faces,axis,pos[],h,t,type,fw}], ports:[{…openings 對應 {t}}], extra:[{c,n,d,face,t}]}
 * 回傳殼網格 {P(中面),T,R(區域),regions,ribLines,welds,...}
 */
export function buildShell(skin,design,h,log=()=>{}){
  const nF=skin.faces.length,regions=skin.faces.map((f,i)=>({type:'wall',face:i,t:design.faces[i].t}));
  const P=skin.P.slice(),T=skin.T.slice(),F=skin.F.slice();
  // 1. 封蓋開口(管端盲板 / 視窗 / 泵浦介面)
  skin.openings.forEach((o,i)=>{const c=P.length/3,f=regions.length;P.push(...o.c);const L=o.verts;for(let k=0;k<L.length;k++){T.push(L[(k+1)%L.length],L[k],c);F.push(f)}regions.push({type:'cap',port:i,t:design.ports[i].t,...(o.cover?{cover:true}:{})})});
  const m=new Mesh(P,T,F);
  const mark=()=>{const e=new Map();for(let t=0;t<m.F.length;t++)if(m.F[t]>=0)for(let j=0;j<3;j++){const k=ekey(m.T[3*t+j],m.T[3*t+(j+1)%3]);if(!e.has(k))e.set(k,[]);e.get(k).push(t)}return e};
  for(const[k,ts]of mark()){const fs=[...new Set(ts.map(t=>m.F[t]))].sort((a,b)=>a-b);if(fs.length>1)m.feat.set(k,'b'+fs.join('_'));else if(ts.length===1)m.feat.set(k,'o')}
  // 2. 肋材平面切割
  const eps=skin.D*1e-6,cutField=(fn,faces,fid,tol)=>{ // 沿 fn=0 切開並標記特徵線
    const val=new Map(),V=v=>{let x=val.get(v);if(x===undefined){x=fn(m.pt(v));if(Math.abs(x)<tol)x=0;val.set(v,x)}return x};
    for(const k of m.edges()){const[a,b]=split2(k),ts=m.et(a,b);if(!ts.some(t=>faces.has(m.F[t])))continue;const x=V(a),y=V(b);if(x*y<0){const s=x/(x-y),p=add(m.pt(a),mul(sub(m.pt(b),m.pt(a)),s)),n=m.addV(p);val.set(n,0);m.split(a,b,n)}}
    let c=0;for(const k of m.edges()){const[a,b]=split2(k);if(V(a)!==0||V(b)!==0||m.feat.has(k))continue;const ts=m.et(a,b);if(ts.length===2&&ts.every(t=>faces.has(m.F[t]))){const o=ts.map(t=>V(m.opp(t,a,b)));if(o[0]===0||o[1]===0||o[0]*o[1]>0)continue;m.feat.set(k,fid);c++}}return c};
  const ribLines=[];
  for(const r of design.ribs)r.pos.forEach((x,i)=>{const id='r'+ribLines.length;ribLines.push({rib:r,x,i});cutField(p=>p[r.axis]-x,new Set(r.faces),id,eps*20)});
  // 3. 投影目標(原始幾何)
  const surf=[],proj=(f,p)=>{const g=f;if(!surf[g]){const ids=[];for(let t=0;t<T0.F.length;t++)if(T0.F[t]===g)ids.push(t);surf[g]=new BVH(T0.P,T0.T,ids)}return surf[g].closest(p)?.p||p};
  const T0={P:m.P.slice(),T:m.T.slice(),F:m.F.slice()};
  const curves=new Map();const addCurve=(k,id)=>{const[a,b]=split2(k);if(!curves.has(id))curves.set(id,[]);curves.get(id).push([m.pt(a),m.pt(b)])};for(const[k,id]of m.feat)addCurve(k,id);
  const circ=new Map();
  const projC=(id,p)=>{const o=circ.get(id);if(o){let d=sub(p,o.c);const ax=dot(d,o.n);d=sub(d,mul(o.n,ax));return add(add(o.c,mul(o.n,ax)),mul(norm(d),o.r))}
    let best=1e30,bp=p;for(const[a,b]of curves.get(id)||[]){const e=sub(b,a),s=Math.max(0,Math.min(1,dot(sub(p,a),e)/(dot(e,e)||1))),q=add(a,mul(e,s)),d=sub(p,q),x=dot(d,d);if(x<best){best=x;bp=q}}return bp};
  // 4. 尺寸場
  const hf=regions.map((r,i)=>{let s=h;if(r.type==='wall'){const f=skin.faces[i];if(f.R)s=Math.min(s,f.R*.55);if(f.tube)s=Math.min(s,1.1*Math.sqrt(f.R*r.t));if(!f.main&&!f.tube)s=Math.min(s,Math.sqrt(f.area)*.6)}else{const o=skin.openings[r.port];s=Math.min(s,o.b*.3)}return Math.max(s,h*.28)});
  const src=(design.extra||[]).map(e=>({c:e.c,r:e.d/2,s:Math.max(h*.28,Math.min(h,e.d*.25))})).concat(design.fine||[]);
  // 肋線碰到板轉角或接管根部的點是應力集中處:局部加密到約一個板厚,各種網格精度在這裡的解析度才會接近
  if(ribLines.length){const at=new Map(),bend=k=>{const[a,b]=split2(k),ts=m.et(a,b).filter(t=>regions[m.F[t]].type==='wall');return ts.length===2&&dot(norm(m.n(ts[0])),norm(m.n(ts[1])))<.906};
    for(const[k,id]of m.feat)if(id[0]==='r'||(id[0]==='b'&&bend(k)))for(const v of split2(k)){const x=at.get(v)||{};x[id[0]]=1;at.set(v,x)}
    for(const[v,x]of at)if(x.r&&x.b)src.push({c:m.pt(v),r:0,s:Math.max(h*.28,Math.min(h,...m.vt[v].map(t=>regions[m.F[t]].t)))})}
  const maxEl=26000;let H;
  const sizeField=()=>{const n=m.P.length/3;H=new Float64Array(n).fill(h);for(let v=0;v<n;v++){let s=h;for(const t of m.vt[v])s=Math.min(s,hf[m.F[t]]);if(src.length){const p=m.pt(v);for(const q of src)s=Math.min(s,q.s+.3*Math.max(0,Math.abs(len(sub(p,q.c))-q.r)-q.s))}H[v]=s}
    for(let it=0;it<8;it++){let ch=0;for(let t=0;t<m.F.length;t++)if(m.F[t]>=0)for(let j=0;j<3;j++){const a=m.T[3*t+j],b=m.T[3*t+(j+1)%3],l=m.d(a,b),x=H[a]+.35*l,y=H[b]+.35*l;if(H[b]>x*1.001){H[b]=x;ch=1}if(H[a]>y*1.001){H[a]=y;ch=1}}if(!ch)break}};
  const kinds=()=>{const n=m.P.length/3,inc=Array.from({length:n},()=>null);for(const[k,id]of m.feat)for(const v of split2(k))(inc[v]??=[]).push([k,id]);
    return inc.map((L,v)=>{if(!L)return 0;if(L.length!==2||L[0][1]!==L[1][1])return 2;const o=L.map(([k])=>{const[a,b]=split2(k);return norm(sub(m.pt(a===v?b:a),m.pt(v)))});return dot(o[0],o[1])>-.8?2:1})};
  // 平面區域的參考法向:禁止三角形翻折,已翻折者只准往正向移動
  const refN=f=>{const r=regions[f];return r.type==='wall'?(skin.faces[r.face].planar?skin.faces[r.face].n:null):r.type==='cap'?(r.port!==undefined?(skin.openings[r.port].flat===false?null:skin.openings[r.port].n):skin.faces[design.extra[r.extra].face].n):null};
  const canMove=(v,p,skip)=>{for(const t of m.vt[v]){if(skip&&m.has(t,skip))continue;const o=m.n(t),rn=refN(m.F[t]),q=[0,1,2].map(j=>{const w=m.T[3*t+j];return w===v?p:m.pt(w)}),nn=cross(sub(q[1],q[0]),sub(q[2],q[0]));const lo=len(o),ln=len(nn);const e=Math.max(len(sub(q[0],q[1])),len(sub(q[1],q[2])),len(sub(q[2],q[0])));if(rn){const a=dot(o,rn),b=dot(nn,rn);if(b<=e*e*1e-3&&b<=a+1e-9)return false;if(a<e*e*.02)continue}if(ln<e*e*.04&&ln<lo*.999)return false;if(lo>e*e*.02&&dot(o,nn)<.75*lo*ln)return false}return true};
  const pass=()=>{
    sizeField();let ops=0;
    // 分割
    for(let rep=0;rep<12;rep++){let c=0;const E=m.edges().map(k=>{const[a,b]=split2(k);return[m.d(a,b)/Math.min(H[a],H[b]),k]}).filter(e=>e[0]>1.38).sort((x,y)=>y[0]-x[0]);
      if(!E.length||m.P.length/3>maxEl)break;
      for(const[,k]of E){const[a,b]=split2(k),ts=m.et(a,b);if(!ts.length)continue;const id=m.feat.get(k);let p=mul(add(m.pt(a),m.pt(b)),.5);p=id!==undefined?projC(id,p):proj(m.F[ts[0]],p);const v=m.addV(p);H=H.length>v?H:(()=>{const x=new Float64Array(H.length*2);x.set(H);return x})();H[v]=(H[a]+H[b])/2;m.split(a,b,v);c++}ops+=c}
    // 合併
    let K=kinds();
    for(const[,k]of m.edges().map(k=>{const[a,b]=split2(k);return[m.d(a,b),k]}).sort((x,y)=>x[0]-y[0])){let[a,b]=split2(k);const ts=m.et(a,b);if(!ts.length)continue;const l=m.d(a,b);if(l>.72*Math.min(H[a],H[b]))continue;
      if(K[a]>K[b])[a,b]=[b,a]; // a → b
      if(K[a]===2)continue;const id=m.feat.get(k);if(K[a]===1&&id===undefined)continue;
      const na=new Set(),nb=new Set();for(const t of m.vt[a])for(let j=0;j<3;j++)na.add(m.T[3*t+j]);for(const t of m.vt[b])for(let j=0;j<3;j++)nb.add(m.T[3*t+j]);let common=0;for(const v of na)if(nb.has(v)&&v!==a&&v!==b)common++;if(common!==ts.length)continue;
      const pb=m.pt(b);if(l>h*.02&&!canMove(a,pb,b))continue;let far=false;for(const v of na)if(v!==a&&v!==b&&len(sub(m.pt(v),pb))>1.45*Math.min(H[v],H[b])&&l>.2*H[a])far=true;if(far)continue;
      if(K[a]===1){let o;for(const v of na){if(v===a||v===b)continue;const kk=ekey(a,v);if(m.feat.has(kk)){o=v;m.feat.delete(kk)}}m.feat.delete(k);if(o===undefined)continue;m.feat.set(ekey(o,b),id)}
      for(const t of ts)m.kill(t);for(const t of m.vt[a].slice()){for(let j=0;j<3;j++)if(m.T[3*t+j]===a)m.T[3*t+j]=b;m.vt[b].push(t)}m.vt[a]=[];ops++}
    // 翻邊(Delaunay)
    for(let rep=0;rep<4;rep++){let c=0;for(const k of m.edges()){if(m.feat.has(k))continue;const[a,b]=split2(k),ts=m.et(a,b);if(ts.length!==2)continue;const x=m.opp(ts[0],a,b),y=m.opp(ts[1],a,b);if(x===y||m.et(x,y).length)continue;
        const an=(u,v,w)=>{const e=sub(m.pt(v),m.pt(u)),f=sub(m.pt(w),m.pt(u));return Math.atan2(len(cross(e,f)),dot(e,f))};if(an(x,a,b)+an(y,a,b)<Math.PI+1e-3)continue;
        const n1=m.n(ts[0]),n2=m.n(ts[1]),l1=len(n1),l2=len(n2),rn=refN(m.F[ts[0]]),nn=rn||norm(add(n1,n2));
        // 方向:ts[0] 內 a→b 或 b→a
        let A=a,B=b;const t0=ts[0];for(let j=0;j<3;j++)if(m.T[3*t0+j]===b&&m.T[3*t0+(j+1)%3]===a){A=b;B=a}
        const q1=cross(sub(m.pt(y),m.pt(A)),sub(m.pt(x),m.pt(A))),q2=cross(sub(m.pt(B),m.pt(y)),sub(m.pt(x),m.pt(y)));
        const big=Math.max(m.d(a,b),1e-12);if(dot(q1,nn)<=1e-3*big*big||dot(q2,nn)<=1e-3*big*big)continue;if(l1>.02*big*big&&l2>.02*big*big&&dot(n1,n2)<.7*l1*l2)continue;
        const f=m.F[t0];m.kill(ts[0]);m.kill(ts[1]);m.addT(A,y,x,f);m.addT(y,B,x,f);c++}ops+=c;if(!c)break}
    // 平滑
    K=kinds();const n=m.P.length/3,fn=Array.from({length:n},()=>null);for(const[k,id]of m.feat){const[a,b]=split2(k);if(K[a]===1)(fn[a]??=[id]).push(b);if(K[b]===1)(fn[b]??=[id]).push(a)}
    for(let rep=0;rep<3;rep++)for(let v=0;v<n;v++){if(!m.vt[v].length||K[v]===2)continue;let p;
      if(K[v]===1){const[id,a,b]=fn[v];p=projC(id,mul(add(m.pt(a),m.pt(b)),.5))}
      else{let s=[0,0,0],w=0;for(const t of m.vt[v]){const A=len(m.n(t))+1e-12;for(let j=0;j<3;j++){const q=m.T[3*t+j];if(q!==v){s=add(s,mul(m.pt(q),A));w+=A}}}p=proj(m.F[m.vt[v][0]],mul(s,1/w))}
      if(canMove(v,p)){m.P[3*v]=p[0];m.P[3*v+1]=p[1];m.P[3*v+2]=p[2]}}
    return ops};
  const passes=n=>{for(let i=0;i<n;i++){const o=pass();log(i/n);if(o<4)break}};
  passes(design.extra?.length?4:7);
  // 5. 使用者新增的抽氣口：在壁面切出圓盤
  (design.extra||[]).forEach((e,i)=>{const n=skin.faces[e.face]&&skin.faces[e.face].planar?skin.faces[e.face].n:e.n,id='x'+i,r=e.d/2;const fn=p=>{const d=sub(p,e.c),ax=dot(d,n);if(Math.abs(ax)>e.d*.6)return 1e3;return Math.sqrt(Math.max(0,dot(d,d)-ax*ax))-r};
    const s=Math.max(h*.28,Math.min(h,e.d*.25));cutField(fn,new Set([e.face]),id,s*.18);
    const g=regions.length;regions.push({type:'cap',extra:i,t:e.t});hf.push(s);let c=0;
    for(let t=0;t<m.F.length;t++)if(m.F[t]===e.face){const q=mul(add(add(m.pt(m.T[3*t]),m.pt(m.T[3*t+1])),m.pt(m.T[3*t+2])),1/3);if(fn(q)<0&&len(sub(q,e.c))<e.d){m.F[t]=g;c++}}
    if(!c)throw Error('新增的抽氣口無法切入壁面，請移動位置或加大直徑');
    // 肋線若落在圓盤內則取消
    for(const[k,ts]of mark()){const fs=new Set(ts.map(t=>m.F[t]));if(fs.size===1&&fs.has(g))m.feat.delete(k);else if(fs.has(g))m.feat.set(k,m.feat.get(k)?.[0]==='b'?m.feat.get(k):id)}
    surf[g]=null;const ids=[];for(let t=0;t<T0.F.length;t++)if(T0.F[t]===e.face)ids.push(t);surf[g]=new BVH(T0.P,T0.T,ids);circ.set(id,{c:e.c,n,r})});
  if(design.extra?.length)passes(5);
  // 6. 壓縮
  const map=new Map(),q={P:[],T:[],R:[]};for(let t=0;t<m.F.length;t++)if(m.F[t]>=0){const a=[0,1,2].map(j=>{const v=m.T[3*t+j];let k=map.get(v);if(k===undefined){k=q.P.length/3;map.set(v,k);q.P.push(...m.pt(v))}return k});q.T.push(...a);q.R.push(m.F[t])}
  const lines=new Map();for(const[k,id]of m.feat){const[a,b]=split2(k);if(!map.has(a)||!map.has(b))continue;if(!lines.has(id))lines.set(id,[]);lines.get(id).push([map.get(a),map.get(b)])}
  const N0=q.P.length/3;
  // 7. 偏移到中面(各面法向最小平方解，角落自動斜接)
  const sgn=skin.mode==='wall'?1:skin.mode==='envelope'?-1:0;
  const vn=Array.from({length:N0},()=>[]);for(let t=0;t<q.R.length;t++){const a=get(q.P,q.T[3*t]),nn=cross(sub(get(q.P,q.T[3*t+1]),a),sub(get(q.P,q.T[3*t+2]),a)),n=norm(nn);for(let j=0;j<3;j++)vn[q.T[3*t+j]].push([n,len(nn),q.R[t]])}
  const lsq=(L,f)=>{const A=[0,0,0,0,0,0],b=[0,0,0];let w0=0;const g=new Map();for(const x of L){if(!g.has(x[2]))g.set(x[2],[0,0,0]);g.set(x[2],add(g.get(x[2]),mul(x[0],x[1])))}
    for(const[r,s]of g){const n=norm(s),w=1;w0+=w;const d=f(r);A[0]+=n[0]*n[0];A[1]+=n[0]*n[1];A[2]+=n[0]*n[2];A[3]+=n[1]*n[1];A[4]+=n[1]*n[2];A[5]+=n[2]*n[2];for(let k=0;k<3;k++)b[k]+=n[k]*d}
    const e=.02*w0;return solve3(A[0]+e,A[1],A[2],A[3]+e,A[4],A[5]+e,b)};
  const skinP=q.P.slice();if(sgn)for(let v=0;v<N0;v++){const d=lsq(vn[v],r=>sgn*regions[r].t/2);for(let k=0;k<3;k++)q.P[3*v+k]+=d[k]}
  // 7b. 新增接管：把圓盤沿外法向推出，並以管壁殼元素連回腔壁(腔壁真正開孔)
  const tubes=[],NZ=(design.extra||[]).map((e,i)=>({e,L:lines.get('x'+i),cap:regions.findIndex(r=>r.type==='cap'&&r.extra===i),n:skin.faces[e.face].n,id:{extra:i},key:'x'+i}));
  design.ports.forEach((p,i)=>{if(!p.nz||!skin.openings[i].flush)return;const o=skin.openings[i],cap=regions.findIndex(r=>r.type==='cap'&&r.port===i),L=[];let face=-1;for(const[id,E]of lines)if(id[0]==='b'){const f=id.slice(1).split('_').map(Number);if(f.includes(cap)){L.push(...E);face=f.find(x=>x!==cap)}}if(L.length)NZ.push({e:{c:o.c,d:o.d,L:p.L,tw:p.tw,face},L,cap,n:o.n,id:{port:i},key:'n'+i})});
  NZ.forEach(({e,L,cap,n,id,key:nk})=>{if(!L)return;const ring=new Set(L.flat()),re=new Map(),len0=e.L+regions[e.face].t/2,nl=Math.max(2,Math.round(len0/Math.max(h*.28,Math.min(h,e.d*.25,1.6*Math.sqrt(e.d/2*e.tw)))));
    const mv=(v,k)=>{const key=v+':'+k;let q0=re.get(key);if(q0===undefined){q0=q.P.length/3;q.P.push(...add(get(q.P,v),mul(n,len0*k/nl)));re.set(key,q0)}return q0};
    const reg=regions.length;regions.push({type:'tube',...id,face:e.face,t:e.tw});const inner=new Map();
    for(let t=0;t<q.R.length;t++)if(q.R[t]===cap)for(let j=0;j<3;j++){const v=q.T[3*t+j];if(ring.has(v))q.T[3*t+j]=mv(v,nl);else inner.set(v,1)}
    for(const v of inner.keys())for(let k=0;k<3;k++)q.P[3*v+k]+=n[k]*len0;
    const e0=q.R.length;for(let[a,b]of L){const r=sub(mul(add(get(q.P,a),get(q.P,b)),.5),e.c),up=cross(sub(get(q.P,b),get(q.P,a)),n);if(dot(up,r)<0)[a,b]=[b,a];
      for(let k=0;k<nl;k++){const A=k?mv(a,k):a,B=k?mv(b,k):b,C=mv(b,k+1),D=mv(a,k+1);if(k%2)q.T.push(A,B,C,A,C,D);else q.T.push(A,B,D,B,C,D);q.R.push(reg,reg)}}
    tubes.push({key:nk,kind:'nozzle',...id,edges:L,elems:[e0,q.R.length]})});
  // 7c. STEP 裡已有接管零件、孔在腔壁上補平的開口:只記下焊道圓周與管子尺寸,受力在 fem.js 用管端公式估算
  design.ports.forEach((p,i)=>{const o=skin.openings[i];if(!o.hole||p.nz||p.type==='off')return;const cap=regions.findIndex(r=>r.type==='cap'&&r.port===i),L=[];let face=-1;for(const[id,E]of lines)if(id[0]==='b'){const f=id.slice(1).split('_').map(Number);if(f.includes(cap)){L.push(...E);face=f.find(x=>x!==cap)}}if(!L.length)return;
    const gap=(o.hole-o.d)/2,tw=gap>.4?gap:p.tw||flange(p.fl)?.tw||2;tubes.push({key:'h'+i,kind:'nozzle',port:i,edges:L,face,t:tw,tube:{c:o.c,a:gap>.4?o.hole/2:o.d/2+tw,tw,guess:!(gap>.4)}})});
  // 8. 肋材擠出(與壁面共節點的 T 接頭)
  const ribs=[],nodeAt=new Map(),eFace=new Map();for(let t=0;t<q.R.length;t++)if(regions[q.R[t]].type==='wall')for(let j=0;j<3;j++){const k=ekey(q.T[3*t+j],q.T[3*t+(j+1)%3]);eFace.has(k)?eFace.get(k).push(q.R[t]):eFace.set(k,[q.R[t]])}
  ribLines.forEach((rl,li)=>{const L=lines.get('r'+li);if(!L)return;const r=rl.rib,fs=new Set(r.faces),reg=regions.length;regions.push({type:'rib',rib:r.id,line:li,t:r.t});const axis=[0,0,0];axis[r.axis]=1;
    let fl=-1;if(r.type!=='flat'){fl=regions.length;regions.push({type:'rib',rib:r.id,line:li,t:r.ft||r.t,flange:true})}
    const Hh=r.h,nl=Math.max(4,Math.round(Hh/Math.max(h*.8,1))),dirs=new Map();
    // 外轉角:兩面的肋各自垂直伸到轉角,中間另外補一塊四邊形,不再用斜接的長條扇形
    const cor=new Map(),stop=new Map(),nf=(v,f)=>{let d=[0,0,0];for(const x of vn[v])if(x[2]===f)d=add(d,mul(x[0],x[1]));d=norm(d);return norm(sub(d,mul(axis,dot(d,axis))))},E=L.map(([a,b])=>{const c=[...new Set(vn[a].map(x=>x[2]))].filter(f=>fs.has(f)&&vn[b].some(x=>x[2]===f));return[a,b,c.length>1?eFace.get(ekey(a,b))?.find(f=>fs.has(f))??c[0]:c[0]]});
    {const inc=new Map();for(const[a,b,f]of E)for(const[v,w]of[[a,b],[b,a]]){if(!inc.has(v))inc.set(v,[]);inc.get(v).push([f,w])}
      for(const[v,I]of inc){if(I.length!==2||I[0][0]===I[1][0])continue;const n1=nf(v,I[0][0]),n2=nf(v,I[1][0]),c=dot(n1,n2),u=(w,n)=>dot(sub(get(q.P,w),get(q.P,v)),n);if(c<.71&&c>-.71&&u(I[0][1],n2)<0&&u(I[1][1],n1)<0)(r.snip?stop:cor).set(v,{f:[I[0][0],I[1][0]],n:[n1,n2]})}}
    const dir=(v,f)=>{const c=cor.get(v)||stop.get(v);if(c)return c.n[c.f.indexOf(f)];if(!dirs.has(v)){let d=lsq(vn[v].filter(x=>fs.has(x[2])),()=>1);d=sub(d,mul(axis,dot(d,axis)));const l=len(d);dirs.set(v,l>.3?d:norm(d))}return dirs.get(v)};
    const root=(v,f)=>regions[cor.has(v)||stop.has(v)?f:vn[v].find(x=>fs.has(x[2]))[2]].t/2;
    const node=(v,k,f)=>{if(k===0)return v;const d=dir(v,f),key=v+':'+k+':'+nl+':'+Hh+':'+d.map(x=>Math.round(x*20));let n=nodeAt.get(key);if(n===undefined){n=q.P.length/3;q.P.push(...add(get(q.P,v),mul(d,(root(v,f)+Hh)*k/nl)));nodeAt.set(key,n)}return n};
    const side=(n0,s)=>{if(s===0)return n0;const key='f'+li+':'+n0+':'+s;let n=nodeAt.get(key);if(n===undefined){n=q.P.length/3;q.P.push(...add(get(q.P,n0),mul(axis,s)));nodeAt.set(key,n)}return n};
    const quad=(A,B,C,D,k,g)=>{if(k%2)q.T.push(A,B,C,A,C,D);else q.T.push(A,B,D,B,C,D);q.R.push(g,g)},w=r.fw||r.h*.6,S=r.type==='T'?[-w/2,0,w/2]:[0,w/2,w],plate=(a,b)=>{if(fl>=0)for(let i=0;i<2;i++)quad(side(a,S[i]),side(b,S[i]),side(b,S[i+1]),side(a,S[i+1]),1,fl)};
    const e0=q.R.length;for(let[a,b,f]of E){if(dot(cross(sub(get(q.P,b),get(q.P,a)),dir(a,f)),axis)<0)[a,b]=[b,a]; // 統一肋面方向
      for(let k=0;k<nl;k++)quad(node(a,k,f),node(b,k,f),node(b,k+1,f),node(a,k+1,f),k,reg);plate(node(a,nl,f),node(b,nl,f))}
    for(const[v,o]of cor){const flip=dot(cross(o.n[0],o.n[1]),axis)<0,[n1,n2]=flip?[o.n[1],o.n[0]]:o.n,[f1,f2]=flip?[o.f[1],o.f[0]]:o.f,z1=root(v,f1)+Hh,z2=root(v,f2)+Hh,c=dot(n1,n2),al=(z1-c*z2)/(1-c*c),be=(z2-c*z1)/(1-c*c),G=new Map(),p0=get(q.P,v);
      const g=(i,j)=>{if(!j)return node(v,i,f1);if(!i)return node(v,j,f2);const k=i*(nl+1)+j;let n=G.get(k);if(n===undefined){const s=i/nl,t=j/nl;n=q.P.length/3;q.P.push(...add(p0,add(mul(n1,s*(1-t)*z1+s*t*al),mul(n2,t*(1-s)*z2+s*t*be))));G.set(k,n)}return n};
      for(let i=0;i<nl;i++)for(let j=0;j<nl;j++)quad(g(i,j),g(i+1,j),g(i+1,j+1),g(i,j+1),i+j,reg);for(let j=0;j<nl;j++){plate(g(nl,j),g(nl,j+1));plate(g(j+1,nl),g(j,nl))}}
    ribs.push({line:li,rib:r.id,e0,e1:q.R.length,edges:L})});
  // 8b. 門框:沿開口邊加一圈外伸板(斷面由 STEP 量測)
  skin.openings.forEach((o,i)=>{if(!o.cover||!o.frame||design.ports[i].noframe)return;const cap=skin.faces.length+i,L=[];for(const[id,E]of lines)if(id[0]==='b'&&id.slice(1).split('_').map(Number).includes(cap))L.push(...E);if(!L.length)return;
    const reg=regions.length,{w,t}=o.frame,nl=Math.max(4,Math.round(w/Math.max(h*.8,1))),K=new Map(),D=new Map();regions.push({type:'rib',rib:-1,port:i,frame:true,t});
    const dir=v=>{if(!D.has(v)){const W=vn[v].filter(x=>regions[x[2]].type==='wall'&&Math.abs(dot(x[0],o.n))<.7);let d=lsq(W,()=>1);d=sub(d,mul(o.n,dot(d,o.n)));D.set(v,{d,t:Math.max(...W.map(x=>regions[x[2]].t))/2})}return D.get(v)},node=(v,k)=>{if(!k)return v;const key=v+':'+k;let n=K.get(key);if(n===undefined){const q0=dir(v);n=q.P.length/3;q.P.push(...add(get(q.P,v),mul(q0.d,(q0.t+w)*k/nl)));K.set(key,n)}return n};
    for(let[a,b]of L){if(dot(cross(sub(get(q.P,b),get(q.P,a)),dir(a).d),o.n)<0)[a,b]=[b,a];for(let k=0;k<nl;k++){const A=node(a,k),B=node(b,k),C=node(b,k+1),E=node(a,k+1);if(k%2)q.T.push(A,B,C,A,C,E);else q.T.push(A,B,E,B,C,E);q.R.push(reg,reg)}}});
  // 9. 焊道線：肋根部 + 面與面夾角 > 25° 的接縫
  const welds=tubes;for(const r of ribs)welds.push({key:`rib${r.rib}#${ribLines[r.line].i}`,kind:'rib',rib:r.rib,edges:r.edges,elems:[r.e0,r.e1]});
  const e2t=new Map();for(let t=0;t<q.R.length;t++)if(regions[q.R[t]].type!=='rib'&&regions[q.R[t]].type!=='tube')for(let j=0;j<3;j++){const k=ekey(q.T[3*t+j],q.T[3*t+(j+1)%3]);if(!e2t.has(k))e2t.set(k,[]);e2t.get(k).push(t)}
  const tn=t=>{const a=get(skinP,q.T[3*t]);return norm(cross(sub(get(skinP,q.T[3*t+1]),a),sub(get(skinP,q.T[3*t+2]),a)))};
  for(const[id,E]of lines)if(id[0]==='b'){const fs=id.slice(1).split('_').map(Number);if(fs.some(f=>regions[f].type!=='wall'))continue;let s=0,c=0;for(const[a,b]of E){const ts=e2t.get(ekey(a,b));if(ts?.length===2){s+=dot(tn(ts[0]),tn(ts[1]));c++}}const jt=skin.joints?.includes(id.slice(1));if(!c||(s/c>.9&&!jt))continue;
    const small=skin.faces[fs[0]].tube?fs[0]:skin.faces[fs[1]].tube?fs[1]:regions[fs[0]].t<=regions[fs[1]].t?fs[0]:fs[1];welds.push({key:'seam'+fs.join('_'),kind:skin.faces[fs[0]].tube||skin.faces[fs[1]].tube?'nozzle':'seam',faces:fs,face:small,edges:E,one:!!skin.asm&&!jt&&skin.fown[fs[0]]===skin.fown[fs[1]],bolt:!!skin.bolted?.includes(id.slice(1))})}
  return{P:Float64Array.from(q.P),T:Int32Array.from(q.T),R:Int32Array.from(q.R),regions,welds,nSkin:N0,ribs,h};
}
function solve3(a,b,c,d,e,f,r){const D=a*(d*f-e*e)-b*(b*f-c*e)+c*(b*e-c*d);return[((d*f-e*e)*r[0]+(c*e-b*f)*r[1]+(b*e-c*d)*r[2])/D,((c*e-b*f)*r[0]+(a*f-c*c)*r[1]+(b*c-a*e)*r[2])/D,((b*e-c*d)*r[0]+(b*c-a*e)*r[1]+(a*d-b*b)*r[2])/D]}
export function quality(m){let mn=1e9,sum=0,bad=0;const n=m.R.length;for(let t=0;t<n;t++){const p=[0,1,2].map(j=>get(m.P,m.T[3*t+j])),e=[0,1,2].map(j=>len(sub(p[j],p[(j+1)%3]))),A=len(cross(sub(p[1],p[0]),sub(p[2],p[0])))/2,q=4*Math.sqrt(3)*A/(e[0]**2+e[1]**2+e[2]**2);mn=Math.min(mn,q);sum+=q;if(q<.3)bad++}return{n,nodes:m.P.length/3,min:mn,avg:sum/n,bad}}
