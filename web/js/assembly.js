// 多零件腔體:把焊接組合件合併成連續真空壁面,並辨識門蓋、視窗、外部肋材與接管零件
import{BVH,sub,add,mul,dot,len,cross,norm,get,ekey}from'./geometry.js';
const wmed=a=>{a.sort((x,y)=>x[0]-y[0]);const s=a.reduce((x,y)=>x+y[1],0);let c=0;for(const[v,w]of a){c+=w;if(c>=s/2)return v}return 0};
const nT=(P,T,t)=>{const a=get(P,T[3*t]);return cross(sub(get(P,T[3*t+1]),a),sub(get(P,T[3*t+2]),a))};
const box=(P)=>{const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let i=0;i<P.length;i++){const k=i%3;if(P[i]<lo[k])lo[k]=P[i];if(P[i]>hi[k])hi[k]=P[i]}return{lo,hi,size:hi.map((x,k)=>x-lo[k])}};

/** 一體成形的肋:同一實體上,立在板 w 外側、垂直於板、厚度薄的平面對。w={n 朝外, W0 外表面位置, lo, hi} */
export function bars(s,w){if(!s.pl){const G=new Map();for(let t=0;t<s.F.length;t++){const c=nT(s.P,s.T,t),a=len(c)/2;let g=G.get(s.F[t]);if(!g)G.set(s.F[t],g={A:0,n:[0,0,0],ts:[],lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30]});g.A+=a;g.n=add(g.n,mul(c,.5));g.ts.push(t);for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=s.P[3*s.T[3*t+j]+k];g.lo[k]=Math.min(g.lo[k],x);g.hi[k]=Math.max(g.hi[k],x)}}s.pl=[...G.values()].filter(g=>len(g.n)>.999*g.A&&Math.max(...norm(g.n).map(Math.abs))>.9995)}
  const e=[0,1,2].findIndex(k=>Math.abs(w.n[k])>.999);if(e<0)return[];const sg=Math.sign(w.n[e]),R=new Map();
  for(const g of s.pl){const u=norm(g.n),k=[0,1,2].find(i=>Math.abs(u[i])>.999);if(k===e)continue;const m=3-e-k,a=sg>0?g.lo[e]:-g.hi[e],b=sg>0?g.hi[e]:-g.lo[e];if(a>w.W0+Math.max(5,(b-w.W0)*.25)||b<w.W0+8)continue;
    if(g.hi[m]<w.lo[m]+1||g.lo[m]>w.hi[m]-1)continue;if(g.th===undefined){const L=[];for(const t of g.ts.slice(0,12)){const c=mul(add(add(get(s.P,s.T[3*t]),get(s.P,s.T[3*t+1])),get(s.P,s.T[3*t+2])),1/3),r=s.bvh.ray(c,mul(u,-1),.01);if(r)L.push([r.t,len(nT(s.P,s.T,t))])}g.th=L.length?wmed(L):1e9}
    const T=g.th,h=b-w.W0;if(T<1.5||T>36||T>h*.75)continue;const x=g.lo[k]-u[k]*T/2;if(x<w.lo[k]+T*.6||x>w.hi[k]-T*.6)continue;const key=k+'_'+Math.round(x);let q=R.get(key)||R.get(k+'_'+(Math.round(x)-1))||R.get(k+'_'+(Math.round(x)+1));if(!q)R.set(key,q={axis:k,m,x,T:[],h:[],iv:[]});q.T.push([T,g.A]);q.h.push([h,g.A]);q.iv.push([Math.max(g.lo[m],w.lo[m]),Math.min(g.hi[m],w.hi[m])])}
  const out=[];for(const q of R.values()){q.iv.sort((a,b)=>a[0]-b[0]);let c=0,at=-1e30;for(const[a,b]of q.iv){c+=Math.max(0,b-Math.max(a,at));at=Math.max(at,b)}if(c<(w.hi[q.m]-w.lo[q.m])*.45)continue;out.push({axis:q.axis,pos:Math.round(q.x*10)/10,h:Math.round(wmed(q.h)*10)/10,t:Math.round(wmed(q.T)*10)/10})}return out}

/** 一體成形的環肋:圓柱面 f(軸向為整體座標軸)外側、垂直於軸的薄環。沿殼面取樣確認外側真的有材料 */
export function hoops(s,skin,f){bars(s,{n:[0,0,0]});const ts=[];for(let t=0;t<skin.F.length;t++)if(skin.F[t]===f.id)ts.push(t);const N=ts.map(t=>norm(nT(skin.P,skin.T,t))),e=[0,1,2].find(k=>N.every(n=>Math.abs(n[k])<.02));if(e===undefined)return[];const C=new Map();
  for(const g of s.pl){const u=norm(g.n);if(Math.abs(u[e])<.999||g.lo[e]<f.lo[e]+1||g.hi[e]>f.hi[e]-1)continue;if(g.th===undefined){const L=[];for(const t of g.ts.slice(0,12)){const c=mul(add(add(get(s.P,s.T[3*t]),get(s.P,s.T[3*t+1])),get(s.P,s.T[3*t+2])),1/3),r=s.bvh.ray(c,mul(u,-1),.01);if(r)L.push([r.t,len(nT(s.P,s.T,t))])}g.th=L.length?wmed(L):1e9}if(g.th<1.5||g.th>36)continue;const x=g.lo[e]-u[e]*g.th/2,k=Math.round(x);if(!C.has(k)&&!C.has(k-1)&&!C.has(k+1))C.set(k,{x,T:g.th})}
  const out=[];for(const{x,T}of C.values()){let on=0,all=0;const H=[],Q=[],at=[];ts.forEach((t,i)=>{const v=[0,1,2].map(j=>get(skin.P,skin.T[3*t+j])),h=[];for(let j=0;j<3;j++){const a=v[j],b=v[(j+1)%3],p=a[e]-x,q=b[e]-x;if(p*q<0)h.push(add(a,mul(sub(b,a),p/(p-q))))}if(h.length!==2)return;const L=len(sub(h[0],h[1]));all+=L;const n=N[i],p=add(mul(add(h[0],h[1]),.5),mul(n,f.t0+6)),d=[0,0,0];d[e]=1;const r=s.bvh.ray(p,d,.01,T+1),q=s.bvh.ray(p,mul(d,-1),.01,T+1);if(!r||!q||Math.abs(r.t+q.t-T)>1||dot(nT(s.P,s.T,r.tri),d)<0)return;const o=s.bvh.ray(p,n,.01);if(o){on+=L;H.push([o.t+6,L]);at.push([sub(p,mul(n,6)),n]);Q.push(add(p,mul(n,Math.min(o.t/2,20)-3)))}});
    if(!H.length||on<all*.45)continue;const h=Math.round(wmed(H)*10)/10;if(h<8||T>h*.75)continue;out.push({axis:e,pos:Math.round(x*10)/10,h,t:Math.round(T*10)/10,pts:Q,at})}return out}

/** 以垂直肋材長度的平面切開實體,量貼在板外側的斷面。p0=板外表面上的點,ku=肋排列方向,ey=板法向;uc 有值時只取與該處肋腹相連的材料。
 *  回傳 {type,h,t,fw,ft,u,kind}(h=腹板高,不含翼板)或 null */
