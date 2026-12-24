import build123d as bd
from math import cos, sin, radians, sqrt
from vac import *

# ---------- A. machined from solid ----------
def c01():
    c = Chamber("01_billet_box_300", AL); b = c.part("body"); l = c.part("lid", LID)
    b["add"].append(bd.chamfer(box(-150,150,-150,150,0,300).edges().filter_by(bd.Axis.Z), 5))
    c.void.append(rbox(220, 220, 20, 40, 300))
    b["cut"] += [groove_r(118, 118, 26, 300)] + holes(rect_pts(135,135,4,4), 6.8, 278, 300) + holes([(x,y) for x in(-120,120) for y in(-120,120)], 8.5, 0, 22)
    l["add"].append(bd.chamfer(box(-150,150,-150,150,300,325).edges().filter_by(bd.Axis.Z), 5))
    l["cut"] += holes(rect_pts(135,135,4,4), 9, 300, 325)
    c.port("body","ISO100",(0,-150,165),(0,-1,0),60,"tap",20)
    c.port("body","ISO100",(0,150,165),(0,1,0),60,"tap",20)
    c.port("body","KF40",(-150,0,165),(-1,0,0),60,"tap",14)
    for y in (-55, 55): c.port("body","KF25",(150,y,165),(1,0,0),60,"tap",14)
    c.port("lid","KF25",(0,0,325),(0,0,1),40,"tap",12)
    return c

def c02():
    c = Chamber("02_billet_process_300mm", AL); b = c.part("body"); l = c.part("lid", LID)
    b["add"].append(bd.chamfer(box(-270,270,-270,270,0,200).edges().filter_by(bd.Axis.Z), 15))
    c.void.append(cyl(420, 40, 200))
    b["cut"] += [groove_c(219, 200)] + holes(polar(490,16,11.25), 8.5, 175, 200) + holes([(x,y) for x in(-235,235) for y in(-235,235)], 10.2, 0, 25)
    l["add"].append(bd.chamfer(box(-270,270,-270,270,200,240).edges().filter_by(bd.Axis.Z), 15))
    l["cut"] += holes(polar(490,16,11.25), 11, 200, 240)
    c.slit("body",(0,-270,110),(0,-1,0),336,50,150,188,40,6,20)
    c.port("body","ISO200",(0,0,0),(0,0,-1),60,"tap",25)
    c.port("body","KF40",(0,270,120),(0,1,0),80,"tap",15)
    for s in (-1,1):
        c.port("body","KF40",(s*270,60,120),(s,0,0),90,"tap",15)
        c.port("body","KF25",(s*270,-60,120),(s,0,0),90,"tap",15)
        c.port("lid","KF25",(s*130,0,240),(0,0,1),60,"tap",15)
    c.port("lid","KF40",(0,0,240),(0,0,1),60,"tap",15)
    return c

def c03():
    c = Chamber("03_billet_CF100_cube", SS); b = c.part("body")
    b["add"].append(bd.chamfer(bd.Box(180,180,180).edges(), 4))
    for n in [(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1),(0,0,-1)]:
        c.port("body","CF100",tuple(90*k for k in n),n,100,"tap",15)
    return c

# ---------- B. capped cylinders ----------
def c04():
    c = Chamber("04_cylinder_flat_lid_D400", SS); b = c.part("body"); l = c.part("lid", LID)
    b["add"] += [cyl(412,0,525), cyl(480,0,25), cyl(480,500,525)]
    c.void.append(cyl(400,25,525))
    pts = polar(456,16,11.25)
    b["cut"] += [groove_c(209,525)] + holes(pts,11,500,525) + holes(polar(456,8,22.5),11,0,25)
    l["add"].append(cyl(480,525,550)); l["cut"] += holes(pts,11,525,550)
    c.port("body","ISO160",(0,280,260),(0,1,0),120)
    c.port("body","ISO100",(0,-280,260),(0,-1,0),120)
    for s in (-1,1):
        c.port("body","KF40",(s*260,0,360),(s,0,0),100)
        c.port("body","KF25",(s*260,0,160),(s,0,0),100)
    c.port("body","KF40",(0,0,-40),(0,0,-1),80)
    c.port("lid","KF40",(0,0,590),(0,0,1),80)
    for x,y in polar(260,4,45): c.port("lid","KF25",(x,y,590),(0,0,1),80)
    return c

def dome(a, h, z, up=1):
    """Half-ellipsoid solid, base plane at z."""
    with bd.BuildSketch(bd.Plane.XZ) as s:
        with bd.BuildLine():
            bd.Line((0,0),(a,0)); bd.EllipticalCenterArc((0,0),a,h,start_angle=0,arc_size=90); bd.Line((0,h),(0,0))
        bd.make_face()
    d = bd.revolve(s.sketch, bd.Axis.Z)
    return bd.Pos(0,0,z) * (d if up > 0 else bd.Rot(180,0,0) * d)

