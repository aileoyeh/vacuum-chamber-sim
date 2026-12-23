"""Models 01-06. python3 gen_a.py [id ...]"""
import sys; from lib import *
F = {"x+": ((1,0,0)), "x-": ((-1,0,0)), "y+": ((0,1,0)), "y-": ((0,-1,0)), "z+": ((0,0,1)), "z-": ((0,0,-1))}

def m01():  # box, plates as separate solids, U-channel stiffeners welded toes-in
    m = Model("01_u_channel_box", "Plate-welded box with U-channel stiffeners, flat aluminium door"); W, D, H, t = 800, 600, 600, 10; w, d, h = W/2, D/2, H/2
    m.cavity(box(-w, w, -d-25, d, -h, h))
    m.part("plate_top", "wall", box(-w-t, w+t, -d, d+t, h, h+t)).part("plate_bottom", "wall", box(-w-t, w+t, -d, d+t, -h-t, -h))
    m.part("plate_left", "wall", box(-w-t, -w, -d, d+t, -h, h)).part("plate_right", "wall", box(w, w+t, -d, d+t, -h, h)).part("plate_back", "wall", box(-w, w, d, d+t, -h, h))
    m.part("door_frame", "wall", box(-w-50, w+50, -d-25, -d, -h-50, h+50)-box(-w, w, -d-26, -d+1, -h, h))
    m.part("door", "cover", box(-w-50, w+50, -d-55, -d-25, -h-50, h+50))
    pts = rect_pts(w+30, h+30, 8, 6); fr = frame((0, -d-25, 0), (0, -1, 0), (1, 0, 0))
    m.cut("door", *[fr*cyl(11, -1, 31, *p) for p in pts]); m.cut("door_frame", *[fr*cyl(8.5, -20, 1, *p) for p in pts])
    U = CHAN(40, 5, 60); n = 0
    for f, o in (("top", 1), ("bottom", -1)):
        for x in (-w/3, w/3): m.part(f"channel_{f}_{'L' if x<0 else 'R'}", "rib", bar(U, (x, -d, o*(h+t)), (0, 1, 0), (0, 0, o), D+t))
        m.ribs.append(dict(face=f, normal=[0, 0, o], axis="X", pos=[-w/3, w/3], h=40, t=5, section="U", width=60))
    for f, o in (("right", 1), ("left", -1)):
        for z in (-h/3, h/3): m.part(f"channel_{f}_{'lo' if z<0 else 'hi'}", "rib", bar(U, (o*(w+t), -d, z), (0, 1, 0), (o, 0, 0), D+t))
        m.ribs.append(dict(face=f, normal=[o, 0, 0], axis="Z", pos=[-h/3, h/3], h=40, t=5, section="U", width=60))
    for z in (-h/3, h/3): m.part(f"channel_back_{'lo' if z<0 else 'hi'}", "rib", bar(U, (-w, d+t, z), (1, 0, 0), (0, 1, 0), W))
    m.ribs.append(dict(face="back", normal=[0, 1, 0], axis="Z", pos=[-h/3, h/3], h=40, t=5, section="U", width=60))
    m.port("plate_back", "ISO100", (0, d+t+100, 0), F["y+"], 100+t, sep="nozzle_ISO100", use="pump"); m.port("plate_right", "KF25", (w+t+80, 0, 0), F["x+"], 80+t, sep="nozzle_KF25", use="gauge")
    m.port("plate_top", "KF40", (0, 0, h+t+80), F["z+"], 80+t, sep="nozzle_KF40", use="vent")
    m.opening(round=False, a=W, b=H, use="door", cover=30)
    m.th = [dict(face=f, normal=list(map(float, F[k])), t=t) for f, k in (("top", "z+"), ("bottom", "z-"), ("left", "x-"), ("right", "x+"), ("back", "y+"))]
    m.build(); b = 2*w/3-60+5; s, u = plate(D, b, t); s2, u2 = stiff(U, 2*w/3, t, D, True); s3, _ = stiff(U, 200, t, W, False)
    m.key("sus304", hand(max(s, s2), f"clamped panel {b:.0f} mm between channel legs {s:.0f} MPa; channel + 30t plate, 267 mm pitch, clamped {D} span {s2:.0f} MPa; back channels simply supported 800 span {s3:.0f} MPa", rib_MPa=max(s2, s3), defl_mm=u+u2), dict(**{"pass": True}, reason="below 205/1.5 = 137 MPa"), "Plate chamber stiffened with bent or rolled U 60x40x5 so that the wall can stay 10 mm")

