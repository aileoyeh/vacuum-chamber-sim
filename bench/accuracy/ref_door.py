# independent: S6 shell box + separate S6 door coupled to the box edge in the normal direction only (frictionless seal). python3 ref_door.py h
import gmsh,sys,subprocess,os,numpy as np,re
h=float(sys.argv[1]);W=os.environ.get('CCXDIR','/tmp');name='door_%g'%h;a,d,t,td=260,510,20,25
gmsh.initialize();gmsh.option.setNumber('General.Terminal',0);o=gmsh.model.occ
def poly(pts): 
    q=[o.addPoint(*p) for p in pts];return (2,o.addPlaneSurface([o.addCurveLoop([o.addLine(q[i],q[(i+1)%4]) for i in range(4)])]))
S=[poly([(s*a,0,-a),(s*a,d,-a),(s*a,d,a),(s*a,0,a)]) for s in(1,-1)]+[poly([(-a,0,s*a),(-a,d,s*a),(a,d,s*a),(a,0,s*a)]) for s in(1,-1)]+[poly([(-a,d,-a),(a,d,-a),(a,d,a),(-a,d,a)])]
o.fragment(S,[]);o.synchronize();nb=len(gmsh.model.getEntities(2));poly([(-a,-1,-a),(a,-1,-a),(a,-1,a),(-a,-1,a)]);o.synchronize()
for c in gmsh.model.getEntities(1):
    bb=gmsh.model.getBoundingBox(*c);L=max(bb[3]-bb[0],bb[4]-bb[1],bb[5]-bb[2]);gmsh.model.mesh.setTransfiniteCurve(c[1],int(round(L/h))+1)
gmsh.option.setNumber('Mesh.Algorithm',6);gmsh.option.setNumber('Mesh.MeshSizeMax',h);gmsh.model.mesh.generate(2);gmsh.model.mesh.setOrder(2)
nt,xyz,_=gmsh.model.mesh.getNodes();X=np.zeros((int(nt.max())+1,3));X[nt.astype(int)]=xyz.reshape(-1,3);B=[];Dr=[]
for _,tg in gmsh.model.getEntities(2):
    bb=gmsh.model.getBoundingBox(2,tg);F=gmsh.model.mesh.getElements(2,tg)[2][0].reshape(-1,6).astype(int);(Dr if bb[4]<0 else B).append(F)
gmsh.finalize();B=np.concatenate(B);Dr=np.concatenate(Dr);cen=np.array([0,d/2,0]);out=[]
def orient(F):
    r=[]
    for e in F:
        p=X[e[:3]];n=np.cross(p[1]-p[0],p[2]-p[0]);r.append(e if n@(p.mean(0)-cen)>0 else e[[0,2,1,5,4,3]])
    return np.array(r)
B,Dr=orient(B),orient(Dr);nodes=np.unique(np.r_[B.ravel(),Dr.ravel()]);bn=[n for n in np.unique(B) if abs(X[n,1])<1e-6];dn=[n for n in np.unique(Dr) if abs(abs(X[n,[0,2]]).max()-a)<1e-6];eq=[]
for n in dn:
    m=min(bn,key=lambda q:np.linalg.norm(X[q][[0,2]]-X[n][[0,2]]));assert np.linalg.norm(X[m][[0,2]]-X[n][[0,2]])<.01;eq.append((n,m))
near=lambda F,p:min(np.unique(F),key=lambda q:np.linalg.norm(X[q]-np.array(p)))
k1,k2,k3=near(B,(a,d,a)),near(B,(-a,d,a)),near(B,(a,d,-a));d1,d2=near(Dr,(0,-1,0)),near(Dr,(a/2,-1,0))
with open(f'{W}/{name}.inp','w') as g:
    g.write('*NODE,NSET=N\n'+''.join(f'{n},{X[n][0]:.7f},{X[n][1]:.7f},{X[n][2]:.7f}\n' for n in nodes));i=0
    for nm,F in(('B',B),('D',Dr)):
        g.write(f'*ELEMENT,TYPE=S6,ELSET={nm}\n')
        for e in F:i+=1;g.write(f'{i},'+','.join(map(str,e))+'\n')
    g.write(f'*MATERIAL,NAME=M\n*ELASTIC\n193000,.29\n*SHELL SECTION,ELSET=B,MATERIAL=M\n{t}\n*SHELL SECTION,ELSET=D,MATERIAL=M\n{td}\n*EQUATION\n'+''.join(f'2\n{n},2,1.,{m},2,-1.\n' for n,m in eq))
    g.write(f'*BOUNDARY\n{k1},1,3\n{k2},2,3\n{k3},2,2\n{d1},1,1\n{d1},3,3\n{d2},3,3\n*STEP\n*STATIC\n*DLOAD\n'+''.join(f'{j+1},P,-0.101325\n' for j in range(i))+'*NODE FILE,OUTPUT=2D\nU\n*EL FILE,OUTPUT=2D\nS\n*NODE FILE,OUTPUT=3D\nU\n*EL FILE,OUTPUT=3D\nS\n*END STEP\n')
r=subprocess.run(['ccx',name],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'2'});assert 'Job finished' in r.stdout,r.stdout[-900:]
D={};N={};cur=None
for l in open(f'{W}/{name}.frd'):
    if l.startswith('    2C'):cur='N'
    elif l.startswith(' -4'):cur=l.split()[1];D[cur]={}
    elif l.startswith(' -3'):cur=None
    elif cur and l.startswith(' -1'):
        v=[float(l[13+12*i:25+12*i]) for i in range((len(l.rstrip())-13)//12)];(N if cur=='N' else D[cur])[int(l[3:13])]=v
I=list(D['STRESS']);Y=np.array([N[i] for i in I]);U=np.array([D['DISP'][i][:3] for i in I]);S=np.array([D['STRESS'][i] for i in I]);vm=np.sqrt(((S[:,0]-S[:,1])**2+(S[:,1]-S[:,2])**2+(S[:,2]-S[:,0])**2)/2+3*(S[:,3:]**2).sum(1))
def at(p,r=60):
    q=np.where(np.linalg.norm(Y-np.array(p),axis=1)<r)[0];return U[q[np.argmin(np.linalg.norm(Y[q]-np.array(p),axis=1))]],max(vm[np.argsort(np.linalg.norm(Y-np.array(p),axis=1))[:3]])
E1,E2,M1,M2,K=[at(p) for p in((a,0,0),(-a,0,0),(a,d/2,0),(-a,d/2,0),(0,d,0))];print(len(Y),h,'edge closing %.4f mid closing %.4f vM edge %.2f centre %.2f back %.2f'%(E2[0][0]-E1[0][0],M2[0][0]-M1[0][0],E1[1],M1[1],K[1]))
