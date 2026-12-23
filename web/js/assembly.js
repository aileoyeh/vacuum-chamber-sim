// 多零件腔體:把焊接組合件合併成連續真空壁面,並辨識門蓋、視窗、外部肋材與接管零件
import{BVH,sub,add,mul,dot,len,cross,norm,get,ekey}from'./geometry.js';
const wmed=a=>{a.sort((x,y)=>x[0]-y[0]);const s=a.reduce((x,y)=>x+y[1],0);let c=0;for(const[v,w]of a){c+=w;if(c>=s/2)return v}return 0};
const nT=(P,T,t)=>{const a=get(P,T[3*t]);return cross(sub(get(P,T[3*t+1]),a),sub(get(P,T[3*t+2]),a))};
const box=(P)=>{const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<lo[k])lo[k]=P[i];if(P[i]>hi[k])hi[k]=P[i]}return{lo,hi,size:hi.map((x,k)=>x-lo[k])}};

/** 一體成形的肋:同一實體上,立在板 w 外側、垂直於板、厚度薄的平面對。w={n 朝外, W0 外表面位置, lo, hi} */
export function bars(s,w){if(!s.pl){const G=new Map();for(let t=0;t<s.F.length;t++){const c=nT(s.P,s.T,t),a=len(c)/2;let g=G.get(s.F[t]);if(!g)G.set(s.F[t],g={A:0,n:[0,0,0],ts:[],lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30]});g.A+=a;g.n=add(g.n,mul(c,.5));g.ts.push(t);for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=s.P[3*s.T[3*t+j]+k];g.lo[k]=Math.min(g.lo[k],x);g.hi[k]=Math.max(g.hi[k],x)}}s.pl=[...G.values()].filter(g=>len(g.n)>.999*g.A&&Math.max(...norm(g.n).map(Math.abs))>.9995)}
  const e=[0,1,2].findIndex(k=>Math.abs(w.n[k])>.999);if(e<0)return[];const sg=Math.sign(w.n[e]),R=new Map();
  for(const g of s.pl){const u=norm(g.n),k=[0,1,2].find(i=>Math.abs(u[i])>.999);if(k===e)continue;const m=3-e-k,a=sg>0?g.lo[e]:-g.hi[e],b=sg>0?g.hi[e]:-g.lo[e];if(a<w.W0-1.5||b<w.W0+8)continue;
    if(g.hi[m]<w.lo[m]+1||g.lo[m]>w.hi[m]-1)continue;if(g.th===undefined){const L=[];for(const t of g.ts.slice(0,12)){const c=mul(add(add(get(s.P,s.T[3*t]),get(s.P,s.T[3*t+1])),get(s.P,s.T[3*t+2])),1/3),r=s.bvh.ray(c,mul(u,-1),.01);if(r)L.push([r.t,len(nT(s.P,s.T,t))])}g.th=L.length?wmed(L):1e9}
    const T=g.th,h=b-w.W0;if(T<1.5||T>36||T>h*.75)continue;const x=g.lo[k]-u[k]*T/2;if(x<w.lo[k]+T*.6||x>w.hi[k]-T*.6)continue;const key=k+'_'+Math.round(x);let q=R.get(key)||R.get(k+'_'+(Math.round(x)-1))||R.get(k+'_'+(Math.round(x)+1));if(!q)R.set(key,q={axis:k,m,x,T:[],h:[],iv:[]});q.T.push([T,g.A]);q.h.push([h,g.A]);q.iv.push([Math.max(g.lo[m],w.lo[m]),Math.min(g.hi[m],w.hi[m])])}
  const out=[];for(const q of R.values()){q.iv.sort((a,b)=>a[0]-b[0]);let c=0,at=-1e30;for(const[a,b]of q.iv){c+=Math.max(0,b-Math.max(a,at));at=Math.max(at,b)}if(c<(w.hi[q.m]-w.lo[q.m])*.45)continue;out.push({axis:q.axis,pos:Math.round(q.x*10)/10,h:Math.round(wmed(q.h)*10)/10,t:Math.round(wmed(q.T)*10)/10})}return out}

