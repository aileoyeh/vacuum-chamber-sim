"""Blind set 16-23 (round 4). Keys are written before the app is run. python3 gen_d.py [id ...]"""
import sys, random; from lib import *
F = {"x+": ((1,0,0)), "x-": ((-1,0,0)), "y+": ((0,1,0)), "y-": ((0,-1,0)), "z+": ((0,0,1)), "z-": ((0,0,-1))}
nrm = lambda k: list(map(float, F[k])); T = lambda f, k, t: dict(face=f, normal=nrm(k), t=t)
BOX = (("top", "z+"), ("bottom", "z-"), ("left", "x-"), ("right", "x+"), ("back", "y+")); FRONT = lambda y: frame((0, y, 0), (0, -1, 0), (1, 0, 0))
def exp(p, why): return dict(**{"pass": p}, reason=why)
def rtube(b, h, t, r, p0, ax, up, L):
    """rolled square tube with corner radii, standing on the wall"""
    x = tuple(bd.Vector(*up).cross(bd.Vector(*ax))); pl = bd.Plane(origin=p0, x_dir=x, z_dir=ax)
    return bd.extrude(pl*bd.Pos(0, h/2)*(bd.RectangleRounded(b, h, r)-bd.RectangleRounded(b-2*t, h-2*t, max(r-t, .5))), L)
def door_frame(m, w, h, y0, tf, td, bw=45, nx=6, ny=5, role="wall", name=("door_frame", "door")):
    """separate frame y0-tf..y0 and flat door in front of it, bolted"""
    m.part(name[0], role, box(-w-bw, w+bw, y0-tf, y0, -h-bw, h+bw)-box(-w, w, y0-tf-1, y0+1, -h, h)); m.part(name[1], "cover", box(-w-bw, w+bw, y0-tf-td, y0-tf, -h-bw, h+bw))
    fr = FRONT(y0-tf); pts = rect_pts(w+bw*.65, h+bw*.65, nx, ny); m.cut(name[1], *[fr*cyl(11, -1, td+1, *p) for p in pts]); m.cut(name[0], *[fr*cyl(8.5, -tf+5, 1, *p) for p in pts]); return fr, pts
def plates(m, w, d, h, t, n=("roof", "floor", "side_L", "side_R", "rear")):
    m.part(n[0], "wall", box(-w-t, w+t, -d, d+t, h, h+t)).part(n[1], "wall", box(-w-t, w+t, -d, d+t, -h-t, -h)).part(n[2], "wall", box(-w-t, -w, -d, d+t, -h, h)).part(n[3], "wall", box(w, w+t, -d, d+t, -h, h)).part(n[4], "wall", box(-w, w, d, d+t, -h, h))

def m16():
    m = Model("16_bent_sheet_corner_angles", "4 mm bent sheet body, roof and rear sheet, 30x30x3 angles welded over the outside corners"); w, d, h, t, r = 250, 200, 200, 4, 5
    def U(o, rr): return bd.Pos(0, d, 0)*bd.extrude(bd.Plane(origin=(0, 0, 0), x_dir=(1, 0, 0), z_dir=(0, -1, 0))*bd.Pos(0, h)*bd.RectangleRounded(2*(w+o), 2*(2*h+o), rr), 2*d) & box(-900, 900, -900, 900, -900, h)
    m.cavity(U(0, r), box(-w, w, -d-20, -d+1, -h, h)); m.part("body_bent", "wall", U(t, r+t)-U(0, r)); m.part("roof_sheet", "wall", box(-w-t, w+t, -d, d+t, h, h+t)); m.part("rear_sheet", "wall", box(-w-t, w+t, d, d+t, -h-t, h))
    fr, pts = door_frame(m, w, h, -d, 20, 20)
    for s in (-1, 1):   # over the roof/side edges and the rear/side edges
        a, b = sorted((s*(w+t), s*(w+t+3))); c, e = sorted((s*(w+t-27), s*(w+t+3)))
        m.part(f"angle_top_{'R' if s>0 else 'L'}", "accessory", box(c, e, -d, d+t, h+t, h+t+3), box(a, b, -d, d+t, h+t-27, h+t+3)); m.part(f"angle_rear_{'R' if s>0 else 'L'}", "accessory", box(c, e, d+t, d+t+3, -h+20, h-30), box(a, b, d+t-27, d+t+3, -h+20, h-30))
    m.port("rear_sheet", "KF40", (0, d+t+60, 0), F["y+"], 60+t, sep="nozzle_KF40", use="pump"); m.port("body_bent", "KF25", (w+t+50, 0, 60), F["x+"], 50+t, sep="nozzle_KF25", use="gauge"); m.opening(round=False, a=500, b=400, use="door", cover=20)
    m.th = [T(f, k, t) for f, k in BOX]; m.build(); s, u = plate(500, 400, t)
    m.key("sus304", hand(s, f"500x400x4 sheet, clamped, small deflection {s:.0f} MPa", defl_mm=u), exp(False, f"{s:.0f} MPa against 137 and {u:.1f} mm"), "Cheap leak-test box; must be rejected", app_expect="fail: wall")

