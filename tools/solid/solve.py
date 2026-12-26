# 由 check.mjs 呼叫:STEP 的腔壁零件 -> 合併 -> 10 節點四面體 -> CalculiX。真空側面加壓,蓋板推力分配在開口周圍的密封面
import gmsh,sys,json,os,subprocess,numpy as np
from scipy.spatial import cKDTree
W=sys.argv[1];C=json.load(open(W+'/case.json'))
def bye(m):print(json.dumps({'error':m},ensure_ascii=False));sys.exit()
P=np.array(C['P']).reshape(-1,3);T=np.array(C['T']).reshape(-1,3);F=np.array(C['F']);p=C['p'];fc=C['faces'];h=C['h']
gmsh.initialize();gmsh.option.setNumber('General.Terminal',0);o=gmsh.model.occ;o.importShapes(W+'/in.step');o.synchronize();V=gmsh.model.getEntities(3);B=[np.array(b) for b in C['wall']];keep=[]
for v in V:
    b=np.array(gmsh.model.occ.getBoundingBox(*v)).reshape(2,3)
    if not B or any(np.abs(b-w).max()<.5 for w in B):keep.append(v)
if not keep:bye('找不到對應的腔壁零件')
o.remove([v for v in V if v not in keep],recursive=True)
if len(keep)>1:o.fuse(keep[:1],keep[1:])
o.synchronize();V=gmsh.model.getEntities(3)
if len(V)!=1:bye(f'腔壁零件之間沒有完全接觸(合併後還有 {len(V)} 塊),實體模型無法計算')
vol=o.getMass(*V[0]);est=vol/(h**3)*1.9
if est>2.2e5:h*=(est/2.2e5)**(1/3)
gmsh.option.setNumber('Mesh.MeshSizeMax',h);gmsh.option.setNumber('Mesh.MeshSizeMin',h/6);gmsh.option.setNumber('Mesh.MeshSizeFromCurvature',20);gmsh.option.setNumber('Mesh.SecondOrderLinear',1);gmsh.option.setNumber('Mesh.Algorithm3D',10);gmsh.option.setNumber('General.NumThreads',3)
gmsh.model.mesh.generate(3);gmsh.model.mesh.setOrder(2)
nt,x,_=gmsh.model.mesh.getNodes();X=np.zeros((int(nt.max())+1,3));X[nt.astype(int)]=x.reshape(-1,3);E=gmsh.model.mesh.getElements(3)[2][0].reshape(-1,10).astype(int)[:,[0,1,2,3,4,5,6,7,9,8]];gmsh.finalize()
if len(np.unique(E))>420000:bye('網格太大,請用 --h 加大網格尺寸')
FN=[(0,1,2,4,5,6),(0,1,3,4,8,7),(1,2,3,5,9,8),(0,2,3,6,9,7)];A=np.concatenate([E[:,f] for f in FN]);op=np.concatenate([E[:,[j for j in range(4) if j not in f[:3]][0]] for f in FN])
k=np.sort(A[:,:3],1);_,ix,ct=np.unique(k,axis=0,return_index=True,return_counts=True);ix=ix[ct==1];S=A[ix];op=op[ix]
a,b,c=X[S[:,0]],X[S[:,1]],X[S[:,2]];n=np.cross(b-a,c-a)/2;s=np.sign(((a-X[op])*n).sum(1));n*=s[:,None];cen=(a+b+c)/3;ar=np.linalg.norm(n,axis=1);un=n/ar[:,None]
# 點到腔體表面三角形的最近距離(只查附近的三角形)
def closest(Q,tri):
    A0,B0,C0=tri[:,0],tri[:,1],tri[:,2];ab,ac,ap=B0-A0,C0-A0,Q-A0;d1=(ab*ap).sum(1);d2=(ac*ap).sum(1);bb=(ab*ab).sum(1);cc=(ac*ac).sum(1);bc=(ab*ac).sum(1);D=bb*cc-bc*bc;D[D==0]=1e-30
    v=(cc*d1-bc*d2)/D;w=(bb*d2-bc*d1)/D;inn=(v>=0)&(w>=0)&(v+w<=1);R=A0+v[:,None]*ab+w[:,None]*ac;best=np.where(inn,((Q-R)**2).sum(1),1e30)
    for p0,p1 in((A0,B0),(B0,C0),(C0,A0)):
        e=p1-p0;t=np.clip(((Q-p0)*e).sum(1)/np.maximum((e*e).sum(1),1e-30),0,1);r=p0+t[:,None]*e;d=((Q-r)**2).sum(1);m=d<best;best=np.where(m,d,best);R=np.where(m[:,None],r,R)
    return np.sqrt(best),R
