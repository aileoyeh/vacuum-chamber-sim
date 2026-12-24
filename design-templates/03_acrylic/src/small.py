"""10 acrylic vacuum chambers (A..) + 4 stainless pressure pots (P..). mm, MPa."""
import bisect
from math import pi, sqrt, cos, sin, radians
import build123d as bd
from vac import *
from sm import N, U, cross, neg
from random_gen import dome
AC, AL_, SS_, BR = "#BFE6F2", "#B8C4CE", "#9AA3AB", "#C9A24A"
G = {"G1/8":8.8, "G1/4":11.8, "G3/8":15.25, "G1/2":19.0}     # BSPP tap drill
Q0, EA, NU = 0.1013, 3000., 0.37
RT=[(1,.2874,.0443),(1.2,.3762,.0616),(1.4,.4530,.0770),(1.6,.5172,.0906),(1.8,.5688,.1017),(2,.6102,.1110),(3,.7134,.1335),(5,.7476,.1417),(99,.75,.1421)]
def rect(a,b,t,E=EA):
    a,b=max(a,b),min(a,b); r=a/b; i=max(1,bisect.bisect_left([x[0] for x in RT],r)); p,q=RT[i-1],RT[i]; f=(r-p[0])/(q[0]-p[0])
    be,al=(p[k]+f*(q[k]-p[k]) for k in(1,2)); return be*Q0*b*b/t/t, al*Q0*b**4/(E*t**3)
def disc(a,t,E=EA,nu=NU,q=Q0): return 3*(3+nu)/8*q*a*a/t/t, 3*(1-nu)*(5+nu)*q*a**4/(16*E*t**3)
def buckle(D,t,L,E=EA): return 2.42*E/(1-NU**2)**.75*(t/D)**2.5/(L/D-.45*sqrt(t/D))

class Small(Chamber):
    def __init__(s,name,color=AC): super().__init__(name,color); s.inner=[]; s.calc=[]; s.info={}
    def fluid(s):
        if not hasattr(s,"_f"):
            v=s.void[0].fuse(*s.void[1:]).clean() if len(s.void)>1 else s.void[0]
            if s.inner: v=v-s.inner
            q=v.solids(); assert len(q)==1,(s.name,"fluid",len(q)); s._f=q[0]
        s._f.label=s.name+"_fluid"; s._f.color="#7FC8FF"; return s._f
    def tap(s,part,g,o,n,L):                 # plain threaded port through a wall
        s.void.append(frame(o,n)*cyl(G[g],-L-3,0))
    def boss(s,part,g,o,n,L,od=None):        # welded half coupling
        f=frame(o,n,(1,0,0)); s.parts[part]["add"].append(f*cyl(od or G[g]+12,-L,0)); s.void.append(f*cyl(G[g],-L,0))

