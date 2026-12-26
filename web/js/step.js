// 把板件清單(make.js 的 parts)寫成 STEP AP214:平面與圓柱面都是解析面,不是三角網格
const enc=s=>[...s].map(c=>c.charCodeAt(0)<127?(c==="'"?"''":c==='\\'?'\\\\':c):`\\X2\\${[...Array(c.length)].map((_,i)=>c.charCodeAt(i).toString(16).toUpperCase().padStart(4,'0')).join('')}\\X0\\`).join('').replace(/\\X0\\\\X2\\/g,'');
const R=x=>{const s=(Math.abs(x)<1e-9?0:+x.toFixed(6)).toString();return s.includes('.')?s:s+'.'};
/** L:零件清單;name:組合件名稱;color:0–1 的 RGB */
export function toStep(L,name,color=[.75,.88,.93]){const O=[],e=s=>{O.push(s);return'#'+O.length},pt=p=>e(`CARTESIAN_POINT('',(${p.map(R).join()}))`),dr=d=>e(`DIRECTION('',(${d.map(R).join()}))`),ref=a=>`(${a.join()})`;
  const E3=[[1,0,0],[0,1,0],[0,0,1]],add=(a,b,k=1)=>a.map((x,i)=>x+b[i]*k),ax2=(p,z,x)=>e(`AXIS2_PLACEMENT_3D('',${pt(p)},${dr(z)},${dr(x)})`);
  const ctx=(()=>{const l=e('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))'),a=e('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))'),s=e('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())'),u=e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-06),${l},'distance_accuracy_value','')`);return e(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${u})) GLOBAL_UNIT_ASSIGNED_CONTEXT((${l},${a},${s})) REPRESENTATION_CONTEXT('',''))`)})();
  const app=e("APPLICATION_CONTEXT('automotive design')");e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);const pc=e(`PRODUCT_CONTEXT('',${app},'mechanical')`),dc=e(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`);
  const product=n=>{const p=e(`PRODUCT('${enc(n)}','${enc(n)}','',(${pc}))`);e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part','',(${p}))`);const d=e(`PRODUCT_DEFINITION('design','',${e(`PRODUCT_DEFINITION_FORMATION('','',${p})`)},${dc})`);return{d,s:e(`PRODUCT_DEFINITION_SHAPE('','',${d})`)}};
  const solid=p=>{const a=p.ax,U=(a+1)%3,V=(a+2)%3,A=E3[a],u=E3[U],disc=p.r!==undefined,z=disc?[p.z0,p.z1]:[p.lo[a],p.hi[a]],faces=[];
    const at=(x,y,h)=>{const q=[0,0,0];q[U]=x;q[V]=y;q[a]=h;return q},vx=q=>e(`VERTEX_POINT('',${pt(q)})`),oe=(k,f)=>e(`ORIENTED_EDGE('',*,*,${k},${f?'.T.':'.F.'})`),loop=l=>e(`EDGE_LOOP('',${ref(l.map(([k,f])=>oe(k,f)))})`);
    const line=(v0,v1,q0,q1)=>{const d=q1.map((x,i)=>x-q0[i]),l=Math.hypot(...d);return e(`EDGE_CURVE('',${v0},${v1},${e(`LINE('',${pt(q0)},${e(`VECTOR('',${dr(d.map(x=>x/l))},1.)`)})`)},.T.)`)};
    const face=(surf,outer,inner,same)=>faces.push(e(`ADVANCED_FACE('',${ref([e(`FACE_OUTER_BOUND('',${loop(outer)},.T.)`),...inner.map(l=>e(`FACE_BOUND('',${loop(l)},.T.)`))])},${surf},${same?'.T.':'.F.'})`));
    // 圓柱面:上下兩個整圓加一條接縫;out=true 是外表面,false 是孔
    const round=(x,y,r,out)=>{const q=[at(x+r,y,z[0]),at(x+r,y,z[1])],v=q.map(vx),c=[0,1].map(i=>e(`EDGE_CURVE('',${v[i]},${v[i]},${e(`CIRCLE('',${ax2(at(x,y,z[i]),A,u)},${R(r)})`)},.T.)`)),s=line(v[0],v[1],q[0],q[1]);face(e(`CYLINDRICAL_SURFACE('',${ax2(at(x,y,z[0]),A,u)},${R(r)})`),out?[[c[0],1],[s,1],[c[1],0],[s,0]]:[[c[0],0],[s,1],[c[1],1],[s,0]],[],out);return c};
    const holes=p.holes.map(h=>round(h.c[U],h.c[V],h.d/2,false));let top,bot;
    if(disc){const c=round(0,0,p.r,true);top=[[c[1],1]];bot=[[c[0],0]]}
    else{const C=[[p.lo[U],p.lo[V]],[p.hi[U],p.lo[V]],[p.hi[U],p.hi[V]],[p.lo[U],p.hi[V]]],q=z.map(h=>C.map(([x,y])=>at(x,y,h))),v=q.map(l=>l.map(vx)),ed=[0,1].map(i=>C.map((_,k)=>line(v[i][k],v[i][(k+1)%4],q[i][k],q[i][(k+1)%4]))),up=C.map((_,k)=>line(v[0][k],v[1][k],q[0][k],q[1][k]));
      for(let k=0;k<4;k++){const n=[0,0,0],d=k%2?U:V;n[d]=k===0||k===3?-1:1;face(e(`PLANE('',${ax2(q[0][k],n,A)})`),[[ed[0][k],1],[up[(k+1)%4],1],[ed[1][k],0],[up[k],0]],[],true)}
      top=ed[1].map(k=>[k,1]);bot=ed[0].map(k=>[k,0]).reverse()}
    face(e(`PLANE('',${ax2(at(0,0,z[1]),A,u)})`),top,holes.map(c=>[[c[1],0]]),true);face(e(`PLANE('',${ax2(at(0,0,z[0]),A.map(x=>-x),u)})`),bot,holes.map(c=>[[c[0],1]]),true);
    return e(`MANIFOLD_SOLID_BREP('${enc(p.name)}',${e(`CLOSED_SHELL('',${ref(faces)})`)})`)};
  const org=()=>ax2([0,0,0],[0,0,1],[1,0,0]),root=product(name),ra=org(),items=[ra],rel=[];
  const fill=e(`COLOUR_RGB('',${color.map(R).join()})`),sty=e(`PRESENTATION_STYLE_ASSIGNMENT((${e(`SURFACE_STYLE_USAGE(.BOTH.,${e(`SURFACE_SIDE_STYLE('',(${e(`SURFACE_STYLE_FILL_AREA(${e(`FILL_AREA_STYLE('',(${e(`FILL_AREA_STYLE_COLOUR('',${fill})`)}))`)})`)}))`)})`)}))`),styled=[];
  for(const p of L){const q=product(p.name),o=org(),b=solid(p),r=e(`ADVANCED_BREP_SHAPE_REPRESENTATION('${enc(p.name)}',(${o},${b}),${ctx})`);e(`SHAPE_DEFINITION_REPRESENTATION(${q.s},${r})`);styled.push(e(`STYLED_ITEM('',(${sty}),${b})`));const t=org();items.push(t);rel.push({p,q,o,r,t})}
  const rr=e(`SHAPE_REPRESENTATION('${enc(name)}',${ref(items)},${ctx})`);e(`SHAPE_DEFINITION_REPRESENTATION(${root.s},${rr})`);
  rel.forEach(({p,q,o,r,t},i)=>{const n=e(`NEXT_ASSEMBLY_USAGE_OCCURRENCE('${i+1}','${enc(p.name)}','',${root.d},${q.d},$)`),s=e(`PRODUCT_DEFINITION_SHAPE('','',${n})`),k=e(`(REPRESENTATION_RELATIONSHIP('','',${r},${rr}) REPRESENTATION_RELATIONSHIP_WITH_TRANSFORMATION(${e(`ITEM_DEFINED_TRANSFORMATION('','',${o},${t})`)}) SHAPE_REPRESENTATION_RELATIONSHIP())`);e(`CONTEXT_DEPENDENT_SHAPE_REPRESENTATION(${k},${s})`)});
  e(`MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',${ref(styled)},${ctx})`);
  return`ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('${enc(name)}'),'2;1');\nFILE_NAME('${enc(name)}','${new Date().toISOString().slice(0,19)}',(''),(''),'vacuum-chamber-sim','vacuum-chamber-sim','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${O.map((x,i)=>`#${i+1}=${x};`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`}