def m02():  # one fused weldment, T ribs on X faces and top, L ribs on back and bottom
    m = Model("02_t_l_rib_weldment", "Single fused weldment with T and L ribs, front door"); A, t = 700, 8; a = A/2
    m.cavity(box(-a, a, -a-20, a, -a, a)); T, L = TEE(56, 6, 40, 6), ELL(56, 6, 40, 6)
    m.part("weldment", "wall", box(-a-t, a+t, -a-20, a+t, -a-t, a+t), box(-a-45, a+45, -a-20, -a, -a-45, a+45))
    pos = [-175, 0, 175]
    for p in pos:
        m.P["weldment"]["add"] += [bar(T, (a+t, -a, p), (0, 1, 0), (1, 0, 0), A+t), bar(T, (-a-t, -a, p), (0, 1, 0), (-1, 0, 0), A+t), bar(T, (p, -a, a+t), (0, 1, 0), (0, 0, 1), A+t),
                                   bar(L, (p, -a, -a-t), (0, 1, 0), (0, 0, -1), A+t), bar(L, (p, a+t, -a-t), (0, 0, 1), (0, 1, 0), A+2*t)]
    m.ribs = [dict(face=f, normal=n, axis=x, pos=pos, h=56, t=6, section=s, flange=[40, 6]) for f, n, x, s in (("right", [1,0,0], "Z", "T"), ("left", [-1,0,0], "Z", "T"), ("top", [0,0,1], "X", "T"), ("bottom", [0,0,-1], "X", "L"), ("back", [0,1,0], "X", "L"))]
    m.part("door", "cover", box(-a-45, a+45, -a-55, -a-20, -a-45, a+45)); fr = frame((0, -a-20, 0), (0, -1, 0), (1, 0, 0)); pts = rect_pts(a+28, a+28, 7, 7)
    m.cut("door", *[fr*cyl(11, -1, 36, *p) for p in pts]); m.cut("weldment", *[fr*cyl(8.5, -15, 1, *p) for p in pts])
    m.port("weldment", "ISO100", (87.5, a+t+120, 60), F["y+"], 120+t, use="pump"); m.port("weldment", "CF40", (a+t+110, 0, 87.5), F["x+"], 110+t, use="gauge"); m.port("weldment", "CF40", (-a-t-110, 0, 87.5), F["x-"], 110+t, use="feedthrough")
    m.opening(round=False, a=A, b=A, use="door", cover=35)
    m.th = [dict(face=f, normal=list(map(float, F[k])), t=t) for f, k in (("top", "z+"), ("bottom", "z-"), ("left", "x-"), ("right", "x+"), ("back", "y+"))]
    m.build(); s, u = plate(A, 175, t); s2, u2 = stiff(T, 175, t, A, True)
    m.key("sus304", hand(max(s, s2), f"clamped panel 175 mm {s:.0f} MPa; T + plate clamped span 700 {s2:.0f} MPa (simply supported {s2*1.5:.0f})", rib_MPa=s2*1.25, defl_mm=u+u2*3), dict(**{"pass": True}, reason="tee flange doubles the rib section modulus"), "T/L bars chosen to keep rib height at 56 mm")

