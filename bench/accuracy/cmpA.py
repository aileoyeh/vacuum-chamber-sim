from cmp import *; import glob
rs=[Ref(f'ccx/A_{h}.npz') for h in(14,8,6)]; ap=[App(f) for f in sorted(glob.glob('out/A_box_h*.json'),reverse=True)]
print('box face centre line, y=0: x | ref lin (in,out) h14,h8,h6 | app (in,out) fast,std,fine')
for x in(0,60,120,180,220,238,244,250,256): print(x,[tuple(np.round(r.lin([x,.5,250],[0,0,1],12),1)) for r in rs] if x<=250 else '',[tuple(np.round(a.at([x,0,256],'wall')[:2],1)) for a in ap])
