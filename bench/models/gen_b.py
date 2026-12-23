"""Models 07-12. python3 gen_b.py [id ...]"""
import sys; from lib import *
F = {"x+": ((1,0,0)), "x-": ((-1,0,0)), "y+": ((0,1,0)), "y-": ((0,-1,0)), "z+": ((0,0,1)), "z-": ((0,0,-1))}
BOX5 = (("top", "z+"), ("bottom", "z-"), ("left", "x-"), ("right", "x+"), ("back", "y+"))
nrm = lambda k: list(map(float, F[k]))

def m07():  # inches
    m = Model("07_bell_jar_inch", "Stainless bell jar on a base plate, file written in inches"); I = 25.4; R, H, t = 9*I, 16*I, .25*I; tb = 1*I
    m.cavity(cyl(2*R, 0, H), bd.Pos(0, 0, H)*bd.Sphere(R) & cyl(3*R, H, H+2*R)); m.part("bell_jar", "wall", cyl(2*(R+t), 0, H), bd.Pos(0, 0, H)*bd.Sphere(R+t) & cyl(3*R, H, H+2*R), cyl(2*(R+1.25*I), 0, .75*I))
    m.part("lift_eye", "accessory", bd.Pos(0, 0, H+R+t+14)*bd.Rot(90, 0, 0)*bd.Torus(16, 4)); m.cut("lift_eye", cyl(60, H, H+R+t))
    m.part("base_plate", "wall", cyl(22*I, -tb, 0)); fr = frame((0, 0, 0), F["z-"])
    m.part("pump_flange", "nozzle", cyl(6.5*I, -tb-3*I, -tb), cyl(9*I, -tb-3*I, -tb-2.4*I)); m.void.append(cyl(6*I, -tb-3*I, 0)); m.cut("base_plate", cyl(6*I, -tb-1, 1)); m.opening(kind="6in pump", round=True, d=6*I, use="pump")
    for i, (x, y) in enumerate(polar(14*I, 4, 45)): m.void.append(cyl(1*I, -tb, 0, x, y)); m.opening(kind="1in feedthrough hole", round=True, d=I, use="feedthrough")
    m.port("bell_jar", "CF100", (R+t+3*I, 0, 9*I), F["x+"], 3*I+t, use="viewport", inset=10)
    m.th = [dict(face="shell", curved=R, t=t), dict(face="dome", curved=R, t=t), dict(face="base_plate", normal=[0, 0, -1], t=tb)]; m.build("inch")
    k = m.vol; s = 1.24*Q*R**2/tb**2*1.2; D, l = 2*R+t, H+R/3; pc = 2.42*E304*(t/D)**2.5/((1-.29**2)**.75*(l/D-.45*sqrt(t/D)))
    m.key("sus304", hand(s, f"base plate R9in t1in, jar seated on an O-ring so simply supported: 1.24 p R2/t2 x 1.2 for the centre hole = {s:.1f} MPa; shell pR/t {Q*R/t:.1f} MPa", buckling=pc/Q, defl_mm=.03), dict(**{"pass": True}, reason=f"shell lambda about {pc/Q:.0f}, base plate low stress"), "Classic evaporator bell jar", unit="inch", roles=dict(base_plate=["wall", "cover"]))

