import fs from 'fs';import{createRequire}from'module';import path from 'path';
const root=path.join(import.meta.dirname,'..');const src=fs.readFileSync(root+'/web/vendor/occt-import-js.js','utf8').replace(/export default.*/,'module.exports=occtimportjs');
const m={exports:{}};new Function('module','exports','require','__filename','__dirname',src)(m,m.exports,createRequire(import.meta.url),root+'/web/vendor/x.js',root+'/web/vendor');
let oc;export async function load(n){oc??=await m.exports();const x=oc.ReadStepFile(fs.readFileSync(root+'/web/samples/'+n+'.txt'),{linearUnit:'millimeter',linearDeflectionType:'absolute_value',linearDeflection:.5,angularDeflection:.25});
return x.meshes.map(m=>({name:m.name,position:m.attributes.position.array,index:m.index.array,faces:m.brep_faces}))}
