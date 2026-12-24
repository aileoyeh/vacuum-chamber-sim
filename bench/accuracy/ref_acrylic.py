# Solid reference for acrylic chambers (gmsh tet10 + CalculiX), quarter model, no small holes, lid = pressure on the rim. python3 ref_acrylic.py box|cyl h
import gmsh,sys,subprocess,os,numpy as np,tempfile
case,h=sys.argv[1],float(sys.argv[2]);E,NU,P=1500.,.37,.101325;W=tempfile.mkdtemp()
gmsh.initialize();gmsh.option.setNumber('General.Terminal',0);o=gmsh.model.occ;B=1000
# opening on the z=0 plane; closed end at z=H..H+tb; symmetric in x and y
if case=='box': a,H,t,tb=150,300,35,35;body=o.cut([(3,o.addBox(0,0,0,a+t,a+t,H+tb))],[(3,o.addBox(0,0,-1,a,a,H+1))])[0]
else:
    a,H,t,tb=150,300,15,30;b=o.fuse([(3,o.addCylinder(0,0,0,0,0,H,a+t))],[(3,o.addCylinder(0,0,H,0,0,tb,a+t+15))])[0];b=o.cut(b,[(3,o.addCylinder(0,0,-1,0,0,H+1,a))])[0];body=o.intersect(b,[(3,o.addBox(0,0,-5,B,B,B))])[0]
o.synchronize();gmsh.option.setNumber('Mesh.MeshSizeMax',h);gmsh.option.setNumber('Mesh.MeshSizeFromCurvature',48 if case=='cyl' else 0);gmsh.model.mesh.generate(3);gmsh.model.mesh.setOrder(2)
nt,x,_=gmsh.model.mesh.getNodes();X=np.zeros((int(nt.max())+1,3));X[nt.astype(int)]=x.reshape(-1,3)
C=gmsh.model.mesh.getElements(3)[2][0].reshape(-1,10).astype(int)[:,[0,1,2,3,4,5,6,7,9,8]];gmsh.finalize()
F=np.zeros((len(X),3));use=np.unique(C)
FN=[(0,1,2,4,5,6),(0,1,3,4,8,7),(1,2,3,5,9,8),(0,2,3,6,9,7)];cnt={}
for i,e in enumerate(C):
    for f in FN:cnt.setdefault(tuple(sorted(e[list(f[:3])])),[]).append((i,f))
R=lambda q:np.hypot(q[0],q[1]);ar=lambda p:np.cross(p[1]-p[0],p[2]-p[0])/2
S=[(i,f) for L in cnt.values() if len(L)==1 for i,f in L];rim=[];load=[]
for i,f in S:
    n=C[i][list(f)];p=X[n[:3]];
    if abs(p[:,2]).max()<1e-6:rim.append(n);continue
    ins=all((max(q[0],q[1])<=a+1e-3 if case=='box' else R(q)<=a+1e-2) and q[2]<=H+1e-3 for q in p) and not (abs(p[:,0]).max()<1e-6 or abs(p[:,1]).max()<1e-6)
    if ins:
        v=ar(p);op=X[C[i][[j for j in range(4) if j not in f[:3]][0]]];v*=np.sign(v@(p[0]-op));F[n[3:]]+=v*P/3 # outside pressure = suction on the cavity: along the outward normal of the solid (into the cavity)
As=sum(np.linalg.norm(ar(X[n[:3]])) for n in rim);op=(a*a if case=='box' else np.pi*a*a/4)
for n in rim:F[n[3:],2]+=P*op*np.linalg.norm(ar(X[n[:3]]))/As/3
print('balance z',F[:,2].sum(),'of',P*op)
with open(W+'/j.inp','w') as g:
    g.write('*NODE,NSET=ALL\n');[g.write(f'{i},{X[i][0]:.8g},{X[i][1]:.8g},{X[i][2]:.8g}\n') for i in use]
    g.write('*ELEMENT,TYPE=C3D10,ELSET=E\n');[g.write(f'{i+1},'+','.join(map(str,e))+'\n') for i,e in enumerate(C)]
    g.write(f'*MATERIAL,NAME=M\n*ELASTIC\n{E},{NU}\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*BOUNDARY\n')
    for k in(0,1):[g.write(f'{i},{k+1}\n') for i in use if abs(X[i][k])<1e-6]
    c=min(use,key=lambda i:np.linalg.norm(X[i]-[a+t,0,H+tb] if case=='box' else X[i]-[a+t,0,H]));g.write(f'{c},3\n*STEP\n*STATIC,SOLVER=SPOOLES\n*CLOAD\n')
    [g.write(f'{i},{k+1},{F[i][k]:.8g}\n') for i in use for k in range(3) if F[i][k]];g.write('*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n')
r=subprocess.run(['ccx','j'],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'2'});assert 'Job finished' in r.stdout,r.stdout[-800:]
D={};cur=None
for l in open(W+'/j.frd'):
    if l.startswith(' -4'):cur=l.split()[1];D[cur]={}
    elif l.startswith(' -1') and cur:D[cur][int(l[3:13])]=[float(l[13+12*k:25+12*k]) for k in range((len(l.rstrip())-13)//12)]
U={i:np.array(v[:3]) for i,v in D['DISP'].items()};uz=np.mean([U[i][2] for i in use]);s={i:np.sqrt(((v[0]-v[1])**2+(v[1]-v[2])**2+(v[2]-v[0])**2)/2+3*(v[3]**2+v[4]**2+v[5]**2)) for i,v in D['STRESS'].items()}
mx=max(use,key=lambda i:np.linalg.norm(U[i]-[0,0,uz]));print(case,'nodes',len(use),'max u %.3f at'%np.linalg.norm(U[mx]-[0,0,uz]),X[mx].round())
near=lambda p,r=6:max((s[i] for i in use if np.linalg.norm(X[i]-p)<r),default=0)
if case=='box':
    print('wall centre outside at rim %.2f'%near([a+t,0,0]),' wall mid %.2f'%near([a+t,0,150]),' back centre out %.2f'%near([0,0,H+tb]))
    for d in(3,6,10,17,25):print(f'corner side/side inner, {d} mm from the corner at rim: %.2f'%near([a,a-d,0],3.5),f' mid height %.2f'%near([a,a-d,150],3.5))
else:
    print('base centre out %.2f'%near([0,0,H+tb]))
    for d in(3,6,10,17,25):print(f'tube {d} mm from base: in %.2f out %.2f'%(near([a,0,H-d],3.5),near([a+t,0,H-d],3.5)))