export function section(s,p0,ku,ey,win,uc){const em=cross(ku,ey),S=[];const pd=dot(p0,em)+1.7e-4;
  for(let t=0;t<s.F.length;t++){const v=[0,1,2].map(j=>get(s.P,s.T[3*t+j])),d=v.map(p=>dot(p,em)-pd);if((d[0]>0)===(d[1]>0)&&(d[1]>0)===(d[2]>0))continue;const h=[];for(let j=0;j<3;j++){const a=d[j],b=d[(j+1)%3];if((a>0)!==(b>0)){const q=sub(add(v[j],mul(sub(v[(j+1)%3],v[j]),a/(a-b))),p0);h.push([dot(q,ku),dot(q,ey)])}}if(h.length!==2||Math.max(h[0][1],h[1][1])<.3||Math.min(h[0][1],h[1][1])>400)continue;S.push(h)}
  const ys=[0];for(const y of S.flatMap(h=>[h[0][1],h[1][1]]).filter(y=>y>0&&y<400).sort((a,b)=>a-b))if(y-ys.at(-1)>.15)ys.push(y);let L=[];
  for(let i=1;i<ys.length;i++){const y=(ys[i-1]+ys[i])/2,x=[];for(const[a,b]of S)if((a[1]>y)!==(b[1]>y))x.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));x.sort((a,b)=>a-b);const iv=[];for(let j=0;j+1<x.length;j+=2)if(x[j+1]-x[j]>.2)iv.push([x[j],x[j+1]]);L.push({y0:ys[i-1],y1:ys[i],iv})}
  if(uc!==undefined){const hit=(a,b)=>a.some(q=>q[0]<b[1]+.05&&q[1]>b[0]-.05);let st=L.findIndex(l=>l.y1>6&&l.iv.some(q=>q[0]<=uc+.5&&q[1]>=uc-.5));if(st<0)return null;const K=L.map(()=>[]);K[st]=L[st].iv.filter(q=>q[0]<=uc+.5&&q[1]>=uc-.5);for(let r=0;r<2;r++){for(let i=st+1;i<L.length;i++)K[i]=L[i].iv.filter(q=>hit(K[i-1],q)||(K[i+1]&&hit(K[i+1],q)));for(let i=L.length-2;i>=0;i--)K[i]=L[i].iv.filter(q=>hit(K[i+1],q)||(i&&hit(K[i-1],q)))}L.forEach((l,i)=>l.iv=K[i])}
  else L.forEach(l=>l.iv=l.iv.filter(q=>q[0]>-win-1&&q[1]<win+1));
  while(L.length&&!L.at(-1).iv.length)L.pop();if(!L.length)return null;for(const l of L){l.W=l.iv.reduce((a,q)=>a+q[1]-q[0],0);l.d=l.y1-l.y0;l.u=l.iv.reduce((a,q)=>a+(q[1]*q[1]-q[0]*q[0])/2,0)/(l.W||1)}
  const H=L.at(-1).y1,mid=L.filter(l=>l.y1>H*.3&&l.y0<H*.7);if(H<8||mid.some(l=>!l.W)||L.some(l=>l.iv.some(q=>q[0]<-win||q[1]>win)))return null;const tw=wmed(mid.map(l=>[l.W,Math.min(l.y1,H*.7)-Math.max(l.y0,H*.3)])),wl=mid.reduce((a,l)=>Math.abs(l.W-tw)<Math.abs(a.W-tw)-.01?l:a),nw=wl.iv.length;
  if(tw<1.5||tw>60||tw>H*.75)return null;let ft=0,fA=0,fu=0;for(let i=L.length-1;i>=0&&L[i].W>=Math.max(tw*1.6,tw+5);i--){ft+=L[i].d;fA+=L[i].W*L[i].d;fu+=L[i].W*L[i].d*L[i].u}
  const r=x=>Math.round(x*10)/10,low=L.find(l=>l.y1>Math.min(1.5,H*.02)),foot=low.W>=Math.max(tw*1.6,tw+5);if(ft>H*.45)return null;if(ft<1)return{type:'flat',h:r(H),t:r(tw),u:wl.u,kind:nw>1?'開口朝外的槽型':'扁鋼',nw,foot};
  const fw=fA/ft;fu/=fA;return{type:nw<2&&Math.abs(fu-wl.u)>fw*.2?'L':'T',h:r(H-ft),t:r(tw),fw:r(fw),ft:r(ft),u:wl.u,nw,foot,kind:nw>1?(foot?'方管':'槽型（開口朝板）'):foot?(Math.abs(fu-wl.u)>fw*.2?'槽鋼側立':'H／I 型鋼'):Math.abs(fu-wl.u)>fw*.2?'L 型':'T 型'};
}