def abox(name,W,D,H,t,covers,taps,feet=True):
    """covers: face -> dict(style door|lid|bolt, t, mat, ports=[(KF,u,v)], slit=(w,h)); taps: [(face,G,u,v)]"""
    c=Small(name); dim=(W,D,H); b=c.part("acrylic_body",AC); c.void.append(bd.Box(W,D,H)); ex={}
    for f in N: ex[f]=0 if f in covers else t
    b["add"].append(box(-W/2-ex["x-"],W/2+ex["x+"],-D/2-ex["y-"],D/2+ex["y+"],-H/2-ex["z-"],H/2+ex["z+"]))
    half=lambda a: sum(abs(q)*w/2 for q,w in zip(a,dim))
    for f in N:
        n,u=N[f],U[f]; v=cross(n,u); hu,hv,hn=half(u),half(v),half(n)
        cv=covers.get(f); tc=cv["t"] if cv else t; al=cv and cv.get("mat")=="al"
        c.calc.append((f, "鋁蓋" if al else "壓克力蓋" if cv else "壓克力壁",tc,*rect(2*hu+(12 if cv else 0),2*hv+(12 if cv else 0),tc,69000 if al else EA)))
        L=frame(tuple(hn*q for q in n),n,u)
        for ff,g,pu,pv in taps:
            if ff==f: c.tap(None,g,tuple((L*bd.Pos(pu,pv,tc)).position),n,tc)
        if not cv: continue
        nm=f"{cv['style']}_{f[0]}{'p' if f[1]=='+' else 'n'}"; p=c.part(nm,AL_ if al else "#8FC9E8"); X,Y=hu+t,hv+t
        p["add"].append(L*box(-X,X,-Y,Y,0,tc)); go=6 if cv["style"]=="bolt" else t/2
        b["cut"].append(L*groove_r(hu+go,hv+go,go+4,0,4.7,2.7))
        if cv["style"]=="bolt":
            pts=rect_pts(hu+14,hv+14,max(2,round(hu/35)),max(2,round(hv/35)))
            b["cut"]+=[L*h for h in holes(pts,4.2,-14,0)]; p["cut"]+=[L*h for h in holes(pts,5.5,0,tc)]
        if cv["style"]=="door":
            for i,zc in enumerate((-hv*.6,hv*.6)):
                hb=c.part(f"hinge_body_{i+1}",AL_); hd=c.part(f"hinge_door_{i+1}",AL_); pin=c.part(f"hinge_pin_{i+1}","#555555")
                hb["add"]+=[L*box(X,X+24,zc-30,zc+30,-30,-13)]+[L*box(X+2,X+24,a,z,-14,12) for a,z in((zc-30,zc-11),(zc+11,zc+30))]
                hd["add"]+=[L*box(X+2,X+24,zc-10,zc+10,-12,12),L*box(X,X+4,zc-10,zc+10,1,12)]
                q=L*bd.Pos(X+14,zc,0)*bd.Rot(90,0,0)*bd.Cylinder(3,60); hb["cut"].append(q); hd["cut"].append(q); pin["add"].append(q)
            c.part("knob",AL_)["add"].append((L*bd.Pos(-hu,0,tc))*(cyl(12,0,15).fuse(cyl(28,15,30))))
        if cv["style"]=="lid":
            c.part("knob",AL_)["add"].append((L*bd.Pos(0,0,tc))*(cyl(12,0,15).fuse(cyl(28,15,30))))
        for k,pu,pv in cv.get("ports",[]):
            c.port(nm,k,tuple((L*bd.Pos(pu,pv,tc+30)).position),n,tc+33,x=u)
        if "slit" in cv:
            w,h=cv["slit"]; c.void.append(L*rbox(w,h,6,-3,tc)); p["cut"]+=[L*q for q in holes(rect_pts(w/2+12,h/2+12,3,1),4.2,tc-10,tc)]
    if feet:
        z=-H/2-ex["z-"]
        for i,(sx,sy) in enumerate(((1,1),(1,-1),(-1,1),(-1,-1))): c.part(f"foot_{i+1}","#444444")["add"].append(cyl(20,z-15,z,sx*(W/2-5),sy*(D/2-5)))
    c.info=dict(type="acrylic box",W=W,D=D,H=H,t=t); return c

def acyl(name,ID,H,t,lid_t,base_t=15,rods=0,ports=(),lid_mat=None,taps=(),horiz=False):
    """tube along Z; base below, lid above. ports: (part,KF,x,y)"""
    c=Small(name); ri=ID/2; OD=ID+2*t; P_=OD+(50 if rods else 24)
    c.void.append(cyl(ID,0,H)); c.part("acrylic_tube",AC)["add"].append(cyl(OD,0,H))
    sq=rods>0; pl=lambda z0,z1: box(-P_/2,P_/2,-P_/2,P_/2,z0,z1) if sq else cyl(P_,z0,z1)
    base=c.part("base",AL_); lid=c.part("lid",AL_ if lid_mat=="al" else "#8FC9E8"); base["add"].append(pl(-base_t,0)); lid["add"].append(pl(H,H+lid_t))
    rg=ri+t/2; ring=lambda z0,z1: cyl(2*rg+4.7,z0,z1)-cyl(2*rg-4.7,z0,z1)
    base["cut"].append(ring(-2.7,0)); lid["cut"].append(ring(H,H+2.7))
    if rods:
        q=P_/2-12
        for i,(x,y) in enumerate(((q,q),(q,-q),(-q,q),(-q,-q))):
            c.part(f"tie_rod_{i+1}",SS_)["add"].append(cyl(10,-base_t,H+lid_t,x,y))
            base["cut"].append(cyl(10,-base_t,0,x,y)); lid["cut"].append(cyl(10,H,H+lid_t,x,y))
    for p,k,x,y in ports:
        if p=="base": c.port("base",k,(x,y,-base_t-30),(0,0,-1),base_t+33,x=(1,0,0))
        else: c.port("lid",k,(x,y,H+lid_t+30),(0,0,1),lid_t+33,x=(1,0,0))
    for p,g,x,y in taps:
        c.tap(p,g,(x,y,-base_t) if p=="base" else (x,y,H+lid_t),(0,0,-1) if p=="base" else (0,0,1),base_t if p=="base" else lid_t)
    if not rods: c.part("knob",AL_)["add"].append(bd.Pos(0,0,H+lid_t)*(cyl(12,0,15).fuse(cyl(28,15,30))))
    c.calc=[("管","壓克力管 環向",t,Q0*(ri+t)/t,Q0*(ri+t)**2/EA/t),("上蓋","鋁蓋" if lid_mat=="al" else "壓克力蓋",lid_t,*(disc(rg,lid_t,69000,.33) if lid_mat=="al" else disc(rg,lid_t))),("底板","鋁底",base_t,*disc(rg,base_t,69000,.33))]
    c.info=dict(type="acrylic cylinder",ID=ID,H=H,t=t,buckling_SF=round(buckle(OD,t,H)/Q0,1)); return c

