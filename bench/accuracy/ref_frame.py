"""Solid reference: open-front box + flange frame + separate frictionless door. Quarter model, C3D20R bricks, CalculiX.
python3 ref_frame.py <A half inner width x> <B half inner width z> <D inner depth> <t wall> <w frame beyond wall> <tf frame thickness (y 0..tf, front face at the opening edge)> <td door> <seal offset from inner edge> <h> <layers> [front: frame y0]
Door and frame share only the normal (y) displacement along the seal line; vacuum acts on every face inside the seal."""
import numpy as np,subprocess,os,sys
A,B,D,t,w,tf,td,so,h=map(float,sys.argv[1:10]);nl=int(sys.argv[10]);W=os.environ['CCXDIR'];name='fr_'+'_'.join(sys.argv[1:11]);p=.101325
def seg(a,b,h0,h1):
    n=max(1,int(np.ceil(2*(b-a)/(h0+h1))));r=(h1/h0)**(1/max(1,n-1));g=r**np.arange(n);return list(a+(b-a)*np.cumsum(g)/g.sum())
th=t/nl
def fine(a,b): n=max(1,int(np.ceil((b-a)/12)));return list(np.linspace(a,b,n+1)[1:])
def wall(L):  # 0..L inner, wall, frame
    x=[0]+seg(0,L,h,th*1.4);
    for a,b in zip(sorted({0,so,t,t+w}),sorted({0,so,t,t+w})[1:]): x+=[L+q for q in(list(np.linspace(a,b,max(1,round((b-a)/th)+0)+1)[1:]) if b<=t else fine(a,b))]
    return np.array(x)