/** 門板外側貼著獨立的肋條零件 */
const loose=(solids,si,w)=>{const e=[0,1,2].findIndex(k=>Math.abs(w.n[k])>.999);if(e<0)return false;const sg=Math.sign(w.n[e]);return solids.some((s,i)=>{if(i===si||!s.box)return false;const b=s.box,lo=sg>0?b.lo[e]:-b.hi[e];if(Math.abs(lo-w.W0)>1.5)return false;const o=[0,1,2].filter(k=>k!==e),k=b.size[o[0]]<b.size[o[1]]?o[0]:o[1],m=3-e-k;return b.size[k]<=36&&b.size[e]>b.size[k]*1.3&&b.hi[k]>w.lo[k]&&b.lo[k]<w.hi[k]&&Math.min(b.hi[m],w.hi[m])-Math.max(b.lo[m],w.lo[m])>(w.hi[m]-w.lo[m])*.45})};

/** 布林合併較大的實體;F 為「零件×CAD 面×連通塊」編號,own 為各編號所屬零件 */
export function unite(solids,M,D,R={}){
  const list=[],ids=[];solids.forEach((s,i)=>{s.box=box(s.P);const r=R[i];if(s.open||r==='rib'||r==='tube'||r==='extra'||(!r&&Math.max(...s.box.size)<D*.12))return;
    try{const id=M.Manifold.reserveIDs(1),q=new M.Mesh({numProp:3,vertProperties:Float32Array.from(s.P,x=>Math.round(x*1e3)/1e3),triVerts:Uint32Array.from(s.T),faceID:Uint32Array.from(s.F),runIndex:Uint32Array.from([0,s.T.length]),runOriginalID:Uint32Array.from([id])}),m=new M.Manifold(q);if(m.isEmpty?.())return;list.push(m);ids[id]=i}catch{}});
  if(list.length<2)return null;const u=M.Manifold.union(list),g=u.getMesh(),P=Array.from(g.vertProperties),T=Array.from(g.triVerts),n=T.length/3,own0=new Int32Array(n);
  for(let r=0;r<g.runOriginalID.length;r++)for(let t=g.runIndex[r]/3;t<g.runIndex[r+1]/3;t++)own0[t]=ids[g.runOriginalID[r]];
  const key=t=>own0[t]*65536+g.faceID[t],par=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i},em=new Map();
  for(let t=0;t<n;t++)for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=em.get(k);if(o===undefined)em.set(k,t);else if(key(o)===key(t))par[find(o)]=find(t)}
  const map=new Map(),F=[],own=[];for(let t=0;t<n;t++){const r=find(t);if(!map.has(r)){map.set(r,map.size);own.push(own0[t])}F.push(map.get(r))}
  for(const m of list)m.delete();u.delete();return{P,T,F,nf:own.length,own,vol:1,open:false,name:''};
}