/** 整體都露在腔內的零件(層架、加熱器、載台);橫跨整個腔體的隔板不算 */
export function innards(u,set,solids,Ro={}){const A=new Map(),lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(let t=0;t<u.F.length;t++)if(set.has(u.F[t])){const i=u.own[u.F[t]];A.set(i,(A.get(i)||0)+len(nT(u.P,u.T,t)));for(let j=0;j<3;j++)for(let k=0;k<3;k++){const x=u.P[3*u.T[3*t+j]+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}}
  const out=[];for(const[i,a]of A){if(Ro[i])continue;const s=solids[i];let tot=0;for(let t=0;t<s.F.length;t++)tot+=len(nT(s.P,s.T,t));if(a<tot*.72)continue;if([0,1,2].filter(k=>s.box.size[k]>(hi[k]-lo[k])*.96).length>1)continue;out.push(i)}return out}

/** 門板外側貼著獨立的肋條零件 */
const loose=(solids,si,w)=>{const e=[0,1,2].findIndex(k=>Math.abs(w.n[k])>.999);if(e<0)return false;const sg=Math.sign(w.n[e]);return solids.some((s,i)=>{if(i===si||!s.box)return false;const b=s.box,lo=sg>0?b.lo[e]:-b.hi[e];if(Math.abs(lo-w.W0)>1.5)return false;const o=[0,1,2].filter(k=>k!==e),k=b.size[o[0]]<b.size[o[1]]?o[0]:o[1],m=3-e-k;return b.size[k]<=130&&b.size[e]>b.size[k]*(b.size[k]<=36?1.3:.6)&&b.hi[k]>w.lo[k]&&b.lo[k]<w.hi[k]&&Math.min(b.hi[m],w.hi[m])-Math.max(b.lo[m],w.lo[m])>(w.hi[m]-w.lo[m])*.45})};

/** 合併前的座標整理:①間隙 ≤ 1.5 mm 的相對平面、②同軸且半徑相近的管與孔(面片化後會留縫)互相貼合,③把差距在公差內的座標收斂成同一值。只影響合併用的副本 */
const GAP=1.5;
function seal(solids,use,gaps){const Q=new Map(use.map(i=>[i,Float64Array.from(solids[i].P)])),C=[],F=[],note=(a,b,g)=>{if(g<.05)return;const q=gaps.find(q=>(q.a===a&&q.b===b)||(q.a===b&&q.b===a));q?q.g=Math.max(q.g,g):gaps.push({a,b,g})};
  for(const i of use){const s=solids[i];if(!s.fg){const G=new Map();for(let t=0;t<s.F.length;t++){let g=G.get(s.F[t]);if(!g)G.set(s.F[t],g={i,ts:[],n:[0,0,0],A:0});const n=nT(s.P,s.T,t);g.ts.push(t);g.A+=len(n)/2;g.n=add(g.n,mul(n,.5))}s.fg=[];for(const g of G.values()){const v=[...new Set(g.ts.flatMap(t=>[s.T[3*t],s.T[3*t+1],s.T[3*t+2]]))];g.v=v;g.lo=[1e30,1e30,1e30];g.hi=[-1e30,-1e30,-1e30];for(const q of v)for(let k=0;k<3;k++){const x=s.P[3*q+k];if(x<g.lo[k])g.lo[k]=x;if(x>g.hi[k])g.hi[k]=x}
      if(len(g.n)>.9999*g.A){const n=norm(g.n),k=[0,1,2].find(k=>Math.abs(n[k])>.99999);if(k!==undefined&&g.A>20){g.k=k;g.s=Math.sign(n[k]);g.d=(g.lo[k]+g.hi[k])/2;s.fg.push(g)}continue}
      if(g.ts.length<4)continue;const W=g.ts.map(t=>nT(s.P,s.T,t)),big=Math.max(...W.map(len)),N=W.filter(n=>len(n)>big*.02).map(norm);let ax=null,bl=.3;for(const n of N){const c=cross(N[0],n),l=len(c);if(l>bl){bl=l;ax=norm(c)}}if(ax){const k=[0,1,2].find(k=>Math.abs(ax[k])>.9995);if(k!==undefined)ax=[0,1,2].map(q=>q===k?Math.sign(ax[k]):0)}/* 鞍形端的細長三角形會讓軸向略偏 */if(!ax||N.some(n=>Math.abs(dot(n,ax))>.01))continue;
      // 最小平方圓
      const a=norm(cross(ax,Math.abs(ax[0])<.7?[1,0,0]:[0,1,0])),b=cross(ax,a),p0=get(s.P,v[0]);let sx=0,sy=0,xx=0,yy=0,xy=0,xz=0,yz=0,sz=0;const U=v.map(q=>{const p=sub(get(s.P,q),p0);return[dot(p,a),dot(p,b)]});for(const[x,y]of U){const z=x*x+y*y;sx+=x;sy+=y;sz+=z;xx+=x*x;yy+=y*y;xy+=x*y;xz+=x*z;yz+=y*z}const n=U.length,A=xx-sx*sx/n,B=yy-sy*sy/n,X=xy-sx*sy/n,E=(xz-sx*sz/n)/2,G2=(yz-sy*sz/n)/2,dt=A*B-X*X;if(Math.abs(dt)<1e-9*A*B)continue;const cx=(E*B-G2*X)/dt,cy=(A*G2-X*E)/dt,r=Math.sqrt((sz-2*cx*sx-2*cy*sy)/n+cx*cx+cy*cy);if(!(r>4)||U.some(([x,y])=>Math.abs(Math.hypot(x-cx,y-cy)-r)>.02+r*2e-4))continue;
      const o=add(p0,add(mul(a,cx),mul(b,cy)));g.ax=ax;g.r=r;g.o=o;const c=get(s.P,s.T[3*g.ts[0]]);g.out=dot(N[0],sub(c,add(o,mul(ax,dot(sub(c,o),ax)))))>0;g.z=v.reduce((m,q)=>{const x=dot(get(s.P,q),ax);return[Math.min(m[0],x),Math.max(m[1],x)]},[1e30,-1e30]);s.fg.push(g)}}
    for(const g of s.fg)(g.ax?C:F).push(g)}
  // 平面間隙:移動較小的那一面
  const mv=new Map();for(const e of[0,1,2]){const L=F.filter(g=>g.k===e).sort((a,b)=>a.d-b.d);for(let x=0;x<L.length;x++)for(let y=x+1;y<L.length&&L[y].d-L[x].d<=GAP;y++){let a=L[x],b=L[y];const g=b.d-a.d;if(g<.004||a.i===b.i||a.s<0||b.s>0)continue;const o=[0,1,2].filter(k=>k!==e).map(k=>[Math.min(a.hi[k],b.hi[k])-Math.max(a.lo[k],b.lo[k]),Math.min(a.hi[k]-a.lo[k],b.hi[k]-b.lo[k])]);if(o.some(([w,m])=>w<2||w<m*.5))continue;if(a.A>b.A)[a,b]=[b,a];
      const s=solids[a.i],h=solids[b.i],d=[0,0,0];d[e]=a.s;let on=0,all=0;for(const t of a.ts.slice(0,60)){const w=len(nT(s.P,s.T,t)),r=h.bvh.ray(mul(add(add(get(s.P,s.T[3*t]),get(s.P,s.T[3*t+1])),get(s.P,s.T[3*t+2])),1/3),d,1e-4,GAP+.1);all+=w;if(r)on+=w}if(on<all*.3)continue;const m=mv.get(a);if(!m||m.g<g)mv.set(a,{g,d:b.d,j:b.i})}}
  for(const[a,m]of mv){const q=Q.get(a.i);for(const v of a.v)q[3*v+a.k]=m.d;note(a.i,m.j,m.g)}
  // 同軸的外圓與孔
  for(const a of C)if(a.out){let g=-1,j=-1;for(const b of C)if(!b.out&&b.i!==a.i&&b.r>a.r-.05&&b.r-a.r<=GAP&&b.r>a.r*.98&&Math.abs(dot(a.ax,b.ax))>.99999){const d=sub(b.o,a.o);if(len(sub(d,mul(a.ax,dot(d,a.ax))))>.1+b.r-a.r)continue;const s=Math.sign(dot(a.ax,b.ax)),z=s>0?b.z:[-b.z[1],-b.z[0]];if(Math.min(z[1],a.z[1])-Math.max(z[0],a.z[0])<1)continue;if(b.r-a.r>g){g=b.r-a.r;j=b.i}}
    if(j<0)continue;const q=Q.get(a.i),dr=Math.max(0,g)+Math.min(.62,a.r*.0079)+.03;for(const v of a.v){const p=get(q,v),d=sub(p,a.o),n=norm(sub(d,mul(a.ax,dot(d,a.ax))));for(let k=0;k<3;k++)q[3*v+k]+=n[k]*dr}note(a.i,j,g)}
  for(let k=0;k<3;k++){let n=0;for(const q of Q.values())n+=q.length/3;const S=new Float64Array(n);n=0;for(const q of Q.values())for(let i=k;i<q.length;i+=3)S[n++]=q[i];S.sort();const at=[],to=[];for(let i=0;i<S.length;){let j=i+1;while(j<S.length&&S[j]-S[j-1]<3e-4&&S[j]-S[i]<3e-3)j++;at.push(S[i]);to.push(Math.round((S[i]+S[j-1])*5e3)/1e4);i=j}
    for(const q of Q.values())for(let i=k;i<q.length;i+=3){const x=q[i];let a=0,b=at.length-1;while(a<b){const m=(a+b+1)>>1;if(at[m]<=x)a=m;else b=m-1}q[i]=to[a]}}
  return Q}

/** 蓋在孔上的小片(視窗玻璃、小盲板):中間後面是空的、周邊貼著別的零件 */
function lids(solids,i,D){const s=solids[i],b=s.box,o=[0,1,2].sort((x,y)=>b.size[x]-b.size[y]),e=o[0];if(b.size[o[2]]<Math.max(40,D*.03)||b.size[e]>b.size[o[1]]*.35||b.size[o[1]]<b.size[o[2]]*.4)return false;const c=b.lo.map((x,k)=>(x+b.hi[k])/2),d=[0,0,0];d[e]=1;const p0=c.slice();p0[e]=b.lo[e]-1;if(!s.bvh.ray(p0,d))return false;
  return[1,-1].some(sg=>{const v=mul(d,sg),at=(x,y)=>{const p=c.slice();p[e]+=sg*(b.size[e]/2-.3);p[o[1]]+=x*b.size[o[1]]/2;p[o[2]]+=y*b.size[o[2]]/2;return p},hit=(p,m)=>solids.some((q,j)=>j!==i&&!q.open&&[0,1,2].every(k=>p[k]>q.box.lo[k]-m-1&&p[k]<q.box.hi[k]+m+1)&&q.bvh.ray(p,v,1e-6,m));if(hit(at(.02,.013),6))return false;let n=0;for(let a=0;a<12;a++)if(hit(at(.95*Math.cos(a*Math.PI/6+.1),.95*Math.sin(a*Math.PI/6+.1)),1.9))n++;return n>6})}

/** 接在接管法蘭外面、另一端封閉的設備(渦輪泵、真空計):內部空間只經由接管口相通,不算腔體 */
export function devices(u,set,solids,Ro={}){const S=new Map(),e2=new Map();for(let t=0;t<u.F.length;t++)if(set.has(u.F[t])){const i=u.own[u.F[t]];let s=S.get(i);if(!s)S.set(i,s={lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30],nb:new Map()});for(let j=0;j<3;j++){for(let k=0;k<3;k++){const x=u.P[3*u.T[3*t+j]+k];s.lo[k]=Math.min(s.lo[k],x);s.hi[k]=Math.max(s.hi[k],x)}const k=ekey(u.T[3*t+j],u.T[3*t+(j+1)%3]),q=e2.get(k);if(q===undefined)e2.set(k,t);else{const a=u.own[u.F[q]];if(a!==i){s.nb.set(u.F[q],q);S.get(a).nb.set(u.F[t],t)}}}}
  // 由外往內逐件拿掉(泵浦 → 閘閥)
  const out=[];for(let go=true;go;){go=false;const lv=[...S].filter(([i])=>!out.includes(i)),lo=[0,1,2].map(k=>Math.min(...lv.map(([,s])=>s.lo[k]))),hi=[0,1,2].map(k=>Math.max(...lv.map(([,s])=>s.hi[k]))),ex=hi.map((x,k)=>x-lo[k]);for(const[i,s]of lv){if(Ro[i]||lv.length<2||out.includes(i))continue;for(let k=0;k<3;k++)for(const sg of[1,-1]){const o=[0,1,2].filter(q=>q!==k),mouth=sg>0?s.lo[k]:s.hi[k];if(s.hi[k]-s.lo[k]<20||o.some(q=>s.hi[q]-s.lo[q]>ex[q]*.6)||(sg>0?s.hi[k]<hi[k]-1:s.lo[k]>lo[k]+1))continue;
    // 其他零件的真空面都在接合面另一側,而且銜接處是一段接管(圓柱面、長度 ≥ 25)
    let ok=s.nb.size>0;for(const[j,q]of lv)if(j!==i&&(sg>0?q.hi[k]>mouth+3:q.lo[k]<mouth-3))ok=false;if(!ok)continue;let tube=false;for(const[f]of s.nb){if(out.includes(u.own[f]))continue;let a=1e30,b=-1e30,A=0,n=[0,0,0];for(let t=0;t<u.F.length;t++)if(u.F[t]===f){const c=nT(u.P,u.T,t);A+=len(c);n=add(n,c);for(let j=0;j<3;j++){const x=u.P[3*u.T[3*t+j]+k];a=Math.min(a,x);b=Math.max(b,x)}}if(len(n)<A*.2&&b-a>25)tube=true}
    // 另一端要封閉;貫通的閥件只有在外側設備也拿掉時才一起拿掉
    if(tube){const s1=solids[i],c=s.lo.map((x,q)=>(x+s.hi[q])/2),d=[0,0,0];d[k]=sg;c[k]=mouth-sg*2;c[o[0]]+=.013;const outer=[...S].some(([j,q])=>out.includes(j)&&(sg>0?q.lo[k]>=s.hi[k]-3:q.hi[k]<=s.lo[k]+3));if(!outer&&!s1.bvh.ray(c,d))tube=false}if(tube&&!out.includes(i)){out.push(i);go=true}}}}
  return out}