def a01(): return abox("A01_cube150_top_lid",150,150,150,12,{"z+":dict(style="lid",t=15)},[("x+","G1/4",0,30),("x-","G1/4",0,30)])
def a02(): return abox("A02_cube200_front_door",200,200,200,15,{"y-":dict(style="door",t=18)},[("y+","G1/4",-50,0),("y+","G1/4",50,0),("x-","G1/8",0,50)])
def a03(): return abox("A03_cube300_front_door",300,300,300,20,{"y-":dict(style="door",t=25)},[("y+","G1/2",0,0),("y+","G1/4",-90,90),("y+","G1/4",90,90),("z+","G1/4",0,90)])
def a04(): return abox("A04_flat300_degas_tray",300,300,100,20,{"z+":dict(style="lid",t=25)},[("x+","G3/8",0,0),("y+","G1/4",-80,0),("y+","G1/4",80,0)])
def a05(): return abox("A05_long400_alu_ends",400,200,150,20,{"x+":dict(style="bolt",t=12,mat="al",ports=[("KF25",-50,0),("KF25",50,0)]),"x-":dict(style="bolt",t=12,mat="al",ports=[("KF40",0,0)])},[("y+","G1/4",0,40)])
def a06(): return acyl("A06_cylinder_D130_jar",130,200,10,20,ports=[("base","KF25",0,0)],taps=[("base","G1/4",40,0),("base","G1/4",-40,0)])
def a07(): return acyl("A07_cylinder_D200_jar",200,250,10,25,ports=[("base","KF25",-45,0),("base","KF16",45,0)],taps=[("base","G1/4",0,65),("base","G1/4",0,-65)])
def a08(): return acyl("A08_cylinder_D180_tie_rod",180,350,10,15,rods=4,lid_mat="al",ports=[("base","KF40",0,0),("lid","KF25",0,0)],taps=[("lid","G1/4",55,0),("lid","G1/4",-55,0)])
def hemi(r,z): return bd.Pos(0,0,z)*(bd.Sphere(r) & box(-r-1,r+1,-r-1,r+1,0,r+1))
def a09():
    c=Small("A09_dome_D250_bell"); r,t=125,10
    d=c.part("acrylic_dome",AC); b=c.part("base",AL_)
    d["add"]+=[hemi(r+t,20),cyl(2*(r+t),0,20),cyl(310,0,12)]; c.void+=[cyl(2*r,0,20).fuse(hemi(r,20)).clean()]
    b["add"].append(cyl(330,-15,0)); b["cut"].append(groove_c(138,0,4.7,2.7))
    pts=polar(296,8,22.5); d["cut"]+=holes(pts,6.6,0,12); b["cut"]+=holes(pts,5,-12,0)
    c.port("base","KF25",(0,0,-45),(0,0,-1),48,x=(1,0,0)); c.tap("base","G1/4",(70,0,-15),(0,0,-1),15); c.tap("base","G1/4",(-70,0,-15),(0,0,-1),15)
    c.calc=[("球罩","壓克力 薄膜",t,Q0*(r+t)/2/t,Q0*(r+t)**2*(1-NU)/(2*EA*t)),("底板","鋁底",15,*disc(138,15,69000,.33))]
    c.info=dict(type="acrylic dome",ID=250,t=t,buckling_SF=round(.365*EA*(t/(r+t/2))**2/Q0,1)); return c
def a10(): return abox("A10_inline_pass_through",250,200,100,20,{"x+":dict(style="bolt",t=20,mat="al",slit=(160,30)),"x-":dict(style="bolt",t=20,mat="al",slit=(160,30))},[("y+","G3/8",0,0),("y-","G1/4",-60,0),("y-","G1/4",60,0),("z+","G1/2",0,0)])