/** 從合併後的內壁面剝離門蓋與孔緣、補平小孔、合併共平面的板。回傳 {src,keep,covers} */
export function tidy(s,set,solids,D,R={},base=-1){
  const lim=Math.min(90,D*.1),{P,T}=s;let F=s.F.slice();const own=s.own;
  const G=new Map();for(let t=0;t<F.length;t++)if(set.has(F[t])){let g=G.get(F[t]);if(!g)G.set(F[t],g={id:F[t],ts:[],A:0,n:[0,0,0],lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30],nb:new Set()});const c=nT(P,T,t);g.ts.push(t);g.A+=len(c)/2;g.n=add(g.n,mul(c,.5));for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=P[3*T[3*t+j]+k];g.lo[k]=Math.min(g.lo[k],x);g.hi[k]=Math.max(g.hi[k],x)}}
  let tot=0;for(const g of G.values()){tot+=g.A;g.flat=len(g.n)>.9995*g.A;g.n=norm(g.n)}
  const ext=(g,d)=>{let a=1e30,b=-1e30;for(const t of g.ts)for(let j=0;j<3;j++){const x=dot(get(P,T[3*t+j]),d);a=Math.min(a,x);b=Math.max(b,x)}return[a,b]};
  const link=()=>{for(const g of G.values())g.nb=new Set();const e=new Map();for(const g of G.values())for(const t of g.ts)for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=e.get(k);if(o===undefined)e.set(k,g);else if(o!==g){o.nb.add(g);g.nb.add(o)}}};
  const th=g=>{if(g.th===undefined){const L=[];for(const t of g.ts.slice().sort((a,b)=>len(nT(P,T,b))-len(nT(P,T,a))).slice(0,12)){const v=[0,1,2].map(j=>get(P,T[3*t+j])),w=len(nT(P,T,t));for(const q of[[.33,.33,.34],[.62,.27,.11],[.17,.61,.22],[.21,.13,.66],[.47,.08,.45],[.09,.44,.47],[.4,.51,.09]]){const r=solids[own[g.id]].bvh.ray(add(add(mul(v[0],q[0]),mul(v[1],q[1])),mul(v[2],q[2])),mul(g.n,-1),.01);if(r)L.push([r.t,w])}}g.th=L.length?wmed(L):0}return g.th};
  // 徑向壁厚:伸出的薄管才算接管,厚塊上的鑽孔只是孔
  const radial=o=>{if(o.rt===undefined){const L=[];for(const t of o.ts.slice(0,40)){const n=mul(norm(nT(P,T,t)),-1),v=[0,1,2].map(j=>get(P,T[3*t+j]));for(let j=0;j<3;j++)for(const q of[.86,.7,.5,.34]){const c=add(mul(v[j],q),mul(add(v[(j+1)%3],v[(j+2)%3]),(1-q)/2)),r=solids[own[o.id]].bvh.ray(c,n,.01);if(r)L.push(r.t)}}L.sort((a,b)=>a-b);o.rt=L.length?L[Math.floor(L.length*.2)]:1e9}return o.rt};
  // 孔緣、螺孔:整塊都落在某主板平面外側者
  const trim=()=>{for(const g of[...G.values()]){if(!G.has(g.id)||!g.flat||g.A<tot*.004)continue;const w=dot(get(P,T[3*g.ts[0]]),g.n);
    for(const o of[...G.values()]){if(o===g||(o.A>tot*.02&&(o.flat||radial(o)<20))||[...o.nb].some(q=>q!==g&&q.A>tot*.02&&G.has(q.id)))continue;const[a,b]=ext(o,g.n);if(b<=w+.02&&a>=w-Math.max(lim,th(g)*1.3)&&w-a>.05&&[0,1,2].every(k=>Math.abs(g.n[k])>.9||(o.lo[k]>=g.lo[k]-.1&&o.hi[k]<=g.hi[k]+.1))){const R=Math.max(...o.hi.map((x,k)=>(x-o.lo[k])*(1-Math.abs(g.n[k]))))/2;if(!o.flat&&b-a>th(g)*1.25&&radial(o)<Math.max(6,R*.3))continue;G.delete(o.id)}}}};
  // 內側小凸塊(焊接螺帽、墊塊):移除後把底部補平
  const bossV=new Set(),boss=()=>{for(const g of[...G.values()]){if(!g.flat||g.A<tot*.01)continue;const w=dot(get(P,T[3*g.ts[0]]),g.n);for(const o of[...G.values()]){if(o===g||!G.has(o.id)||o.A>tot*.02||[...o.nb].some(q=>q!==g&&q.A>tot*.02&&G.has(q.id))||(o.A>tot*.0015&&!(o.flat&&(Math.abs(dot(o.n,g.n))<.01||Math.abs(dot(o.n,g.n))>.99))))continue;const[a,b]=ext(o,g.n);if(a>=w-.02&&b-w<=32&&b-w>.05&&[0,1,2].every(k=>Math.abs(g.n[k])>.9||(o.lo[k]>=g.lo[k]-.1&&o.hi[k]<=g.hi[k]+.1))){for(const t of o.ts)for(let j=0;j<3;j++)bossV.add(T[3*t+j]);G.delete(o.id)}}}};
  const covers=[];
  for(let it=0;it<5;it++){link();let c=0;const by=new Map();for(const g of G.values()){if(!by.has(own[g.id]))by.set(own[g.id],[]);by.get(own[g.id]).push(g)}
    for(const[si,L]of by){const role=R[si],force=role==='cover'||role==='glass'||(!role&&base>=0&&si!==base&&L.length===1&&L[0].flat);if(role==='wall')continue;const m=L.slice().sort((a,b)=>b.A-a.A)[0];if(!role&&m.flat){const o=mul(m.n,-1),w={n:o,W0:dot(get(P,T[3*m.ts[0]]),o)+th(m),lo:m.lo,hi:m.hi};if(bars(solids[si],w).length||loose(solids,si,w))continue}if(!force&&(!m.flat||L.some(g=>g!==m&&g.A>m.A*.01&&!(g.flat&&dot(g.n,m.n)>.999))))continue;const nb=new Set();for(const g of L)for(const o of g.nb)if(own[o.id]!==si)nb.add(o);if(!nb.size)continue;
      if(!force&&[...nb].some(o=>{const[a,b]=ext(o,m.n);return b-a>lim}))continue; // 相鄰面很深:是腔體端板,不是蓋
      const b=dot(get(P,T[3*m.ts[0]]),m.n),tk=th(m);if(force||tk<=Math.min(150,D*.15))covers.push({solid:si,A:m.A,n:mul(m.n,-1),t:Math.round(tk*100)/100,at:b,lo:m.lo.slice(),hi:m.hi.slice(),pv:m.ts.flatMap(t=>[0,1,2].map(j=>get(P,T[3*t+j])))});for(const g of L)G.delete(g.id);
      for(const o of nb){const[p,q]=ext(o,m.n);if(q-p<=lim&&(Math.abs(dot(o.n,m.n))<.2||!o.flat))G.delete(o.id)}c++}
    if(!c)break}
  link();trim();boss();link();
  // 只留最大的連通壁面
  {let best=null;const seen=new Set();for(const g of G.values())if(!seen.has(g)){const st=[g],L=[];seen.add(g);let A=0;while(st.length){const x=st.pop();L.push(x);A+=x.A;for(const y of x.nb)if(!seen.has(y)&&G.has(y.id)){seen.add(y);st.push(y)}}if(!best||A>best.A)best={A,L}}const ok=new Set(best.L);for(const g of[...G.values()])if(!ok.has(g))G.delete(g.id)}
  // 門上視窗:蓋板可見範圍落在另一個蓋板上
  for(const c of covers)for(const d of covers)if(c!==d&&dot(c.n,d.n)>.99&&c.at<d.at-.5&&Math.abs(c.at-(d.at-d.t))<2){c.on=d;const s=c.hi.map((x,k)=>x-c.lo[k]).sort((a,b)=>b-a);const w={t:c.t,a:Math.round(s[0]),b:Math.round(s[1]),round:Math.abs(s[0]-s[1])<2&&c.A<s[0]*s[1]*.86};(d.wins??=[]).push({pv:c.pv,A:c.A,round:w.round});d.nwin=(d.nwin||0)+1;if(!d.win||w.b/w.t>d.win.b/d.win.t)d.win=w}
  // 合併共平面相鄰板
  link();const par=new Map([...G.keys()].map(k=>[k,k])),find=k=>{while(par.get(k)!==k)k=par.get(k);return k};
  for(const g of G.values())for(const o of g.nb)if(g.flat&&o.flat&&dot(g.n,o.n)>.9999&&own[g.id]===own[o.id]&&Math.abs(th(g)-th(o))<.3)par.set(find(g.id),find(o.id));
  const T2=[],F2=[],O2=[],fin=new Map();for(const g of G.values()){const r=find(g.id);if(!fin.has(r))fin.set(r,fin.size);for(const t of g.ts){T2.push(T[3*t],T[3*t+1],T[3*t+2]);F2.push(fin.get(r));O2.push(own[g.id])}}
  // 小孔補平(螺孔、定位孔)
  const dir=new Map();T2.length&&F2.forEach((f,t)=>{for(let j=0;j<3;j++){const a=T2[3*t+j],b=T2[3*t+(j+1)%3],k=ekey(a,b);if(dir.has(k))dir.set(k,null);else dir.set(k,[a,b,t])}});const nx=new Map();for(const e of dir.values())if(e)nx.set(e[0],e);let filled=0;
  while(nx.size){const s0=nx.keys().next().value;let v=s0;const L=[];while(nx.has(v)){const e=nx.get(v);nx.delete(v);L.push(e);v=e[1]}if(v!==s0||L.length<3)continue;const b=box(L.flatMap(e=>get(P,e[0]))),m=Math.max(...b.size);if((m>15&&!L.every(e=>bossV.has(e[0])))||new Set(L.map(e=>F2[e[2]])).size>1)continue;
    const c=P.length/3;P.push(...mul(L.reduce((q,e)=>add(q,get(P,e[0])),[0,0,0]),1/L.length));for(const e of L){T2.push(e[1],e[0],c);F2.push(F2[e[2]]);O2.push(O2[e[2]])}filled++}
  return{src:{...s,P,T:T2,F:F2,nf:fin.size,own2:O2,bvh:null},keep:new Set(fin.values()),covers,filled};
}

