# line forces N,T (N/mm) between rib (plane x=100) and plate face z=308 from the solid model, vs y
import numpy as np;from scipy.interpolate import LinearNDInterpolator
d=np.load('ccx/Chex_22_3.npz');X,S=d['X'],d['S'];m=(X[:,0]>95)&(X[:,0]<105)&(X[:,2]>306)&(X[:,2]<316);f=LinearNDInterpolator(X[m]*[1,.2,1],S[m][:,[2,4]])
r=[]
for z in(308.01,310.5):
    for y in(10,50,85,110,150,200,250,270,280,285,290,295,299,303,306): 
        q=np.array([f([x,y*.2,z])[0] for x in np.linspace(96.05,103.95,17)]);r.append((z,y,*(np.trapezoid(q,dx=7.9/16,axis=0))))
for a in r:print('z %.1f y %d  N %.1f  T %.1f'%a)