def m03():  # horizontal cylinder, rings, saddles, dished rear head and hinged dished door
    m = Model("03_horizontal_cyl_dished_door", "Ring-stiffened horizontal cylinder with saddles and a full-opening hinged dished door"); R, L, t, th = 500, 1500, 6, 8
    Y = bd.Rot(-90, 0, 0)     # local +Z -> global +Y
    def cap(Rs, r, z0, sg, o=0):   # spherical segment: inner sphere Rs through radius r at plane z0, grown by o (concentric)
        c = Rs*cos(asin(r/Rs)); s = bd.Pos(0, 0, z0-sg*c)*bd.Sphere(Rs+o); q = 2*(r+(t if o else 0)); return s & (cyl(q, z0, z0+400) if sg > 0 else cyl(q, z0-400, z0))
    Rs = 1000
    m.cavity(Y*cyl(2*R, 0, L), Y*cap(Rs, R, L, 1), Y*cap(Rs, R, 0, -1))
    m.part("shell", "wall", Y*ring(2*R+2*t, 2*R, 0, L)); m.part("rear_head", "wall", Y*(cap(Rs, R, L, 1, th) - cyl(3000, L-50, L)))
    m.part("front_flange", "wall", Y*ring(1130, 2*R+2*t, 0, 30)); m.part("door", "cover", Y*(ring(1130, 2*R, -30, 0).fuse(cap(Rs, R, 0, -1, th))), Y*box(-620, -560, -120, -20, -30, 0), Y*box(-620, -560, 20, 120, -30, 0))
    m.cut("door", Y*cyl(1129.9, 0, 50))
    for i, y in enumerate((375, 750, 1125)): m.part(f"ring_{i+1}", "rib", Y*ring(2*R+2*t+120, 2*R+2*t, y-5, y+5))
    m.ribs = [dict(face="shell", axis="Y", pos=[375, 750, 1125], h=60, t=10, section="flat", ring=True)]
    for i, y in enumerate((190, 1310)):
        wrap = Y*ring(2*R+2*t+16, 2*R+2*t, y-60, y+60) & bd.Pos(0, y, -700)*bd.Box(2000, 400, 900)
        web = box(-450, 450, y-6, y+6, -800, -200) - Y*cyl(2*R+2*t+16, y-50, y+50); m.part(f"saddle_wrap_{i+1}", "accessory", wrap); m.part(f"saddle_web_{i+1}", "accessory", web); m.part(f"saddle_base_{i+1}", "accessory", box(-450, 450, y-80, y+80, -816, -800))
    for i, z in enumerate((-70, 70)):
        m.part(f"hinge_lug_{i+1}", "accessory", box(-640, -545, 0, 30, z-20, z+20) - Y*cyl(1130, -1, 31)); m.part(f"hinge_pin_{i+1}", "accessory", bd.Pos(-630, -15, z)*bd.Cylinder(8, 90))
    m.port("shell", "ISO160", (0, 560, 640), F["z+"], 145, sep="nozzle_ISO160", use="pump", inset=8); m.port("shell", "CF63", (640, 940, 0), F["x+"], 145, sep="nozzle_CF63", use="viewport", inset=2); m.port("shell", "KF40", (-640, 940, 0), F["x-"], 145, sep="nozzle_KF40", use="gauge", inset=2)
    for x in ("nozzle_ISO160", "nozzle_CF63", "nozzle_KF40"): m.cut(x, Y*cyl(2*R, 0, L))
    m.opening(round=True, d=1000, use="door", cover=8, cover_shape="dished"); m.th = [dict(face="shell", curved=500, t=t), dict(face="rear_head", curved=1000, t=th)]
    m.build(sub_fluid=True); hoop = Q*506/t*.87; D, l = 1012, 375; pc = 2.42*E304*(t/D)**2.5/((1-.29**2)**.75*(l/D-.45*sqrt(t/D))); dome = m.cav[2].volume/1e6
    jn = Q*Rs/2*cos(asin(R/Rs))/(4*1.285/sqrt(R*t))*6/t**2*.87   # head thrust (no knuckle) as a ring line load on the shell
    m.key("sus304", hand(jn, f"shell/head junction without knuckle: radial thrust pRs/2*cos30 as line load, M = Q/(4 beta), {jn:.0f} MPa; shell membrane {Q*506/t:.1f} MPa", buckling=pc/Q, defl_mm=.15), dict(**{"pass": True}, reason=f"Windenburg-Trilling between rings lambda = {pc/Q:.1f} >= 3"), "Autoclave-style coater; external pressure buckling governs", volume_alt_L=[round(m.vol-dome, 2), round(m.vol2-dome, 2)])