def m17():
    m = Model("17_bolted_aluminium_plates", "Box of 30 mm aluminium plates bolted together, O-ring grooves in the joints, dowel pins"); w, d, h, t = 200, 175, 150, 30
    m.cavity(box(-w, w, -d, d, -h, h)); m.part("side_L", "wall", box(-w-t, -w, -d, d, -h, h)).part("side_R", "wall", box(w, w+t, -d, d, -h, h)); m.part("rear", "wall", box(-w-t, w+t, d, d+t, -h, h)); m.part("front_door", "cover", box(-w-t, w+t, -d-t, -d, -h, h))
    m.part("base", "wall", box(-w-t, w+t, -d-t, d+t, -h-t, -h)); m.part("top", "wall", box(-w-t, w+t, -d-t, d+t, h, h+t))
    # rear and front plates bolt into the ends of the side plates; base and top bolt into the four uprights
    for nm, y, n in (("rear", d, (0, 1, 0)), ("front_door", -d, (0, -1, 0))):
        f = frame((0, y, 0), n, (1, 0, 0)); 
        for x in (-w-15, w+15):
            for z in (-105, -35, 35, 105): m.cut(nm, f*cyl(9, -1, t+1, x, z)); m.cut("side_R" if (f*bd.Pos(x, 0, 0)).position.X > 0 else "side_L", f*cyl(6.8, -20, 1, x, z))
    for nm, z, n in (("base", -h, (0, 0, -1)), ("top", h, (0, 0, 1))):
        f = frame((0, 0, z), n, (1, 0, 0)); R0 = lambda a: bd.RectangleRounded(2*(w+7)+a, 2*(d+7)+a, 8+a/2)
        m.cut(nm, f*bd.extrude(R0(5)-R0(-5), 2.8)); pts = [(x, y) for x in (-w-20, w+20) for y in (-120, -40, 40, 120)]
        for x, y in pts:
            m.cut(nm, f*cyl(9, -1, t+1, x, y)); m.cut("side_R" if (f*bd.Pos(x, 0, 0)).position.X > 0 else "side_L", f*cyl(6.8, -20, 1, x, y))
        for x in (-120, 0, 120):
            for y, who in ((-d-20, 1), (d+20, 1)): m.cut(nm, f*cyl(9, -1, t+1, x, y)); m.cut("rear" if (f*bd.Pos(0, y, 0)).position.Y > 0 else "front_door", f*cyl(6.8, -20, 1, x, y))
        for i, (x, y) in enumerate(((-w-20, 0), (w+20, 0))): m.cut(nm, f*cyl(8, -1, 13, x, y)); m.cut("side_R" if (f*bd.Pos(x, 0, 0)).position.X > 0 else "side_L", f*cyl(8, -12, 1, x, y)); m.part(f"dowel_{nm}_{i}", "accessory", f*cyl(8, -12, 12, x, y))
    m.void.append(cyl(100, h, h+t)); m.opening(kind="ISO100 tapped, turbo flange direct", round=True, d=100, use="pump"); m.cut("top", *[cyl(6.8, h+t-18, h+t+1, *p) for p in polar(145, 8, 22.5)])
    m.port("rear", "KF25", (60, d+t+40, 0), F["y+"], 40+t, use="gauge"); m.port("side_R", "KF40", (w+t+40, 0, 0), F["x+"], 40+t, use="vent"); m.opening(round=False, a=400, b=300, use="door", cover=30)
    m.th = [T(f, k, t) for f, k in BOX]; m.build(); s = lid_ss(400, 350, t, 68900)
    m.key("a6061", hand(s, f"400x350x30 plate, simply supported on the bolt lines {s:.1f} MPa", defl_mm=.0444*1.3*Q*350**4/(68900*t**3)), exp(True, "very low stress"), "No welds at all: joints are bolts and O-rings, weld checks must not apply", roles={k: ["wall", "cover"] for k in ("side_L", "side_R", "rear", "base")},
          openings_optional=[dict(round=False, a=400, b=350), dict(round=False, a=350, b=300), dict(round=False, a=400, b=300)], app_expect="pass")

