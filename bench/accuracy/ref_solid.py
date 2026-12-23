# Independent reference: 1/8 symmetric solid model, gmsh 10-node tets + CalculiX. python3 ref_solid.py <case> <size_mm> [thin elements via size]
import gmsh,sys,subprocess,os,numpy as np,time,json
from scipy.spatial import cKDTree
case,h=sys.argv[1],float(sys.argv[2]); W=os.environ.get('CCXDIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'ccx'); os.makedirs(W,exist_ok=True); name=f'{case}_{h:g}'
E0,NU,P=193000.,.29,.101325; B=2000
gmsh.initialize(); gmsh.option.setNumber('General.Terminal',0); o=gmsh.model.occ
def box(lx,ly,lz): return (3,o.addBox(0,0,0,lx,ly,lz))
def cyl(r,z0,z1): return (3,o.addCylinder(0,0,z0,0,0,z1-z0,r))
R=None
if case=='A': a,t=250,12; body=o.cut([box(a+t,a+t,a+t)],[box(a,a,a)])[0]; cav=lambda c:max(c)<=a+1e-3
elif case=='B':
    body=o.cut([cyl(205,0,270)],[cyl(200,0,250)])[0]; body=o.intersect(body,[box(B,B,B)])[0]; cav=lambda c:np.hypot(c[0],c[1])<=200.01 and c[2]<=250.01
elif case in('C','C1'):
    a,t=300,8; s=[box(a+t,a+t,a+t)]; r=[]
    if case=='C':
        for ax in range(3):
            d=[a+t+50]*3; p=[0,0,0]; d[ax]=8; p[ax]=96; r.append((3,o.addBox(*p,*d)))
    else:
        for x0,w in((0,4),(196,8)): r.append((3,o.addBox(x0,0,0,w,a+58,a+58)))
    body=o.fuse(s,r)[0]; body=o.cut(body,[box(a,a,a)])[0]; cav=lambda c:max(c)<=a+1e-3
elif case=='D':
    a,t=250,10; body=o.fuse([box(a+t,a+t,a+t)],o.intersect([cyl(78,200,320),cyl(100,305,332)],[box(B,B,B)])[0])[0]
    body=o.cut(body,[box(a,a,a)],removeTool=True)[0]; body=o.cut(body,o.intersect([cyl(75,0,320)],[box(B,B,B)])[0])[0]
    cav=lambda c:max(c)<=a+1e-3 or (np.hypot(c[0],c[1])<=75.01 and c[2]<=320.01)
o.synchronize(); assert len(gmsh.model.getEntities(3))==1
gmsh.option.setNumber('Mesh.MeshSizeMax',h); gmsh.option.setNumber('Mesh.MeshSizeMin',1); gmsh.option.setNumber('Mesh.MeshSizeFromCurvature',36 if case in'BD' else 0)
if case=='D': # refine near the nozzle root
    gmsh.model.mesh.field.add('MathEval',1); gmsh.model.mesh.field.setString(1,'F',f'{h*.35}+0.12*abs(sqrt(x*x+y*y)-76.5)+0.12*abs(z-255)'); gmsh.model.mesh.field.setAsBackgroundMesh(1)
gmsh.option.setNumber('Mesh.Algorithm3D',10); gmsh.option.setNumber('General.NumThreads',2); gmsh.model.mesh.generate(3); gmsh.model.mesh.setOrder(2); gmsh.option.setNumber('Mesh.HighOrderOptimize',1)
nt,xyz,_=gmsh.model.mesh.getNodes(); X=np.zeros((int(nt.max())+1,3)); X[nt.astype(int)]=xyz.reshape(-1,3)
et,eg,en=gmsh.model.mesh.getElements(3); C=en[0].reshape(-1,10).astype(int)[:,[0,1,2,3,4,5,6,7,9,8]]
use=np.unique(C); m=np.zeros(len(X),int); m[use]=np.arange(1,len(use)+1)
# pressure faces on the vacuum side: surfaces all of whose nodes are on the cavity and not on symmetry planes
FN={(0,1,2):1,(0,1,3):2,(1,2,3):3,(0,2,3):4}; cor={}
for i,e in enumerate(C):
    for f,k in FN.items(): cor[tuple(sorted(e[list(f)]))]=(i+1,k)
fs=[]
for d,tg in gmsh.model.getEntities(2):
    bb=gmsh.model.getBoundingBox(2,tg)
    if any(abs(bb[k])<1e-3 and abs(bb[k+3])<1e-3 for k in range(3)): continue
    ty,_,fn=gmsh.model.mesh.getElements(2,tg); F=fn[0].reshape(-1,6).astype(int)
    if all(cav(X[n]) for n in F[:40].ravel()): fs+=[cor[tuple(sorted(f[:3]))] for f in F]
gmsh.finalize(); X=X[use]; C=m[C]
# load check
A=np.zeros(3)
for e,k in fs:
    f=[q for q,v in FN.items() if v==k][0]; p=X[C[e-1][list(f)]-1]; op=X[C[e-1][[j for j in range(4) if j not in f][0]]-1]; n=np.cross(p[1]-p[0],p[2]-p[0])/2; n*=np.sign(n@(p[0]-op)); A+=n
with open(f'{W}/{name}.inp','w') as g:
    g.write('*NODE,NSET=ALL\n'); [g.write(f'{i+1},{x[0]:.9g},{x[1]:.9g},{x[2]:.9g}\n') for i,x in enumerate(X)]
    g.write('*ELEMENT,TYPE=C3D10,ELSET=E\n'); [g.write(f'{i+1},'+','.join(map(str,e))+'\n') for i,e in enumerate(C)]
    g.write(f'*MATERIAL,NAME=M\n*ELASTIC\n{E0},{NU}\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*BOUNDARY\n')
    for k in range(3): [g.write(f'{i+1},{k+1}\n') for i in np.where(abs(X[:,k])<1e-6)[0]]
    g.write('*STEP\n*STATIC,SOLVER=SPOOLES\n*DLOAD\n'); [g.write(f'{e},P{k},{-P}\n') for e,k in fs]
    g.write('*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n')
t0=time.time(); r=subprocess.run(['ccx',name],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'3'})
if 'Job finished' not in r.stdout: print(r.stdout[-1500:],r.stderr[-500:]); sys.exit(1)
def frd(f):
    D={}; cur=None
    for l in open(f):
        if l.startswith(' -4'): cur=l.split()[1]; D[cur]={}
        elif l.startswith(' -3'): cur=None
        elif cur and l.startswith(' -1'): D[cur][int(l[3:13])]=[float(l[13+12*i:25+12*i]) for i in range((len(l.rstrip())-13)//12)]
    return D
D=frd(f'{W}/{name}.frd'); n=len(X); U=np.array([D['DISP'][i+1][:3] for i in range(n)]); S=np.array([D['STRESS'][i+1] for i in range(n)])
vm=np.sqrt(((S[:,0]-S[:,1])**2+(S[:,1]-S[:,2])**2+(S[:,2]-S[:,0])**2)/2+3*(S[:,3:]**2).sum(1))
np.savez(f'{W}/{name}.npz',X=X,U=U,S=S,vm=vm)
print(json.dumps(dict(case=case,h=h,nodes=n,el=len(C),t=round(time.time()-t0),area=[round(x,1) for x in A],umax=round(float(np.linalg.norm(U,axis=1).max()),5),uAt=X[np.linalg.norm(U,axis=1).argmax()].round(1).tolist(),vmax=round(float(vm.max()),2),vAt=X[vm.argmax()].round(1).tolist())))