def c05():
    c = Chamber("05_cylinder_dished_heads_D600", SS); b = c.part("body"); l = c.part("top_head", LID)
    b["add"] += [cyl(612,0,600), dome(306,156,0,-1), cyl(710,575,600)]
    c.void += [cyl(600,0,650).fuse(dome(300,150,0,-1), dome(300,150,650)).clean()]
    for x,y in polar(652,4,45):
        a = 45 + 90*[45,135,225,315].index(round((__import__("math").degrees(__import__("math").atan2(y,x)))%360))
        leg = box(-25,25,-25,25,-400,150) - box(-21,21,-21,21,-388,146)
        b["add"] += [bd.Pos(x,y,0)*bd.Rot(0,0,a)*g for g in (leg, box(-50,50,-50,50,-400,-388))]
        b["cut"].append(bd.Pos(x,y,0)*bd.Rot(0,0,a)*cyl(14,-400,-388,38,38))
    pts = polar(668,20,9)
    b["cut"] += [groove_c(311,600)] + holes(pts,13.5,575,600)
    l["add"] += [cyl(612,600,650), dome(306,156,650), cyl(710,600,625)]; l["cut"] += holes(pts,13.5,600,625)
    c.port("body","ISO200",(0,0,-230),(0,0,-1),120)
    c.port("body","ISO160",(0,-390,320),(0,-1,0),130)
    c.port("body","ISO100",(0,390,320),(0,1,0),130)
    for s in (-1,1):
        for z in (200,440): c.port("body","KF40",(s*365,0,z),(s,0,0),100)
        c.port("top_head","KF40",(s*170,0,860),(0,0,1),110)
    c.port("top_head","ISO100",(0,0,880),(0,0,1),120)
    return c

# ---------- C. automation ----------
def c06():
    c = Chamber("06_loadlock_300mm", AL); b = c.part("body"); l = c.part("lid", LID)
    b["add"].append(bd.chamfer(box(-240,240,-240,240,0,130).edges().filter_by(bd.Axis.Z), 8))
    c.void.append(rbox(350,360,30,35,130))
    pts = rect_pts(216,216,5,5)
    b["cut"] += [groove_r(184,189,38,130)] + holes(pts,6.8,110,130) + holes([(x,y) for x in(-190,190) for y in(-190,190)],10.2,0,22)
    l["add"].append(bd.chamfer(box(-240,240,-240,240,130,160).edges().filter_by(bd.Axis.Z), 8)); l["cut"] += holes(pts,9,130,160)
    for s in (-1,1): c.slit("body",(0,s*240,80),(0,s,0),336,50,90,188,35,6,16)
    c.port("body","ISO100",(95,95,0),(0,0,-1),60,"tap",20)
    c.port("body","KF40",(0,0,0),(0,0,-1),60,"tap",15)       # lift-pin shaft
    for y in (-60,60): c.port("body","KF25",(-240,y,80),(-1,0,0),90,"tap",15)
    c.port("lid","KF25",(0,0,160),(0,0,1),50,"tap",12)
    c.port("lid","KF16",(110,-110,160),(0,0,1),50,"tap",12)
    return c

def hexa(af, z0, z1):
    return bd.Pos(0,0,z0)*bd.extrude(bd.RegularPolygon(af/2,6,major_radius=False,rotation=0), z1-z0)

def c07():
    c = Chamber("07_hex_transfer_module", AL); b = c.part("body"); l = c.part("lid", LID)
    b["add"].append(hexa(940,0,200)); c.void.append(cyl(800,40,200))
    pts = polar(880,24,7.5)
    b["cut"] += [groove_c(409,200)] + holes(pts,8.5,175,200) + holes(polar(960,6,HEX0),14,0,28)
    l["add"].append(hexa(940,200,245)); l["cut"] += holes(pts,11,200,245) + holes(polar(600,4,45),10.2,220,245)
    for i in range(6):
        t = radians(HEX0+30+60*i); n = (cos(t),sin(t),0)
        c.slit("body",(470*n[0],470*n[1],115),n,336,50,130,195,40,6,18)
    c.void.append(cyl(300,0,60)); b["cut"] += holes(polar(340,12,15),8.5,0,25)   # robot flange
    c.port("body","ISO100",(0,-285,0),(0,0,-1),60,"tap",25)
    for x in (-60,60): c.port("body","KF40",(x,285,0),(0,0,-1),60,"tap",20)
    for s in (-1,1): c.port("lid","ISO100",(0,s*230,245),(0,0,1),70,"tap",22)
    c.port("lid","KF25",(0,0,245),(0,0,1),70,"tap",20)
    return c
HEX0 = 0      # angle of a hexagon vertex