def m18():
    m = Model("18_three_window_box", "450 mm box, rectangular windows with welded frames on three sides, one pane far too thin, bolted lid"); a, t = 225, 10; m.cavity(box(-a, a, -a, a, -a, a)); W, H = 250, 200
    m.part("bottom_plate", "wall", box(-a-t, a+t, -a-t, a+t, -a-t, -a)); m.part("wall_L", "wall", box(-a-t, -a, -a-t, a+t, -a, a)).part("wall_R", "wall", box(a, a+t, -a-t, a+t, -a, a)).part("wall_F", "wall", box(-a, a, -a-t, -a, -a, a)).part("wall_B", "wall", box(-a, a, a, a+t, -a, a))
    m.part("top_flange", "wall", box(-a-45, a+45, -a-45, a+45, a-20, a)-box(-a-t, a+t, -a-t, a+t, a-21, a+1)); m.part("lid", "cover", box(-a-45, a+45, -a-45, a+45, a, a+25)); pts = rect_pts(a+30, a+30, 5, 5); m.cut("lid", *[cyl(11, a-1, a+26, *p) for p in pts]); m.cut("top_flange", *[cyl(8.5, a-15, a+1, *p) for p in pts])
    R = lambda w, h, r, z0, z1: bd.Pos(0, 0, z0)*bd.extrude(bd.RectangleRounded(w, h, r), z1-z0)
    for nm, n, x, g in (("L", (-1, 0, 0), (0, -1, 0), 20), ("R", (1, 0, 0), (0, 1, 0), 8), ("F", (0, -1, 0), (1, 0, 0), 20)):
        f = frame(tuple((a+t)*k for k in n), n, x); wl = "wall_"+nm; m.void.append(f*R(W, H, 15, -t, 18)); m.part("window_frame_"+nm, "nozzle", f*(R(W+80, H+80, 20, 0, 18)-R(W, H, 15, -1, 19)))
        m.part("glass_"+nm, "window", f*R(W+30, H+30, 15, 18, 18+g)); m.part("clamp_"+nm, "accessory", f*(R(W+80, H+80, 20, 18, 18+g+6)-R(W+32, H+32, 15, 17, 18+g)-R(W, H, 15, 17+g, 25+g))); p = rect_pts(W/2+27, H/2+27, 4, 3)
        m.cut("window_frame_"+nm, *[f*cyl(5, 6, 19, *q) for q in p]); m.cut("clamp_"+nm, *[f*cyl(6.6, 17, 26+g, *q) for q in p]); m.opening(round=False, a=W, b=H, use="window "+nm, cover=g)
    m.port("wall_B", "ISO100", (0, a+t+100, 40), F["y+"], 100+t, sep="nozzle_ISO100", use="pump"); m.port("wall_B", "KF25", (150, a+t+60, -120), F["y+"], 60+t, sep="nozzle_KF25", use="gauge"); m.opening(round=False, a=450, b=450, use="lid", cover=25)
    m.th = [T(f, k, t) for f, k in BOX[1:]]+[T("front", "y-", t)]; m.build(); s, u = plate(450, 450, t); g = .36*Q*H*H/64
    m.key("sus304", hand(s, f"450x450x10 wall as a solid clamped plate {s:.0f} MPa (the welded frame replaces most of the window hole)", defl_mm=u, glass_R_MPa=round(g, 1)), exp(True, "walls below 137 MPa"), f"Observation chamber; right pane is only 8 mm quartz: {g:.0f} MPa against 10", app_expect="fail: right window glass")

