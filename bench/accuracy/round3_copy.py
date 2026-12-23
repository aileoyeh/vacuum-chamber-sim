"""python3 round3_copy.py <target dir>: experimental copy of web/ with (1) ribs that stop at corners, optional gap and chamfer: rib.end={gap,h0} (2) weld averaging half length globalThis.WHALF (3) frame offset globalThis.FOFF [mm along the opening normal]. web/ itself is not touched."""
import shutil,sys,os
src=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../');dst=sys.argv[1]
for d in('web','tools'): shutil.copytree(src+d,dst+'/'+d,dirs_exist_ok=True)
def sub(f,*prs):
    s=open(f).read()
    for a,b in prs: assert s.count(a)==1,(s.count(a),a); s=s.replace(a,b)
    open(f,'w').write(s)
sub(dst+'/web/js/remesh.js',
 ("&&u(I[1][1],n1)<0)cor.set(v,","&&u(I[1][1],n1)<0)(r.end?stop:cor).set(v,"),
 ("const cor=new Map(),nf=","const cor=new Map(),stop=new Map(),nf="),
 # distance of a node to the nearest rib end on its face
 ("    const dir=(v,f)=>{const c=cor.get(v);","""    const ends=new Map(),ec=new Map();for(const[a,b]of E)for(const v of[a,b])ec.set(v,(ec.get(v)||0)+1);for(const[v,c]of ec)if(c===1||stop.has(v))ends.set(v,get(q.P,v));const HT=v=>{if(!r.end)return Hh;let d=1e9;for(const p of ends.values())d=Math.min(d,len(sub(p,get(q.P,v))));return d<r.end.gap-1e-6?0:Math.min(Hh,r.end.h0+d-r.end.gap)};
    const dir=(v,f)=>{const c=cor.get(v)||stop.get(v);"""),
 ("const root=(v,f)=>regions[cor.has(v)?","const root=(v,f)=>regions[cor.has(v)||stop.has(v)?"),
 ("key=v+':'+k+':'+nl+':'+Hh+':'+d.map","key=v+':'+k+':'+nl+':'+HT(v)+':'+d.map"),
 ("mul(d,(root(v,f)+Hh)*k/nl)));nodeAt","mul(d,(root(v,f)+Math.max(HT(v),r.end?r.end.h0:0))*k/nl)));nodeAt"),
 ("    const e0=q.R.length;for(let[a,b,f]of E){if(dot(cross(sub(get(q.P,b),get(q.P,a)),dir(a,f)),axis)<0)","    const e0=q.R.length,used=[];for(let[a,b,f]of E){if(r.end&&Math.min(HT(a),HT(b))<=0)continue;used.push([a,b]);if(dot(cross(sub(get(q.P,b),get(q.P,a)),dir(a,f)),axis)<0)"),
 ("e1:q.R.length,edges:L})});\n  // 8b","e1:q.R.length,edges:r.end?used:L})});\n  // 8b"),
 ("q.P.push(...add(get(q.P,v),mul(q0.d,(q0.t+w)*k/nl)));K.set","q.P.push(...add(add(get(q.P,v),mul(o.n,globalThis.FOFF||0)),mul(q0.d,(q0.t+w)*k/nl)));K.set"))
sub(dst+'/web/js/fem.js',("const tw=Math.max(25,regions[w.elems?R[w.elems[0]]:w.face].t),","const tw=(x=>globalThis.WHALF===undefined?Math.max(25,x):globalThis.WHALF<0?-globalThis.WHALF*x:globalThis.WHALF)(regions[w.elems?R[w.elems[0]]:w.face].t),"))