def c08():
    c = Chamber("08_inline_carrier_chamber", SS); b = c.part("body"); l = c.part("lid", LID)
    b["add"] += [box(-500,500,-370,370,0,275), box(-500,500,-400,400,245,275)]
    c.void.append(rbox(900,700,20,25,275))
    for s in (-1,1):
        b["add"].append(box(*sorted((s*450,s*500)),-400,400,0,275))
        b["add"] += [box(x-6,x+6,*sorted((s*365,s*400)),0,250) for x in (-300,0,300)]
        b["add"].append(box(-460,460,s*200-7.5,s*200+7.5,-50,5))
        c.slit("body",(s*500,0,150),(s,0,0),640,60,80,345,50,8,20,8.5)
        c.port("body","ISO200",(s*220,0,-80),(0,0,-1),130)
        for x in (-150,150): c.port("body","KF40",(x,s*430,150),(0,s,0),100)
        c.port("lid","KF40",(s*220,0,400),(0,0,1),140)
    b["add"].append(box(-7.5,7.5,-205,205,-50,5))
    pts = rect_pts(480,380,8,6)
    b["cut"] += [groove_r(459,359,28,275)] + holes(pts,8.5,253,275)
    l["add"] += [box(-500,500,-400,400,275,300)] + [box(x-7.5,x+7.5,-330,330,295,360) for x in (-330,-110,110,330)] + [box(-430,430,y-7.5,y+7.5,295,360) for y in (-180,180)]
    l["cut"] += holes(pts,11,275,300)
    c.port("lid","ISO100",(0,0,400),(0,0,1),140)
    return c

# ---------- D. common industry types ----------
def c09():
    c = Chamber("09_box_front_door_500", SS); b = c.part("body"); d = c.part("door", LID)
    g = c.part("window_glass", GLASS); r = c.part("window_ring", AL); pin = c.part("hinge_pin_1","#555555"); pin2 = c.part("hinge_pin_2","#555555")
    F = frame((0,-275,0),(0,-1,0),(1,0,0))      # front seal plane, local z toward the operator
    b["add"] += [box(-270,270,-270,270,-270,270), F*box(-310,310,-310,310,-25,0)]
    c.void.append(F*rbox(500,500,15,-525,0))
    pts = rect_pts(290,290,4,4)
    b["cut"] += [F*groove_r(259,259,24,0)] + [F*h for h in holes(pts,8.5,-20,0)]
    b["add"] += [box(x-40,x+40,y-40,y+40,-430,-265) for x in(-200,200) for y in(-180,180)]
    d["add"].append(F*box(-310,310,-310,310,0,25)); d["cut"] += [F*h for h in holes(pts,11,0,25)]
    c.void.append(F*cyl(120,0,25))
    wp = polar(170,8,22.5)
    d["cut"] += [F*groove_c(67,25,5,2.8)] + [F*h for h in holes(wp,5,10,25)]
    g["add"].append(F*cyl(150,25,40))
    r["add"].append(F*(cyl(190,25,46)-cyl(151,25,40)-cyl(120,40,46))); r["cut"] += [F*h for h in holes(wp,6.6,25,46)]
    for zc, pp in ((-180,pin),(180,pin2)):
        for z0,z1 in ((zc-40,zc-16),(zc+16,zc+40)):
            b["add"] += [box(312,340,-290,-260,z0,z1), box(305,315,-275,-260,z0,z1)]
        d["add"] += [box(312,340,-290,-260,zc-15,zc+15), box(305,315,-290,-275,zc-15,zc+15)]
        for q in (b,d): q["cut"].append(cyl(12,zc-40,zc+40,326,-275))
        pp["add"].append(cyl(12,zc-40,zc+40,326,-275))
    c.port("body","ISO160",(0,340,0),(0,1,0),120)
    c.port("body","ISO100",(340,60,0),(1,0,0),120)
    for z in (-120,120): c.port("body","KF40",(-315,0,z),(-1,0,0),90)
    for y in (-120,120): c.port("body","KF25",(-315,y,0),(-1,0,0),90)
    c.port("body","KF40",(0,0,315),(0,0,1),90)
    for x,y in polar(340,4,45): c.port("body","KF25",(x,y,315),(0,0,1),90)
    c.port("body","KF40",(0,0,-315),(0,0,-1),90)
    return c

def c10():
    c = Chamber("10_spherical_UHV_D400", SS); b = c.part("body")
    b["add"].append(bd.Sphere(205)); c.void.append(bd.Sphere(200))
    def pt(kind, el, az, R=290, L=130):
        n = (cos(radians(el))*cos(radians(az)), cos(radians(el))*sin(radians(az)), sin(radians(el)))
        c.port("body",kind,tuple(R*k for k in n),n,L)
    pt("CF200",90,0); pt("CF160",-90,0)
    for i in range(4): pt("CF160",0,90*i); pt("CF63",0,45+90*i)
    for i in range(8): pt("CF40",45,45*i); pt("CF40",-45,45*i)
    return c

ALL = [c01,c02,c03,c04,c05,c06,c07,c08,c09,c10]