/** 布林合併較大的實體;F 為「零件×CAD 面×連通塊」編號,own 為各編號所屬零件 */
export function unite(solids,M,D,R={},skip=new Set(),gaps=[]){
  const list=[],ids=[],use=[];solids.forEach(s=>s.box??=box(s.P));solids.forEach((s,i)=>{const r=R[i];if(!(skip.has(i)||s.open||r==='rib'||r==='tube'||r==='extra'||(!r&&Math.max(...s.box.size)<D*.12&&!lids(solids,i,D))))use.push(i)});const Q=seal(solids,use,gaps);solids.forEach((s,i)=>{if(!Q.has(i))return;
    try{const id=M.Manifold.reserveIDs(1),q=new M.Mesh({numProp:3,vertProperties:Float32Array.from(Q.get(i)),triVerts:Uint32Array.from(s.T),faceID:Uint32Array.from(s.F),runIndex:Uint32Array.from([0,s.T.length]),runOriginalID:Uint32Array.from([id])}),m=new M.Manifold(q);if(m.isEmpty?.())return;list.push(m);ids[id]=i}catch{}});
  if(list.length<2)return null;const u=M.Manifold.union(list),g=u.getMesh(),P=Array.from(g.vertProperties),T=Array.from(g.triVerts),n=T.length/3,own0=new Int32Array(n);
  for(let r=0;r<g.runOriginalID.length;r++)for(let t=g.runIndex[r]/3;t<g.runIndex[r+1]/3;t++)own0[t]=ids[g.runOriginalID[r]];
  const key=t=>own0[t]*65536+g.faceID[t],par=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(par[i]!==i)i=par[i]=par[par[i]];return i},em=new Map();
  for(let t=0;t<n;t++)for(let j=0;j<3;j++){const k=ekey(T[3*t+j],T[3*t+(j+1)%3]),o=em.get(k);if(o===undefined)em.set(k,t);else if(key(o)===key(t))par[find(o)]=find(t)}
  const map=new Map(),F=[],own=[];for(let t=0;t<n;t++){const r=find(t);if(!map.has(r)){map.set(r,map.size);own.push(own0[t])}F.push(map.get(r))}
  for(const m of list)m.delete();u.delete();return{P,T,F,nf:own.length,own,vol:1,open:false,name:''};
}

