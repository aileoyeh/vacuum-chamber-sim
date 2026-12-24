"""python verify_gmsh.py <name>  (pip install gmsh). Run in the folder holding truth/ STP_solid/ STP_fluid/."""
import gmsh, sys, json, subprocess
n=sys.argv[1]; J=json.load(open(f"truth/{n}.json")); L=max(b-a for a,b in zip(J["fluid"]["bbox_min"],J["fluid"]["bbox_max"]))
occ=gmsh.model.occ
def load(f,keep=None):
    if gmsh.isInitialized(): gmsh.finalize()      # gmsh errors are sticky: always restart
    gmsh.initialize(); gmsh.option.setNumber("General.Terminal",0); occ.importShapes(f); v=occ.getEntities(3)
    if keep is not None: occ.remove([q for j,q in enumerate(v) if j!=keep],recursive=True)
    occ.synchronize(); return v
LV=[(15,12,4),(25,24,2),(40,40,1.5)]
def one(f,i,lv):
    d,c,m=LV[lv]; load(f,i)
    for k,x in {"Mesh.MeshSizeMax":L/d,"Mesh.MeshSizeMin":m,"Mesh.MeshSizeFromCurvature":c,"Mesh.Algorithm3D":1}.items(): gmsh.option.setNumber(k,x)
    gmsh.model.mesh.generate(3); print("TETS",sum(map(len,gmsh.model.mesh.getElements(3)[1])))
def mesh(f,i):                       # own process per try: gmsh errors are sticky
    for lv in range(len(LV)):
        try: o=subprocess.run([sys.executable,__file__,n,f,str(i),str(lv)],capture_output=True,text=True,timeout=60).stdout
        except subprocess.TimeoutExpired: o=""
        if "TETS" in o: return o.split("TETS")[1].strip()+f"(L{lv})"
    return "MESHFAIL"
if len(sys.argv)>2: one(sys.argv[2],int(sys.argv[3]),int(sys.argv[4])); sys.exit()
f,s=f"STP_fluid/{n}_fluid.stp",f"STP_solid/{n}.stp"
v=load(f); e=[abs(occ.getMass(3,v[0][1])/J["fluid"]["volume_mm3"]-1)]
F=[(occ.getCenterOfMass(2,t),occ.getMass(2,t)) for _,t in occ.getEntities(2)]
hit=sum(any(abs(a/o["area_mm2"]-1)<1e-3 and max(abs(x-y) for x,y in zip(c,o["center"]))<.01 for c,a in F) for o in J["openings"])
v=load(s); vs=[occ.getMass(3,t) for _,t in v]; e+=[abs(a/b-1) for a,b in zip(sorted(vs),sorted(p["volume_mm3"] for p in J["parts"]))]
ok=len(vs)==len(J["parts"]) and max(e)<1e-5 and hit==len(J["openings"])
print(n,"GEOM_PASS" if ok else "GEOM_FAIL",f"volerr {max(e):.1e} openings {hit}/{len(J['openings'])}",flush=True)
print(n,"MESH fluid",mesh(f,0),"solid",[mesh(s,i) for i in range(len(vs)) if vs[i]>5e4],flush=True)