/** 外部肋材:兩大平行面、貼著腔壁外側的板條或環 */
export function findRibs(solids,skin,used,R={},own=null){
  const bvh=new BVH(skin.P,skin.T),out=[],idx=[],put=(k,h,T,faces,pos,w)=>{const g=out.find(r=>r.whole===!!w&&r.axis===k&&Math.abs(r.h-h)<.6&&Math.abs(r.t-T)<.3&&r.faces.join()===faces.join());g?g.pos.push(pos):out.push({axis:k,h,t:T,faces,pos:[pos],whole:!!w})},seg=[];let whole=0;
  if(own)for(const f of skin.faces)if(f.planar&&f.main&&f.t0&&!R['f'+f.id]){for(const r of bars(solids[own[f.id]],{n:f.n,W0:dot(f.c,f.n)+f.t0,lo:f.lo,hi:f.hi})){put(r.axis,r.h,r.t,[f.id],r.pos,true);whole++}}
  solids.forEach((s,si)=>{const role=R[si],force=role==='rib';if(used.has(si)||s.open||(role&&!force))return;const b=s.box,A=[0,0,0];let tot=0;for(let t=0;t<s.F.length;t++){const n=nT(s.P,s.T,t),a=len(n)/2;tot+=a;const u=norm(n);for(let k=0;k<3;k++)if(Math.abs(u[k])>.999)A[k]+=a}
    const k=[0,1,2].sort((x,y)=>A[y]-A[x])[0],t=b.size[k],L=Math.max(...b.size);const short=!force&&(L<skin.D*.12||t>L*.15);if(!force&&(A[k]<tot*.6||t>60||(short&&(t>36||L<t*2.5))))return;
    const cont=new Map(),hs=[];let ca=0;for(let q=0;q<s.F.length;q++){const c=mul(add(add(get(s.P,s.T[3*q]),get(s.P,s.T[3*q+1])),get(s.P,s.T[3*q+2])),1/3),n=nT(s.P,s.T,q),a=len(n)/2,u=norm(n);if(Math.abs(u[k])>.9)continue;const h=bvh.closest(c),f=skin.faces[skin.F[h.t]],w=norm(nT(skin.P,skin.T,h.t)),d=dot(sub(c,h.p),w),t0=f.t0||0;
      if(dot(u,w)<-.95&&Math.abs(d-t0)<(force?6:1.2)&&h.d<t0+(force?8:1.5)){cont.set(f.id,(cont.get(f.id)||0)+a);ca+=a}else if(dot(u,w)>.97&&d>t0+2)hs.push([d-t0,a])}
    if((!force&&ca<t*L*.35)||!hs.length||!ca)return;const h=Math.round(wmed(hs)*10)/10,T=Math.round(t*10)/10;if(h>400)return;
    const faces=[...cont].filter(([f,a])=>a>t*8||force||!skin.faces[f].planar).map(x=>x[0]).sort((a,b)=>a-b),pos=Math.round((b.lo[k]+b.hi[k])*50)/100;if(!faces.length)return;if(short){if(faces.length!==1||h<T*1.3)return;const f=skin.faces[faces[0]],e=[0,1,2].findIndex(i=>Math.abs(f.n[i])>.99);if(e<0||e===k)return;const m=3-e-k,g=seg.find(g=>g.f===faces[0]&&g.k===k&&Math.abs(g.pos-pos)<1&&Math.abs(g.h-h)<1);const w=b.size[m];g?(g.len+=w,g.ids.push(si)):seg.push({f:faces[0],k,m,pos,h,T,len:w,ids:[si]});return}idx.push(si);put(k,h,T,faces,pos)});
  // 被交叉肋切成多段者:同一直線的總長夠長才算一道肋
  for(const g of seg){const f=skin.faces[g.f];if(g.len<(f.hi[g.m]-f.lo[g.m])*.4)continue;idx.push(...g.ids);put(g.k,g.h,g.T,[g.f],g.pos)}
  // 同一位置跨多面的肋先連成環,再把面組合相同者併成一組
  {const at=new Map();for(const r of out)for(const p of r.pos){const k=[...at.keys()].find(k=>{const q=at.get(k);return q.whole===r.whole&&q.axis===r.axis&&Math.abs(q.h-r.h)<.6&&Math.abs(q.t-r.t)<.3&&Math.abs(q.p-p)<.6});if(k!==undefined){const q=at.get(k);r.faces.forEach(f=>q.faces.add(f))}else at.set(at.size,{axis:r.axis,h:r.h,t:r.t,p,whole:r.whole,faces:new Set(r.faces)})}
    out.length=0;for(const q of at.values())put(q.axis,q.h,q.t,[...q.faces].sort((a,b)=>a-b),q.p,q.whole)}
  for(const r of out)r.pos=[...new Set(r.pos)].sort((a,b)=>a-b);
  // 同斷面、同方向且合併後不會多切出肋線者併成一組
  const miss=(a,b)=>a.pos.every(p=>b.pos.includes(p)||b.faces.every(f=>a.faces.includes(f)||p<skin.faces[f].lo[a.axis]+.5||p>skin.faces[f].hi[a.axis]-.5));
  const mer=[];for(const r of out){const g=mer.find(q=>q.whole===r.whole&&q.axis===r.axis&&q.h===r.h&&q.t===r.t&&miss(q,r)&&miss(r,q));if(g){g.faces=[...new Set([...g.faces,...r.faces])];g.pos=[...new Set([...g.pos,...r.pos])].sort((a,b)=>a-b)}else mer.push(r)}
  return{ribs:mer,idx,whole};
}

