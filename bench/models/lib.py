"""Shared helpers for the benchmark chambers. mm, N, MPa. Every solid gets a unique label and a ground-truth role."""
import build123d as bd, json, os, re
from math import cos, sin, tan, radians, sqrt, pi, asin
HERE = os.path.dirname(os.path.abspath(__file__)); UP = (bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)
Q, E304, SY304 = 0.101325, 193000., 205.
# bore, tube OD, flange OD, flange t, bolt circle, n, hole
PT = {"KF25": (24, 28, 40, 3, 0, 0, 0), "KF40": (38, 44, 55, 3, 0, 0, 0), "CF40": (37, 40, 70, 13, 58.7, 6, 6.6), "CF63": (66, 70, 114, 17.5, 92.1, 8, 8.4),
      "CF100": (98, 104, 152, 20, 130.2, 16, 8.4), "ISO100": (100, 104, 165, 12, 145, 8, 9), "ISO160": (150, 156, 225, 16, 200, 8, 11), "ISO250": (255, 261, 335, 16, 310, 12, 11),
      "DN500": (500, 512, 610, 20, 580, 16, 14)}
def box(x0, x1, y0, y1, z0, z1): return bd.Pos((x0+x1)/2, (y0+y1)/2, (z0+z1)/2) * bd.Box(x1-x0, y1-y0, z1-z0)
def cyl(d, z0, z1, x=0, y=0): return bd.Pos(x, y, z0) * bd.Cylinder(d/2, z1-z0, align=UP)
def ring(do, di, z0, z1): return cyl(do, z0, z1) - cyl(di, z0-1, z1+1)
def polar(bc, n, a0=0): return [(bc/2*cos(radians(a0+i*360/n)), bc/2*sin(radians(a0+i*360/n))) for i in range(n)]
def rect_pts(hx, hy, nx, ny):
    xs = [-hx+2*hx*i/nx for i in range(nx+1)]; ys = [-hy+2*hy*i/ny for i in range(1, ny)]
    return [(x, s*hy) for x in xs for s in (-1, 1)] + [(s*hx, y) for y in ys for s in (-1, 1)]
def frame(o, n, x=None): return bd.Location(bd.Plane(origin=o, z_dir=n, x_dir=x) if x else bd.Plane(origin=o, z_dir=n))
def extr(pts, plane, d):
    """closed polygon in `plane`, extruded d along its normal"""
    return bd.extrude(plane * bd.make_face(bd.Polyline(*pts, close=True)), d)
def bar(sec, p0, axis, up, L):
    """sweep a 2D section (list of (u,h)) along `axis` for L from p0; `up` = outward from the wall"""
    x = tuple(bd.Vector(*up).cross(bd.Vector(*axis)))
    return extr(sec, bd.Plane(origin=p0, x_dir=x, z_dir=axis), L)
FLAT = lambda h, t: [(-t/2, 0), (t/2, 0), (t/2, h), (-t/2, h)]
TEE = lambda h, tw, bf, tf: [(-tw/2, 0), (tw/2, 0), (tw/2, h-tf), (bf/2, h-tf), (bf/2, h), (-bf/2, h), (-bf/2, h-tf), (-tw/2, h-tf)]
ELL = lambda h, tw, bf, tf: [(-tw/2, 0), (tw/2, 0), (tw/2, h-tf), (bf-tw/2, h-tf), (bf-tw/2, h), (-tw/2, h)]
CHAN = lambda h, t, b: [(-b/2, 0), (-b/2+t, 0), (-b/2+t, h-t), (b/2-t, h-t), (b/2-t, 0), (b/2, 0), (b/2, h), (-b/2, h)]   # legs on the wall, web outward
IBM = lambda h, tw, bf, tf: [(-bf/2, 0), (bf/2, 0), (bf/2, tf), (tw/2, tf), (tw/2, h-tf), (bf/2, h-tf), (bf/2, h), (-bf/2, h), (-bf/2, h-tf), (-tw/2, h-tf), (-tw/2, tf), (-bf/2, tf)]
one = lambda s, w="": (lambda q: q[0] if len(q) == 1 else (_ for _ in ()).throw(AssertionError((w, [round(z.volume) for z in q]))))(s.solids())

