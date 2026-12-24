"""Shared vacuum-hardware helpers. Units: mm. Every port frame: origin on flange face, +Z outward."""
import build123d as bd
from math import cos, sin, radians, tan
UP = (bd.Align.CENTER, bd.Align.CENTER, bd.Align.MIN)
DN = (bd.Align.CENTER, bd.Align.CENTER, bd.Align.MAX)
AL, SS, LID, GLASS = "#B8C4CE", "#9AA3AB", "#6F9BC8", "#A8DCE8"
# name: (bore, tubeOD, flangeOD, thickness, recess dia, recess depth, bolt circle, n, clearance, tap drill)
P = {
 "KF16": (16, 20, 30, 3, 17.2, 3, 42, 4, 0, 4.2), "KF25": (24, 28, 40, 3, 26.2, 3, 54, 4, 0, 5.0),
 "KF40": (38, 44, 55, 3, 41.2, 3, 70, 4, 0, 5.0),
 "ISO100": (100, 104, 165, 12, 102, 5, 145, 8, 9, 6.8), "ISO160": (150, 156, 225, 16, 153, 5, 200, 8, 11, 8.5),
 "ISO200": (207, 213, 285, 16, 213, 5, 260, 12, 11, 8.5), "ISO250": (255, 261, 335, 16, 261, 5, 310, 12, 11, 8.5),
 "CF40": (37, 40, 70, 13, 48.3, 1.3, 58.7, 6, 6.6, 5.0), "CF63": (66, 70, 114, 17.5, 82.5, 1.3, 92.1, 8, 8.4, 6.8),
 "CF100": (98, 104, 152, 20, 120.6, 1.3, 130.2, 16, 8.4, 6.8), "CF160": (150, 154, 203, 22, 171.4, 1.3, 181, 20, 8.4, 6.8),
 "CF200": (200, 206, 253, 25, 222.2, 1.3, 231.8, 24, 8.4, 6.8),
}

def box(x0, x1, y0, y1, z0, z1):
    return bd.Pos((x0+x1)/2, (y0+y1)/2, (z0+z1)/2) * bd.Box(x1-x0, y1-y0, z1-z0)

def cyl(d, z0, z1, x=0, y=0):
    return bd.Pos(x, y, z0) * bd.Cylinder(d/2, z1-z0, align=UP)

def rbox(w, l, r, z0, z1):
    return bd.Pos(0, 0, z0) * bd.extrude(bd.RectangleRounded(w, l, r), z1-z0)

def polar(bc, n, start=0):
    return [(bc/2*cos(radians(start+i*360/n)), bc/2*sin(radians(start+i*360/n))) for i in range(n)]

def rect_pts(hx, hy, nx, ny):
    """Even points on rectangle perimeter; nx / ny = intervals per side."""
    xs = [-hx + 2*hx*i/nx for i in range(nx+1)]
    ys = [-hy + 2*hy*i/ny for i in range(1, ny)]
    return [(x, s*hy) for x in xs for s in (-1, 1)] + [(s*hx, y) for y in ys for s in (-1, 1)]

def holes(pts, d, z0, z1):
    return [cyl(d, z0, z1, x, y) for x, y in pts]

def frame(o, n, x=None):
    return bd.Location(bd.Plane(origin=o, z_dir=n, x_dir=x) if x else bd.Plane(origin=o, z_dir=n))

class Chamber:
    def __init__(self, name, color):
        self.name, self.color = name, color
        self.void, self.parts = [], {}
    def part(self, name, color=None):
        return self.parts.setdefault(name, dict(add=[], cut=[], color=color or self.color))
    def port(self, part, kind, o, n, L, style="tube", tap=0, x=None):
        """style tube: welded nozzle of length L. style tap: machined bore + blind tapped pattern of depth tap."""
        b, tod, fod, t, rd, rdep, bc, nb, clr, drill = P[kind]
        f, p = frame(o, n, x), self.parts[part]
        self.void.append(f * cyl(b, -L, -rdep))
        p["cut"].append(f * cyl(rd, -rdep, 0))
        pts = polar(bc, nb, 180/nb)
        if style == "tube":
            p["add"].append(f * cyl(tod, -L, 0))
            if kind.startswith("KF"):       # 15 deg clamp taper on the back
                h = (fod-tod)/2*tan(radians(15))
                sk = bd.Polyline((0, 0), (fod/2, 0), (fod/2, -t), (tod/2, -t-h), (0, -t-h), close=True)
                p["add"].append(f * bd.revolve(bd.Plane.XZ * bd.make_face(sk), bd.Axis.Z))
            else:
                p["add"].append(f * cyl(fod, -t, 0))
                p["cut"] += [f * h for h in holes(pts, clr, -t-0.0, 0)]
        else:
            p["cut"] += [f * h for h in holes(pts, drill, -tap, 0)]
    def slit(self, part, o, n, w, h, L, hx, hy, nx, tap, drill=6.8):
        """Wafer / carrier slot. Local X must be horizontal: x_dir passed explicitly."""
        xd = (-n[1], n[0], 0)
        f = frame(o, n, xd)
        self.void.append(f * rbox(w, h, 10, -L, 0))
        self.parts[part]["cut"] += [f * q for q in holes(rect_pts(hx, hy, nx, 1), drill, -tap, 0)]
    def fluid(self):
        v = self.void[0].fuse(*self.void[1:]).clean() if len(self.void) > 1 else self.void[0]
        s = v.solids(); assert len(s) == 1, (self.name, "fluid solids", len(s))
        s = s[0]; s.label = self.name + "_fluid"; s.color = "#7FC8FF"
        return s
    def build(self):
        out, fl = [], self.fluid()
        for n, p in self.parts.items():
            a = p["add"][0]
            if len(p["add"]) > 1: a = a.fuse(*p["add"][1:]).clean()
            a = a - fl
            if p["cut"]: a = a - p["cut"]
            s = a.solids()
            assert len(s) == 1, (self.name, n, "solids", [round(q.volume) for q in s])
            s = s[0]; s.label = n; s.color = p["color"]; out.append(s)
        return bd.Compound(children=out, label=self.name)

def groove_c(r, z, w=7.0, d=4.1):
    """Circular O-ring gland for 5.33 mm cord, cut down from plane z."""
    return cyl(2*r+w, z-d, z) - cyl(2*r-w, z-d, z)
def groove_r(hx, hy, r, z, w=7.0, d=4.1):
    return rbox(2*hx+w, 2*hy+w, r+w/2, z-d, z) - rbox(2*hx-w, 2*hy-w, r-w/2, z-d, z)
