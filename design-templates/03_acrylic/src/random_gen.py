"""Reproducible random vacuum chambers for simulation-software testing.
   cadgen +0.8.2 run random_gen.py --seed 2026 --start 1 --count 30 [--step 1]
Model i depends only on (seed, i). Writes STP_solid/, STP_fluid/, truth/<name>.json"""
import argparse, json, random, itertools
from math import pi, cos, sin, sqrt, radians
from pathlib import Path
import build123d as bd
from vac import *
from sm import SM
R = Path(__file__).resolve().parent.parent
FAM = ["ribbed","billet","cylinder","sphere"]
KF, BIG = ["KF16","KF25","KF40"], ["ISO63","ISO100","ISO160","ISO200"]
pick = lambda r,lo,hi,st: r.randrange(lo,hi+1,st)

def gaps(ps,h): e=[-h]+sorted(ps)+[h]; return list(zip(e,e[1:]))
def ribbed(r, name):
    W,D,H = pick(r,300,1400,50),pick(r,300,900,50),pick(r,250,900,50)
    t = r.choice([6,8,10,12]); hr = r.choice([40,50,60,80]); tr = r.choice([6,8,10,12])
    style = r.choice(["door","inline","twodoor","closed"])
    kinds = dict.fromkeys(("x+","x-","y+","y-","z+","z-"),"wall")
    if style in("door","twodoor"): kinds["y-"]="door"
    if style=="twodoor": kinds["y+"]="door"
    if style=="inline": kinds.update({"x+":"slit","x-":"slit","z+":"lid"})
    if style=="closed": kinds["z+"]="lid"
    half = {"x":(D/2,H/2),"y":(W/2,H/2),"z":(W/2,D/2)}; pitch = r.choice([150,200,250]); F={}
    sw = pick(r,150,int(D-100),10); sh = pick(r,40,80,5)
    for f,k in kinds.items():
        hu,hv = half[f[0]]
        if k=="slit": F[f]=dict(kind=k,slits=[(0,0,sw,sh)]); continue
        m = 75 if f=="z-" else 45
        def ribs(h):
            n = max(1,round(2*h/pitch)); g=2*h/(n+0.0)
            return [round(-h+g*(i+.5),1) for i in range(n) if abs(-h+g*(i+.5))<=h-m] if n>1 else ([] if h<150 else [-h/2.5,h/2.5])
        d = dict(kind=k,ru=ribs(hv),rv=ribs(hu),ports=[])
        if k in("door","lid"): d["t"]=r.choice([15,20])
        cells=[(a,b) for a in gaps(d["rv"],hu) for b in gaps(d["ru"],hv)]; r.shuffle(cells)
        for (u0,u1),(v0,v1) in cells[:r.randint(0,4)]:
            u,v=(u0+u1)/2,(v0+v1)/2; room=min(u1-u0,v1-v0)/2-tr/2-4
            if f=="z-" and abs(u)>hu-110 and abs(v)>hv-110: continue
            ok=[q for q in (KF if k=="door" else KF+BIG) if P_(q)[1]/2<room and abs(u)+P_(q)[2]/2<hu and abs(v)+P_(q)[2]/2<hv and all(sqrt((u-a)**2+(v-b)**2)>(P_(q)[2]+P_(z)[2])/2+8 for z,a,b in d["ports"])]
            if ok: d["ports"].append((r.choice(ok),u,v))
        F[f]=d
    if not any(d.get("ports") or d.get("slits") for d in F.values()): raise AssertionError("no opening")
    c = SM(name,W,D,H,t,hr,tr,F,feet=r.choice([0,200,280]))
    s = max([max(q[4],q[6]) for q in c.calc]); assert s<137,("too weak",s)
    c.params = dict(style=style,W=W,D=D,H=H,wall_t=t,rib_h=hr,rib_t=tr); return c
def P_(k): return P[k]