# ---------- pressure pots ----------
def pot(name,ID,H,t,lid,lid_t,nb,bolt,WP,bot="dome",legs=0,mixer=False,window=None):
    """Shell from z=0 (bottom tangent) to H (lid joint). WP working gauge pressure MPa."""
    c=Small(name,SS_); ri=ID/2; clr={"M8":9,"M10":11,"M12":13.5}[bolt]; As={"M8":36.6,"M10":58,"M12":84.3}[bolt]
    ft=lid_t if lid=="flat" else 20; rg=ri+t+4; bc=2*(rg+3.5+clr/2+6); fo=bc+2*(clr+3); hd=ID/4
    b=c.part("pot_body",SS_); l=c.part("lid","#7E9CB8")
    b["add"]+=[cyl(ID+2*t,0,H),cyl(fo,H-ft,H)]; v=[cyl(ID,0,H)]
    if bot=="dome": b["add"].append(dome(ri+t,hd+t,0,-1)); v.append(dome(ri,hd,0,-1)); zb=-hd-t
    else: tb=10; b["add"].append(cyl(ID+2*t,-tb,0)); zb=-tb
    l["add"].append(cyl(fo,H,H+ft))
    if lid=="dome": l["add"].append(dome(ri+t,hd+t,H)); v.append(dome(ri,hd,H))
    c.void.append(v[0].fuse(*v[1:]).clean() if len(v)>1 else v[0])
    pts=polar(bc,nb,180/nb); b["cut"]+=[groove_c(rg,H,4.7,2.7)]+holes(pts,clr,H-ft,H); l["cut"]+=holes(pts,clr,H,H+ft)
    ztop=H+ft+25 if lid=="flat" else H+hd+t+25; R=.27*ID; low=(H if lid=="flat" else H)   # coupling start height
    for g,az in (("G1/4",60),("G1/4",150),("G1/4",240),("G3/8",330)):        # air in, gauge, relief valve, material out
        x,y=R*cos(radians(az)),R*sin(radians(az)); c.boss("lid",g,(x,y,ztop),(0,0,1),ztop-low)
    x,y=R*cos(radians(330)),R*sin(radians(330)); zt=zb+t+(35 if bot=="dome" else 12)+(R/ri)**2*hd*(bot=="dome")*.6
    tt=H+1 if lid=='flat' else H+hd+t; tube=cyl(15.25+4,zt,tt,x,y)-cyl(15.25,zt-1,tt+1,x,y); c.inner.append(tube); l["add"].append(tube); 
    if mixer:
        zs=zb+t+60; sh=cyl(12,zs,ztop+30).fuse(box(-.22*ID,.22*ID,-3,3,zs+5,zs+45)); a=c.part("agitator",BR); a["add"].append(sh); c.inner.append(sh)
        l["add"].append(cyl(36,low,ztop)); l["cut"].append(cyl(12,low-1,ztop+1)); 
    if legs:
        for i in range(3):
            f=bd.Rot(0,0,60+120*i)*bd.Pos(ri+t+13,0,0); b["add"]+=[f*box(-15,15,-15,15,zb-legs,80),f*box(-25,25,-25,25,zb-legs-8,zb-legs)]
        c.boss("pot_body","G1/2",(0,0,zb-30),(0,0,-1),30+t+4,od=32)
    b["cut"]+=c.inner
    S,Ef=137.,.7; t_sh=WP*ri/(S*Ef-.6*WP); F=WP*pi*(rg-2.35)**2*1.0
    t_l=2*rg*sqrt(.3*WP/S) if lid=="flat" else WP*ID/(2*S*Ef-.2*WP); t_b=ID*sqrt(.33*WP/S) if bot=="flat" else WP*ID/(2*S*Ef-.2*WP)
    c.calc=[("桶身","最小需要 %.2f"%t_sh,t,WP*(ri+t/2)/t,0),("桶蓋","最小需要 %.2f"%t_l,ft if lid=="flat" else t,disc(rg,lid_t,193000,.3,WP)[0] if lid=="flat" else WP*ID/2/t,0),("桶底","最小需要 %.2f"%t_b,10 if bot=="flat" else t,3*WP*ri**2/4/100 if bot=="flat" else WP*ID/2/t,0),("螺栓",f"{nb}x{bolt} 總力 {F/1e3:.1f}kN",0,F/nb/As,0)]
    assert t>t_sh+1 and lid_t>t_l*.99 or lid=="dome",(name,"thin"); c.info=dict(type="pressure pot",ID=ID,H=H,t=t,lid=lid,bottom=bot,WP_MPa=WP,bolts=f"{nb}x{bolt}"); return c
def p01(): return pot("P01_pressure_pot_2L",120,170,4,"flat",15,6,"M8",0.6,bot="flat")
def p02(): return pot("P02_pressure_pot_10L",220,230,4,"flat",20,8,"M10",0.6)
def p03(): return pot("P03_pressure_pot_20L_mixer",280,270,4,"flat",25,8,"M12",0.6,mixer=True)
def p04(): return pot("P04_pressure_pot_40L_legs",350,340,5,"dome",20,12,"M12",0.6,legs=120,mixer=True)
ALL=[a01,a02,a03,a04,a05,a06,a07,a08,a09,a10,p01,p02,p03,p04]
