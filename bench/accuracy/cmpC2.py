from cmp import *
r=Ref('ccx/Chex_22_3.npz')
# solid: largest linearised plate stress at distance d from the mid-plane junction lines (wall corner x=304, rib plane y=100)
for d in(4,8,12): print('d',d,'max vM at (304-d, 100+-d):',[tuple(round(v,1) for v in r.lin([304-d if 304-d<300 else 299.9,y,300],[0,0,1],8,r=26)) for y in(100+max(d,4.2),100-max(d,4.2))],' along corner y=200:',tuple(round(v,1) for v in r.lin([min(304-d,299.9),200,300],[0,0,1],8,r=26)))