/** 開口上的接管零件:同軸的小零件給出內徑與法蘭外徑 */
export function fitTubes(solids,openings,used,Ro={}){const hit=[];for(const o of openings){if(!o.round||o.cover)continue;let R=0,r=1e9,E=0;solids.forEach((s,i)=>{const f=Ro[i]==='tube';if(used.has(i)||(Ro[i]&&!f))return;const b=s.box,c=b.lo.map((x,k)=>(x+b.hi[k])/2),d=sub(c,o.c),ax=dot(d,o.n);if(len(sub(d,mul(o.n,ax)))>Math.max(1.5,o.d*.03)||Math.max(...b.size)>o.d*4+60||Math.abs(ax)>o.d*2+80)return;let R1=0,r1=1e9,e1=0;for(let q=0;q<s.P.length;q+=3){const e=sub(get(s.P,q/3),o.c),x=dot(e,o.n),y=Math.sqrt(Math.max(0,dot(e,e)-x*x));R1=Math.max(R1,y);r1=Math.min(r1,y);e1=Math.max(e1,x)}if(R1>=o.d*.45){hit.push(i);E=Math.max(E,e1);R=Math.max(R,R1);if(r1>o.d*.2)r=Math.min(r,r1)}});
  if(R){o.out=Math.round(E*10)/10;o.fod=Math.round(R*20)/10;o.hole=o.d;if(r<1e9&&2*r<o.d*1.02)o.d=Math.round(r*20)/10}}return hit}

