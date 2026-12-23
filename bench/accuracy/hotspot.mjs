// prototype of a mesh-stable quantity: max surface vM (linear in element) at distance >= k*t from any junction line (region boundary / rib root), wall and rib
import*as A from'./app.mjs';import path from'path';import fs from'fs';
const C=JSON.parse(fs.readFileSync('setC.txt','utf8').trim().slice(4));
for(const f of process.argv.slice(2)){const s=await A.load(f),D=A.design(s,/C_rib/.test(f)?C:{});console.log(path.basename(f));
 for(const q of['fast','std','fine']){const m=A.buildShell(s,D,A.meshSize(s.area,q)),r=A.solveShell(m,A.regionMat(D),.101325,{buckling:false}),pt=v=>[m.P[3*v],m.P[3*v+1],m.P[3*v+2]],E=new Map();
  for(let e=0;e<m.R.length;e++)for(let j=0;j<3;j++){const a=m.T[3*e+j],b=m.T[3*e+(j+1)%3],k=Math.min(a,b)+'_'+Math.max(a,b);if(!E.has(k))E.set(k,[]);E.get(k).push(m.R[e])}
  const J=[...E].filter(([,x])=>new Set(x).size>1||x.length>2).map(([k])=>k.split('_').map(v=>pt(+v)));
  const near=(p,d)=>J.some(([a,b])=>{let L=0,t=0;for(let k=0;k<3;k++){L+=(b[k]-a[k])**2;t+=(p[k]-a[k])*(b[k]-a[k])}t=Math.max(0,Math.min(1,t/L));let x=0;for(let k=0;k<3;k++)x+=(p[k]-a[k]-t*(b[k]-a[k]))**2;return x<d*d});
  const o={};for(const kind of['wall','rib']){const S=[];let pk=0;for(let e=0;e<m.R.length;e++){const g=m.regions[m.R[e]];if(g.type!==kind||kind==='wall'&&(s.faces[g.face].tube||!s.faces[g.face].main))continue;const P=[0,1,2].map(j=>pt(m.T[3*e+j]));for(let i=0;i<=6;i++)for(let j=0;j<=6-i;j++){const L=[i/6,j/6,1-(i+j)/6];const v=Math.max(L[0]*r.sOut[3*e]+L[1]*r.sOut[3*e+1]+L[2]*r.sOut[3*e+2],L[0]*r.sIn[3*e]+L[1]*r.sIn[3*e+1]+L[2]*r.sIn[3*e+2]);pk=Math.max(pk,v);S.push([v,g.t,L,P])}}
   if(!S.length)continue;S.sort((a,b)=>b[0]-a[0]);const at=k=>S.find(([v,t,L,P])=>!near([0,1,2].map(c=>L[0]*P[0][c]+L[1]*P[1][c]+L[2]*P[2][c]),k*t))?.[0].toFixed(1);o[kind]=`peak ${pk.toFixed(1)}  >=0.5t ${at(.5)}  >=1t ${at(1)}  >=1.5t ${at(1.5)}`}
  console.log('  ',q.padEnd(4),JSON.stringify(o))}}
