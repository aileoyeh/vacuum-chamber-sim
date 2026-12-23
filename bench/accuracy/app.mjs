// node app.mjs <step> [q=fast,std,fine | h=mm,...] [nobuck] [set=JSON overrides]
import path from'path';import fs from'fs';const S='/home/user/vcs-snapshot/',R=S+'web/';
const[{default:Module},{extractSkin},{buildShell,quality},{solveShell},{summarize,regionMat,meshSize,weldEval},{loadF}]=await Promise.all([import(R+'vendor/manifold.js'),import(R+'js/geometry.js'),import(R+'js/remesh.js'),import(R+'js/fem.js'),import(R+'js/rules.js'),import(S+'tools/dev/lib.mjs')]);
const M=await Module({locateFile:f=>R+'vendor/'+f});M.setup();
export const load=async f=>extractSkin(await loadF(f),M);
export const design=(s,o={})=>({mat:'sus304',faces:s.faces.map(f=>({t:f.t0||10})),ports:s.openings.map(o=>({t:o.cover||Math.max(8,o.d*.08),type:'blank'})),ribs:s.ribs.map((r,i)=>({...r,id:i,type:'flat',on:true})),extra:[],...o});
export{buildShell,quality,solveShell,summarize,regionMat,meshSize,weldEval,S};
// element-wise statistics: area percentiles of surface von Mises, and value away from region junctions
export function stats(m,r,s){const J=new Map();const add=(v,k)=>{if(!J.has(v))J.set(v,new Set());J.get(v).add(k)};for(let e=0;e<m.R.length;e++)for(let j=0;j<3;j++)add(m.T[3*e+j],m.R[e]);
 const jn=[...J].filter(([v,k])=>k.size>1).map(([v])=>[0,1,2].map(k=>m.P[3*v+k]));const o={};
 for(const kind of['wall','rib']){const L=[];for(let e=0;e<m.R.length;e++){const g=m.regions[m.R[e]];if(g.type!==kind||(kind==='wall'&&s.faces[g.face].tube))continue;const p=[0,1,2].map(j=>[0,1,2].map(k=>m.P[3*m.T[3*e+j]+k]));const u=p[1].map((x,k)=>x-p[0][k]),w=p[2].map((x,k)=>x-p[0][k]);const A=Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;let v=0;for(let j=0;j<3;j++){const q=Math.max(r.sOut[3*e+j],r.sIn[3*e+j]);v+=q/3;
   if(o[kind+'_off']===undefined)o[kind+'_off']={v:0};if(q>o[kind+'_off'].v){let d=1e9;for(const c of jn)d=Math.min(d,Math.hypot(c[0]-p[j][0],c[1]-p[j][1],c[2]-p[j][2]));if(d>=g.t)o[kind+'_off']={v:q,p:p[j].map(x=>+x.toFixed(1)),d:+d.toFixed(1)}}}
  L.push([v,A])}
  if(!L.length)continue;L.sort((a,b)=>b[0]-a[0]);const T=L.reduce((x,y)=>x+y[1],0);let c=0;for(const[v,A]of L){c+=A;for(const q of[.001,.01,.05])if(c>=q*T&&o[kind+'_p'+(100-100*q)]===undefined)o[kind+'_p'+(100-100*q)]=+v.toFixed(2)}}
 return o}
if(process.argv[1]===import.meta.filename){const[f,...a]=process.argv.slice(2);const s=await load(f);const opt=Object.fromEntries(a.map(x=>x.includes('=')?[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]:[x,true]));
 const D=design(s,opt.set?JSON.parse(opt.set):{});if(opt.tface)for(const kv of opt.tface.split(',')){const[i,t]=kv.split(':');D.faces[i].t=+t}
 if(opt.info)console.log(s.faces.filter(f=>f.main).map(f=>`${f.id} ${f.name} t${f.t0}`).join('; '),JSON.stringify(D.ribs.map(r=>({ax:r.axis,pos:r.pos,h:r.h,t:r.t,faces:r.faces}))),s.openings.map(o=>[o.round?'Ø'+o.d.toFixed(0):o.a.toFixed(0)+'x'+o.b.toFixed(0),o.cover,o.c.map(x=>+x.toFixed(1))].join(' ')).join('; '));
 const L=opt.h?opt.h.split(',').map(Number):(opt.q||'fast,std,fine').split(',').map(q=>meshSize(s.area,q));
 for(const h of L){const t=Date.now(),m=buildShell(s,D,h),r=solveShell(m,regionMat(D),.101325,{buckling:!opt.nobuck}),u=summarize(m,r,s,D);const at=x=>x.node===undefined?null:[0,1,2].map(k=>+m.P[3*x.node+k].toFixed(1));
  const weld={};for(const w of r.welds){const g=m.regions[w.region];for(const[ty,cfg]of[['full',{type:'full',eff:1}],['fillet2',{type:'fillet2',leg:5,eff:1}]]){const e=weldEval(w,cfg,g.t,{Sy:205,Su:520});const k=w.kind+'_'+ty;if(!(weld[k]>=e.max))weld[k]=+e.max.toFixed(3)}}
  if(opt.dump)fs.writeFileSync(`out/${path.basename(f).split('.')[0]}_h${h.toFixed(1)}.json`,JSON.stringify({P:[...m.P],T:[...m.T],R:[...m.R],reg:m.regions.map(g=>g.type+(g.face??'')),t:m.regions.map(g=>g.t),sOut:[...r.sOut],sIn:[...r.sIn],sMem:[...r.sMem],U:[...r.U]}));
  console.log(JSON.stringify({f:path.basename(f),h:+h.toFixed(1),n:m.R.length,main:+u.main.v.toFixed(2),mainAt:at(u.main),rib:+u.rib.v.toFixed(2),ribAt:at(u.rib),loc:+u.local.v.toFixed(2),defl:+u.u.v.toFixed(4),deflAt:at(u.u),lam:u.lambda&&+u.lambda.toFixed(1),...stats(m,r,s),weld,ms:Date.now()-t}))}}