def m08():  # two connected volumes
    m = Model("08_divider_loadlock", "Load lock + process chamber sharing a divider plate with a wafer slot; two lids"); t = 12; x0, xd0, xd1, x1 = -500, -165, -150, 500; d, h = 250, 250
    m.cavity(box(x0, xd0, -d, d, -h, h+25), box(xd1, x1, -d, d, -h, h+25), box(xd0-1, xd1+1, -130, 130, -30, 30))
    m.part("weldment", "wall", box(x0-t, x1+t, -d-t, d+t, -h-t, h), box(x0-t-35, x1+t+35, -d-45, d+45, h, h+25)); P = [150, 300-20]
    for x in (100, 275):
        for q in (1, -1): m.P["weldment"]["add"].append(bar(FLAT(50, 12), (x, q*(d+t), -h-t), (0, 0, 1), (0, q, 0), 2*h+t))
    m.ribs = [dict(face=f, normal=n, axis="X", pos=[100, 275], h=50, t=12, section="flat") for f, n in (("back", [0,1,0]), ("front", [0,-1,0]))]
    for nm, a, b in (("lid_loadlock", x0-47, -158.5), ("lid_process", -156.5, x1+47)):
        m.part(nm, "cover", box(a, b, -d-45, d+45, h+25, h+50)); L = a+16 if nm == "lid_process" else a+22
        pts = [(x, y) for y in (-d-28, d+28) for x in [a+30+(b-a-60)*i/4 for i in range(5)]]; m.cut(nm, *[cyl(11, h+24, h+51, *p) for p in pts]); m.cut("weldment", *[cyl(8.5, h+5, h+26, *p) for p in pts])
    m.port("weldment", "KF40", (-332, 0, -h-t-90), F["z-"], 90+t, use="rough pump load lock"); m.port("weldment", "ISO160", (187, 0, -h-t-100), F["z-"], 100+t, use="turbo process"); m.port("weldment", "CF63", (x1+t+100, 0, 0), F["x+"], 100+t, use="viewport")
    m.opening(round=False, a=500, b=335, use="lid load lock", cover=25); m.opening(round=False, a=650, b=500, use="lid process", cover=25)
    m.th = [dict(face=f, normal=nrm(k), t=t) for f, k in BOX5[1:]]+[dict(face="front", normal=[0, -1, 0], t=t), dict(face="divider", normal=[1, 0, 0], t=15, internal=True)]
    m.build(); s = plate(500, 500, t)[0]; sb = plate(650, 500, t)[0]; sd = plate(500, 500, 15)[0]
    m.key("sus304", hand(sb, f"process floor 650x500x12 clamped {sb:.0f} MPa; end wall 500x500 {s:.0f}; divider with 1 atm on one side {sd:.0f} (+ about 50 % at the slot ends)", defl_mm=plate(650, 500, t)[1]), dict(**{"pass": True}, reason="< 137 MPa, but the divider must be checked with the load lock vented"), "Load case the app does not offer: one side at 1 atm", compartments_L=[round(m.cav[0].volume/1e6, 2), round(m.cav[1].volume/1e6, 2)], volume_no_flange_L=round(m.vol-((xd0-x0)+(x1-xd1))*500*25/1e6, 2))

def m09():  # water jacket
    m = Model("09_water_jacket_double_wall", "Vertical double-wall cylinder with a sealed water jacket"); R, H, t, g, to = 250, 700, 6, 12, 4; Ro = R+t+g
    m.cavity(cyl(2*R, 0, H)); m.part("inner_shell", "wall", ring(2*(R+t), 2*R, 0, H)); m.part("jacket_shell", "accessory", ring(2*(Ro+to), 2*Ro, 60, H-60))
    m.part("jacket_ring_lower", "accessory", ring(2*(Ro+to), 2*(R+t), 50, 60)); m.part("jacket_ring_upper", "accessory", ring(2*(Ro+to), 2*(R+t), H-60, H-50))
    m.part("bottom_plate", "wall", cyl(2*(R+t+15), -20, 0)); m.part("top_flange", "wall", ring(640, 2*(R+t), H-20, H)); m.part("lid", "cover", cyl(640, H, H+20))
    bp = polar(600, 16); m.cut("lid", *[cyl(11, H-1, H+21, *p) for p in bp]); m.cut("top_flange", *[cyl(8.5, H-21, H+1, *p) for p in bp])
    m.port("inner_shell", "ISO100", (0, 380, 350), F["y+"], 380-R, sep="nozzle_ISO100", use="feed", inset=12); m.cut("nozzle_ISO100", cyl(2*R, 0, H)); m.cut("jacket_shell", frame((0, 380, 350), F["y+"])*cyl(104, -200, 0))
    m.port("bottom_plate", "ISO160", (0, 0, -120), F["z-"], 120, sep="nozzle_ISO160", use="pump")
    for nm, z in (("water_in", 110), ("water_out", H-110)):
        f = frame((Ro+to+30, 0, z), F["x+"]); m.part(nm, "accessory", f*cyl(26, -34.5, 0) - f*cyl(15, -60, 1)); m.cut(nm, cyl(2*Ro, 0, H)); m.cut("jacket_shell", f*cyl(26, -60, 0))
    m.opening(round=True, d=500, use="lid", cover=20); m.th = [dict(face="inner shell", curved=R, t=t), dict(face="bottom", normal=[0, 0, -1], t=20)]; m.build()
    p = Q+.3; D, l = 2*R+t, H; pc = 2.42*E304*(t/D)**2.5/((1-.29**2)**.75*(l/D-.45*sqrt(t/D))); th = 1.5*Q*R**3*.71/(E304*8000); Dp = E304*t**3/12/(1-.29**2); s = 6*th*2*1.285/sqrt((R+3)*t)*Dp/t**2
    m.key("sus304", hand(s, f"rotation of the 20 mm bottom plate forced into the 6 mm shell: M = 2 beta D theta, {s:.0f} MPa; plate itself 1.24 p R2/t2 = {1.24*Q*R*R/400:.0f} MPa; shell with vacuum only {Q*R/t:.1f} MPa, with 3 bar(g) water in the jacket {p*R/t:.0f} MPa", buckling=pc/Q, buckling_with_3bar=pc/p, defl_mm=.12), dict(**{"pass": True}, reason=f"lambda {pc/Q:.0f} on vacuum, {pc/p:.1f} once the jacket is at 3 bar(g)"), "The jacket sees 4 bar differential on the inner wall; the app can only apply 1 atm", water_volume_L=round(pi*(Ro**2-(R+t)**2)*(H-120)/1e6, 2), roles=dict(jacket_shell=["accessory", "wall"], jacket_ring_lower=["accessory", "wall"], jacket_ring_upper=["accessory", "wall"]))