def m04():  # D-shape: flat bottom and sides, half-round top, hoop ribs, glass window in door
    m = Model("04_d_shape_arch", "D-shaped (arched top) chamber, hoop ribs that follow the profile, door with glass window"); R, H, L, t = 300, 400, 700, 10
    pl = bd.Plane(origin=(0, 0, 0), x_dir=(1, 0, 0), z_dir=(0, -1, 0))   # local (x, z), extrudes toward -Y
    def D(o, y0, y1):
        s = bd.make_face([bd.Line((-R-o, 0), (-R-o, -H-o)), bd.Line((-R-o, -H-o), (R+o, -H-o)), bd.Line((R+o, -H-o), (R+o, 0)), bd.CenterArc((0, 0), R+o, 0, 180)])
        return bd.Pos(0, y1, 0)*bd.extrude(pl*s, y1-y0)
    m.cavity(D(0, 0, L)); m.part("body", "wall", D(t, 0, L+15), D(50, 0, 25)); hp = [200, 350, 500]
    m.P["body"]["add"] += [D(t+50, y-5, y+5) for y in hp]
    m.ribs = [dict(face=f, normal=n, axis="Y", pos=hp, h=50, t=10, section="flat", ring=True) for f, n in (("left", [-1,0,0]), ("right", [1,0,0]), ("bottom", [0,0,-1]), ("arch", None))]
    m.part("door", "cover", D(50, -25, 0)); fr = frame((0, 0, -60), (0, -1, 0), (1, 0, 0)); m.cut("door", fr*cyl(200, -1, 40))
    m.part("window_glass", "window", fr*cyl(240, 25, 40)); m.part("window_ring", "accessory", fr*ring(300, 241, 25, 40), fr*ring(300, 200, 40, 48)); wp = polar(270, 8)
    m.cut("window_ring", *[fr*cyl(9, 24, 50, *p) for p in wp]); m.cut("door", *[fr*cyl(6.8, 12, 26, *p) for p in wp])
    pts = [(x, -H-30) for x in (-240, -120, 0, 120, 240)]+[(s*(R+30), z) for s in (-1, 1) for z in (-H-20, -260, -120, 0)]+[((R+30)*cos(radians(a)), (R+30)*sin(radians(a))) for a in (30, 60, 90, 120, 150)]
    fd = frame((0, 0, 0), (0, -1, 0), (1, 0, 0)); m.cut("door", *[fd*cyl(11, -1, 26, *p) for p in pts]); m.cut("body", *[fd*cyl(8.5, -18, 1, *p) for p in pts])
    m.port("body", "ISO160", (0, L+15+100, -50), F["y+"], 115, use="pump"); m.port("body", "KF40", (R+t+90, 275, -200), F["x+"], 100, use="gauge")
    m.opening(shape="D", round=False, a=H+R, b=2*R, use="door", cover=25, window=dict(d=200, glass_t=15)); m.th = [dict(face="bottom", normal=[0,0,-1], t=t), dict(face="left", normal=[-1,0,0], t=t), dict(face="right", normal=[1,0,0], t=t), dict(face="arch", curved=300, t=t), dict(face="back", normal=[0,1,0], t=15)]
    m.build(); s, u = plate(H, 200, t); sb = .42*Q*600**2/15**2; r = stiff(FLAT(50, 10), 160, t, 600)[0]
    m.key("sus304", hand(sb*.75, f"back plate 15 mm, D 600x700, clamped/simply-supported mean beta ~0.32: {sb*.75:.0f} MPa (governs); side panels 200 mm {s:.0f} MPa; hoop frame on the flat bottom, simply supported {r:.0f} MPa", rib_MPa=r*.8, defl_mm=.6), dict(**{"pass": True}, reason="all < 137 MPa"), "Thermal-vacuum D chamber; the flat back plate is the weakest item and has no ribs")

def m05():  # octagon, mitred separate plates, bolted lid, separate nozzles
    m = Model("05_octagon_transfer", "Octagonal transfer chamber from 8 mitred plates, bolted lid, separate nozzles"); af, H, t = 600, 400, 12; r = lambda k: k/cos(pi/8)
    O = lambda a, z0, z1: bd.Pos(0, 0, z0)*bd.extrude(bd.Rot(0, 0, 22.5)*bd.RegularPolygon(r(a), 8), z1-z0)
    m.cavity(O(af/2, 0, H)); shell = O(af/2+t, 0, H)-O(af/2, -1, H+1)
    for i in range(8):
        a = i*45; w = extr([(0, 0), (900*cos(radians(-22.5)), 900*sin(radians(-22.5))), (900*cos(radians(22.5)), 900*sin(radians(22.5)))], bd.Plane.XY, H); m.part(f"side_{a:03d}", "wall", one(shell & bd.Rot(0, 0, a)*w))
        n = (cos(radians(a)), sin(radians(a)), 0); k = "ISO100" if i % 2 == 0 else "CF40"
        m.port(f"side_{a:03d}", k, tuple(q*(af/2+t+90) for q in n[:2])+(H/2,), n, 90+t, sep=f"nozzle_{k}_{a:03d}", use="transfer" if i % 2 == 0 else "gauge"); m.th.append(dict(face=f"side_{a:03d}", normal=[round(q, 6) for q in n], t=t))
    m.part("bottom_plate", "wall", O(af/2+t, -20, 0)); m.port("bottom_plate", "ISO160", (0, 0, -120), F["z-"], 120, sep="nozzle_ISO160", use="pump"); m.th.append(dict(face="bottom", normal=[0,0,-1], t=20))
    m.part("top_flange", "wall", O(af/2+50, H-20, H)-O(af/2+t, H-21, H+1)); m.part("lid", "cover", O(af/2+50, H, H+25)); pts = [(cos(radians(a+45*i))*q, sin(radians(a+45*i))*q) for i in range(8) for a, q in ((0, 330), (18, 345))]
    m.cut("lid", *[cyl(11, H-1, H+26, *p) for p in pts]); m.cut("top_flange", *[cyl(8.5, H-16, H+1, *p) for p in pts]); m.opening(shape="octagon", round=False, a=r(af), b=af, use="lid", cover=25, equiv_d=2*sqrt(m.cav[0].volume/H/pi))
    m.build(); s, u = plate(H, 248.5, t); sb = .75*Q*300**2/20**2; 
    m.key("a6061", hand(max(s, sb), f"bottom plate 20 mm as clamped disc R300: 0.75 p R2/t2 = {sb:.1f} MPa; facets 248x400 clamped {s:.1f} MPa", defl_mm=.0104*12*(1-.33**2)/12*Q*300**4/(68900*20**3)*16.4/1.6), dict(**{"pass": True}, reason="HAZ allowable 240/1.5*0.5 = 80 MPa"), "8-port transfer hub, oblique facets")