# 大三角形先切細,才能用中心點找鄰近
tri=P[T];tf=F.copy();lim=max(20,h*2)
for _ in range(9):
    e=np.stack([np.linalg.norm(tri[:,(i+1)%3]-tri[:,i],axis=1) for i in range(3)],1);big=e.max(1)>lim
    if not big.any():break
    t=tri[big];i=e[big].argmax(1);r=np.arange(len(t));q0,q1,q2=t[r,i],t[r,(i+1)%3],t[r,(i+2)%3];m=(q0+q1)/2;tri=np.concatenate([tri[~big],np.stack([q0,m,q2],1),np.stack([m,q1,q2],1)]);f=tf[big];tf=np.concatenate([tf[~big],f,f])
kd=cKDTree(tri.mean(1));N=16
def near(Q):
    _,I=kd.query(Q,k=min(N,len(tri)));D=np.full(len(Q),1e9);J=np.zeros(len(Q),int);R=np.zeros_like(Q)
    for c in range(I.shape[1]):
        d,r=closest(Q,tri[I[:,c]]);m=d<D;D[m]=d[m];J[m]=I[m,c];R[m]=r[m]
    return D,J,R
D,J,_=near(cen);tn=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);tn/=np.linalg.norm(tn,axis=1)[:,None]
wet=(D<.8)&(np.abs((tn[J]*un).sum(1))>.9)
f=np.zeros_like(X)
for j in(3,4,5):np.add.at(f,S[wet,j],n[wet]*p/3) # 外部大氣壓等效成真空側往腔內拉
skin=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])/2;warn=[]
for q in C['open']:
    on=np.array(q['n']);cc=np.array(q['c']);L=P[np.array(q['v'])];near0=cKDTree(np.concatenate([L+(np.roll(L,-1,0)-L)*t for t in np.linspace(0,1,24,endpoint=False)]))
    hz=(cen-cc)@on;d,_=near0.query(cen);seal=(un@on>.95)&(np.abs(hz)<max(3,h*.3)+(0 if q['cover'] else 60))&(d<max(1.2*h,20)+(0 if q['cover'] else 60))&~wet
    if ar[seal].sum()>1:
        w=ar[seal]/ar[seal].sum()
        for j in(3,4,5):np.add.at(f,S[seal,j],-on*p*q['area']*w[:,None]/3)
    else:
        d,i=near0.query(X[np.unique(E)]);u=np.unique(E)[d<h]
        if len(u):f[u]-=on*p*q['area']/len(u)
        warn.append(1)
use=np.unique(E);net=f.sum(0);sc=p*ar[wet].sum();bal=float(np.linalg.norm(net)/sc)
if bal>.05:bye(f'受力不平衡({bal*100:.0f}%),腔壁或開口沒有完全對應')
# 剩餘的不平衡以均勻體力抵消,支承點不會有反力
f[use]-=net/len(use)
Y=X[use];g=[use[np.argmin(((Y-Y.min(0))**2).sum(1))]];g.append(use[np.argmax(((Y-X[g[0]])**2).sum(1))]);ax=X[g[1]]-X[g[0]];g.append(use[np.argmax(np.linalg.norm(np.cross(Y-X[g[0]],ax),axis=1))]);k0=int(np.argmax(np.abs(ax)));o1,o2=[i for i in range(3) if i!=k0];nn=np.cross(ax,X[g[2]]-X[g[0]]);k2=o1 if abs(nn[o1])>abs(nn[o2]) else o2
with open(W+'/j.inp','w') as z:
    z.write('*NODE,NSET=ALL\n');np.savetxt(z,np.column_stack([use,X[use]]),fmt='%d,%.8g,%.8g,%.8g');z.write('*ELEMENT,TYPE=C3D10,ELSET=E\n');np.savetxt(z,np.column_stack([np.arange(1,len(E)+1),E]),fmt='%d',delimiter=',')
    z.write(f"*MATERIAL,NAME=M\n*ELASTIC\n{C['E']},{C['nu']}\n*SOLID SECTION,ELSET=E,MATERIAL=M\n*BOUNDARY\n{g[0]},1,3\n{g[1]},{o1+1}\n{g[1]},{o2+1}\n{g[2]},{k2+1}\n*STEP\n*STATIC,SOLVER=SPOOLES\n*CLOAD\n")
    for i in use:
        for j in range(3):
            if f[i,j]:z.write(f'{i},{j+1},{f[i,j]:.8g}\n')
    z.write('*NODE FILE\nU\n*EL FILE\nS\n*END STEP\n')
