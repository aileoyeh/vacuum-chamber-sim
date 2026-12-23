// runs web/js/worker.js in node and prints the optimize rows (verified flag)
import fs from'fs';let got;globalThis.onmessage=null;globalThis.postMessage=m=>{if(m.ok||m.error)got=m};await import(ROOT+'/web/js/worker.js');
import{createRequire}from'module';import path from'path';const ROOT=path.resolve(import.meta.dirname,'../..');globalThis.require=createRequire(ROOT+'/web/vendor/x.js');globalThis.__dirname=ROOT+'/web/vendor';globalThis.__filename=__dirname+'/x.js';
const root=ROOT+'/web';const call=async d=>{got=null;await onmessage({data:{id:1,...d}});if(got.error)throw Error(got.error);return got.ok};
try{const{skin}=await call({cmd:'load',buf:fs.readFileSync(root+'/samples/cylinder_chamber.txt')});
const D={mat:'sus304',faces:skin.faces.map(f=>({t:f.t0||10})),ports:skin.openings.map(o=>({fl:'',type:'blank',t:12})),ribs:[],extra:[],skip:{},press:{atm:101325,target:1e-3},lim:{sf:1.5,buck:3,defl:.3,time:60},mesh:'std',weld:{seam:{type:'full',leg:5,eff:.85,ratio:1},nozzle:{type:'fillet2',leg:4,eff:.8,ratio:1},rib:{type:'stitch',leg:5,eff:.8,ratio:.5},over:{}}};
const o=await call({cmd:'optimize',design:D,faces:skin.faces.filter(f=>f.main&&!f.tube).map(f=>f.id)});console.log('best',o.best);console.table(o.rows.map(r=>({...r,why:r.why.join()})))}catch(e){console.log(e)}