def billet(r, name):
    c=Chamber(name,AL); W,D,H=pick(r,200,600,20),pick(r,200,600,20),pick(r,120,400,10); w=pick(r,35,55,5); fl=pick(r,25,40,5); tl=pick(r,20,40,5)
    b=c.part("body"); l=c.part("lid",LID); rnd=r.random()<.4
    if rnd: D=W
    b["add"].append(box(-W/2,W/2,-D/2,D/2,0,H)); l["add"].append(box(-W/2,W/2,-D/2,D/2,H,H+tl))
    if rnd:
        d=W-2*w; c.void.append(cyl(d,fl,H)); b["cut"].append(groove_c(d/2+9,H)); pts=polar(d+44,r.choice([12,16]))
    else:
        rc=pick(r,8,30,2); c.void.append(rbox(W-2*w,D-2*w,min(rc,(min(W,D)-2*w)/2-2),fl,H)); b["cut"].append(groove_r(W/2-w+8,D/2-w+8,rc+8,H)); pts=rect_pts(W/2-12,D/2-12,max(2,W//100),max(2,D//100))
    b["cut"]+=holes(pts,6.8,H-18,H); l["cut"]+=holes(pts,9,H,H+tl)
    zc=(fl+H)/2
    for n,hw in (((1,0,0),D/2),((-1,0,0),D/2),((0,1,0),W/2),((0,-1,0),W/2)):
        o=(n[0]*W/2,n[1]*D/2,zc); Lw=(W/2 if n[0] else D/2)
        if r.random()<.25 and hw>=140 and H-fl>=90:
            sw=pick(r,100,int(2*hw-100),10); c.slit("body",o,n,sw,40,Lw,sw/2+16,33,max(2,sw//80),12,5.0)
        elif r.random()<.7:
            ok=[k for k in KF+["ISO63","ISO100","CF40","CF63"] if P[k][6]/2+6<min(hw-w,zc-fl,H-22-zc) ]
            if ok: c.port("body",r.choice(ok),o,n,Lw,"tap",14)
    c.port("lid",r.choice(KF),(0,0,H+tl),(0,0,1),tl+10,"tap",12)
    c.params=dict(W=W,D=D,H=H,wall=w,floor=fl,lid_t=tl,round_cavity=rnd); return c

def dome(a,h,z,up=1):
    """Half ellipsoid built in place (never flipped), so its seam stays on +X."""
    arc=bd.EllipticalCenterArc((0,0),a,h,start_angle=0 if up>0 else 270,arc_size=90)
    return bd.Pos(0,0,z)*bd.revolve(bd.Plane.XZ*bd.make_face([bd.Line((0,0),(a,0)),arc,bd.Line((0,up*h),(0,0))]),bd.Axis.Z)

def cylinder(r, name):
    c=Chamber(name,SS); D,H,t=pick(r,200,800,20),pick(r,250,1000,25),r.choice([4,5,6,8]); top=r.choice(["flat","dome"]); bot=r.choice(["flat","dome"]); ft=25; ri=D/2
    b=c.part("body"); l=c.part("top",LID); fo=D+100; ratio=r.choice([.45,.35,.25])*D
    b["add"]+=[cyl(D+2*t,0,H),cyl(fo,H-ft,H)]; v=[cyl(D,0,H)]
    if bot=="flat": b["add"].append(cyl(fo,-ft,0)); zb=-ft
    else: b["add"].append(dome(ri+t,ratio+t,0,-1)); v.append(dome(ri,ratio,0,-1)); zb=-ratio-t
    if top=="flat": tl=30 if D>500 else 20; l["add"].append(cyl(fo,H,H+tl)); zt=H+tl
    else: l["add"]+=[cyl(fo,H,H+ft),dome(ri+t,ratio+t,H)]; v.append(dome(ri,ratio,H)); zt=H+ratio+t
    c.void+=v; n=max(8,round(pi*(D+64)/110)); pts=polar(D+68,n)
    b["cut"]+=[groove_c(ri+13,H)]+holes(pts,11,H-ft,H); l["cut"]+=holes(pts,11,H,H+(tl if top=="flat" else ft))
    used=[]
    for _ in range(r.randint(3,9)):
        k=r.choice([q for q in KF+BIG+["CF40","CF63","CF100"] if P[q][2]<.55*D]); fr=P[k][2]/2; z=r.uniform(fr+15,H-ft-fr-15) if H-ft-2*fr>40 else None
        if z is None: continue
        a=r.choice(range(0,360,15))
        if min(a,360-a)*pi/180*ri<P[k][1]/2+12: continue      # keep off the cylinder seam (+X): STEP re-import breaks there
        if any(abs(z-zz)<fr+ff+10 and abs((a-aa+180)%360-180)*pi/180*ri<fr+ff+15 for aa,zz,ff in used): continue
        used.append((a,z,fr)); m=(cos(radians(a)),sin(radians(a)),0); ex=70 if P[k][2]/2<ri*.4 else 110
        c.port("body",k,((ri+ex)*m[0],(ri+ex)*m[1],round(z,1)),m,ex+(ri-sqrt(max(ri*ri-(P[k][1]/2)**2,0)))+5)
    k=r.choice([q for q in KF+BIG if P[q][2]<.5*D]); c.port("top",k,(0,0,zt+60),(0,0,1),60+(zt-H)+5,x=(1,0,0))
    if r.random()<.7:
        k=r.choice([q for q in KF+BIG if P[q][2]<.5*D]); c.port("body",k,(0,0,zb-60),(0,0,-1),60-zb+5,x=(1,0,0))
    c.params=dict(D=D,H=H,wall_t=t,top=top,bottom=bot,head_height=ratio); return c

def sphere(r, name):
    c=Chamber(name,SS); D=pick(r,200,600,20); t=r.choice([4,5,6]); b=c.part("body"); b["add"].append(bd.Sphere(D/2+t)); c.void.append(bd.Sphere(D/2))
    used=[]; rf=D/2+90; goal=r.randint(4,16)
    for _ in range(300):
        if len(used)>=goal: break
        z=r.uniform(-1,1); a=r.uniform(0,2*pi); s=sqrt(1-z*z); m=(s*cos(a),s*sin(a),z)
        k=r.choice([q for q in ["CF40","CF63","CF100","CF160","CF200","KF25","KF40"] if P[q][2]<.6*D]); h=math_asin(min(.99,(P[k][2]/2+6)/(rf-P[k][3]))); h=max(h,math_asin((P[k][1]/2+6)/(D/2)))
        seam=math_acos(max(-1,min(1,sqrt(m[0]**2+m[2]**2) if m[0]>0 else abs(m[2]))))   # angle to the sphere's seam meridian
        if seam>h and all(math_acos(max(-1,min(1,sum(x*y for x,y in zip(m,q)))))>h+g for q,g in used):
            used.append((m,h)); c.port("body",k,tuple(rf*x for x in m),m,rf-sqrt((D/2)**2-(P[k][1]/2)**2)+4)
    c.params=dict(D=D,wall_t=t); return c
from math import asin as math_asin, acos as math_acos

rv=lambda v:[round(x,4) for x in (v.X,v.Y,v.Z)]
def openings(fl, parts):
    out=[]
    for f in fl.faces():
        if f.geom_type!=bd.GeomType.PLANE: continue
        p=f.center(); n=f.normal_at(p)
        if not f.is_inside(p,1e-4): continue
        if any(s.is_inside(p+n*.02,1e-5) for s in parts): continue
        circ=len(f.edges())==1; out.append(dict(type="circle" if circ else "slot",center=rv(p),normal=rv(n),area_mm2=round(f.area,4),**({"diameter":round(2*sqrt(f.area/pi),4)} if circ else {})))
    return out
def props(s): b=s.bounding_box(); return dict(volume_mm3=round(s.volume,3),area_mm2=round(s.area,3),center_of_mass=rv(s.center(bd.CenterOf.MASS)),bbox_min=rv(b.min),bbox_max=rv(b.max),n_faces=len(s.faces()),n_edges=len(s.edges()))

def tess_volume(s):
    v,t=s.tessellate(.02,.04); v=[(p.X,p.Y,p.Z) for p in v]
    return sum(a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]) for a,b,c in ((v[i],v[j],v[k]) for i,j,k in t))/6
def sound(s):
    """The kernel can return a 'valid' solid with a lost face near a surface seam: compare with triangles (verify_gmsh.py re-reads the STEP)."""
    assert abs(tess_volume(s)/s.volume-1)<4e-3,("tessellated volume differs",s.label)

def make(seed, i):
    fam=FAM[(i-1)%4]
    for att in range(200):
        r=random.Random(f"{seed}-{i}-{att}")
        try:
            c=globals()[fam](r,f"R{i:03d}_{fam}"); a=c.build(); fl=c.fluid(); ps=list(a.children)
            assert all(p.is_valid for p in ps+[fl])
            for p,q in itertools.combinations(ps+[fl],2): assert sum(z.volume for g in (p.intersect(q) or []) for z in g.solids())<.01
            op=openings(fl,ps)
            want=len(c.void)-1-(c.params.get("top")=="dome")-(c.params.get("bottom")=="dome")   # cavity bodies are not openings
            assert len(op)==want,("openings",len(op),want)
            for p in ps+[fl]: sound(p)
            return c,a,fl,op,att
        except (AssertionError,ValueError,IndexError,ZeroDivisionError) as e:
            last=e; print('  retry',i,att,str(e)[:120],flush=True)
    raise RuntimeError((i,fam,last))

if __name__=="__main__":
    from cadgen import export, model
    ap=argparse.ArgumentParser(); [ap.add_argument("--"+k,type=int,default=v) for k,v in dict(seed=2026,start=1,count=30,step=1).items()]; a_=ap.parse_args()
    (R/"truth").mkdir(exist_ok=True)
    for i in range(a_.start,a_.start+a_.count,a_.step):
        c,a,fl,op,att=make(a_.seed,i); n=c.name
        export(model(a,name=n),R/"STP_solid"/f"{n}.stp"); export(model(fl,name=n+"_fluid"),R/"STP_fluid"/f"{n}_fluid.stp")
        json.dump(dict(name=n,seed=a_.seed,index=i,attempt=att,units="mm",params=c.params,parts=[dict(name=p.label,**props(p)) for p in a.children],fluid=props(fl),openings=op),open(R/"truth"/f"{n}.json","w"),indent=1)
        print("OK",n,"att",att,"parts",len(a.children),"open",len(op),"fluidL %.1f"%(fl.volume/1e6),c.params,flush=True)
