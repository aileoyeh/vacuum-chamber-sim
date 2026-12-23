# mid-surface S6 shell model in CalculiX, static + linear buckling. python3 ref_shell.py A|B|C|C1 <h>
import gmsh,sys,subprocess,os,numpy as np,time,json,re
case,h=sys.argv[1],float(sys.argv[2]); W=os.environ.get('CCXDIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'ccx'); os.makedirs(W,exist_ok=True); name=f'{case}sh_{h:g}'; E0,NU,P=193000.,.29,.101325
gmsh.initialize(); gmsh.option.setNumber('General.Terminal',0); o=gmsh.model.occ
def rect(ax,x,L,H):  # full square of half size L..; returns surfaces of plane ax=x with |other|<=L
    k=[i for i in range(3) if i!=ax]; pts=[]
    for u,v in((-L,-L),(L,-L),(L,L),(-L,L)): p=[0,0,0]; p[ax]=x; p[k[0]]=u; p[k[1]]=v; pts.append(o.addPoint(*p))
    return (2,o.addPlaneSurface([o.addCurveLoop([o.addLine(pts[i],pts[(i+1)%4]) for i in range(4)])]))
if case=='B':
    R,Z,tw,te=202.5,260,5,20; c=o.addCylinder(0,0,-Z,0,0,2*Z,R); S=o.getEntities(2); o.remove([(3,c)]); tk=lambda bb:te if abs(bb[2]-bb[5])<1e-3 else tw; isr=lambda bb:False
else:
    a,t=(256,12) if case=='A' else (304,8); S=[rect(ax,s*a,a,0) for ax in range(3) for s in(1,-1)]; RB=[]
    pl=[(ax,x) for ax in range(3) for x in(-100,100)] if case=='C' else [(0,x) for x in(-200,0,200)] if case=='C1' else []
    for ax,x in pl:
        O,I=rect(ax,x,a+54,0),rect(ax,x,a,0); RB+=o.cut([O],[I])[0]
    o.fragment(S,RB); tk=lambda bb:t
    isr=lambda bb:max(abs(b) for b in bb)>a+1
o.synchronize(); gmsh.option.setNumber('Mesh.MeshSizeMax',h); gmsh.option.setNumber('Mesh.MeshSizeMin',h/2); gmsh.option.setNumber('Mesh.Algorithm',6); gmsh.model.mesh.generate(2); gmsh.model.mesh.setOrder(2)
nt,xyz,_=gmsh.model.mesh.getNodes(); X=np.zeros((int(nt.max())+1,3)); X[nt.astype(int)]=xyz.reshape(-1,3); G={}
for d,tg in gmsh.model.getEntities(2):
    bb=gmsh.model.getBoundingBox(2,tg); F=gmsh.model.mesh.getElements(2,tg)[2][0].reshape(-1,6).astype(int); G.setdefault((tk(bb),isr(bb)),[]).append(F)
gmsh.finalize(); allF=np.concatenate([f for L in G.values() for f in L]); use=np.unique(allF); m=np.zeros(len(X),int); m[use]=np.arange(1,len(use)+1); X=X[use]
ne=0
with open(f'{W}/{name}.inp','w') as g:
    g.write('*NODE\n'+''.join(f'{i+1},{x[0]:.9g},{x[1]:.9g},{x[2]:.9g}\n' for i,x in enumerate(X))); ld=[]
    for q,((th,rib),L) in enumerate(G.items()):
        F=m[np.concatenate(L)]; g.write(f'*ELEMENT,TYPE=S6,ELSET=E{q}\n')
        for e in F:
            ne+=1; p=X[e[:3]-1]
            if not rib:
                n=np.cross(p[1]-p[0],p[2]-p[0]); c=p.mean(0)
                if n@c<0: e=e[[0,2,1,5,4,3]]
                ld.append(ne)
            g.write(f'{ne},'+','.join(map(str,e))+'\n')
        g.write(f'*SHELL SECTION,ELSET=E{q},MATERIAL=M\n{th}\n')
    # 3-2-1 support at three face points
    f=lambda p:int(np.argmin(((X-np.array(p))**2).sum(1)))+1
    z=X.max(0) if case!='C' else [304]*3; c1=f([0,0,-1e3*0-(260 if case=='B' else z[2])]); 
    r=202.5 if case=='B' else (256 if case=='A' else 304); k1,k2,k3=f([r,0,0]),f([-r,0,0]),f([0,r,0])
    g.write(f'*MATERIAL,NAME=M\n*ELASTIC\n{E0},{NU}\n*BOUNDARY\n{k1},1,3\n{k2},2,3\n{k3},3,3\n')
    dl=''.join(f'{e},P,{-P}\n' for e in ld)   # P positive acts against the outward normal in ccx -> sign checked below
    sgn=1
    g.write('*STEP\n*BUCKLE,SOLVER=SPOOLES\n3\n*DLOAD\n'+''.join(f'{e},P,{-P*1:g}\n' for e in ld).replace(f'{-P:g}',f'{-P:g}')+'*NODE FILE,OUTPUT=2D\nU\n*END STEP\n')
t0=time.time(); r=subprocess.run(['ccx',name],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'3'})
if 'Job finished' not in r.stdout: print(r.stdout[-1200:]); sys.exit(1)
d=open(f'{W}/{name}.dat').read(); fr=open(f'{W}/{name}.frd').read().split(' -4  DISP')[1].split(' -3')[0]
U=np.array([[float(l[13+12*i:25+12*i]) for i in range(3)] for l in fr.split('\n') if l.startswith(' -1')]); N=min(len(U),len(X)); U=U[:N]
# remove rigid motion by mean over nodes
A=np.zeros((3*N,6)); 
for k in range(3): A[k::3,k]=1
x,y,zz=X[:N].T; A[0::3,4]=zz;A[0::3,5]=-y;A[1::3,3]=-zz;A[1::3,5]=x;A[2::3,3]=y;A[2::3,4]=-x
s=np.linalg.lstsq(A,U.ravel(),rcond=None)[0]; V=(U.ravel()-A@s).reshape(-1,3); i=np.linalg.norm(V,axis=1).argmax()
print(json.dumps(dict(name=name,nodes=len(X),el=ne,t=round(time.time()-t0),umax=round(float(np.linalg.norm(V[i])),4),at=X[i].round(0).tolist(),inward=bool(V[i]@X[i]<0),lam=[float(v) for v in re.findall(r'^\s+\d+\s+([-\d.E+]+)\s*$',d,re.M)][:4])))
