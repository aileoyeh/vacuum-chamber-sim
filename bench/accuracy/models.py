# clean reference geometries (known dims, mm). python3 models.py
from build123d import *
import os
o=os.path.join(os.path.dirname(os.path.abspath(__file__)),'models')
def sv(b,n):
    s=b.solids(); assert len(s)==1,(n,len(s)); export_step(s[0],f'{o}/{n}.step'); print(n,s[0].volume)
# A plain box, inner 500^3, t12
sv(Box(524,524,524)-Box(500,500,500),'A_box')
# B cylinder inner R200 L500 t5, flat ends t20
sv(Cylinder(205,540)-Cylinder(200,500),'B_cyl')
# C ribbed box inner 600^3 t8, ribs 50x8 at +-100: rings on all faces (planes X, Y and Z), full height at the crossings
b=Box(616,616,616)
for ax in range(3):
    for x in (-100,100):
        d=[716,716,716]; d[ax]=8; p=[0,0,0]; p[ax]=x
        b+=Pos(*p)*Box(*d)
sv(b-Box(600,600,600),'C_ribbox')
# C1: rings only in one direction (planes normal to X)
b=Box(616,616,616)
for x in (-200,0,200): b+=Pos(x,0,0)*Box(8,716,716)
sv(b-Box(600,600,600),'C1_ringbox')
# D box inner 500^3 t10 with nozzle ID150 t3 L60 on +Z and -Z, flange OD 200 t15 at the end (open bore)
b=Box(520,520,520)
for s in (1,-1): b+=Pos(0,0,s*(260+30-2.5))*Cylinder(78,65)+Pos(0,0,s*(260+60-7.5))*Cylinder(100,15)
b-=Box(500,500,500)
b-=Cylinder(75,1000)
sv(b,'D_nozzle')