/** 從合併後的內壁面剝離門蓋與孔緣、補平小孔、合併共平面的板。回傳 {src,keep,covers} */
export function tidy(s,set,solids,D,R={},base=-1,BP=new Set()){
  const bolt=new Set([...BP].flatMap(k=>k.split('_').map(Number)));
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
    // 整箱都用螺栓鎖的板件:相鄰的平板不能一起當蓋板拆掉,只拆名稱寫明是門/蓋、且彼此不相鄰的
    const isDoor=i=>/door|\blid|cover|gate|門|盖|蓋/i.test(solids[i].name||'')&&!/frame|flange|框|法蘭/i.test(solids[i].name||'');const flatB=new Set(),named=i=>isDoor(i)&&!R[i];for(const[si,L]of by){const m=L.reduce((a,g)=>g.A>a.A?g:a);if((bolt.has(si)||named(si))&&!R[si]&&m.flat&&L.every(g=>g===m||g.A<m.A*.01))flatB.add(si)}
    const lone=si=>{if(!flatB.has(si))return false;const o=new Set();for(const g of by.get(si))for(const q of g.nb){const i=own[q.id];if(i!==si&&flatB.has(i))o.add(i)}return(!o.size&&(bolt.has(si)||isDoor(si)))||(isDoor(si)&&![...o].some(isDoor))};const solo=new Set([...flatB].filter(lone));
    for(const[si,L]of by){const role=R[si],force=role==='cover'||role==='glass'||(!role&&base>=0&&si!==base&&L.length===1&&L[0].flat);if(role==='wall')continue;const m=L.slice().sort((a,b)=>b.A-a.A)[0];if(!role&&m.flat){const o=mul(m.n,-1),w={n:o,W0:dot(get(P,T[3*m.ts[0]]),o)+th(m),lo:m.lo,hi:m.hi};if(bars(solids[si],w).length||loose(solids,si,w))continue}if(!force&&(!m.flat||L.some(g=>g!==m&&g.A>m.A*.01&&!(g.flat&&dot(g.n,m.n)>.999))))continue;const nb=new Set();for(const g of L)for(const o of g.nb)if(own[o.id]!==si)nb.add(o);if(!nb.size)continue;
      if(!force&&!solo.has(si)&&[...nb].some(o=>{const[a,b]=ext(o,m.n);return b-a>lim}))continue; // 相鄰面很深:是腔體端板,不是蓋
      const b=dot(get(P,T[3*m.ts[0]]),m.n),tk=th(m);// 蓋板底下的框有多深(窗框、墊環可能疊好幾層):沿側面一路走到腔壁
      let depth=0;{const seen=new Set(nb),st=[...nb];while(st.length){const o=st.pop(),[p,q]=ext(o,m.n),side=Math.abs(dot(o.n,m.n))<.2||!o.flat;if(q-p>lim||p<b-1||q>b+lim||(!side&&o.A>m.A*1.5))continue;depth=Math.max(depth,q-b);for(const x of o.nb)if(!seen.has(x)&&own[x.id]!==si){seen.add(x);st.push(x)}}}
      if(force||tk<=Math.min(150,D*.15))covers.push({solid:si,depth,A:m.A,n:mul(m.n,-1),t:Math.round(tk*100)/100,at:b,lo:m.lo.slice(),hi:m.hi.slice(),pv:m.ts.flatMap(t=>[0,1,2].map(j=>get(P,T[3*t+j])))});for(const g of L)G.delete(g.id);
      // 大開口外圍的獨立法蘭框是腔體的一部分,深度要留著
      const big=m.A>tot*.03,frame=o=>big&&own[o.id]!==base&&by.get(own[o.id])?.every(g=>{const[a,b]=ext(g,m.n);return b-a<=lim&&Math.abs(dot(g.n,m.n))<.2&&g.flat});
      for(const o of nb){if(frame(o))continue;const[p,q]=ext(o,m.n);if(q-p<=lim&&(Math.abs(dot(o.n,m.n))<.2||!o.flat))G.delete(o.id)}c++}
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
  while(nx.size){const s0=nx.keys().next().value;let v=s0;const L=[];while(nx.has(v)){const e=nx.get(v);nx.delete(v);L.push(e);v=e[1]}if(v!==s0||L.length<3)continue;const b=box(L.flatMap(e=>get(P,e[0]))),m=Math.max(...b.size);const bv=L.every(e=>bossV.has(e[0])),multi=new Set(L.map(e=>F2[e[2]])).size>1;let a=[0,0,0];const c0=mul(L.reduce((q,e)=>add(q,get(P,e[0])),[0,0,0]),1/L.length);for(const e of L)a=add(a,cross(sub(get(P,e[0]),c0),sub(get(P,e[1]),c0)));const n0=norm(a),flat=L.every(e=>Math.abs(dot(sub(get(P,e[0]),c0),n0))<2),thin=flat&&len(a)/2<m*2;
    if((m>15&&!bv&&!thin)||(multi&&!thin&&!(flat&&bv)))continue;
    const c=P.length/3;P.push(...mul(L.reduce((q,e)=>add(q,get(P,e[0])),[0,0,0]),1/L.length));for(const e of L){T2.push(e[1],e[0],c);F2.push(F2[e[2]]);O2.push(O2[e[2]])}filled++}
  return{src:{...s,P,T:T2,F:F2,nf:fin.size,own2:O2,bvh:null},keep:new Set(fin.values()),covers,filled};
}

/** 零件的側面(法向 ±k)大半貼著別的零件:那是法蘭,不是肋 */
function mated(solids,si,k){const s=solids[si],b=s.box;let best=null;for(const sg of[1,-1]){const d=[0,0,0];d[k]=sg;const hit=new Map();let all=0;for(let t=0;t<s.F.length;t++){const n=nT(s.P,s.T,t),a=len(n);if(n[k]*sg<a*.999)continue;all+=a;const v=[0,1,2].map(j=>get(s.P,s.T[3*t+j]));for(const w of[[.34,.33,.33],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]]){const p=add(add(mul(v[0],w[0]),mul(v[1],w[1])),mul(v[2],w[2]));p[k]-=sg*.3;for(let j=0;j<solids.length;j++){const o=solids[j].box;if(j===si||solids[j].open||[0,1,2].some(q=>p[q]<o.lo[q]-2||p[q]>o.hi[q]+2))continue;const r=solids[j].bvh.ray(p,d,1e-6,2.3);if(r){hit.set(j,(hit.get(j)||0)+a/4);break}}}}for(const[j,a]of hit)if(a>all*.3&&(!best||a>best.a))best={j,a}}return best?best.j:-1}

