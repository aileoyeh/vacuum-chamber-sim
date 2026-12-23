import sys,json,numpy as np
from scipy.integrate import solve_ivp
c=json.loads(sys.argv[1])
def run(mean):
    def C(P,Pp,legs):
        r=0
        for d,l in legs:
            D,L=d/10,l/10; Pm=(P+Pp)/2 if mean else P; x=l/d; le=x*(1+1/(3+6*x/7)); r+=1/(11.6*np.pi*D*D/4/(1+.75*le)+1.35*Pm*D**4/(L+1.33*D))
        return 1/r
    legs=[(c['dPort'],c['lPort'])]+[(x['d'],x['L']) for x in c['legs']]
    def f(t,y,hv):
        P=y[0]; S,pu=(c['S2'],c['ult2']) if hv else (c['S1']/3.6,c['ult1']); Pp=P
        for _ in range(40 if mean else 1):
            k=C(P,Pp,legs); Pp=.5*Pp+.5*(k*P+S*pu)/(k+S)
        Se=1/(1/S+1/C(P,Pp,legs)); return [(-Se*(P-pu)+c['q']*c['A']*1e3*3600/max(t,60)+c['leak'])/c['V']]
    ev=lambda lim:(lambda t,y,hv:y[0]-lim)
    t0,y0,tsw=0,[101325.],None
    if c['hv']:
        e=ev(c['sw']); e.terminal=True; s=solve_ivp(f,(0,1e6),y0,'LSODA',args=(False,),events=e,rtol=1e-8,atol=1e-12); tsw=t0=s.t[-1]; y0=[s.y[0,-1]]
    e=ev(c['target']); e.terminal=True; s=solve_ivp(f,(t0,1e6),y0,'LSODA',args=(c['hv'],),events=e,rtol=1e-8,atol=1e-12); return dict(t=s.t[-1],sw=tsw,hit=s.status==1)
print('  scipy, same formulas',run(False),'\n  scipy, mean pressure',run(True))
