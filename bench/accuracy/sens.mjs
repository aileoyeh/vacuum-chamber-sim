// sensitivity: cover plate rigidly joined (app) vs. transmitting only pressure to the edge (E of caps x 1e-4); + force balance
import*as A from'./app.mjs';import path from'path';
for(const f of process.argv.slice(2)){const s=await A.load(f),D=A.design(s),m=A.buildShell(s,D,A.meshSize(s.area,'std')),M=A.regionMat(D);
 // resultant of the applied pressure
 let F=[0,0,0],Mo=[0,0,0],Aa=0,V=0;for(let e=0;e<m.R.length;e++){if(m.regions[m.R[e]].type==='rib')continue;const p=[0,1,2].map(j=>[0,1,2].map(k=>m.P[3*m.T[3*e+j]+k])),u=p[1].map((x,k)=>x-p[0][k]),w=p[2].map((x,k)=>x-p[0][k]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]].map(x=>x/2),g=[0,1,2].map(k=>(p[0][k]+p[1][k]+p[2][k])/3);Aa+=Math.hypot(...c);for(let k=0;k<3;k++)F[k]+=c[k];V+=(g[0]*c[0]+g[1]*c[1]+g[2]*c[2])/3}
 const a=A.meshSize(s.area,'std');console.log(path.basename(f),'pressure resultant/area',(Math.hypot(...F)/Aa).toExponential(1),'mid-surface vol/inner vol',(V/s.volume).toFixed(4));
 for(const[n,k]of[['caps rigid (app)',1],['caps soft',1e-4]]){const mm=r=>{const x=M(r);return r.type==='cap'?{...x,E:x.E*k}:x};const r=A.solveShell(m,mm,.101325,{buckling:false});let q={v:0};const o=A.summarize(m,r,s,D);
  // deflection over wall nodes only, after a least-squares rigid fit to the main-wall nodes
  const W=new Set();for(let e=0;e<m.R.length;e++)if(m.regions[m.R[e]].type==='wall'&&!s.faces[m.regions[m.R[e]].face].tube)for(let j=0;j<3;j++)W.add(m.T[3*e+j]);
  const H=Array.from({length:6},()=>new Array(7).fill(0));for(const v of W){const[x,y,z]=[0,1,2].map(k=>m.P[3*v+k]);[[1,0,0,0,z,-y],[0,1,0,-z,0,x],[0,0,1,y,-x,0]].forEach((r0,k)=>{for(let i=0;i<6;i++){for(let j=0;j<6;j++)H[i][j]+=r0[i]*r0[j];H[i][6]+=r0[i]*r.U[3*v+k]}})}
  for(let i=0;i<6;i++){let q=i;for(let j=i;j<6;j++)if(Math.abs(H[j][i])>Math.abs(H[q][i]))q=j;[H[i],H[q]]=[H[q],H[i]];for(let j=0;j<6;j++)if(j!==i){const f=H[j][i]/H[i][i];for(let c=i;c<7;c++)H[j][c]-=f*H[i][c]}}const g=H.map((h,i)=>h[6]/h[i]);
  let uw=0,at=0;for(const v of W){const[x,y,z]=[0,1,2].map(k=>m.P[3*v+k]),d=Math.hypot(r.U[3*v]-g[0]-g[4]*z+g[5]*y,r.U[3*v+1]-g[1]+g[3]*z-g[5]*x,r.U[3*v+2]-g[2]-g[3]*y+g[4]*x);if(d>uw){uw=d;at=v}}
  const st=A.stats(m,r,s);console.log('  ',n,'main',o.main.v.toFixed(1),'p99.9',st['wall_p99.9'],'off',st.wall_off.v.toFixed(1),'rib',o.rib.v.toFixed(1),'local',o.local.v.toFixed(1),'defl wall',uw.toFixed(4),'at',[0,1,2].map(k=>m.P[3*at+k].toFixed(0)).join())}}