def m06():  # box rotated off the global axes
    m = Model("06_tilted_ribbed_box", "Ribbed box rotated 30 deg about Z and 20 deg about X (e.g. inclined line, or CAD origin on another part)"); A, t = 500, 8; a = A/2; m.cavity(box(-a, a, -a, a, -a, a+20))
    m.part("weldment", "wall", box(-a-t, a+t, -a-t, a+t, -a-t, a+20), box(-a-45, a+45, -a-45, a+45, a, a+20)); pos = [-83, 83]; B = FLAT(40, 10)
    for p in pos:
        for q in (1, -1): m.P["weldment"]["add"] += [bar(B, (q*(a+t), -a-t, p), (0, 1, 0), (q, 0, 0), A+2*t), bar(B, (-a-t, q*(a+t), p), (1, 0, 0), (0, q, 0), A+2*t)]
        m.P["weldment"]["add"].append(bar(B, (p, -a-t, -a-t), (0, 1, 0), (0, 0, -1), A+2*t))
    m.post = bd.Rot(20, 0, 0)*bd.Rot(0, 0, 30); rot = lambda v: [round(q, 6) for q in tuple((m.post*bd.Pos(*v)).position - m.post.position)]
    m.ribs = [dict(face=f, normal=rot(F[k]), axis=ax, axis_vec=rot(v), pos=pos, h=40, t=10, section="flat") for f, k, ax, v in (("right", "x+", "Z", (0,0,1)), ("left", "x-", "Z", (0,0,1)), ("back", "y+", "Z", (0,0,1)), ("front", "y-", "Z", (0,0,1)), ("bottom", "z-", "X", (1,0,0)))]
    m.part("lid", "cover", box(-a-45, a+45, -a-45, a+45, a+20, a+45)); pts = rect_pts(a+28, a+28, 5, 5); m.cut("lid", *[cyl(11, a+19, a+46, *p) for p in pts]); m.cut("weldment", *[cyl(8.5, a+5, a+21, *p) for p in pts])
    m.port("weldment", "ISO100", (a+t+100, 0, 0), F["x+"], 100+t, use="pump"); m.port("weldment", "KF40", (0, -a-t-90, 0), F["y-"], 90+t, use="gauge"); m.opening(round=False, a=A, b=A, use="lid", cover=25)
    m.th = [dict(face=f, normal=rot(F[k]), t=t) for f, k in (("right", "x+"), ("left", "x-"), ("back", "y+"), ("front", "y-"), ("bottom", "z-"))]
    m.build(); s, u = plate(A, 167, t); s2, u2 = stiff(B, 167, t, A, True); s3 = plate(A, A, t)[0]
    m.key("sus304", hand(max(s, s2), f"panel 167 mm clamped {s:.0f} MPa; rib + plate clamped {s2:.0f} MPa. If the ribs are missed the bare 500x500x8 panel gives {s3:.0f} MPa", rib_MPa=s2*1.3, defl_mm=u+u2*2, unribbed_MPa=s3), dict(**{"pass": True}, reason="passes only with its ribs"), "Same part as an easy box; only the orientation differs")
if __name__ == "__main__":
    w = sys.argv[1:]
    for f in (m01, m02, m03, m04, m05, m06):
        if not w or f.__name__[1:] in w: f()
