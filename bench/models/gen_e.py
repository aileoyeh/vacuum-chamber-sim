"""Blind set 24-26 (round 5). Keys written and committed before the app is run. python3 gen_e.py [id ...]"""
import sys; from lib import *; from gen_d import F, nrm, T, BOX, exp, plates, door_frame, FRONT

def m24():
    m = Model("24_plate_chamber_open_frame", "Plate-welded chamber in an open square-tube frame, bolted lid with round window, gate valve and turbo below"); w, d, h, t = 250, 250, 200, 10
    m.cavity(box(-w, w, -d, d, -h, h)); m.part("floor", "wall", box(-w-t, w+t, -d-t, d+t, -h-t, -h)); m.part("side_L", "wall", box(-w-t, -w, -d-t, d+t, -h, h)).part("side_R", "wall", box(w, w+t, -d-t, d+t, -h, h)).part("side_F", "wall", box(-w, w, -d-t, -d, -h, h)).part("side_B", "wall", box(-w, w, d, d+t, -h, h))
    m.part("lid_flange", "wall", box(-w-50, w+50, -d-50, d+50, h-20, h)-box(-w-t, w+t, -d-t, d+t, h-21, h+1)); m.part("lid", "cover", box(-w-50, w+50, -d-50, d+50, h, h+20)); pts = rect_pts(w+30, d+30, 5, 5); m.cut("lid", *[cyl(11, h-1, h+21, *p) for p in pts], cyl(130, h-1, h+21)); m.cut("lid_flange", *[cyl(8.5, h-15, h+1, *p) for p in pts])
    m.part("glass_lid", "window", cyl(160, h+20, h+32)); m.part("glass_clamp", "accessory", bd.Pos(0, 0, h+20)*(ring(210, 161, 0, 12)+ring(210, 130, 12, 18))); wp = polar(186, 8); m.cut("glass_clamp", *[cyl(6.6, h+19, h+40, *p) for p in wp]); m.cut("lid", *[cyl(5, h+8, h+21, *p) for p in wp])
    m.port("floor", "ISO160", (0, 0, -h-t-70), F["z-"], 70+t, sep="nozzle_ISO160", use="pump"); m.port("side_B", "KF40", (100, d+t+70, 40), F["y+"], 70+t, sep="nozzle_KF40", use="vent"); m.port("side_L", "KF25", (-w-t-70, 0, 60), F["x-"], 70+t, sep="nozzle_KF25", use="gauge")
    z = -h-t-70; m.part("gate_valve", "accessory", box(-115, 200, -113, 113, z-60, z)-cyl(150, z-61, z+1)); m.part("turbo", "accessory", cyl(225, z-76, z-60), cyl(190, z-280, z-76)); m.cut("turbo", cyl(150, z-230, z-59))
    m.part("gauge", "accessory", frame((-w-t-70, 0, 60), F["x-"])*cyl(40, 0, 3), frame((-w-t-70, 0, 60), F["x-"])*cyl(30, 0, 80))
    X, Y, Z0, Z1 = 500, 400, -900, 700
    def sq(n, p0, ax, L): m.part(n, "accessory", bd.extrude(bd.Plane(origin=p0, z_dir=ax)*(bd.Rectangle(50, 50)-bd.Rectangle(44, 44)), L))
    for i, (x, y) in enumerate(((-X, -Y), (X, -Y), (-X, Y), (X, Y))): sq(f"post_{i}", (x, y, Z0), (0, 0, 1), Z1-Z0)
    for z1 in (Z0+100, Z1-25):
        for s in (-1, 1): sq(f"rail_x_{z1}_{s}", (-X+25, s*Y, z1), (1, 0, 0), 2*X-50); sq(f"rail_y_{z1}_{s}", (s*X, -Y+25, z1), (0, 1, 0), 2*Y-50)
    for s in (-1, 1): sq(f"rail_mid_{s}", (s*X, -Y+25, -h-t-25), (0, 1, 0), 2*Y-50); sq(f"cross_{s}", (-X+25, s*200, -h-t-25), (1, 0, 0), 2*X-50)
    m.part("power_unit", "accessory", box(150, 420, -300, 300, -780, -480)-box(155, 415, -295, 295, -775, -485))
    m.opening(round=False, a=500, b=500, use="lid", cover=20, window=dict(d=130, glass_t=12)); m.th = [T("floor", "z-", t), T("left", "x-", t), T("right", "x+", t), T("front", "y-", t), T("back", "y+", t)]; m.build(); s, u = plate(500, 500, t)
    m.key("sus304", hand(s, f"floor 500x500x10 clamped, nozzle hole neglected {s:.0f} MPa", defl_mm=u), exp(True, "78 MPa nominal"), "Machine export without sheet covers", app_expect="pass on strength; solid lid 20 mm about 18 MPa")