/** 螺栓孔/攻牙孔:各零件上半徑 < 15 的完整圓柱面 → {s,c,n,r} */
export function boltHoles(solids){const out=[];solids.forEach((s,si)=>{const G=new Map();for(let t=0;t<s.F.length;t++){let g=G.get(s.F[t]);if(!g)G.set(s.F[t],g=[]);g.push(t)}
  for(const ts of G.values()){if(ts.length<8||ts.length>400)continue;const N=ts.map(t=>norm(nT(s.P,s.T,t)));let ax=null;for(let i=1;i<N.length&&!ax;i++){const c=cross(N[0],N[i]);if(len(c)>.5)ax=norm(c)}if(!ax||N.some(n=>Math.abs(dot(n,ax))>.02))continue;
    let lo=1e30,hi=-1e30,c=[0,0,0],k=0;const pts=[];for(const t of ts)for(let j=0;j<3;j++){const p=get(s.P,s.T[3*t+j]),x=dot(p,ax);lo=Math.min(lo,x);hi=Math.max(hi,x);const q=sub(p,mul(ax,x));pts.push(q)}
    const u=norm(cross(ax,Math.abs(ax[0])<.7?[1,0,0]:[0,1,0])),v=cross(ax,u),U=pts.map(p=>dot(p,u)),V=pts.map(p=>dot(p,v)),mm=a=>[Math.min(...a),Math.max(...a)],[a,b]=mm(U),[d,e]=mm(V),r=(b-a+e-d)/4;if(r>15||Math.abs((b-a)-(e-d))>r*.25)continue;c=add(mul(u,(a+b)/2),mul(v,(d+e)/2));if(pts.some(p=>Math.abs(len(sub(p,c))-r)>r*.2))continue;
    if(dot(N[0],sub(pts[0],c))>0)continue;out.push({s:si,n:ax,c:add(c,mul(ax,(lo+hi)/2)),r,lo,hi})}});return out}
