"""Held-out models 13-15, written after the recogniser was finished and not used for tuning. python3 gen_c.py [id ...]"""
import sys; from lib import *
F = {"x+": ((1,0,0)), "x-": ((-1,0,0)), "y+": ((0,1,0)), "y-": ((0,-1,0)), "z+": ((0,0,1)), "z-": ((0,0,-1))}
nrm = lambda k: list(map(float, F[k]))
TUBE = lambda b, h, t: [(-b/2, 0), (b/2, 0), (b/2, h), (-b/2, h)]

def m13():  # surfaces only: inner skin of a horizontal tank with a flat end, open where the ports and the door are
    m = Model("13_surface_only_tank", "Surface-only export: inner skin of a flat-back tank, open at the door and at two ports"); R, L = 300, 900
    Y = bd.Rot(-90, 0, 0); body = Y*cyl(2*R, 0, L); m.cavity(body); full = body.fuse(cyl(150, 0, R+80, 0, 450), bd.Pos(0, 200, 0)*bd.Rot(0, 90, 0)*cyl(40, 0, R+60))
    dead = lambda f: any(abs(tuple(f.center())[k]-v) < .01 and f.geom_type == bd.GeomType.PLANE for k, v in ((1, 0), (2, R+80), (0, R+60)))
    sh = bd.Shell([f for f in full.faces() if not dead(f)]); sh.label = "inner_skin"; m.vol, m.vol2 = body.volume/1e6, full.volume/1e6
    m.P["inner_skin"] = dict(role="wall"); m.op = [dict(use="door", round=True, d=600), dict(use="pump", round=True, d=150), dict(use="gauge", round=True, d=40)]
    c = bd.Compound(children=[sh], label=m.id); bd.export_step(c, f"{HERE}/step/{m.id}.step")
    m.key("sus304", hand(.4*Q*R*R/100*1.0, "flat back R300, app default 10 mm: about 0.4-0.75 p R2/t2 (thickness is not in the file)", defl_mm=.6), dict(**{"pass": True}, reason="only with a thickness typed in by the user"), "Designer exported the vacuum envelope only; thickness cannot be measured and the app must say so")

def m14():  # square hollow sections and angles, separate door frame, whole assembly turned 25 deg about Y
    m = Model("14_tilted_box_tube_angle", "Box with 50x50x4 square tubes and 50x50x5 angles, separate door frame with 0.8 mm fit-up gap, turned 25 deg about Y"); W, D, H, t = 900, 700, 700, 8; w, d, h = W/2, D/2, H/2
    m.cavity(box(-w, w, -d-30.8, d, -h, h)); m.part("floor", "wall", box(-w-t, w+t, -d, d+t, -h-t, -h)).part("roof", "wall", box(-w-t, w+t, -d, d+t, h, h+t))
    m.part("side_L", "wall", box(-w-t, -w, -d, d+t, -h, h)).part("side_R", "wall", box(w, w+t, -d, d+t, -h, h)).part("rear", "wall", box(-w, w, d, d+t, -h, h))
    m.part("door_frame", "wall", box(-w-60, w+60, -d-30.8, -d-.8, -h-60, h+60)-box(-w, w, -d-31, -d, -h, h)); m.part("door", "cover", box(-w-60, w+60, -d-65.8, -d-30.8, -h-60, h+60))
    fr = frame((0, -d-30.8, 0), (0, -1, 0), (1, 0, 0)); pts = rect_pts(w+35, h+35, 8, 6); m.cut("door", *[fr*cyl(11, -1, 36, *p) for p in pts]); m.cut("door_frame", *[fr*cyl(8.5, -20, 1, *p) for p in pts])
    for x in (-225, 0, 225):
        for f, o in (("roof", 1), ("floor", -1)):
            p = (x, -d, o*(h+t)); n = f"tube_{f}_{x+225}"; m.part(n, "rib", bar(TUBE(50, 50, 4), p, (0, 1, 0), (0, 0, o), D+t)); m.cut(n, bar([(-21, 4), (21, 4), (21, 46), (-21, 46)], (x, -d-1, o*(h+t)), (0, 1, 0), (0, 0, o), D+t+2))
    A = ELL(50, 5, 50, 5)
    for z in (-120, 120):
        for f, o in (("L", -1), ("R", 1)): m.part(f"angle_{f}_{z+120}", "rib", bar(A, (o*(w+t), -d, z), (0, 1, 0), (o, 0, 0), D+t))
        m.part(f"angle_rear_{z+120}", "rib", bar(A, (-w, d+t, z), (1, 0, 0), (0, 1, 0), W))
    m.ribs = [dict(face=f, normal=nrm(k), axis="X", axis_vec=[1, 0, 0], pos=[-225, 0, 225], h=50, t=4, section="U", width=50, tube=True) for f, k in (("roof", "z+"), ("floor", "z-"))]+[dict(face=f, normal=nrm(k), axis="Z", axis_vec=[0, 0, 1], pos=[-120, 120], h=50, t=5, section="L", flange=[50, 5]) for f, k in (("side_L", "x-"), ("side_R", "x+"), ("rear", "y+"))]
    m.port("rear", "ISO160", (0, d+t+110, 0), F["y+"], 110+t, sep="nozzle_ISO160", use="pump"); m.port("side_R", "KF40", (w+t+90, 0, 0), F["x+"], 90+t, sep="nozzle_KF40", use="gauge"); m.opening(round=False, a=W, b=H, use="door", cover=35)
    m.th = [dict(face=f, normal=nrm(k), t=t) for f, k in (("floor", "z-"), ("roof", "z+"), ("side_L", "x-"), ("side_R", "x+"), ("rear", "y+"))]
    m.post = bd.Rot(0, 25, 0); rot = lambda v: [round(q, 6) for q in tuple((m.post*bd.Pos(*v)).position)]
    for k in m.th+m.ribs:
        k["normal"] = rot(k["normal"])
        if "axis_vec" in k: k["axis_vec"] = rot(k["axis_vec"])
    m.build(); s, u = plate(D, 225, t); s2, u2 = stiff(CHAN(50, 4, 50), 225, t, D, True); s3 = stiff(A, 240, t, W, False)[0]
    m.key("sus304", hand(max(s, s2), f"panel 225 mm clamped {s:.0f} MPa; tube + plate clamped 700 {s2:.0f} MPa; rear angles simply supported over 900 {s3:.0f} MPa", rib_MPa=max(s2, s3), defl_mm=u+u2*3), dict(**{"pass": None}, reason=f"rear angles are close to the limit ({s3:.0f} against 137 MPa), verdict not scored"), "Fabricated frame drawn in machine coordinates")

