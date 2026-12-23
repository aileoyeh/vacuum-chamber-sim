# snipped-rib box: solid linearised plate stress at 1t from the junction lines, next to the rib end. CCXDIR
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from cmp import *
for n in('CShex_25_2','CShex_22_3'):
    r=Ref(os.environ['CCXDIR']+f'/{n}.npz')
    for x,y in((296,108),(299.9,104.2),(296,92),(296,100.01),(290,108)): print(n,x,y,[round(v,1) for v in r.lin([x,y,300],[0,0,1],8,r=26)])