# the app's own FEM fed with the key's ribs (not independent): wall peak / area-weighted 99th percentile, rib peak, deflection
REF = {"01_u_channel_box": (125, 75, 75, .46), "02_t_l_rib_weldment": (110, 75, 133, .41), "04_d_shape_arch": (82, 72, 49, .65), "06_tilted_ribbed_box": (129, 73, 64, .28)}
class Model:
    def __init__(s, id, title): s.id, s.title, s.P, s.void, s.cav, s.op, s.th, s.ribs, s.notes = id, title, {}, [], [], [], [], [], []; s.post = None
    def part(s, name, role, *add): s.P.setdefault(name, dict(role=role, add=[], cut=[]))["add"] += list(add); return s
    def cut(s, name, *c): s.P[name]["cut"] += list(c)
    def cavity(s, *v): s.cav += list(v)
    def port(s, wall, kind, o, n, L, sep=None, use="port", inset=0):
        """o = centre of the flange face, L = distance from there to the inner wall surface. sep = name -> separate nozzle solid. inset = extra bore length into a curved wall"""
        b, od, fod, t, bc, nb, hd = PT[kind]; f = frame(o, n); tgt = sep or wall
        if sep: s.part(sep, "nozzle"); s.cut(wall, f*cyl(od, -L-inset, 0))
        s.part(tgt, "nozzle", f*cyl(od, -L, 0), f*cyl(fod, -t, 0)) if sep else s.P[wall]["add"].extend([f*cyl(od, -L, 0), f*cyl(fod, -t, 0)])
        if nb: s.cut(tgt, *[f*cyl(hd, -t-.5, .5, *p) for p in polar(bc, nb, 180/nb)])
        s.void.append(f*cyl(b, -L-inset, 0)); s.op.append(dict(kind=kind, round=True, d=b, use=use))
    def opening(s, **k): s.op.append(k)
    def build(s, unit="mm", tree=None, sub_fluid=True):
        cav = s.cav[0].fuse(*s.cav[1:]) if len(s.cav) > 1 else s.cav[0]; full = cav.fuse(*s.void) if s.void else cav
        s.vol, s.vol2 = cav.volume/1e6, full.volume/1e6; assert len(full.solids()) == 1, (s.id, "void pieces", len(full.solids()))
        out = []
        for n, p in s.P.items():
            a = p["add"][0]
            if len(p["add"]) > 1: a = a.fuse(*p["add"][1:]).clean()
            if sub_fluid and p["role"] != "accessory": a = a - full
            if p["cut"]: a = a - p["cut"]
            a = one(a, (s.id, n)); a.label = n; out.append(a)
        s.shapes = {x.label: x for x in out}
        c = tree(s.shapes) if tree else bd.Compound(children=out, label=s.id)
        if s.post is not None: c = s.post * c if not isinstance(c, list) else c; c.label = s.id
        f = f"{HERE}/step/{s.id}.step"; k = {"mm": 1, "inch": 1/25.4, "m": 1e-3}[unit]
        if k != 1:   # rewrite numbers in the target unit, then the unit entity itself
            c = bd.Compound(children=[(lambda z, l: (setattr(z, "label", l), z)[1])(bd.scale(x, k), x.label) for x in out], label=s.id)
        bd.export_step(c, f)
        if unit != "mm":
            t = open(f).read(); pat = r"#(\d+) = \( LENGTH_UNIT\(\) NAMED_UNIT\(\*\) SI_UNIT\(\.MILLI\.,\.METRE\.\) \);"; N = max(map(int, re.findall(r"^#(\d+) =", t, re.M)))
            sub = (lambda u: f"#{u[1]} = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT($,.METRE.) );") if unit == "m" else (lambda u: f"#{u[1]} = ( CONVERSION_BASED_UNIT('INCH',#{N+2}) LENGTH_UNIT() NAMED_UNIT(#{N+1}) );")
            t, c = re.subn(pat, sub, t); assert c, "unit entity"    # one context per product: all of them must change
            if unit == "inch": t = t.replace("ENDSEC;\nEND-ISO", f"#{N+1} = DIMENSIONAL_EXPONENTS(1.,0.,0.,0.,0.,0.,0.);\n#{N+2} = LENGTH_MEASURE_WITH_UNIT(LENGTH_MEASURE(25.4),#{N+3});\n#{N+3} = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );\nENDSEC;\nEND-ISO")
            open(f, "w").write(t)
        return s
    def key(s, material, hand, expect, intent, unit="mm", **kw):
        roles = {n: p["role"] for n, p in s.P.items()}; roles.update(kw.pop("roles", {}))
        k = dict(id=s.id, title=s.title, file=f"step/{s.id}.step", unit=unit, volume_L=round(s.vol, 2), volume_with_nozzles_L=round(s.vol2, 2), openings=s.op, thickness=s.th, ribs=s.ribs, roles=roles,
                 material=material, hand=hand, reference_fem=dict(zip(("wall_peak", "wall_p99", "rib_peak", "defl_mm"), REF[s.id])) if s.id in REF else None, expect=expect, intent=intent, notes=s.notes, **kw)
        json.dump(k, open(f"{HERE}/{s.id}.key.json", "w"), indent=1, ensure_ascii=False); print(s.id, "V", k["volume_L"], k["volume_with_nozzles_L"], "solids", len(roles), "hand", hand, flush=True)