def m10():  # 3 m, metres
    m = Model("10_large_3m_ibeam_metre", "3 x 2 x 2 m chamber, 200x100 I-beam stiffeners, flat door with I-beams, file written in metres"); W, D, H, t = 3000, 2000, 2000, 15; w, d, h = 1500, 1000, 1000   # opening on -X end
    m.cavity(box(-w-40, w, -d, d, -h, h)); IB = IBM(200, 5.6, 100, 8.5); pos = [-1125+375*i for i in range(7)]
    for f, k in (("top", "z+"), ("bottom", "z-")): m.part(f"plate_{f}", "wall", box(-w, w+t, -d-t, d+t, *((h, h+t) if k == "z+" else (-h-t, -h))))
    for f, k in (("back", 1), ("front", -1)): m.part(f"plate_{f}", "wall", box(-w, w+t, *sorted((k*d, k*(d+t))), -h, h))
    m.part("plate_end", "wall", box(w, w+t, -d, d, -h, h)); m.part("door_frame", "wall", box(-w-40, -w, -d-90, d+90, -h-90, h+90)-box(-w-41, -w+1, -d, d, -h, h)); n = 0
    for i, x in enumerate(pos):
        for f, up, p0, ax, L in (("top", (0,0,1), (x, -d-t, h+t), (0,1,0), 2*(d+t)), ("bottom", (0,0,-1), (x, -d-t, -h-t), (0,1,0), 2*(d+t)), ("back", (0,1,0), (x, d+t, -h-t), (0,0,1), 2*(h+t)), ("front", (0,-1,0), (x, -d-t, -h-t), (0,0,1), 2*(h+t))): m.part(f"ibeam_{f}_{i+1}", "rib", bar(IB, p0, ax, up, L))
    yp = [-750, -375, 0, 375, 750]; K = dict(h=200, t=5.6, section="I", flange=[100, 8.5])
    for i, y in enumerate(yp): m.part(f"ibeam_end_{i+1}", "rib", bar(IB, (w+t, y, -h), (0, 0, 1), (1, 0, 0), 2*h)); m.part(f"ibeam_door_{i+1}", "rib", bar(IB, (-w-70, y, -h), (0, 0, 1), (-1, 0, 0), 2*h))
    m.ribs = [dict(face=f, normal=nrm(k), axis="X", pos=pos, **K) for f, k in (("top", "z+"), ("bottom", "z-"), ("back", "y+"), ("front", "y-"))]+[dict(face="end", normal=[1,0,0], axis="Y", pos=yp, **K), dict(face="door", normal=[-1,0,0], axis="Y", pos=yp, on_cover=True, **K)]
    m.part("door", "cover", box(-w-70, -w-40, -d-90, d+90, -h-90, h+90))
    for y in (-562.5, 562.5): m.port("plate_end", "ISO250", (w+t+320, y, 0), F["x+"], 320+t, sep=f"nozzle_ISO250_{'L' if y<0 else 'R'}", use="pump")
    m.port("plate_top", "ISO160", (187.5, 0, h+t+300), F["z+"], 300+t, sep="nozzle_ISO160", use="gauge / vent")
    m.opening(round=False, a=2000, b=2000, use="door", cover=30); m.th = [dict(face=f, normal=nrm(k), t=t) for f, k in (("top", "z+"), ("bottom", "z-"), ("back", "y+"), ("front", "y-"), ("end", "x+"))]
    m.build("m"); s, u = plate(D, 375, t); s2, u2 = stiff(IB, 375, t, D, True); s0 = plate(3000, 2000, t)[0]
    m.key("ss400", hand(max(s, s2), f"panel 375 mm between webs, clamped {s:.0f} MPa (275 mm between flange toes: {plate(D, 275, t)[0]:.0f}); I-beam + 30t plate, clamped 2 m span {s2:.0f} MPa, simply supported {s2*1.5:.0f}. Without the beams the bare plate gives {s0:.0f} MPa", rib_MPa=s2*1.3, defl_mm=u+u2*2.5, unribbed_MPa=s0), dict(**{"pass": True}, reason="< 235/1.5 = 157 MPa"), "Space-simulation size; without the beams it fails by a factor of about 10", unit="m")

