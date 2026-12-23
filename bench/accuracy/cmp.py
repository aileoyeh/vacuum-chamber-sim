# python3 cmp.py <ref npz> <app dump json> : profiles of surface vM (linearised over the thickness in the solid) and normal displacement
import numpy as np,json,sys
from scipy.interpolate import LinearNDInterpolator
from scipy.spatial import cKDTree
from numpy.linalg import lstsq
class Ref:
    def __init__(s,f): d=np.load(f); s.X,s.U,s.S,s.k=d['X'],d['U'],d['S'],cKDTree(d['X'])
    def at(s,p,F,r=30):
        i=s.k.query_ball_point(p,r); i=np.array(i); return LinearNDInterpolator(s.X[i],F[i])
    def lin(s,p0,n,t,m=11,r=None):
        # p0 on inner face, n outward unit; returns vM inner,outer of linearised stress, vM actual surface
        z=np.linspace(.02,.98,m); pts=np.array([np.array(p0)+np.array(n)*t*q for q in z]); q=np.array([s.at(pts[m//2],s.S,r or max(1.6*t,25))(p)[0] for p in pts])
        w=np.gradient(z); w/=w.sum(); M=(w[:,None]*q).sum(0); xi=2*z-1; B=(w[:,None]*q*xi[:,None]).sum(0)/(w*xi*xi).sum()
        vm=lambda a:float(np.sqrt(((a[0]-a[1])**2+(a[1]-a[2])**2+(a[2]-a[0])**2)/2+3*(a[3:]**2).sum())); return vm(M-B),vm(M+B)
class App:
    def __init__(s,f): d=json.load(open(f)); s.P=np.array(d['P']).reshape(-1,3); s.T=np.array(d['T']).reshape(-1,3); s.R=np.array(d['R']); s.reg=d['reg']; s.o=np.array(d['sOut']).reshape(-1,3); s.i=np.array(d['sIn']).reshape(-1,3); s.U=np.array(d['U']).reshape(-1,3); s.c=s.P[s.T].mean(1)
    def at(s,p,kind):
        p=np.array(p,float); idx=np.array([k for k in np.argsort(((s.c-p)**2).sum(1))[:80] if s.reg[s.R[k]].startswith(kind)]); best=None
        for e in idx:
            a,b,c=s.P[s.T[e]]; A=np.c_[b-a,c-a]; l=lstsq(A,p-a,rcond=None)[0]; L=np.array([1-l.sum(),*l]); d=np.linalg.norm(a+A@l-p); q=-min(L.min(),0)*30+d
            if best is None or q<best[0]: best=(q,e,np.clip(L,0,1))
        _,e,L=best; L=L/L.sum(); return s.i[e]@L,s.o[e]@L,s.U[s.T[e]].T@L
