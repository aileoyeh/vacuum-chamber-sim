"""Parametric square sheet/plate-welded vacuum chamber with external ribs. mm. Inner cavity centred on origin."""
import build123d as bd
from math import sqrt
from vac import *
P["ISO63"] = (70, 76, 130, 12, 70, 5, 110, 4, 9, 6.8)
N = {"x+":(1,0,0),"x-":(-1,0,0),"y+":(0,1,0),"y-":(0,-1,0),"z+":(0,0,1),"z-":(0,0,-1)}
U = {"x+":(0,1,0),"x-":(0,-1,0),"y+":(-1,0,0),"y-":(1,0,0),"z+":(1,0,0),"z-":(1,0,0)}
FW, FT, GO, BO = 45, 20, 11, 29        # flange width / thickness, groove and bolt offset from cavity edge
Q, E, SALLOW = 0.1013, 193000., 137.   # 1 atm (MPa), SUS304 modulus, 205/1.5 allowable
neg = lambda a: tuple(-k for k in a)
cross = lambda a,b: (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
face_of = lambda v: next(k for k in N if N[k]==tuple(int(round(q)) for q in v))

class SM(Chamber):
    """faces: dict face -> dict(kind wall|slit|lid|door, ru=[v of ribs along u], rv=[u of ribs along v],
       ports=[(type,u,v)], hub=(u,v,bore,od,thk,bc,n), slits=[(u,v,w,h)], win=[(u,v,dia)], t=cover thk)"""
    def __init__(s, name, W, D, H, t, hr, tr, faces, feet=0, rails=()):
        super().__init__(name, SS)
        s.dim, s.t, s.hr, s.tr, s.F = (W,D,H), t, hr, tr, faces
        s.plates, s.calc, s.inner = [], [], []
        s.part("weldment"); s.void.append(bd.Box(W,D,H))
        for f in ("z-","z+","y-","y+","x-","x+"): s._face(f)
        if feet: s._feet(feet)
        for y0,y1,z in rails:
            for q in (-1,1):
                a,b = sorted((q*W/2, q*(W/2-30))); s.inner.append(box(a,b,y0,y1,z,z+6))
        if s.inner:
            s._inner_n = [("shelf_rail", r) for r in s.inner]
    def kind(s,f): return s.F[f]["kind"]
    def ext(s, f, d):
        """How far face f's plate runs past the cavity toward direction d."""
        me, nb = s.kind(f), s.kind(face_of(d))
        op = lambda k: k in ("lid","door")
        if me=="wall": return s.t if nb=="wall" else 0
        if op(me):
            assert not op(nb), "two covers share an edge"
            return FW if nb=="wall" else FW
        if op(nb): return 0
        if nb=="slit": return FW if f[0]=="y" else 0
        return 25
    def addp(s, name, shp): s.parts["weldment"]["add"].append(shp); s.plates.append((name, shp))
    def _face(s, f):
        n,u = N[f],U[f]; v = cross(n,u); d = s.F[f]; t,hr,tr = s.t,s.hr,s.tr; k = d["kind"]
        half = lambda a: sum(abs(q)*w/2 for q,w in zip(a,s.dim))
        hu,hv,hn = half(u),half(v),half(n); o = tuple(hn*q for q in n); L = frame(o,n,u)
        e = {q: s.ext(f,a) for q,a in (("u+",u),("u-",neg(u)),("v+",v),("v-",neg(v)))}
        B = lambda z0,z1: box(-hu-e["u-"],hu+e["u+"],-hv-e["v-"],hv+e["v+"],z0,z1)
        cover = k in ("lid","door"); tc = d.get("t", t if k=="wall" else FW if k=="slit" else 15)
        W_ = s.parts["weldment"]; part = "weldment"
        if cover:
            part = f"{k}_{f}"; s.part(part, LID); PC = s.parts[part]
            s.addp(f"flange_{f}", L*(B(-FT,0)-box(-hu,hu,-hv,hv,-FT-1,1)))
            PC["add"].append(L*B(0,tc)); s.plates.append((part, L*B(0,tc)))
            W_["cut"].append(L*groove_r(hu+GO,hv+GO,17.5,0))
            pts = rect_pts(hu+BO,hv+BO,max(2,round((hu+BO)/65)),max(2,round((hv+BO)/65)))
            W_["cut"] += [L*h for h in holes(pts,6.8,-16,0)]; PC["cut"] += [L*h for h in holes(pts,9,0,tc)]
        else:
            s.addp(f"{'panel' if k=='wall' else 'valve_flange'}_{f}", L*B(0,tc))
        # ---- ribs
        edge = lambda a: (lambda nb: 0 if cover else t if nb=="wall" else 0 if nb=="slit" else -FT)(s.kind(face_of(a)))
        sn = 0.5*hr
        def rib(pos, h0, h1, axis):
            pl = bd.make_face(bd.Polyline((h0,0),(h1,0),(h1,hr-sn),(h1-sn,hr),(h0+sn,hr),(h0,hr-sn),close=True))
            r = bd.extrude(bd.Plane(origin=(0,0,0),x_dir=(1,0,0),z_dir=(0,-1,0))*pl, tr/2, both=True)
            r = bd.Pos(0,pos,tc)*r if axis=="u" else bd.Pos(pos,0,tc)*(bd.Rot(0,0,90)*r)
            return L*r
        tgt = (lambda nm,x:(s.parts[part]["add"].append(x), s.plates.append((nm,x)))) if cover else s.addp
        for i,p in enumerate(d.get("ru",[])): tgt(f"rib_{f}_u{i+1}", rib(p,-hu-edge(neg(u)),hu+edge(u),"u"))
        for i,p in enumerate(d.get("rv",[])): tgt(f"rib_{f}_v{i+1}", rib(p,-hv-edge(neg(v)),hv+edge(v),"v"))
        # ---- openings, with rib clearance asserted
        def clear(pu,pv,r,what):
            for p in d.get("ru",[]): assert abs(p-pv)>=r+tr/2+2,(s.name,f,what,"hits rib u",p)
            for p in d.get("rv",[]): assert abs(p-pu)>=r+tr/2+2,(s.name,f,what,"hits rib v",p)
            assert abs(pu)+r<=hu and abs(pv)+r<=hv,(s.name,f,what,"outside panel")
            for q in used: assert sqrt((q[0]-pu)**2+(q[1]-pv)**2)>=r+q[2]+5,(s.name,f,what,"hits port")
        used, fl = [], []
        for kd,pu,pv in d.get("ports",[]):
            clear(pu,pv,P[kd][1]/2,kd)
            for q in fl: assert sqrt((q[0]-pu)**2+(q[1]-pv)**2)>=P[kd][2]/2+q[2]+5,(s.name,f,kd,"flanges clash")
            used.append((pu,pv,P[kd][1]/2)); fl.append((pu,pv,P[kd][2]/2))
            nf = tc+hr+40
            i0 = len(s.parts[part]["add"])
            c = L*bd.Pos(pu,pv,nf); pos = c.position
            s.port(part,kd,tuple(pos),n,nf+5,x=u)
            noz = s.parts[part]["add"][i0:]
            s.plates.append((f"nozzle_{kd}_{f}", noz[0].fuse(*noz[1:])))
        if "hub" in d:
            pu,pv,bore,od,th,bc,nb = d["hub"]; clear(pu,pv,od/2,"hub"); used.append((pu,pv,od/2)); G = L*bd.Pos(pu,pv,0)
            tgt(f"hub_{f}", G*cyl(od,0,tc+th)); s.void.append(G*cyl(bore,-5,tc+th))
            s.parts[part]["cut"] += [G*h for h in holes(polar(bc,nb,180/nb),8.5,tc+th-20,tc+th)]
        for pu,pv,w,h in d.get("slits",[]):
            G = L*bd.Pos(pu,pv,0); s.void.append(G*rbox(w,h,10,-5,tc))
            hx,hy = w/2+24,h/2+18
            assert abs(pv)+hy+6<=hv+max(0,min(e["v+"],e["v-"])) and abs(pu)+hx+6<=hu+min(e["u+"],e["u-"])+1,(s.name,f,"slit bolts")
            s.parts[part]["cut"] += [G*q for q in holes(rect_pts(hx,hy,max(1,round(w/100)),max(1,round(h/100))),6.8,tc-12,tc)]
        for i,(pu,pv,dw) in enumerate(d.get("win",[])):
            clear(pu,pv,dw/2+35,"window"); G = L*bd.Pos(pu,pv,tc); s.void.append(G*cyl(dw,-tc-5,0))
            PC = s.parts[part]; wp = polar(dw+52,8,22.5); sfx = f"_{f}_{i+1}"
            PC["cut"] += [G*groove_c(dw/2+7,0,5,2.8)]+[G*h for h in holes(wp,5,-10,0)]
            g = G*cyl(dw+30,0,15); r = G*(cyl(dw+70,0,21)-cyl(dw+31,0,15)-cyl(dw,15,21))
            s.part("window_glass"+sfx,GLASS)["add"].append(g); q = s.part("window_ring"+sfx,AL); q["add"].append(r); q["cut"] += [G*h for h in holes(wp,6.6,0,21)]
            s.plates += [("window_glass"+sfx,g),("window_ring"+sfx,r)]
        if k=="door":
            X = hu+FW
            for i,q in enumerate((-1,1)):
                zc = q*hv*0.65
                for z0,z1 in ((zc-40,zc-16),(zc+16,zc+40)):
                    s.addp("hinge_body", L*(box(X+2,X+30,z0,z1,-15,15).fuse(box(X-1,X+5,z0,z1,-15,0))))
                h = L*(box(X+2,X+30,zc-15,zc+15,-15,15).fuse(box(X-1,X+5,zc-15,zc+15,0,15)))
                s.parts[part]["add"].append(h); s.plates.append(("hinge_door",h))
                pin = L*bd.Pos(X+16,zc,0)*bd.Rot(90,0,0)*bd.Cylinder(6,80)
                for pp in ("weldment",part): s.parts[pp]["cut"].append(pin)
                s.part(f"hinge_pin_{f}_{i+1}","#555555")["add"].append(pin); s.plates.append((f"hinge_pin_{f}_{i+1}",pin))
        # ---- 1 atm hand calculation
        go = GO if cover else 0; A,Bv = 2*(hu+go),2*(hv+go)
        if k != "slit":
            sp = lambda ps,h: [b-a for a,b in zip([-h]+sorted(ps),sorted(ps)+[h])]
            gv,gu = sp(d.get("ru",[]),hv+go),sp(d.get("rv",[]),hu+go); b = min(max(gv),max(gu))
            fam = []
            for ps,g,span in ((d.get("ru",[]),gv,A),(d.get("rv",[]),gu,Bv)):
                if not ps: continue
                sw = max((x+y)/2 for x,y in zip(g,g[1:])); be = min(sw,30*tc)
                a1,a2 = be*tc,tr*hr; yb = (a1*tc/2+a2*(tc+hr/2))/(a1+a2)
                I = be*tc**3/12+a1*(yb-tc/2)**2+tr*hr**3/12+a2*(tc+hr/2-yb)**2; w = Q*sw
                fam.append((w*span**2/8*(tc+hr-yb)/I, 5*w*span**4/(384*E*I), span))
            sb = min(fam) if fam else (0,0,1)
            pf = (0.5 if fam or not cover else 0.75, .0284 if fam or not cover else .142)
            s.calc.append((f,k,tc,b,pf[0]*Q*b*b/tc**2,pf[1]*Q*b**4/(E*tc**3),*sb))
    def _feet(s, drop):
        W,D,H = s.dim; z0 = -H/2-s.t; hub = s.F["z-"]
        for p in hub.get("ru",[]): assert abs(p)<=D/2-70,(s.name,"foot hits rib")
        for p in hub.get("rv",[]): assert abs(p)<=W/2-70,(s.name,"foot hits rib")
        for sx in (-1,1):
            for sy in (-1,1):
                x,y = sx*(W/2-30),sy*(D/2-30)
                s.addp("leg", box(x-25,x+25,y-25,y+25,z0-drop,z0)-box(x-21,x+21,y-21,y+21,z0-drop-1,z0+1))
                s.addp("foot_plate", box(x-45,x+45,y-45,y+45,z0-drop-10,z0-drop))
                s.parts["weldment"]["cut"].append(cyl(13.5,z0-drop-11,z0-drop+1,x+sx*34,y+sy*34))
    def fluid(s):
        if not hasattr(s,"_fl"):
            v = s.void[0].fuse(*s.void[1:]).clean()
            if s.inner: v = v - s.inner
            q = v.solids(); assert len(q)==1,(s.name,"fluid",len(q)); s._fl = q[0]
        f = s._fl; f.label = s.name+"_fluid"; f.color = "#7FC8FF"; return f
    def build(s):
        fl, out = s.fluid(), []
        for n,p in s.parts.items():
            a = p["add"] + (s.inner if n=="weldment" else [])
            a = a[0].fuse(*a[1:]).clean() if len(a)>1 else a[0]
            a = a - [fl] - p["cut"]; q = a.solids()
            assert len(q)==1,(s.name,n,[round(z.volume) for z in q]); q = q[0]; q.label,q.color = safe(n),p["color"]; out.append(q)
        return bd.Compound(children=out,label=s.name)
    def plate_set(s, asm):
        """Every sheet/rib/nozzle as its own touching solid: cut in order from the finished parts, no overlaps."""
        items = s.plates + [("shelf_rail",r) for r in s.inner]
        rest, out = list(asm.children), []
        for name,shp in items:
            nxt = []
            for r in rest:
                p,q = r.bounding_box(),shp.bounding_box()
                if any(getattr(p.min,k)>=getattr(q.max,k) or getattr(q.min,k)>=getattr(p.max,k) for k in "XYZ"): nxt.append(r); continue
                got = r.intersect(shp); got = [z for g in (got or []) for z in g.solids() if z.volume>1]
                if not got: nxt.append(r); continue
                for z in got: z.label=safe(name); z.color=r.color; out.append(z)
                nxt += [z for z in _lab((r-shp).solids(), r)]
            rest = nxt
        return out, rest
def safe(n): return n.replace("+","p").replace("-","n")
def _lab(ss, r):
    for z in ss: z.color = r.color
    return [z for z in ss if z.volume>1]