def m11():  # bent sheet with radii and gaps
    m = Model("11_bent_sheet_gaps", "3 mm bent sheet body: U-wrap with inner bend radius 4, lap joints, 0.5 mm and 1 mm fit-up gaps"); W, D, H, t, r, g = 400, 300, 300, 3, 4, .5; w, h = W/2, H/2
    def U(y0, y1, o, r1, top=h):   # profile in XZ: open at the top, rounded lower corners
        s = bd.RectangleRounded(2*(w+o), 2*(H+o), r1); f = bd.Pos(0, y1, 0)*bd.extrude(bd.Plane(origin=(0, 0, 0), x_dir=(1, 0, 0), z_dir=(0, -1, 0))*bd.Pos(0, H-h)*s, y1-y0); return f & box(-1000, 1000, -1000, 1000, -1000, top)
    m.cavity(U(0, D, 0, r)); m.part("u_wrap", "wall", U(0, D, t, r+t)-U(-1, D+1, 0, r))     # floor + two sides
    fl = 25; top = box(-w-t-g-t, w+t+g+t, 0, D, h, h+t); m.part("top_cap", "wall", top, box(-w-t-g-t, -w-t-g, 0, D, h-fl, h+t), box(w+t+g, w+t+g+t, 0, D, h-fl, h+t))     # lid sheet lapping outside the wrap, 0.5 mm clearance
    m.part("back_pan", "wall", box(-w-t, w+t, D+1, D+1+t, -h-t, h+t), box(-w+g, w-g, D-20, D+1, h-t-g, h-g), box(-w+g, w-g, D-20, D+1, -h+g, -h+t+g))     # butted with a 1 mm root gap, two locating returns inside
    m.part("front_flange", "wall", box(-w-45, w+45, -20, -1, -h-45, h+45)-box(-w, w, -21, 0, -h, h)); m.part("door", "cover", box(-w-45, w+45, -35, -20, -h-45, h+45)); fr = frame((0, -20, 0), (0, -1, 0), (1, 0, 0)); pts = rect_pts(w+28, h+28, 5, 4)
    m.cut("door", *[fr*cyl(9, -1, 16, *p) for p in pts]); m.cut("front_flange", *[fr*cyl(6.8, -15, 1, *p) for p in pts])
    m.port("back_pan", "KF40", (0, D+1+t+50, 0), F["y+"], 50+t, sep="nozzle_KF40", use="pump"); f = frame((0, D+1+t+50, 0), F["y+"]); m.cut("back_pan", f*cyl(44+2*g, -70, 0)); m.port("u_wrap", "KF25", (-w-t-50, 150, 0), F["x-"], 50+t, sep="nozzle_KF25", use="gauge"); m.void[-2] = f*cyl(38, -60, 0)
    m.opening(round=False, a=W, b=H, use="door", cover=15); m.th = [dict(face=f, normal=nrm(k), t=t) for f, k in BOX5]
    m.build(); s, u = plate(W, H, t); true = W*(D+1+20)*H/1e6-(1-pi/4)*2*r*r*D/1e6; m.vol = true; m.vol2 += true-m.cav[0].volume/1e6
    m.key("sus304", hand(s, f"bare 400x300x3 panel, clamped, small deflection {s:.0f} MPa; membrane action lowers the real value", defl_mm=u), dict(**{"pass": False}, reason=f"{s:.0f} MPa against 137 MPa and {u:.1f} mm deflection"), "Low-cost sheet-metal enclosure somebody wants to pump down; a correct tool must say no", gaps_mm=[.5, 1], notes2="volume counts to the inner face of the sheets including the 1 mm gaps")