/** 外部肋材:貼著腔壁外側的板條、型鋼或環。openings:開口(排除法蘭);skipS:已知不是肋的零件 */
export function findRibs(solids,skin,used,R={},own=null,openings=[],skipS=new Set()){
  const bvh=new BVH(skin.P,skin.T),out=[],idx=[],lost=[],sup=[],flanges=[],domes=[],kinds=new Map(),
    put=(k,h,T,faces,pos,w,x)=>{const ty=x&&x.type!=='flat'?x:null,sg=ty?ty.type+ty.fw+'_'+ty.ft:'',g=out.find(r=>r.whole===!!w&&r.axis===k&&Math.abs(r.h-h)<.6&&Math.abs(r.t-T)<.3&&r.sg===sg&&r.faces.join()===faces.join());g?g.pos.push(pos):out.push({axis:k,h,t:T,faces,pos:[pos],whole:!!w,sg,...(ty?{type:ty.type,fw:ty.fw,ft:ty.ft}:{type:'flat'})})},
    // 換算說明:目前的肋材模型只有扁鋼、T、L
    say=x=>{if(!x||(x.type==='flat'&&x.nw<2))return;const m=x.type==='flat'?`扁鋼 ${x.h}×${x.t}`:`${x.type} 型 腹板 ${Math.round(x.h)}×${x.t}、翼板 ${Math.round(x.fw)}×${x.ft}`,k=x.nw>1||x.foot?`${x.kind} 以等效 ${m} 計算（${[x.nw>1?'兩側腹板厚度合併':'',x.foot?'貼壁側翼板不計，略偏保守':''].filter(Boolean).join('，')}）`:`${x.kind}：腹板 ${Math.round(x.h)}×${x.t}、翼板 ${Math.round(x.fw)}×${x.ft}`;kinds.set(k,(kinds.get(k)||0)+1)},seg=[];let whole=0;
  const box0=skin.faces.filter(f=>f.main&&!f.tube).reduce((a,f)=>{for(let k=0;k<3;k++){a.lo[k]=Math.min(a.lo[k],f.lo[k]);a.hi[k]=Math.max(a.hi[k],f.hi[k])}return a},{lo:[1e30,1e30,1e30],hi:[-1e30,-1e30,-1e30]}),wmax=Math.max(0,...skin.faces.filter(f=>f.main).map(f=>f.t0||0))+60;
  const rim=(k,pos,T)=>openings.some(o=>{if(Math.abs(o.n[k])<.99)return false;const x=(pos-o.c[k])*o.n[k];return Math.abs(x)<T/2+6&&Math.max(o.a,o.b)>skin.D*.2}),E=[[1,0,0],[0,1,0],[0,0,1]];
  // 一體的肋:逐面找板條,再量斷面(翼板、雙腹板)
  if(own)for(const f of skin.faces){if(!f.main||!f.t0||f.tube||R['f'+f.id])continue;const s=solids[own[f.id]];if(!s||s.open)continue;let L;const W0=f.planar?dot(f.c,f.n)+f.t0:0;
    if(f.planar){L=bars(s,{n:f.n,W0,lo:f.lo,hi:f.hi});const e=[0,1,2].find(k=>Math.abs(f.n[k])>.999);if(L.length)for(const r of L){const m=3-e-r.axis,S=[];for(const q of[.37,.52,.66]){const p=f.c.slice();p[e]=W0*f.n[e];p[r.axis]=r.pos;p[m]=f.lo[m]+(f.hi[m]-f.lo[m])*q;const x=section(s,p,E[r.axis],f.n,170,0);if(x&&(x.type!=='flat'||x.nw>1))S.push(x)}if(S.length>1){const x=S[0];r.sec=x;r.h=x.h;r.t=x.t;r.pos=Math.round((r.pos+x.u)*10)/10}}
      // 雙腹板的兩支腳併成一支
      L=L.filter((r,i)=>!L.some((q,j)=>j<i&&r.sec?.nw>1&&q.axis===r.axis&&Math.abs(q.pos-r.pos)<1));
      // 翼板的側緣不是另一支肋
      L=L.filter(r=>r.sec||!L.some(q=>q.sec&&q.sec.type!=='flat'&&q!==r&&q.axis===r.axis&&Math.abs(q.pos-r.pos)<q.sec.fw/2+1&&Math.abs(q.sec.h+q.sec.ft-r.h)<1.5))}
    else L=hoops(s,skin,f);
    if(f.planar){const e=[0,1,2].find(k=>Math.abs(f.n[k])>.999);for(const r of L){const m=3-e-r.axis;r.pts=[.1,.3,.5,.7,.9].map(q=>{const p=[0,0,0];p[e]=(W0+Math.min(r.h/2,20))*f.n[e];p[r.axis]=r.pos;p[m]=f.lo[m]+(f.hi[m]-f.lo[m])*q;return p})}}
    // 圓筒環肋同樣量斷面,補上翼板
    else for(const r of L){const S=r.at.filter((_,i)=>i%Math.max(1,r.at.length>>2)===1||r.at.length<5).slice(0,4).map(([p,n])=>section(s,p,E[r.axis],n,170,0)).filter(x=>x&&x.type!=='flat');if(S.length>1){r.sec=S[0];r.h=S[0].h;r.t=S[0].t;r.pos=Math.round((r.pos+S[0].u)*10)/10}}
    L=L.filter(r=>r.sec||!L.some(q=>q.sec&&q!==r&&q.axis===r.axis&&Math.abs(q.pos-r.pos)<q.sec.fw/2+1));
    // 側面貼著另一個零件的是法蘭
    const seat=r=>[1,-1].some(sg=>{const d=mul(E[r.axis],sg);return r.pts.filter(p=>{const q=p;return solids.some((o,j)=>o!==s&&!o.open&&[0,1,2].every(k=>q[k]>o.box.lo[k]-r.t/2-8&&q[k]<o.box.hi[k]+r.t/2+8)&&o.bvh.ray(q,d,1e-6,r.t/2+6))}).length>r.pts.length*.5});
    for(const r of L){if(rim(r.axis,r.pos,r.t)||seat(r))continue;say(r.sec);put(r.axis,r.h,r.t,[f.id],r.pos,true,r.sec);whole++}}
  solids.forEach((s,si)=>{const role=R[si],force=role==='rib';if(used.has(si)||skipS.has(si)||s.open||(role&&!force))return;const b=s.box,A=[0,0,0];let tot=0;for(let t=0;t<s.F.length;t++){const n=nT(s.P,s.T,t),a=len(n)/2;tot+=a;const u=norm(n);for(let k=0;k<3;k++)if(Math.abs(u[k])>.999)A[k]+=a}
    // 圍著開口的框(窗框、墊環):中心對著開口、中間貫通
    if(!force&&openings.some(o=>{const e=[0,1,2].find(k=>Math.abs(o.n[k])>.99);if(e===undefined)return false;const c=b.lo.map((x,k)=>(x+b.hi[k])/2),x=(c[e]-o.c[e])*o.n[e],x0=x-b.size[e]/2;return b.size[e]>=8&&x>-60&&x<150&&x0<(o.wt||0)+5&&x0+b.size[e]>-3&&(!o.cover||(o.gap!==undefined&&x0<o.gap-1))&&[0,1,2].every(k=>k===e||(Math.abs(c[k]-o.c[k])<Math.max(5,o.b*.03)&&b.size[k]>o.b*.99&&b.size[k]<o.a*1.6+120))&&!s.bvh.ray(add(o.c,mul(o.n,x-b.size[e]/2-3)),o.n,1e-6,b.size[e]+6)})){flanges.push(si);return}
    const k=[0,1,2].sort((x,y)=>A[y]-A[x])[0],t=b.size[k],L=Math.max(...b.size);const short=!force&&(L<skin.D*.12||t>L*.15),flat=force||!(A[k]<tot*.6||t>60||(short&&(t>36||L<t*2.5)));if(!flat&&L<skin.D*.12)return;
    // 明顯伸出腔壁之外的長桿是機架或支撐,不是肋
    if(!force&&L>skin.D*.12){const m=b.size.indexOf(L);if(b.lo[m]<box0.lo[m]-Math.max(60,L*.1)-wmax||b.hi[m]>box0.hi[m]+Math.max(60,L*.1)+wmax){const c=b.lo.map((x,k)=>(x+b.hi[k])/2),h=bvh.closest(c),w=norm(nT(skin.P,skin.T,h.t));if(h.d<250&&Math.abs(w[m])<.5)sup.push(si);return}}
    const touch=(ax,tol)=>{const cont=new Map(),hs=[];let ca=0,at=null;for(let q=0;q<s.F.length;q++){const c=mul(add(add(get(s.P,s.T[3*q]),get(s.P,s.T[3*q+1])),get(s.P,s.T[3*q+2])),1/3),n=nT(s.P,s.T,q),a=len(n)/2,u=norm(n);if(ax!==null&&Math.abs(u[ax])>.9)continue;const h=bvh.closest(c),f=skin.faces[skin.F[h.t]],w=norm(nT(skin.P,skin.T,h.t)),d=dot(sub(c,h.p),w),t0=f.t0||0;
      if(dot(u,w)<-.95&&Math.abs(d-t0)<(force?6:tol)&&h.d<t0+(force?8:tol+.3)){cont.set(f.id,(cont.get(f.id)||0)+a);ca+=a;if(!at||a>at.a)at={a,c,n:w,f}}else if(dot(u,w)>.97&&d>t0+2)hs.push([d-t0,a])}return{cont,hs,ca,at}};
    if(flat&&(()=>{const{cont,hs,ca,at}=touch(k,1.2);
      if((!force&&ca<t*L*.35)||!hs.length||!ca)return false;const h=Math.round(wmed(hs)*10)/10,T=Math.round(t*10)/10;if(h>400)return false;
      const faces=[...cont].filter(([f,a])=>a>t*8||force||!skin.faces[f].planar).map(x=>x[0]).sort((a,b)=>a-b),pos=Math.round((b.lo[k]+b.hi[k])*50)/100;if(!faces.length)return false;
      if(!force){const j=mated(solids,si,k);if(j>=0&&used.has(j)){flanges.push(si);domes.push([j,si]);return true}if(j>=0){lost.push(si);return true}}
      if(short){if(faces.length!==1||h<T*1.3)return false;const f=skin.faces[faces[0]],e=[0,1,2].findIndex(i=>Math.abs(f.n[i])>.99);if(e<0||e===k)return false;const m=3-e-k,g=seg.find(g=>g.f===faces[0]&&g.k===k&&Math.abs(g.pos-pos)<1&&Math.abs(g.h-h)<1);const w=b.size[m];g?(g.len+=w,g.ids.push(si)):seg.push({f:faces[0],k,m,pos,h,T,len:w,ids:[si]});return true}
      const p=at.c.slice();p[k]=(b.lo[k]+b.hi[k])/2;const x=t>4&&at.f.planar?section(s,p,E[k],at.n,t/2):null;if(x&&(x.type!=='flat'||x.nw>1)){say(x);idx.push(si);put(k,x.h,x.t,faces,Math.round((p[k]+x.u)*10)/10,false,x);return true}
      idx.push(si);put(k,h,T,faces,pos);return true})())return;
    // 型鋼:依接觸面決定排列方向,切斷面量測
    const c=touch(null,1.2);if(!c.at)return;const f=c.at.f,e=f.planar?[0,1,2].find(i=>Math.abs(f.n[i])>.999):undefined,o=[0,1,2].filter(i=>i!==e),kk=f.planar?(e===undefined?-1:b.size[o[0]]<b.size[o[1]]?o[0]:o[1]):[0,1,2].sort((x,y)=>b.size[x]-b.size[y]).find(i=>Math.abs(c.at.n[i])<.02)??-1;let ok=false;
    if(kk>=0&&mated(solids,si,kk)<0&&b.size[kk]<=220){const m=f.planar?3-e-kk:-1,span=f.planar?Math.min(b.hi[m],f.hi[m])-Math.max(b.lo[m],f.lo[m]):1e9;if(f.planar?span>(f.hi[m]-f.lo[m])*.35&&span>b.size[kk]*1.8:L>skin.D*.3){const S=[];for(const q of f.planar?[.37,.52,.66]:[0]){const p=c.at.c.slice();p[kk]=(b.lo[kk]+b.hi[kk])/2;if(f.planar){p[m]=Math.max(b.lo[m],f.lo[m])+span*q;p[e]=(dot(f.c,f.n)+f.t0)*f.n[e]}const x=section(s,p,E[kk],c.at.n,b.size[kk]/2+.5);if(x)S.push(x)}const x=S[S.length>>1];if(x&&S.length>(f.planar?1:0)){const faces=[...c.cont].filter(([,a])=>a>x.t*8).map(q=>q[0]).sort((a,b)=>a-b);if(faces.length){say(x);idx.push(si);put(kk,x.h,x.t,faces,Math.round(((b.lo[kk]+b.hi[kk])/2+x.u)*10)/10,false,x);ok=true}}}}
    if(!ok){const j=kk>=0?mated(solids,si,kk):-1;if(j>=0&&!f.planar){if(used.has(j))flanges.push(si)}else if(L>skin.D*.25&&c.hs.some(h=>h[0]>8)&&Math.abs(c.at.n[b.size.indexOf(L)])<.5)lost.push(si)}});
  // 被交叉肋切成多段者:同一直線的總長夠長才算一道肋
  for(const g of seg){const f=skin.faces[g.f];if(g.len<(f.hi[g.m]-f.lo[g.m])*.4)continue;if(rim(g.k,g.pos,g.T)){flanges.push(...g.ids);continue}idx.push(...g.ids);put(g.k,g.h,g.T,[g.f],g.pos)}
  // 同一位置跨多面的肋先連成環,再把面組合相同者併成一組
  {const at=new Map();for(const r of out)for(const p of r.pos){const k=[...at.keys()].find(k=>{const q=at.get(k);return q.whole===r.whole&&q.sg===r.sg&&q.axis===r.axis&&Math.abs(q.h-r.h)<.6&&Math.abs(q.t-r.t)<.3&&Math.abs(q.p-p)<.6});if(k!==undefined){const q=at.get(k);r.faces.forEach(f=>q.faces.add(f))}else at.set(at.size,{axis:r.axis,h:r.h,t:r.t,p,whole:r.whole,sg:r.sg,x:r,faces:new Set(r.faces)})}
    out.length=0;for(const q of at.values())put(q.axis,q.h,q.t,[...q.faces].sort((a,b)=>a-b),q.p,q.whole,q.x)}
  for(const r of out)r.pos=[...new Set(r.pos)].sort((a,b)=>a-b);
  // 同斷面、同方向且合併後不會多切出肋線者併成一組
  const miss=(a,b)=>a.pos.every(p=>b.pos.includes(p)||b.faces.every(f=>a.faces.includes(f)||p<skin.faces[f].lo[a.axis]+.5||p>skin.faces[f].hi[a.axis]-.5));
  const mer=[];for(const r of out){const g=mer.find(q=>q.whole===r.whole&&q.sg===r.sg&&q.axis===r.axis&&q.h===r.h&&q.t===r.t&&miss(q,r)&&miss(r,q));if(g){g.faces=[...new Set([...g.faces,...r.faces])];g.pos=[...new Set([...g.pos,...r.pos])].sort((a,b)=>a-b)}else mer.push(r)}
  // 一體材料:厚度量測時明顯超過板厚、又不在已辨識的肋或開口附近
  const fused=[];for(const f of skin.faces){if(!f.main||!f.planar||!f.t0||!f.tk)continue;let U=0,n=0,W=0;for(const[p,th,w]of f.tk){W+=w;if(th<f.t0*1.6||th<f.t0+6)continue;if(mer.some(r=>r.faces.includes(f.id)&&r.pos.some(x=>Math.abs(p[r.axis]-x)<Math.max(r.t,r.fw||0)/2+3)))continue;if(openings.some(o=>{const d=sub(p,o.c),x=dot(d,o.n);return Math.abs(dot(o.n,f.n))<.3?Math.abs(x)<60:len(d)<o.d*.6+60}))continue;U+=w;n++}if(n>3&&U>W*.025)fused.push(f.id)}
  // 環肋在外轉角是否真的相連:取轉角外側方塊的中心,在任何實體內才算相連;有一角是空的就標 snip(兩面的肋各自到轉角為止)
  const inS=p=>solids.some(s=>{const h=s.bvh?.ray(p,[.5773,.5774,.5775],1e-6);return h&&dot(nT(s.P,s.T,h.tri),[1,1,1])>0});
  for(const r of mer){const F=r.faces.map(f=>skin.faces[f]).filter(f=>f.planar&&f.main);for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++){const a=F[i],b=F[j];if(Math.abs(dot(a.n,b.n))>.3)continue;
    for(const x of r.pos){const ax=[0,0,0];ax[r.axis]=x;const p=add(ax,add(mul(a.n,dot(a.c,a.n)+(a.t0||0)+r.h/2),mul(b.n,dot(b.c,b.n)+(b.t0||0)+r.h/2)));if(!inS(p))r.snip=true}}}
  for(const r of mer)delete r.sg;return{ribs:mer,idx,whole,lost,sup,flanges,domes:domes.filter(([a])=>skin.faces.some((f,i)=>f.main&&!f.planar&&own?.[i]===a)),fused,kinds:[...kinds].map(([k,n])=>k+(n>1?` ×${n}`:''))};
}