def m19():
    m = Model("19_chamber_in_machine_frame", "Small ribbed chamber inside a full 40x40 aluminium-extrusion machine with sheet covers, control box and cables"); w, d, h, t = 200, 200, 175, 10
    m.cavity(box(-w, w, -d-20, d, -h, h)); m.part("chamber", "wall", box(-w-t, w+t, -d-20, d+t, -h-t, h+t), box(-w-45, w+45, -d-20, -d, -h-45, h+45)); fr = FRONT(-d-20); pts = rect_pts(w+30, h+30, 4, 4)
    m.part("chamber_door", "cover", box(-w-45, w+45, -d-40, -d-20, -h-45, h+45)); m.cut("chamber_door", *[fr*cyl(9, -1, 21, *p) for p in pts]); m.cut("chamber", *[fr*cyl(6.8, -14, 1, *p) for p in pts]); B = FLAT(40, 8)
    for z in (-60, 60):
        for q in (1, -1): m.P["chamber"]["add"].append(bar(B, (q*(w+t), -d, z), (0, 1, 0), (q, 0, 0), 2*d+t))
    m.ribs = [dict(face=f, normal=nrm(k), axis="Z", pos=[-60, 60], h=40, t=8, section="flat") for f, k in (("right", "x+"), ("left", "x-"))]
    m.port("chamber", "ISO100", (0, d+t+90, 0), F["y+"], 90+t, use="pump"); m.port("chamber", "KF25", (0, 0, h+t+60), F["z+"], 60+t, use="gauge")
    X, Y, Z0, Z1 = 450, 400, -900, 500; prof = bd.Rectangle(40, 40)-bd.Circle(4)-[bd.Pos(*p)*bd.Rectangle(*s) for p, s in (((0, 14), (8, 12)), ((0, -14), (8, 12)), ((14, 0), (12, 8)), ((-14, 0), (12, 8)))]
    ex = lambda p0, ax, L: bd.extrude(bd.Plane(origin=p0, z_dir=ax)*prof, L); n = 0
    def ext(p0, ax, L):
        nonlocal n; n += 1; m.part(f"extrusion_{n:02d}", "accessory", ex(p0, ax, L))
    for x in (-X+20, X-20):
        for y in (-Y+20, Y-20): ext((x, y, Z0), (0, 0, 1), Z1-Z0)
        for z in (Z0+60, -h-t-20, Z1-20): ext((x, -Y+40, z), (0, 1, 0), 2*Y-80)
    for y in (-Y+20, Y-20):
        for z in (Z0+60, Z1-20): ext((-X+40, y, z), (1, 0, 0), 2*X-80)
    for y in (-120, 120): ext((-X+40, y, -h-t-20), (1, 0, 0), 2*X-80)
    c = 3; m.part("cover_L", "accessory", box(-X-c, -X, -Y, Y, Z0+40, Z1)).part("cover_R", "accessory", box(X, X+c, -Y, Y, Z0+40, Z1)).part("cover_rear", "accessory", box(-X-c, X+c, Y, Y+c, Z0+40, Z1)).part("cover_top", "accessory", box(-X-c, X+c, -Y, Y+c, Z1, Z1+c)).part("cover_front_low", "accessory", box(-X-c, X+c, -Y-c, -Y, Z0+40, -260)); m.part("cover_front_door", "accessory", box(-X-c, X+c, -Y-c-5, -Y-5, -257, Z1))
    m.part("control_box", "accessory", box(-380, -80, 0, 300, -800, -350)-box(-377, -83, 3, 297, -797, -353)); m.part("dry_pump", "accessory", box(60, 360, -150, 250, -800, -520))
    for i, (x, z) in enumerate(((100, 60), (130, 90), (160, 120))): 
        L = bd.Polyline((x, 330, -500), (x, 330, z), (x+120, 330, z)); m.part(f"cable_{i+1}", "accessory", bd.sweep(bd.Plane(origin=(x, 330, -500), z_dir=(0, 0, 1))*bd.Circle(5), path=L, transition=bd.Transition.RIGHT))
    for i, (x, y) in enumerate(((-X+20, -Y+20), (X-20, -Y+20), (-X+20, Y-20), (X-20, Y-20))): m.part(f"caster_{i+1}", "accessory", cyl(60, Z0-60, Z0, x, y))
    m.opening(round=False, a=400, b=350, use="door", cover=20); m.th = [T(f, k, t) for f, k in BOX]; m.build(); s, u = plate(400, 400, t)
    m.key("sus304", hand(s, f"unribbed floor and roof 400x400x10 clamped {s:.0f} MPa", defl_mm=u), exp(True, "below 137 MPa"), "Top-level machine export; the chamber is 5 % of the bounding box and the sheet covers form a bigger 'cavity'", app_expect="pass")