def m12():  # nested assembly
    m = Model("12_nested_full_assembly", "Complete tool: nested sub-assemblies, mirrored and repeated instances, pump, valve, O-rings, screws, shelves, heater, stage"); A, B, H, t = 500, 500, 450, 10; a, h = 250, 225
    m.cavity(box(-a, a, -a-22, a, -h, h)); W = m.part("weldment", "wall", box(-a-t, a+t, -a-22, a+t, -h-t, h+t), box(-a-45, a+45, -a-22, -a, -h-45, h+45)); R = FLAT(40, 10)
    m.part("rib_side", "rib", bar(R, (a+t, -a, 75), (0, 1, 0), (1, 0, 0), A+t)); m.part("rib_top", "rib", bar(R, (-83, -a, h+t), (0, 1, 0), (0, 0, 1), A+t))
    m.ribs = [dict(face=f, normal=nrm(k), axis="Z", pos=[-75, 75], h=40, t=10, section="flat") for f, k in (("right", "x+"), ("left", "x-"))]+[dict(face="top", normal=[0,0,1], axis="X", pos=[-83, 83], h=40, t=10, section="flat")]
    m.part("door", "cover", box(-a-45, a+45, -a-47, -a-22, -h-45, h+45)); fr = frame((0, -a-22, 0), (0, -1, 0), (1, 0, 0)); pts = rect_pts(a+30, h+30, 5, 4); m.cut("door", *[fr*cyl(9, -1, 26, *p) for p in pts], fr*cyl(150, -1, 26)); m.cut("weldment", *[fr*cyl(6.8, -18, 1, *p) for p in pts])
    m.part("window_glass", "window", fr*cyl(180, 25, 37)); m.part("window_ring", "accessory", fr*ring(230, 181, 25, 37), fr*ring(230, 150, 37, 43))
    m.part("o_ring_window", "accessory", fr*bd.Pos(0, 0, 23)*bd.Torus(82, 2.5)); m.cut("door", fr*ring(170, 158, 20.5, 26))
    gl = lambda o: fr*bd.extrude(bd.RectangleRounded(2*(a+12)+o, 2*(h+12)+o, 14+o/2)-bd.RectangleRounded(2*(a+12)-o, 2*(h+12)-o, 14-o/2), -4.2); m.cut("weldment", gl(7)); m.part("o_ring_door", "accessory", fr*bd.extrude(bd.RectangleRounded(2*(a+12)+5, 2*(h+12)+5, 16.5)-bd.RectangleRounded(2*(a+12)-5, 2*(h+12)-5, 11.5), -4.2))
    m.port("weldment", "ISO160", (0, 0, -h-t-60), F["z-"], 60+t, use="pump"); m.port("weldment", "KF25", (a+t+80, 0, 0), F["x+"], 80+t, use="gauge"); m.port("weldment", "CF40", (0, a+t+80, 60), F["y+"], 80+t, use="feedthrough")
    zf = -h-t-60; m.part("gate_valve", "accessory", box(-125, 225, -115, 115, zf-70, zf)-cyl(150, zf-71, zf+1)); m.part("turbo_pump", "accessory", cyl(225, zf-86, zf-70), cyl(190, zf-300, zf-86), cyl(60, zf-340, zf-300)); m.cut("turbo_pump", cyl(150, zf-250, zf-69)); m.part("turbo_rotor", "accessory", cyl(40, zf-250, zf-110), *[cyl(140, zf-130-20*i, zf-122-20*i) for i in range(5)])
    m.part("gauge", "accessory", frame((a+t+80, 0, 0), F["x+"])*cyl(40, 0, 3), frame((a+t+80, 0, 0), F["x+"])*cyl(32, 0, 90))
    m.part("screw_M8", "accessory", fr*cyl(13, 25, 33, *pts[0]), fr*cyl(6.6, -14, 25.5, *pts[0]))
    m.part("shelf", "accessory", box(-a+5, a-5, -200, 230, 90, 94)); m.part("shelf_rail", "accessory", box(-a, -a+20, -200, 230, 82, 90)); m.part("heater_plate", "accessory", cyl(200, -20, -8)); m.part("heater_leg", "accessory", cyl(10, -h, -20, 80, 0)); m.part("stage", "accessory", cyl(220, -90, -65), cyl(50, -160, -90)); m.cut("stage", cyl(12, -100, -60, 80, 0), cyl(12, -100, -60, -80, 0))
    m.part("hinge_body", "accessory", box(a+45, a+75, -a-22, -a+8, 110, 150)); m.part("hinge_leaf", "accessory", box(a+45, a+75, -a-47, -a-22, 110, 150))
    m.part("foot", "accessory", box(200, 250, 190, 240, -h-t-420, -h-t)); 
    m.opening(round=False, a=500, b=450, use="door", cover=25, window=dict(d=150, glass_t=12)); m.th = [dict(face=f, normal=nrm(k), t=t) for f, k in BOX5]
    def tree(S):
        cp = lambda n, loc=None: (lambda q: (setattr(q, "label", n), q)[1])((loc or bd.Location())*S[n].__copy__())
        mi = lambda n, pl: (lambda q: (setattr(q, "label", n+"_MIR"), q)[1])(bd.mirror(S[n], about=pl)); C = lambda l, ch: bd.Compound(children=ch, label=l)
        side = lambda f: C("SIDE_RIB_ASM", [f("rib_side"), ])
        ribs = C("RIBS", [C("SIDE_RIB_ASM_R", [cp("rib_side"), cp("rib_side", bd.Pos(0, 0, -150))]), C("SIDE_RIB_ASM_L_MIRROR", [mi("rib_side", bd.Plane.YZ), (lambda q: (setattr(q, "label", "rib_side_MIR"), q)[1])(bd.Pos(0, 0, -150)*bd.mirror(S["rib_side"], about=bd.Plane.YZ))]), cp("rib_top"), cp("rib_top", bd.Pos(166, 0, 0))])
        o = pts[0]; scr = C("DOOR_SCREWS", [cp("screw_M8", bd.Pos(p[0]-o[0], 0, p[1]-o[1])) for p in pts])
        door = C("DOOR_ASM", [cp("door"), C("WINDOW_ASM", [cp("window_glass"), cp("window_ring"), cp("o_ring_window")]), cp("hinge_leaf"), cp("hinge_leaf", bd.Pos(0, 0, -260)), scr])
        body = C("CHAMBER_ASM", [cp("weldment"), ribs, cp("o_ring_door"), cp("hinge_body"), cp("hinge_body", bd.Pos(0, 0, -260)), C("FEET", [cp("foot"), mi("foot", bd.Plane.YZ), mi("foot", bd.Plane.XZ), (lambda q: (setattr(q, "label", "foot"), q)[1])(bd.Rot(0, 0, 180)*S["foot"].__copy__())])])
        inn = C("INTERNALS", [cp("shelf"), cp("shelf_rail"), mi("shelf_rail", bd.Plane.YZ), C("HEATER_ASM", [cp("heater_plate"), cp("heater_leg"), cp("heater_leg", bd.Pos(-160, 0, 0))]), cp("stage")]); pump = C("PUMP_STACK", [cp("gate_valve"), C("TURBO", [cp("turbo_pump"), cp("turbo_rotor")]), cp("gauge")])
        return bd.Compound(children=[body, door, inn, pump], label=m.id)
    m.build(tree=tree); s, u = plate(A, 166, t); s2 = stiff(R, 158, t, A, True)[0]; sb = plate(A, A, t)[0]
    m.key("sus304", hand(sb*.95, f"floor 500x500x10 and back 500x450x10 without ribs, clamped {sb:.0f} MPa (govern); ribbed panels {s:.0f} MPa, rib + plate clamped {s2:.0f}", rib_MPa=s2*1.2, defl_mm=plate(A, A, t)[1]), dict(**{"pass": True}, reason="78 MPa < 137 MPa"), "What a real top-level export looks like", roles={"rib_side_MIR": "rib", "foot_MIR": "accessory", "shelf_rail_MIR": "accessory"}, volume_note="gross volume; internal fixtures occupy about 1-2 %")
if __name__ == "__main__":
    w = sys.argv[1:]
    for f in (m07, m08, m09, m10, m11, m12):
        if not w or f.__name__[1:] in w: f()
