// rectangular doors/covers: rigidly joined plate (app) vs. frictionless simply supported plate = plate removed, pressure resultant put on the opening edge (parabolic per side)
import*as A from'./app.mjs';import path from'path';
for(const f of process.argv.slice(2)){const s=await A.load(f),D=A.design(s),m0=A.buildShell(s,D,A.meshSize(s.area,'std')),M=A.regionMat(D),p=.101325;
 const run=(m,o)=>{const r=A.solveShell(m,M,p,{buckling:false,...o}),q=A.summarize(m,r,s,D),st=A.stats(m,r,s);
  const W=new Set();for(let e=0;e<m.R.length;e++)if(m.regions[m.R[e]].type==='wall'&&!s.faces[m.regions[m.R[e]].face].tube)for(let j=0;j<3;j++)W.add(m.T[3*e+j]);
  const H=Array.from({length:6},()=>new Array(7).fill(0));for(const v of W){const[x,y,z]=[0,1,2].map(k=>m.P[3*v+k]);[[1,0,0,0,z,-y],[0,1,0,-z,0,x],[0,0,1,y,-x,0]].forEach((r0,k)=>{for(let i=0;i<6;i++){for(let j=0;j<6;j++)H[i][j]+=r0[i]*r0[j];H[i][6]+=r0[i]*r.U[3*v+k]}})}
  for(let i=0;i<6;i++){let q=i;for(let j=i;j<6;j++)if(Math.abs(H[j][i])>Math.abs(H[q][i]))q=j;[H[i],H[q]]=[H[q],H[i]];for(let j=0;j<6;j++)if(j!==i){const f=H[j][i]/H[i][i];for(let c=i;c<7;c++)H[j][c]-=f*H[i][c]}}const g=H.map((h,i)=>h[6]/h[i]);let uw=0,at;for(const v of W){const[x,y,z]=[0,1,2].map(k=>m.P[3*v+k]),d=Math.hypot(r.U[3*v]-g[0]-g[4]*z+g[5]*y,r.U[3*v+1]-g[1]+g[3]*z-g[5]*x,r.U[3*v+2]-g[2]-g[3]*y+g[4]*x);if(d>uw){uw=d;at=v}}
  return`main ${q.main.v.toFixed(1)} p99.9 ${st['wall_p99.9']} off-junction ${st.wall_off.v.toFixed(1)} rib ${q.rib.v.toFixed(1)} wall defl ${uw.toFixed(4)} at ${[0,1,2].map(k=>m.P[3*at+k].toFixed(0))}`};
 console.log(path.basename(f));console.log('   rigid door (app):',run(m0,{}));
 const drop=new Set(m0.regions.map((r,i)=>r.type==='cap'&&r.port!==undefined&&!s.openings[r.port].round?i:-1).filter(i=>i>=0));
 const T=[],R=[],mp=new Map(),P=[];const F=new Map();
 for(const c of drop){const E=new Map();let fr=[0,0,0],mo=[0,0,0];for(let e=0;e<m0.R.length;e++)if(m0.R[e]===c){const t=[0,1,2].map(j=>m0.T[3*e+j]),q=t.map(v=>[0,1,2].map(k=>m0.P[3*v+k])),u=q[1].map((x,k)=>x-q[0][k]),w=q[2].map((x,k)=>x-q[0][k]);[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]].forEach((x,k)=>fr[k]-=p*x/2);for(let j=0;j<3;j++){const a=t[j],b=t[(j+1)%3],k=Math.min(a,b)+'_'+Math.max(a,b);E.set(k,(E.get(k)||0)+1)}}
  const o=s.openings[m0.regions[c].port],ua=o.ua,n=o.n,ub=[n[1]*ua[2]-n[2]*ua[1],n[2]*ua[0]-n[0]*ua[2],n[0]*ua[1]-n[1]*ua[0]],w=new Map();let S=0;const ed=[...E].filter(([,q])=>q===1).map(([k])=>k.split('_').map(Number)),pr=(v,d)=>d.reduce((x,y,k)=>x+y*m0.P[3*v+k],0),A1=Math.max(...ed.flat().map(v=>pr(v,ua))),A0=Math.min(...ed.flat().map(v=>pr(v,ua))),B1=Math.max(...ed.flat().map(v=>pr(v,ub))),B0=Math.min(...ed.flat().map(v=>pr(v,ub)));
  for(const[a,b]of ed){const L=Math.hypot(...[0,1,2].map(k=>m0.P[3*a+k]-m0.P[3*b+k])),al=Math.abs(pr(a,ua)-pr(b,ua))>L*.7,x=(al?(pr(a,ua)+pr(b,ua))/2:(pr(a,ub)+pr(b,ub))/2),l=al?A0:B0,h=al?A1:B1,g=Math.max(0,(x-l)*(h-x))/((h-l)**2)*L;S+=g;for(const v of[a,b])w.set(v,(w.get(v)||0)+g/2)}
  for(const[v,g]of w)F.set(v,(F.get(v)||[0,0,0]).map((x,k)=>x+fr[k]*g/S))}
 const id=v=>{if(!mp.has(v)){mp.set(v,P.length/3);P.push(m0.P[3*v],m0.P[3*v+1],m0.P[3*v+2])}return mp.get(v)};
 // keep skin nodes first
 const keep=[];for(let e=0;e<m0.R.length;e++)if(!drop.has(m0.R[e]))keep.push(e);const used=new Set(keep.flatMap(e=>[0,1,2].map(j=>m0.T[3*e+j])));[...used].sort((a,b)=>a-b).forEach(id);const nS=[...used].filter(v=>v<m0.nSkin).length;
 for(const e of keep){for(let j=0;j<3;j++)T.push(id(m0.T[3*e+j]));R.push(m0.R[e])}
 const m={...m0,P:Float64Array.from(P),T:Int32Array.from(T),R:Int32Array.from(R),nSkin:nS,welds:[],solver:undefined},force=new Float64Array(2*P.length);let sum=[0,0,0];for(const[v,f]of F)f.forEach((x,k)=>force[6*id(v)+k]+=x);
 console.log('   free door       :',run(m,{force}))}