/** 兩零件之間同軸孔達 4 組以上 = 螺栓接合 */
export function boltPairs(H){const m=new Map(),P=new Set();for(let i=0;i<H.length;i++)for(let j=i+1;j<H.length;j++){const a=H[i],b=H[j];if(a.s===b.s||Math.abs(dot(a.n,b.n))<.999)continue;const d=sub(a.c,b.c),x=dot(d,a.n);if(Math.abs(x)>120||len(sub(d,mul(a.n,x)))>.6)continue;const k=Math.min(a.s,b.s)+'_'+Math.max(a.s,b.s);m.set(k,(m.get(k)||0)+1)}for(const[k,n]of m)if(n>=4)P.add(k);return P}
/** 開口周圍等半徑的孔列 → {pcd,n} 候選 */
export function patterns(o,H){const g=[];for(const h of H){if(Math.abs(dot(h.n,o.n))<.999)continue;const d=sub(h.c,o.c),x=dot(d,o.n);if(x<-45||x>(o.out||0)+45)continue;const r=len(sub(d,mul(o.n,x)));if(r<o.d*.5||r>o.d*.5+75)continue;const q=g.find(q=>Math.abs(q.r-r)<.6);q?q.n++:g.push({r,n:1})}return g.filter(q=>q.n>=4).map(q=>({pcd:q.r*2,n:q.n}))}
