from cmp import *; import glob
rs=[Ref(f'ccx/Chex_{h}.npz') for h in('25_2','22_3')]; ap=[App(f'out/C_ribbox_h{h}.json') for h in('43.8','31.0','21.8','16.0')]
f=lambda q:'/'.join(f'{v:.1f}' for v in q)
def wall(p,lab):
    print(lab,'| ref',*[f(r.lin([p[0],p[1],300],[0,0,1],8,r=26)) for r in rs],'| app',*[f(a.at([p[0],p[1],304],'wall')[:2]) for a in ap])
for y in(1,50): 
    for x in(1,50,200,250,280,290): wall((x,y),f'plate x={x} y={y}')
for x in(1,50,200,250,280,290,296): wall((x,106),f'beside rib y=106 x={x}')
# rib (plane x=100, on face z): vM along depth z at y
for y in(1,50,200,280,296,310,340,356): 
    for z in(310,330,356):
        r_=[float(r.at([100,y,z],r.vm if hasattr(r,'vm') else r.S,r=20)([100,y,z])[0]) if False else None for r in rs]
        q=[r.lin([96,y,z],[1,0,0],8,r=20) for r in rs]; print(f'rib y={y} z={z}','| ref',*[f(v) for v in q],'| app',*[f(a.at([100,y,z],'rib')[:2]) for a in ap])
