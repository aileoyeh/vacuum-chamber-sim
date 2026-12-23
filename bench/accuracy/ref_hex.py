# second, structured reference for axis-aligned cases: graded C3D20 hexes in an octant. python3 ref_hex.py A|C|C1 <h_plate> <layers> [c3d20r]
import numpy as np,subprocess,os,sys,json,time
case,h,nl=sys.argv[1],float(sys.argv[2]),int(sys.argv[3]); ty='C3D20R' if len(sys.argv)>4 else 'C3D20'
W=os.environ.get('CCXDIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)),'ccx'); E0,NU,P=193000.,.29,.101325; name=f'{case}hex_{h:g}_{nl}'
def seg(a,b,h0,h1):  # graded points a..b, end sizes h0,h1
    n=max(1,int(np.ceil(2*(b-a)/(h0+h1)))); r=(h1/h0)**(1/max(1,n-1)); w=r**np.arange(n); return list(a+(b-a)*np.cumsum(w)/w.sum())
def line(br,hs,hf):  # breakpoints, small size at breakpoints flagged 1
    x=[br[0][0]]
    for (a,fa),(b,fb) in zip(br,br[1:]):
        if fa and fb and b-a<20: x+=list(np.linspace(a,b,nl+1)[1:]); continue
        if fa and fb: m=(a+b)/2; x+=seg(a,m,hf,hs)+seg(m,b,hs,hf)
        else: x+=seg(a,b,hf if fa else hs,hf if fb else hs)
    return np.array(x)
a,t=(250,12) if case=='A' else (300,8); hf=t/nl*1.3
if case=='A': ax=[line([(0,0),(a,1),(a+t,1)],h,hf)]*3; solid=lambda c:(np.max(c,0)<a+t)&(np.max(c,0)>a)
elif case in('C','CS'):
    ax=[line([(0,0),(96,1),(104,1),(a,1),(a+t,1),(a+t+50,0)],h,hf)]*3
    solid=lambda c:(np.max(c,0)>a)&((np.max(c,0)<a+t)|np.any((c>96)&(c<104),0))
    if case=='CS': full_=solid; solid=lambda c:full_(c)&(np.sum(c>a+t,0)<2)  # ribs end at the outer wall corner, no corner square
else:
    l=line([(0,0),(a,1),(a+t,1),(a+t+50,0)],h,hf); ax=[line([(0,1),(4,1),(196,1),(204,1),(a,1),(a+t,1)],h,hf),l,l]
    solid=lambda c:(np.max(c,0)>a)&(c[0]<a+t)&((np.max(c,0)<a+t)|(c[0]<4)|((c[0]>196)&(c[0]<204)))
full=[np.sort(np.r_[x,(x[1:]+x[:-1])/2]) for x in ax]; N=[len(x) for x in full]; n=[len(x)-1 for x in ax]
C=np.stack(np.meshgrid(*[(x[1:]+x[:-1])/2 for x in ax],indexing='ij')); keep=np.argwhere(solid(C))
off=np.array([(0,0,0),(2,0,0),(2,2,0),(0,2,0),(0,0,2),(2,0,2),(2,2,2),(0,2,2),(1,0,0),(2,1,0),(1,2,0),(0,1,0),(1,0,2),(2,1,2),(1,2,2),(0,1,2),(0,0,1),(2,0,1),(2,2,1),(0,2,1)])
ijk=2*keep[:,None,:]+off[None]; gid=ijk[...,0]*N[1]*N[2]+ijk[...,1]*N[2]+ijk[...,2]; u,inv=np.unique(gid,return_inverse=True); C=inv.reshape(gid.shape)+1
X=np.stack([full[0][u//(N[1]*N[2])],full[1][(u//N[2])%N[1]],full[2][u%N[2]]],1)
# ccx C3D20 faces: P1 z-,P2 z+,P3 y-,P4 x+,P5 y+,P6 x-
ks=set(map(tuple,keep)); fs=[]; F=[0]*3
for e,q in enumerate(keep):
    for k,pf in((0,6),(1,3),(2,1)):
        if q[k]>0 and abs(ax[k][q[k]]-a)<1e-9 and all(ax[j][q[j]+1]<=a+1e-9 for j in range(3) if j!=k): fs.append((e+1,pf)); F[k]+=np.prod([ax[j][q[j]+1]-ax[j][q[j]] for j in range(3) if j!=k])
with open(f'{W}/{name}.inp','w') as g:
    g.write('*NODE,NSET=ALL\n'+''.join(f'{i+1},{x[0]:.9g},{x[1]:.9g},{x[2]:.9g}\n' for i,x in enumerate(X))+f'*ELEMENT,TYPE={ty},ELSET=E\n')
    for i,e in enumerate(C): g.write(f'{i+1},'+','.join(map(str,e[:12]))+',\n'+','.join(map(str,e[12:]))+'\n')
    g.write(f'*MATERIAL,NAME=M\n*ELASTIC\n{E0},{NU}\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*BOUNDARY\n'+''.join(f'{i+1},{k+1}\n' for k in range(3) for i in np.where(X[:,k]<1e-9)[0])+'*STEP\n*STATIC,SOLVER=SPOOLES\n*DLOAD\n'+''.join(f'{e},P{k},{-P}\n' for e,k in fs)+'*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n')
print(name,len(X),'nodes',len(C),'el, load',F,flush=True); t0=time.time(); r=subprocess.run(['ccx',name],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'3'})
if 'Job finished' not in r.stdout: print(r.stdout[-800:]); sys.exit(1)
D={}; cur=None
for l in open(f'{W}/{name}.frd'):
    if l.startswith(' -4'): cur=l.split()[1]; D[cur]={}
    elif l.startswith(' -3'): cur=None
    elif cur and l.startswith(' -1'): D[cur][int(l[3:13])]=[float(l[13+12*i:25+12*i]) for i in range((len(l.rstrip())-13)//12)]
U=np.array([D['DISP'][i+1][:3] for i in range(len(X))]); S=np.array([D['STRESS'][i+1] for i in range(len(X))]); vm=np.sqrt(((S[:,0]-S[:,1])**2+(S[:,1]-S[:,2])**2+(S[:,2]-S[:,0])**2)/2+3*(S[:,3:]**2).sum(1)); np.savez(f'{W}/{name}.npz',X=X,U=U,S=S,vm=vm); os.remove(f'{W}/{name}.frd'); os.remove(f'{W}/{name}.inp')
m=np.linalg.norm(U,axis=1); print(json.dumps(dict(name=name,t=round(time.time()-t0),umax=round(float(m.max()),5),uAt=X[m.argmax()].tolist(),vmax=round(float(vm.max()),2),vAt=X[vm.argmax()].round(2).tolist())))