xs,zs=wall(A),wall(B);m=(D+tf)/2;ys=np.array([0]+fine(0,tf)+seg(tf,m,12,h)+seg(m,D,h,th*1.4)+[D+q for q in np.linspace(0,t,nl+1)[1:]]);yd=np.linspace(-td,0,3)
def mesh(ax,solid,base):
    full=[np.sort(np.r_[x,(x[1:]+x[:-1])/2]) for x in ax];N=[len(x) for x in full];C=np.stack(np.meshgrid(*[(x[1:]+x[:-1])/2 for x in ax],indexing='ij'));keep=np.argwhere(solid(C))
    off=np.array([(0,0,0),(2,0,0),(2,2,0),(0,2,0),(0,0,2),(2,0,2),(2,2,2),(0,2,2),(1,0,0),(2,1,0),(1,2,0),(0,1,0),(1,0,2),(2,1,2),(1,2,2),(0,1,2),(0,0,1),(2,0,1),(2,2,1),(0,2,1)])
    g=2*keep[:,None]+off[None];gid=g[...,0]*N[1]*N[2]+g[...,1]*N[2]+g[...,2];u,inv=np.unique(gid,return_inverse=True)
    X=np.stack([full[0][u//(N[1]*N[2])],full[1][(u//N[2])%N[1]],full[2][u%N[2]]],1);return X,inv.reshape(gid.shape)+1+base,keep
body=lambda c:((c[0]<A+t)&(c[2]<B+t)&((c[0]>A)|(c[2]>B)|(c[1]>D)))|((c[1]<tf)&((c[0]>A)|(c[2]>B)))
X1,C1,k1=mesh([xs,ys,zs],body,0);X2,C2,k2=mesh([xs,yd,zs],lambda c:c[0]<1e9,len(X1));X=np.r_[X1,X2];C=np.r_[C1,C2];ld=[];n1=len(C1)
# faces: P6 x-, P3 y-, P1 z-, P5 y+
for e,(i,j,k) in enumerate(k1):
    cx,cy,cz=(xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2,(zs[k]+zs[k+1])/2
    if abs(xs[i]-A)<1e-9 and cz<B and cy<D: ld.append((e+1,6))
    if abs(zs[k]-B)<1e-9 and cx<A and cy<D: ld.append((e+1,1))
    if abs(ys[j]-D)<1e-9 and cx<A and cz<B: ld.append((e+1,3))
    if j==0 and cx<A+so and cz<B+so: ld.append((e+1,3))
for e,(i,j,k) in enumerate(k2):
    if j==1 and (xs[i]+xs[i+1])/2<A+so and (zs[k]+zs[k+1])/2<B+so: ld.append((n1+e+1,5))
seal=lambda X:np.where((abs(X[:,1])<1e-9)&(((abs(X[:,0]-A-so)<1e-6)&(X[:,2]<B+so+1e-6))|((abs(X[:,2]-B-so)<1e-6)&(X[:,0]<A+so+1e-6))))[0]
s1={tuple(X1[i].round(5)):i+1 for i in seal(X1)};s2={tuple(X2[i].round(5)):i+1+len(X1) for i in seal(X2)};assert set(s1)==set(s2) and s1
yb=np.argmin(np.linalg.norm(X1-[0,D+t,0],axis=1))+1
with open(f'{W}/{name}.inp','w') as g:
    g.write('*NODE,NSET=ALL\n'+''.join(f'{i+1},{x[0]:.7f},{x[1]:.7f},{x[2]:.7f}\n' for i,x in enumerate(X))+'*ELEMENT,TYPE=C3D20R,ELSET=E\n')
    for i,e in enumerate(C):g.write(f'{i+1},'+','.join(map(str,e[:12]))+',\n'+','.join(map(str,e[12:]))+'\n')
    g.write('*MATERIAL,NAME=M\n*ELASTIC\n193000,.29\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*EQUATION\n'+''.join(f'2\n{s2[q]},2,1.,{s1[q]},2,-1.\n' for q in s1)+'*BOUNDARY\n'+''.join(f'{i+1},{k+1}\n' for k in(0,2) for i in np.where(X[:,k]<1e-9)[0])+f'{yb},2\n*STEP\n*STATIC,SOLVER=SPOOLES\n*DLOAD\n'+''.join(f'{e},P{k},{-p}\n' for e,k in ld)+'*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n')
r=subprocess.run(['ccx',name],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'3'});assert 'Job finished' in r.stdout,r.stdout[-700:]
R={};cur=None
for l in open(f'{W}/{name}.frd'):
    if l.startswith(' -4'):cur=l.split()[1];R[cur]={}
    elif l.startswith(' -3'):cur=None
    elif cur and l.startswith(' -1'):R[cur][int(l[3:13])]=[float(l[13+12*i:25+12*i]) for i in range((len(l.rstrip())-13)//12)]
os.remove(f'{W}/{name}.frd');U=np.array([R['DISP'][i+1][:3] for i in range(len(X))]);S=np.array([R['STRESS'][i+1] for i in range(len(X))]);vm=np.sqrt(((S[:,0]-S[:,1])**2+(S[:,1]-S[:,2])**2+(S[:,2]-S[:,0])**2)/2+3*(S[:,3:]**2).sum(1))
n=len(X1);at=lambda q:np.argmin(np.linalg.norm(X1-np.array(q),axis=1));cl=lambda q,k:-U[at(q)][k]
def sm(q,ax): return max(vm[at(q)],vm[at([v+(t if i==ax else 0) for i,v in enumerate(q)])])
c=X1;far=(c[:,1]>tf+t)&(c[:,1]<D-t)&~((c[:,0]>A-t)&(c[:,2]>B-t));fr=(c[:,1]<=tf+1e-6)&~((c[:,0]>A-1e-6)&(c[:,2]>B-1e-6))
on=lambda v,x:abs(v-x)<1e-6
fe=fr&((on(c[:,0],A+t+w))|(on(c[:,2],B+t+w)));i=np.where(far)[0][vm[:n][far].argmax()];j=np.where(fe)[0][vm[:n][fe].argmax()]
print(name,len(X),'nodes | edge x-side %.4f z-side %.4f mm | wall x centre %.4f z centre %.4f | vM wall x centre %.1f z centre %.1f | wall max at >=1t %.1f at %s | frame outer edge %.1f at %s | frame outer corner %.1f'%(cl([A+t/2,tf/2,0],0),cl([0,tf/2,B+t/2],2),cl([A+t/2,D/2,0],0),cl([0,D/2,B+t/2],2),sm([A,D/2,0],0),sm([0,D/2,B],2),vm[i],c[i].round(0),vm[j],c[j].round(0),vm[at([A+t+w,0,B+t+w])]))