def m15():  # vertical cylinder, fused T rings, bolted flat lid, blank flange on one port, internal shelf on posts
    m = Model("15_cyl_t_rings_blank_port", "Vertical cylinder, one-piece weldment with T-section rings, bolted flat lid, blanked port, shelf on posts inside"); R, H, t = 350, 900, 5
    m.cavity(cyl(2*R, 0, H)); ro = R+t; T = lambda z: [ring(2*(ro+44), 2*ro, z-3, z+3), ring(2*(ro+50), 2*(ro+44), z-20, z+20)]; pos = [250, 450, 650]
    m.part("weldment", "wall", cyl(2*ro, 0, H), cyl(2*ro+30, -25, 0), ring(2*R+130, 2*R, H-25, H), *[q for z in pos for q in T(z)]); m.ribs = [dict(face="shell", axis="Z", pos=pos, h=50, t=6, section="T", flange=[40, 6], ring=True)]
    m.part("lid", "cover", cyl(2*R+130, H, H+30)); bp = polar(2*R+95, 20, 9); m.cut("lid", *[cyl(11, H-1, H+31, *p) for p in bp]); m.cut("weldment", *[cyl(8.5, H-20, H+1, *p) for p in bp])
    m.port("weldment", "ISO160", (0, R+t+120, 350), F["y+"], 129+t, use="pump"); m.port("weldment", "ISO100", (R+t+120, 0, 550), F["x+"], 124+t, use="spare, blanked"); m.op[-1]["cover"] = 12
    f = frame((R+t+120, 0, 550), F["x+"]); m.part("blank_ISO100", "cover", f*cyl(165, 0, 12)); m.cut("blank_ISO100", *[f*cyl(9, -1, 13, *p) for p in polar(145, 8, 22.5)])
    m.part("shelf", "accessory", cyl(500, 300, 306)); [m.part(f"post_{i}", "accessory", cyl(16, 0, 300, *p)) for i, p in enumerate(polar(440, 3))]
    m.opening(round=True, d=700, use="lid", cover=30); m.th = [dict(face="shell", curved=R, t=t), dict(face="bottom", normal=[0, 0, -1], t=25)]; m.build()
    D, l = 2*R+t, 250; pc = 2.42*E304*(t/D)**2.5/((1-.29**2)**.75*(l/D-.45*sqrt(t/D))); th = 1.5*Q*R**3*.71/(E304*25**3); Dp = E304*t**3/12/(1-.29**2); s = 6*th*2*1.285/sqrt((R+2.5)*t)*Dp/t**2; sb = 1.24*Q*R*R/625
    m.key("sus304", hand(max(s, sb), f"25 mm bottom 1.24 p R2/t2 = {sb:.0f} MPa simply supported; its edge rotation bends the 5 mm shell {s:.0f} MPa; hoop {Q*R/t:.0f} MPa", buckling=pc/Q, defl_mm=.4), dict(**{"pass": True}, reason=f"below 137 MPa, lambda about {pc/Q:.0f}"), "Drying vessel")
if __name__ == "__main__":
    w = sys.argv[1:]
    for f in (m13, m14, m15):
        if not w or f.__name__[1:] in w: f()