def m20():
    m = Model("20_vertical_cyl_thin_lid", "Vertical cylinder with uneven ring ribs, pipe legs and a bolted flat lid that is far too thin"); R, H, t = 300, 800, 5; ro = R+t
    m.cavity(cyl(2*R, 0, H)); m.part("shell", "wall", ring(2*ro, 2*R, 0, H)); m.part("bottom", "wall", cyl(2*ro+30, -25, 0)); m.part("top_flange", "wall", ring(720, 2*ro, H-25, H)); m.part("lid", "cover", cyl(720, H, H+8)); bp = polar(680, 16, 11.25); m.cut("lid", *[cyl(11, H-1, H+9, *p) for p in bp]); m.cut("top_flange", *[cyl(8.5, H-18, H+1, *p) for p in bp])
    pos = [170, 480, 640]
    for i, z in enumerate(pos): m.part(f"hoop_{i+1}", "rib", ring(2*ro+100, 2*ro, z-4, z+4))
    m.ribs = [dict(face="shell", axis="Z", pos=pos, h=50, t=8, section="flat", ring=True)]
    for i, (x, y) in enumerate(polar(560, 3, 30)): m.part(f"leg_{i+1}", "accessory", cyl(48, -500, -25, x, y)-cyl(42, -501, -24, x, y)); m.part(f"leg_plate_{i+1}", "accessory", cyl(100, -510, -500, x, y))
    m.port("shell", "ISO160", (0, ro+110, 325), F["y+"], 125, sep="nozzle_ISO160", use="pump", inset=12); m.port("shell", "KF40", (ro+80, 0, 560), F["x+"], 90, sep="nozzle_KF40", use="gauge", inset=5); m.port("shell", "CF63", (-ro-90, 0, 325), F["x-"], 100, sep="nozzle_CF63", use="viewport", inset=5)
    for q in ("nozzle_ISO160", "nozzle_KF40", "nozzle_CF63"): m.cut(q, cyl(2*R, 0, H))
    m.opening(round=True, d=600, use="lid", cover=8); m.th = [dict(face="shell", curved=R, t=t), T("bottom", "z-", 25)]; m.build()
    th = 1.5*Q*R**3*.71/(E304*25**3); Dp = E304*t**3/12/(1-.29**2); s = 6*th*2*1.285/sqrt((R+2.5)*t)*Dp/t**2; sb = 1.24*Q*R*R/625; sl = 1.24*Q*R*R/64; D, l = 2*ro, 310; pc = 2.42*E304*(t/D)**2.5/((1-.29**2)**.75*(l/D-.45*sqrt(t/D)))
    m.key("sus304", hand(max(s, sb), f"25 mm bottom {sb:.0f} MPa simply supported, its edge rotation bends the shell {s:.0f} MPa", buckling=pc/Q, defl_mm=.2, lid_MPa=round(sl)), exp(True, "shell and bottom are fine"), f"Lid 8 mm on 600: {sl:.0f} MPa against 137, large deflection; must be flagged", app_expect="fail: lid")