/** 開口上的接管零件:同軸、從開口起一個接一個相接、中間貫通,才給出內徑與法蘭外徑 */
export function fitTubes(solids,openings,used,Ro={}){const hit=[];for(const o of openings){if(!o.round||o.cover)continue;const L=[];solids.forEach((s,i)=>{const f=Ro[i]==='tube';if(used.has(i)||(Ro[i]&&!f))return;const b=s.box,c=b.lo.map((x,k)=>(x+b.hi[k])/2),d=sub(c,o.c),ax=dot(d,o.n);if(len(sub(d,mul(o.n,ax)))>Math.max(1.5,o.d*.03)||Math.max(...b.size)>o.d*4+60||Math.abs(ax)>o.d*2+80)return;let R1=0,r1=1e9,e1=-1e9,e0=1e9;for(let q=0;q<s.P.length;q+=3){const e=sub(get(s.P,q/3),o.c),x=dot(e,o.n),y=Math.sqrt(Math.max(0,dot(e,e)-x*x));R1=Math.max(R1,y);r1=Math.min(r1,y);e1=Math.max(e1,x);e0=Math.min(e0,x)}
    // 軸線被擋住 = 盲板、泵浦或儀表,不是接管
    if(R1>=o.d*.45&&(f||!s.bvh.ray(add(o.c,add(mul(o.n,e0-5),mul(perp(o.n),.013))),o.n,1e-6)))L.push({i,R1,r1,e0,e1,f})});
  let R=0,r=1e9,E=(o.wt||0)+5;for(let go=true;go;){go=false;for(const q of L)if(!q.on&&(q.f||(q.e0<E+3&&q.e1>-60))){q.on=go=true;hit.push(q.i);E=Math.max(E,q.e1);R=Math.max(R,q.R1);if(q.r1>o.d*.2)r=Math.min(r,q.r1)}}
  if(R){o.out=Math.round(Math.max(...L.filter(q=>q.on).map(q=>q.e1),0)*10)/10;o.fod=Math.round(R*20)/10;o.hole=o.d;if(r<1e9&&2*r<o.d*1.02)o.d=Math.round(r*20)/10}}return hit}
