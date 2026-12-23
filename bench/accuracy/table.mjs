// before/after table: node table.mjs <repo root> <out.json> <mesh> [name filter]. Uses the app's default settings; skins are cached in $SKINS
import fs from'fs';import path from'path';import v8 from'v8';
const[root,out,q='std',flt='']=process.argv.slice(2),R=path.resolve(root)+'/web/',C=process.env.SKINS||'/tmp',X=process.env.SAMPLES||path.join(import.meta.dirname,'../../samples_ext');
const[{buildShell},{solveShell},{summarize,regionMat,meshSize,checks,plateFor,MATERIALS,portList}]=await Promise.all(['remesh','fem','rules'].map(f=>import(R+`js/${f}.js`)));
const L=['W','ten'].flatMap(d=>fs.readdirSync(X+'/'+d).filter(f=>/st[e]?p$/.test(f)).map(f=>d+'/'+f)).concat('user.step','ribbox').filter(f=>new RegExp(flt).test(f));
export async function skin(f){const c=C+'/'+f.replace(/\W/g,'_')+'.v8';if(fs.existsSync(c))return v8.deserialize(fs.readFileSync(c));
 const[{default:M0},{extractSkin},{loadF}]=await Promise.all([import(R+'vendor/manifold.js'),import(R+'js/geometry.js'),import(path.resolve(root)+'/tools/dev/lib.mjs')]);const M=await M0({locateFile:f=>R+'vendor/'+f});M.setup();const s=extractSkin(await loadF(f==='ribbox'?import.meta.dirname+'/models/C_ribbox.step':X+'/'+f),M);fs.writeFileSync(c,v8.serialize(s));return s}
export const design=(s,f)=>{const mat=MATERIALS.sus304;return{mat:'sus304',faces:s.faces.map(f=>({t:f.t0||10})),ports:s.openings.map(o=>({fl:'',type:o.cover||!o.round?'door':'blank',t:o.cover||(!o.round?plateFor(o,'door',.101325,mat,8):Math.max(8,Math.ceil(o.d*.08)))})),
 ribs:f==='ribbox'?JSON.parse(fs.readFileSync(import.meta.dirname+'/setC.txt','utf8').trim().slice(4)).ribs:s.ribs.map((r,i)=>({...r,id:i,type:'flat',on:true})),extra:[],skip:{},press:{atm:101325,target:1e-3},lim:{sf:1.5,buck:3,defl:.5,time:60},
 weld:{seam:{type:s.thick&&!s.asm?'none':'full',leg:5,eff:.85,ratio:1},nozzle:{type:s.thick?'none':'fillet2',leg:4,eff:.8,ratio:1},rib:{type:'stitch',leg:5,eff:.8,ratio:.5},over:{}}}};
const acc=fs.existsSync(out)?JSON.parse(fs.readFileSync(out)):{};
for(const f of L){try{const s=await skin(f),D=design(s,f);const t=Date.now(),m=buildShell(s,D,meshSize(s.area,q)),r=solveShell(m,regionMat(D),.101325),u=summarize(m,r,s,D),c=checks(u,r,m,s,D,null);const w=r.welds.reduce((a,x)=>x.ev&&(!a||x.ev.max>a.ev.max)?x:a,null);
 const o={n:m.R.length,ms:Date.now()-t,main:u.main.v,rib:u.rib.v,joint:u.joint?.v,raw:u.joint?.raw,local:u.local.v,defl:u.u.v,lam:u.lambda,weld:w?.ev.max,wkey:w?.key,bad:c.filter(x=>x.st==='bad').map(x=>x.id),chk:c.map(x=>[x.id,x.val,x.lim,+x.u.toFixed(3)])};
 (acc[f]??={})[q]=o;console.log(f,q,Object.entries(o).filter(([k])=>k!=='chk').map(([k,v])=>k+'='+(typeof v==='number'?+v.toPrecision(4):v)).join(' '))}catch(e){console.log(f,q,'ERR',e.message)}
 fs.writeFileSync(out,JSON.stringify(acc))}
