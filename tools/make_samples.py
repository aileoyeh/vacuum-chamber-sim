"""產生範例 STEP(真空腔實體,含接管、法蘭、螺栓孔)"""
from build123d import *
import math, os
out=os.path.join(os.path.dirname(__file__),'../web/samples')
def port(face_loc, bore, tube_t, L, fl_od, fl_t, bolts=0, pcd=0, bd=0):
    """回傳 (加料, 減料);face_loc z 朝外,原點在外壁面"""
    add=face_loc*(Pos(0,0,L/2-1)*Cylinder(bore/2+tube_t,L+2)+Pos(0,0,L-fl_t/2)*Cylinder(fl_od/2,fl_t))
    cut=face_loc*(Pos(0,0,L/2-50)*Cylinder(bore/2,L+100+0.01))
    if bolts:
        for l in PolarLocations(pcd/2,bolts): cut+=face_loc*Pos(0,0,L-fl_t/2)*l*Cylinder(bd/2,fl_t+2)
    return add,cut
def build(body,cav,ports,name):
    for a,_ in ports: body+=a
    body-=cav
    for _,c in ports: body-=c
    s=body.solids(); print(name,len(s),body.volume*7.93e-6,'kg'); assert len(s)==1
    export_step(s[0],f'{out}/{name}.txt')
# 1 方形腔 內 600x500x400 t10
t=10
build(Box(600+2*t,500+2*t,400+2*t),Box(600,500,400),[
 port(Pos(0,0,200+t),160,3,70,225,12,8,200,11),
 port(Pos(0,-250-t,0)*Rot(90,0,0),200,4,60,253,14,12,230,9),
 port(Pos(300+t,120,60)*Rot(0,90,0),40,2,50,70,8),
 port(Pos(300+t,-120,60)*Rot(0,90,0),40,2,50,70,8)],'box_chamber')
# 2 圓筒腔 內徑500 長700 t4,底蓋/上蓋平板 t20
R,H,t,e=250,700,4,20
build(Cylinder(R+t,H+2*e),Cylinder(R,H),[
 port(Pos(0,0,H/2+e),160,3,60,225,12,8,200,11),
 port(Pos(R+t-3,0,60)*Rot(0,90,0),100,3,90,152,16,8,130,9),
 port(Pos(0,-R-t+3,-120)*Rot(90,0,0),63,2,80,114,14,6,95,7)],'cylinder_chamber')
# 3 前開門方腔:本體+門板組合件
t=12
b=Box(450+2*t,450+2*t,450+2*t)+Pos(0,-450/2-t+10,0)*Box(550,20,550)
cav=Pos(0,-t,0)*Box(450,450+2*t,450)
a1,c1=port(Pos(0,225+t,0)*Rot(-90,0,0),150,3,60,203,20,8,180,9)
a2,c2=port(Pos(225+t,0,0)*Rot(0,90,0),100,3,60,152,18,8,130,9)
body=((b+a1+a2)-(Pos(0,-t-.0,0)*Box(450,450+2*t,450)))-c1-c2
door=Pos(0,-450/2-t-12.5,0)*Box(550,25,550)
s=body.solids()[0]; s.label='body'; d=door.solids()[0] if hasattr(door,'solids') else door; d.label='door'
export_step(Compound(label='door_chamber',children=[s,d]),f'{out}/door_chamber.txt')