const perp=n=>norm(cross(n,Math.abs(n[0])<.7?[1,0,0]:[0,1,0]));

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


/** 判讀結果可能不可信的跡象 → [{code,text,solids}]。沒有疑點就是空陣列。roleOf(i) 給零件角色;使用者自己指定過的零件不再質疑 */
export function doubts(solids,skin,openings,roleOf,Ro,{mode,lost=[],label,colors=[]}){
  const out=[],put=(code,text,s=[])=>out.push({code,text,solids:s});if(mode==='envelope'){put('nocavity','找不到封閉的內部空腔，目前是用外形推算，請先確認零件角色。');return out}if(mode!=='wall')return out;
  const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];for(const f of skin.faces)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],f.lo[k]);hi[k]=Math.max(hi[k],f.hi[k])}
  const ex=hi.map((x,k)=>x-lo[k]),d0=len(ex),bvh=new BVH(skin.P,skin.T),free=i=>roleOf(i)==='extra'&&!Ro[i]&&!solids[i].open,pane=/glass|quartz|viewport|sapphire|acrylic|pmma|polycarb|玻璃|石英|視窗片|壓克力|亞克力/i,loops=openings.map(o=>{const L=o.verts.map(v=>get(skin.P,v)),l=[0,1,2].map(k=>Math.min(...L.map(p=>p[k]))),h=[0,1,2].map(k=>Math.max(...L.map(p=>p[k])));return{L,l,h}});
  // ① 整面大小的板被當成附件,而它背後沒有腔壁也沒有蓋板
  for(let i=0;i<solids.length;i++){if(!free(i))continue;const b=solids[i].box,e=[0,1,2].reduce((a,k)=>b.size[k]<b.size[a]?k:a),o=[0,1,2].filter(k=>k!==e);if(o.some(k=>b.size[k]<ex[k]*.5)||b.size[e]>Math.min(...o.map(k=>b.size[k]))*.35)continue;
    const c=(b.lo[e]+b.hi[e])/2,s=c>(lo[e]+hi[e])/2?1:-1,gap=s>0?b.lo[e]-hi[e]:lo[e]-b.hi[e];if(gap>40+d0*.05||gap<-b.size[e]-d0*.05)continue;const d=[0,0,0];d[e]=-s;let n=0,open=0;
    for(let x=1;x<8;x++)for(let y=1;y<8;y++){const p=[0,0,0];p[e]=(s>0?Math.max(b.hi[e],hi[e]):Math.min(b.lo[e],lo[e]))+s;p[o[0]]=lo[o[0]]+ex[o[0]]*x/8;p[o[1]]=lo[o[1]]+ex[o[1]]*y/8;if(o.some(k=>p[k]<b.lo[k]||p[k]>b.hi[k]))continue;if(!solids[i].bvh.ray(p,d))continue;n++;const r=bvh.ray(p,d);if(!r||dot(nT(skin.P,skin.T,r.tri),d)<0)continue;if(openings.some((q,j)=>q.cover&&Math.abs(q.n[e])>.9&&q.n[e]*s>0&&o.every(k=>p[k]>=loops[j].l[k]-1&&p[k]<=loops[j].h[k]+1)))continue;open++}
    if(n>8&&open>n*.5)put('plate',`${label(i)} 有整面腔壁那麼大，卻被當成附件，而它背後是開放的。它可能是腔壁或門。`,[i])}
  openings.forEach((o,j)=>{const{L}=loops[j],dev=Math.max(...L.map(p=>Math.abs(dot(sub(p,o.c),o.n))));if(o.b<d0*.12&&o.b<60)return;
    // ② 開口不在一個平面上;整面沒有封閉
    if(dev>o.b*.08&&o.b>d0*.1&&!o.round){put('loop',`${Math.round(o.a)}×${Math.round(o.b)} 的開口橫跨好幾個面，可能有腔壁零件漏接。`);return}
    if(o.cover)return;const e=[0,1,2].reduce((a,k)=>Math.abs(o.n[k])>Math.abs(o.n[a])?k:a),side=ex.reduce((a,x,k)=>k===e?a:a*x,1);let seen=false;
    // ③ 開口正前方有板,但沒有被當成蓋板
    if(!(o.round&&(o.fod||o.hole))&&o.b>=60){const H=new Map(),P=[o.c,...L.filter((_,i)=>i%Math.max(1,L.length>>3)===0).map(p=>add(o.c,mul(sub(p,o.c),.7)))];for(let i=0;i<solids.length;i++){if(!free(i))continue;const b=solids[i].box,c=b.lo.map((x,k)=>(x+b.hi[k])/2);if(b.size.reduce((a,x)=>Math.min(a,x))>o.b*.6||Math.abs(dot(sub(c,o.c),o.n))>220+b.size[e])continue;const n=P.filter(p=>solids[i].bvh.ray(sub(p,mul(o.n,.5)),o.n,1e-6,150)).length;if(n>P.length*.7)H.set(i,n)}
      if(H.size){seen=true;put('front',`${Math.round(o.a)}×${Math.round(o.b)} 的開口前方有 ${label([...H.keys()][0])}，但沒有被認成蓋板或視窗，它的厚度還沒有檢查。`,[...H.keys()])}}
    if(!seen&&o.area>side*.45)put('open',`${Math.round(o.a)}×${Math.round(o.b)} 的開口幾乎佔滿一整面，但找不到門或蓋板。`)});
  // ④ 玻璃沒有被當成視窗(依名稱或透明玻璃常用的淺藍綠色)
  const gl=[];for(let i=0;i<solids.length;i++){if(!free(i)&&!(['wall','cover','tube','rib'].includes(roleOf(i))&&!Ro[i]&&pane.test(solids[i].name||'')))continue;const b0=solids[i].box,b=b0.size,q=b.slice().sort((x,y)=>x-y),c=colors[i];if(q[0]>q[1]*.4||q[1]<25)continue;if(pane.test(solids[i].name||'')&&!/ring|frame|clamp|holder|框|環|壓/i.test(solids[i].name||'')||(c&&c[1]>.7&&c[2]>.75&&c[0]<c[2]-.12&&c[1]>c[0]&&openings.some(o=>{const x=sub(b0.lo.map((v,k)=>(v+b0.hi[k])/2),o.c),z=dot(x,o.n);return!o.glass&&z>-60&&z<200&&len(sub(x,mul(o.n,z)))<o.b*.3})))gl.push(i)}
  if(gl.length)put('glass',`${gl.slice(0,3).map(label).join('、')}${gl.length>3?` 等 ${gl.length} 件`:''} 看起來是玻璃，但沒有被認成視窗，還沒有用玻璃或壓克力的強度檢查。`,gl);
  // ⑤ 沒計入的長型零件太多
  {const V=i=>Math.abs(solids[i].vol),w=solids.reduce((a,s,i)=>a+(roleOf(i)==='wall'||roleOf(i)==='rib'?V(i):0),0),L=lost.filter(i=>!Ro[i]);if(L.reduce((a,i)=>a+V(i),0)>w*.25)put('lost',`有 ${L.length} 件貼著腔壁的大型零件沒有計入強度，請確認是不是補強件。`,L)}
  return out}