def m21():
    m = Model("21_turbo_boss_pad", "Box with a thick ISO250 turbo boss on a round reinforcement pad, flat ribs"); w, d, h, t = 350, 300, 300, 12; m.cavity(box(-w, w, -d-20, d, -h, h)); plates(m, w, d, h, t); fr, pts = door_frame(m, w, h, -d, 20, 30, nx=7, ny=6)
    f = frame((0, d+t, 0), F["y+"]); m.void.append(f*cyl(255, -t, 60)); m.cut("rear", f*cyl(256, -t-1, 1)); m.part("pad", "nozzle", f*ring(460, 255, 0, 10)); m.part("turbo_boss", "nozzle", f*ring(335, 255, 10, 60)); m.cut("turbo_boss", *[f*cyl(8.5, 40, 61, *p) for p in polar(310, 12, 15)]); m.opening(kind="ISO-F 250 tapped boss", round=True, d=255, use="pump"); B = FLAT(50, 8); px, pz = [-175, 0, 175], [-150, 0, 150]
    for i, x in enumerate(px):
        for nm, q in (("roof", 1), ("floor", -1)): m.part(f"rib_{nm}_{i}", "rib", bar(B, (x, -d, q*(h+t)), (0, 1, 0), (0, 0, q), 2*d+t))
    for i, z in enumerate(pz):
        for nm, q in (("L", -1), ("R", 1)): m.part(f"rib_{nm}_{i}", "rib", bar(B, (q*(w+t), -d, z), (0, 1, 0), (q, 0, 0), 2*d+t))
    for i, x in enumerate((-270, 270)): m.part(f"rib_rear_{i}", "rib", bar(B, (x, d+t, -h), (0, 0, 1), (0, 1, 0), 2*h))
    K = dict(h=50, t=8, section="flat"); m.ribs = [dict(face=a, normal=nrm(k), axis="X", pos=px, **K) for a, k in (("roof", "z+"), ("floor", "z-"))]+[dict(face=a, normal=nrm(k), axis="Z", pos=pz, **K) for a, k in (("L", "x-"), ("R", "x+"))]+[dict(face="rear", normal=[0, 1, 0], axis="X", pos=[-270, 270], **K)]
    m.port("roof", "KF40", (87.5, 100, h+t+90), F["z+"], 90+t, sep="nozzle_KF40", use="gauge"); m.opening(round=False, a=700, b=600, use="door", cover=30); m.th = [T(a, k, t) for a, k in BOX]; m.build(); s, u = plate(600, 540, t)
    m.key("sus304", hand(s, f"rear wall between its two ribs 540x600x12 clamped {s:.0f} MPa, boss neglected", defl_mm=u), exp(True, "below 137 MPa"), "Heavy turbo directly on the wall", app_expect="pass")

def m22():
    m = Model("22_square_tube_uneven_ribs", "Box with rolled 40x40x3 square tubes at a different pitch on every side"); w, d, h, t = 400, 300, 250, 8; m.cavity(box(-w, w, -d-25, d, -h, h)); plates(m, w, d, h, t); door_frame(m, w, h, -d, 25, 30, bw=50, nx=8, ny=5)
    S = {"roof": ("z+", "X", [-250, 0, 250]), "floor": ("z-", "X", [-150, 150]), "side_L": ("x-", "Z", [-80, 80]), "side_R": ("x+", "Z", [-130, 0, 130]), "rear": ("y+", "X", [-270, -90, 90, 270])}
    for f, (k, ax, ps) in S.items():
        n = F[k]
        for i, p in enumerate(ps):
            if f == "rear": o, a, L = (p, d+t, -h), (0, 0, 1), 2*h
            elif ax == "X": o, a, L = (p, -d, n[2]*(h+t)), (0, 1, 0), 2*d+t
            else: o, a, L = (n[0]*(w+t), -d, p), (0, 1, 0), 2*d+t
            m.part(f"sq_tube_{f}_{i+1}", "rib", rtube(40, 40, 3, 4, o, a, n, L))
        m.ribs.append(dict(face=f, normal=nrm(k), axis=ax, pos=ps, h=40, t=3, section="U", width=40))
    m.port("rear", "ISO100", (0, d+t+110, 60), F["y+"], 110+t, sep="nozzle_ISO100", use="pump"); m.port("side_L", "KF25", (-w-t-70, 100, 0), F["x-"], 70+t, sep="nozzle_KF25", use="gauge"); m.opening(round=False, a=800, b=500, use="door", cover=30)
    m.th = [T(f, k, t) for f, k in BOX]; m.build(); s, u = plate(600, 260, t); s2, u2 = stiff(CHAN(40, 3, 40), 275, t, 600, True)
    m.key("sus304", hand(max(s, s2), f"floor panel 260 mm clear, clamped {s:.0f} MPa; tube + plate, 275 pitch, clamped 600 {s2:.0f} MPa", rib_MPa=s2*1.3, defl_mm=u+2*u2), exp(True, "below 137 MPa nominal"), "Ribs placed around equipment, no symmetry", app_expect="pass or marginal")

