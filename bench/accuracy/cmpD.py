from cmp import *; import glob
rs=[Ref(f'ccx/D_{h}.npz') for h in(15,10)]; ap=[App(f) for f in sorted(glob.glob('out/D_nozzle_h*.json'),reverse=True)]
f=lambda q:'/'.join(f'{v:.1f}' for v in q)
print('wall z=250..260 along diagonal-free radius (y~0): linearised in/out | app in/out')
c,s=np.cos(.1),np.sin(.1)
for r in(79,81,83.5,88,95,110,150,200,240): print('r',r,'| ref',*[f(q.lin([r*c,r*s,250],[0,0,1],10,r=18)) for q in rs],'| app',*[f(a.at([r*c,r*s,255],'wall')[:2]) for a in ap])
print('nozzle r=75..78 at height z')
for z in(261,262.5,265,270,280,295): print('z',z,'| ref',*[f(q.lin([75*c,75*s,z],[c,s,0],3,m=7,r=9)) for q in rs],'| app',*[f(a.at([76.5*c,76.5*s,z],'wall0' )[:2]) for a in ap])
print('centre X face',[round(float(r.at([255,1,1],r.U)([255,1,1])[0][0]),4) for r in rs],[a.at([255,0,0],'wall')[2].round(4) for a in ap])