def m25():
    m = Model("25_acrylic_door_bolted_box", "Bolted 20 mm aluminium box, full-size acrylic door, Chinese part names"); w, d, h, t = 225, 200, 175, 20; m.cavity(box(-w, w, -d, d, -h, h))
    m.part("左側板", "wall", box(-w-t, -w, -d, d, -h, h)).part("右側板", "wall", box(w, w+t, -d, d, -h, h)).part("後板", "wall", box(-w-t, w+t, d, d+t, -h, h)); m.part("底板", "wall", box(-w-t, w+t, -d, d+t, -h-t, -h)).part("上板", "wall", box(-w-t, w+t, -d, d+t, h, h+t)); m.part("壓克力門", "window", box(-w-t, w+t, -d-15, -d, -h-t, h+t))
    for nm, z, n in (("底板", -h, (0, 0, -1)), ("上板", h, (0, 0, 1))):
        f = frame((0, 0, z), n, (1, 0, 0))
        for x in (-w-10, w+10):
            for y in (-150, -50, 50, 150): m.cut(nm, f*cyl(6.6, -1, t+1, x, y)); m.cut("右側板" if (f*bd.Pos(x, 0, 0)).position.X > 0 else "左側板", f*cyl(5, -18, 1, x, y))
    f = frame((0, d, 0), F["y+"], (1, 0, 0))
    for x in (-w-10, w+10):
        for z in (-120, -40, 40, 120): m.cut("後板", f*cyl(6.6, -1, t+1, x, z)); m.cut("右側板" if (f*bd.Pos(x, 0, 0)).position.X > 0 else "左側板", f*cyl(5, -18, 1, x, z))
    for i, z in enumerate((-110, 110)): m.part(f"鉸鏈{i+1}", "accessory", box(w+t, w+t+25, -d-15, -d+30, z-20, z+20))
    m.part("把手", "accessory", box(-w+10, -w+30, -d-50, -d-35, -60, 60), box(-w+10, -w+30, -d-36, -d-15, -60, -45), box(-w+10, -w+30, -d-36, -d-15, 45, 60)); m.part("層板", "accessory", box(-w+3, w-3, -d+20, d-10, -4, 0))
    m.port("後板", "KF40", (0, d+t+40, 60), F["y+"], 40+t, sep="接頭KF40", use="pump"); m.port("右側板", "KF25", (w+t+40, 50, 60), F["x+"], 40+t, sep="接頭KF25", use="gauge"); m.opening(round=False, a=450, b=350, use="door", cover=15); m.th = [T(f, k, t) for f, k in BOX]; m.build(); s = lid_ss(450, 400, t, 68900); sd = .38*Q*350**2/225
    m.key("a6061", hand(s, f"450x400x20 plate simply supported {s:.0f} MPa", door_MPa=round(sd, 1)), exp(True, "aluminium plates are fine"), f"Desiccator-type box. Acrylic door 15 mm: {sd:.0f} MPa against 7 for PMMA, must not pass as metal", app_expect="fail: acrylic door", openings_optional=[dict(round=False, a=450, b=400), dict(round=False, a=400, b=350)])

def m26():
    m = Model("26_duct_ports_channel_ribs", "Long load lock with rectangular duct ports at both ends, U-channel ribs on top only, sight glass on a CF63 nozzle"); w, d, h, t = 500, 200, 150, 10; m.cavity(box(-w, w, -d, d, -h, h)); a, b, L = 150, 40, 90
    m.part("top", "wall", box(-w-t, w+t, -d-t, d+t, h, h+t)).part("bottom", "wall", box(-w-t, w+t, -d-t, d+t, -h-t, -h)); m.part("front", "wall", box(-w-t, w+t, -d-t, -d, -h, h)).part("rear", "wall", box(-w-t, w+t, d, d+t, -h, h)); m.part("end_L", "wall", box(-w-t, -w, -d, d, -h, h)).part("end_R", "wall", box(w, w+t, -d, d, -h, h))
    for nm, s in (("L", -1), ("R", 1)):
        x = lambda p, q: sorted((s*(w+p), s*(w+q))); m.void.append(box(*x(0, t+L), -a, a, -b, b)); m.part("duct_"+nm, "nozzle", box(*x(t, t+L), -a-8, a+8, -b-8, b+8), box(*x(t+L-15, t+L), -a-40, a+40, -b-40, b+40)); f = frame((s*(w+t+L), 0, 0), (s, 0, 0), (0, 1, 0)); m.cut("duct_"+nm, *[f*cyl(9, -16, 1, *p) for p in rect_pts(a+26, b+26, 6, 2)]); m.opening(round=False, a=2*a, b=2*b, use="slit valve "+nm)
    U = CHAN(35, 5, 70); pos = [-330, -110, 110, 330]
    for i, x in enumerate(pos): m.part(f"channel_{i}", "rib", bar(U, (x, -d-t, h+t), (0, 1, 0), (0, 0, 1), 2*d+2*t))
    m.ribs = [dict(face="top", normal=[0, 0, 1], axis="X", pos=pos, h=35, t=5, section="U", width=70)]
    m.port("bottom", "ISO100", (0, 0, -h-t-90), F["z-"], 90+t, sep="nozzle_ISO100", use="pump"); m.port("front", "CF63", (-220, -d-t-70, 20), F["y-"], 70+t, sep="nozzle_CF63", use="sight glass"); m.op[-1]["cover"] = 12.7
    g = frame((-220, -d-t-70, 20), F["y-"]); m.part("sight_glass", "window", g*cyl(80, 0, 12.7)); m.part("sight_ring", "accessory", g*ring(114, 81, 0, 17.5)); m.cut("sight_ring", *[g*cyl(8.4, -1, 19, *p) for p in polar(92.1, 8, 22.5)]); m.port("rear", "KF40", (220, d+t+70, 20), F["y+"], 70+t, sep="nozzle_KF40", use="gauge")
    m.th = [T("top", "z+", t), T("bottom", "z-", t), T("front", "y-", t), T("rear", "y+", t), T("end_L", "x-", t), T("end_R", "x+", t)]; m.build(); s, u = plate(1000, 400, t)
    m.key("sus304", hand(s, f"unribbed bottom 1000x400x10 clamped strip {s:.0f} MPa", defl_mm=u), exp(True, "81 MPa nominal"), "Load lock between two slit valves; the bottom was forgotten when ribs were added", app_expect="pass on strength, deflection about 0.35 mm")
if __name__ == "__main__":
    q = sys.argv[1:]
    for f in (m24, m25, m26):
        if not q or f.__name__[1:] in q: f()