def m23():
    m = Model("23_flat_list_no_names", "Everything in one flat list, shuffled, names SOLID-nnnn"); w, d, h, t = 300, 250, 200, 8; m.cavity(box(-w, w, -d-20, d, -h, h)); plates(m, w, d, h, t); fr, pts = door_frame(m, w, h, -d, 20, 25); B = FLAT(45, 8)
    for i, x in enumerate((-100, 100)):
        for nm, q in (("roof", 1), ("floor", -1)): m.part(f"rib_{nm}_{i}", "rib", bar(B, (x, -d, q*(h+t)), (0, 1, 0), (0, 0, q), 2*d+t))
        m.part(f"rib_rear_{i}", "rib", bar(B, (x*1.5, d+t, -h-t), (0, 0, 1), (0, 1, 0), 2*(h+t)))
    for i, y in enumerate((-80, 90)):
        for nm, q in (("L", -1), ("R", 1)): m.part(f"rib_{nm}_{i}", "rib", bar(B, (q*(w+t), y, -h-t), (0, 0, 1), (q, 0, 0), 2*(h+t)))
    K = dict(h=45, t=8, section="flat"); m.ribs = [dict(face=a, normal=nrm(k), axis="X", pos=[-100, 100], **K) for a, k in (("roof", "z+"), ("floor", "z-"))]+[dict(face="rear", normal=[0, 1, 0], axis="X", pos=[-150, 150], **K)]+[dict(face=a, normal=nrm(k), axis="Y", pos=[-80, 90], **K) for a, k in (("L", "x-"), ("R", "x+"))]
    m.cut("door", fr*cyl(120, -1, 26)); m.part("glass", "window", fr*cyl(150, 25, 40)); m.part("ring", "accessory", fr*ring(200, 151, 25, 40), fr*ring(200, 120, 40, 46)); wp = polar(175, 8); m.cut("ring", *[fr*cyl(6.6, 24, 47, *p) for p in wp]); m.cut("door", *[fr*cyl(5, 12, 26, *p) for p in wp])
    for i, p in enumerate(pts): m.part(f"bolt_{i}", "accessory", fr*cyl(16, 25, 34, *p), fr*cyl(8, -12, 25.5, *p))
    m.port("rear", "ISO160", (0, d+t+100, 0), F["y+"], 100+t, sep="noz_160", use="pump"); m.port("side_R", "KF40", (w+t+90, 0, 50), F["x+"], 90+t, sep="noz_40", use="gauge"); m.part("pump_body", "accessory", frame((0, d+t+100, 0), F["y+"])*cyl(225, 0, 16), frame((0, d+t+100, 0), F["y+"])*cyl(180, 16, 260)); m.cut("pump_body", frame((0, d+t+100, 0), F["y+"])*cyl(150, -1, 200))
    for i, (x, y) in enumerate(((-250, -200), (250, -200), (-250, 200), (250, 200))): m.part(f"foot_{i}", "accessory", box(x-25, x+25, y-25, y+25, -h-t-300, -h-t))
    m.opening(round=False, a=600, b=400, use="door", cover=25, window=dict(d=120, glass_t=15)); m.th = [T(f, k, t) for f, k in BOX]
    L = list(m.P); random.Random(7).shuffle(L); m.P = {f"SOLID-{i+1:04d}": m.P[n] for i, n in enumerate(L)}; m.build(); s, u = plate(500, 200, t); s2, u2 = stiff(B, 200, t, 500, True)
    m.key("sus304", hand(max(s, s2), f"panel 200 mm clamped {s:.0f} MPa; rib + plate clamped 500 {s2:.0f} MPa", rib_MPa=s2*1.3, defl_mm=u+2*u2), exp(True, "below 137 MPa"), "Neutral-format export from another CAD, all names lost", app_expect="pass")
if __name__ == "__main__":
    w = sys.argv[1:]
    for f in (m16, m17, m18, m19, m20, m21, m22, m23):
        if not w or f.__name__[1:] in w: f()
