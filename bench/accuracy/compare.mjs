// node compare.mjs before.json after.json [mesh]
import fs from'fs';const[a,b,q='std']=process.argv.slice(2),A=JSON.parse(fs.readFileSync(a)),B=JSON.parse(fs.readFileSync(b)),n=(x,d=1)=>x==null?'-':(+x).toFixed(d);
console.log('| file | main | rib | joint(t/2) | raw peak | nozzle | defl | lambda | weld | fails |\n|---|---|---|---|---|---|---|---|---|---|');
for(const f in B){const x=A[f]?.[q],y=B[f][q];if(!x||!y)continue;const p=(k,d)=>`${n(x[k],d)}→${n(y[k],d)}`;console.log(`| ${f.replace(/\.ste?p/,'')} | ${p('main')} | ${p('rib')} | ${n(y.joint)} | ${n(y.raw)} | ${p('local')} | ${p('defl',3)} | ${p('lam',0)} | ${p('weld',2)} ${y.wkey} | ${x.bad.join()||'-'} → ${y.bad.join()||'-'} |`)}