r=subprocess.run(['ccx','j'],cwd=W,capture_output=True,text=True,env={**os.environ,'OMP_NUM_THREADS':'3'})
if 'Job finished' not in r.stdout:bye('CalculiX 沒有完成:'+r.stdout.strip().split('\n')[-1][:120])
U=np.zeros_like(X);sg=np.zeros((len(X),6));cur=None
for l in open(W+'/j.frd'):
    if l[:3]==' -4':cur=l.split()[1]
    elif l[:3]==' -1' and cur in('DISP','STRESS'):
        m=3 if cur=='DISP' else 6;(U if m==3 else sg)[int(l[3:13]),:m]=[float(l[13+12*i:25+12*i]) for i in range(m)]
vm=np.sqrt(((sg[:,0]-sg[:,1])**2+(sg[:,1]-sg[:,2])**2+(sg[:,2]-sg[:,0])**2)/2+3*(sg[:,3:]**2).sum(1))
# 和本工具相同的基準:以腔壁面積加權扣除整體平移轉動
sn=np.unique(S[wet]);w=np.zeros(len(X))
for j in range(3):np.add.at(w,S[wet,j],ar[wet]/3)
i=w>0;ww=w[i]/w[i].sum();c0=ww@X[i];u0=ww@U[i];r0=X[i]-c0;ur=U[i]-u0;I=np.einsum('i,ij,ij',ww,r0,r0)*np.eye(3)-np.einsum('i,ij,ik',ww,r0,r0);om=np.linalg.solve(I,(ww[:,None]*np.cross(r0,ur)).sum(0));Z=U-u0-np.cross(om,X-c0)
main=np.array([q['main'] and not q['tube'] for q in fc]);tt=np.array([q['t'] for q in fc])
umax=float(np.linalg.norm(Z[sn],axis=1).max())
# 應力取樣:表面節點依最近的主板歸類;腔內轉角線到焊趾 0、再加半個板厚,和本工具同定義
ed={}
for t in range(len(T)):
    for j in range(3):ed.setdefault(tuple(sorted((int(T[t,j]),int(T[t,(j+1)%3])))),[]).append(t)
sn1=skin/np.linalg.norm(skin,axis=1)[:,None];ln=[]
for (x0,x1),L in ed.items():
    if len(L)==2 and F[L[0]]!=F[L[1]] and abs(sn1[L[0]]@sn1[L[1]])<.9:ln.append(np.linspace(P[x0],P[x1],max(2,int(np.linalg.norm(P[x0]-P[x1])/4))))
sf=np.unique(S);D,J,R0=near(X[sf]);fj=tf[J];ok=main[fj]&(D<tt[fj]*1.05+.8)&(np.abs(np.einsum('ij,ij->i',X[sf]-R0,tn[J]))>D*.98-.3);dc=cKDTree(np.concatenate(ln)).query(R0)[0] if ln else np.full(len(sf),1e9)
def where(m):
    if not m.any():return ''
    q=np.where(m)[0];i=q[np.argsort(vm[sf][q])[-max(1,len(q)//1000)]];x=X[sf[i]];hole=min((float(np.linalg.norm(np.cross(x-np.array(o['c']),o['n']))-np.sqrt(o['area']/np.pi)) for o in C['open'] if not o['cover'] and np.linalg.norm(x-np.array(o['c']))<400),default=1e9)
    return f"{fc[fj[i]]['name']}({','.join(str(int(round(c))) for c in x)})"+('，在開孔邊緣' if abs(hole)<h*.8 else '')
far_hole=np.ones(len(sf),bool)
for o in C['open']:
    if not o['cover']:
        y=X[sf]-np.array(o['c']);far_hole&=~((np.linalg.norm(np.cross(y,o['n']),axis=1)<np.sqrt(o['area']/np.pi)*2.2)&(np.abs(y@np.array(o['n']))<150))
v=vm[sf];pick=lambda m:float(np.percentile(v[m],99.9)) if m.any() else 0.
print(json.dumps({'nodes':int(len(use)),'u':umax,'far':pick(ok&(dc>=tt[fj]/2)),'toe':pick(ok&(dc>=min(2,h*.2))),'balance':round(bal,5),'uat':[int(round(c)) for c in X[sn[int(np.argmax(np.linalg.norm(Z[sn],axis=1)))]]],'at':where(ok&(dc>=tt[fj]/2)),'hole':pick(ok&(dc>=tt[fj]/2)&~far_hole),'clear':pick(ok&(dc>=tt[fj]/2)&far_hole)}))