BT = [(1, .3078, .0138), (1.2, .3834, .0188), (1.4, .4356, .0226), (1.6, .468, .0251), (1.8, .4872, .0267), (2, .4974, .0277), (99, .5, .0284)]   # Roark clamped plate: stress at long-edge middle, centre deflection
def plate(a, b, t, E=E304):
    a, b = max(a, b), min(a, b); r = a/b; i = 1
    while BT[i][0] < r: i += 1
    f = min(1, (r-BT[i-1][0])/(BT[i][0]-BT[i-1][0])); be, al = [BT[i-1][j]+f*(BT[i][j]-BT[i-1][j]) for j in (1, 2)]
    return be*Q*b*b/t**2, al*Q*b**4/(E*t**3)
def props(sec):
    A = Sx = Ix = 0
    for (x0, y0), (x1, y1) in zip(sec, sec[1:]+sec[:1]):
        c = x0*y1-x1*y0; A += c/2; Sx += (y0+y1)*c/6; Ix += (y0*y0+y0*y1+y1*y1)*c/12
    y = Sx/A; return abs(A), y, abs(Ix)-abs(A)*y*y
def stiff(sec, sp, t, span, fix=False, E=E304):
    """stiffener + effective plate (<= 30 t): bending stress at the far fibre and deflection; fix=False simply supported"""
    A, y, I = props(sec); be = min(sp, 30*t); A2 = be*t; yb = (A*(y+t)+A2*t/2)/(A+A2); It = I+A*(y+t-yb)**2+be*t**3/12+A2*(yb-t/2)**2; h = max(p[1] for p in sec)+t
    w = Q*sp; return w*span**2/(12 if fix else 8)*max(h-yb, yb)/It, w*span**4*(1 if fix else 5)/(384*E*It)
def lid_ss(a, b, t, E): # simply supported rectangular cover
    r = max(a, b)/min(a, b); be = min(.75, .2874+.33*(1-1/r)*1.39); return be*Q*min(a, b)**2/t**2
def hand(wall, basis, **k): return dict(wall_MPa=round(wall, 1), basis=basis, factor=2, **{a: (round(b, 3) if isinstance(b, float) else b) for a, b in k.items()})
