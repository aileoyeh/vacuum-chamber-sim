"""python exports.py [s01 ...] : STP_weldment (fused), STP_plates (each sheet a solid), STP_fluid."""
import sys, itertools
from pathlib import Path
import build123d as bd
from cadgen import export, model
from designs import ALL
R = Path(__file__).resolve().parent.parent
if __name__=="__main__":
    for f in ALL:
        if sys.argv[1:] and f.__name__ not in sys.argv[1:]: continue
        c=f(); n=c.name; a=c.build(); V=sum(p.volume for p in a.children); fl=c.fluid()
        ov=[(p.label,q.label) for p,q in itertools.combinations(list(a.children)+[fl],2) if sum(z.volume for g in (p.intersect(q) or []) for z in g.solids())>.01]
        pl,rest=c.plate_set(a); vp=sum(p.volume for p in pl)
        print("CHK",n,"valid",all(p.is_valid for p in list(a.children)+[fl]+pl),"overlap",ov,"plates",len(pl),"left",len(rest),"vol ratio %.6f"%(vp/V),"kg %.0f"%(V*7.93e-6),flush=True)
        export(model(a,name=n), R/"STP_weldment"/f"{n}.stp")
        export(model(bd.Compound(children=pl,label=n+"_plates"),name=n+"_plates"), R/"STP_plates"/f"{n}_plates.stp")
        export(model(fl,name=n+"_fluid"), R/"STP_fluid"/f"{n}_fluid.stp")
        k=bd.Pos(2000,-2000,0)*bd.Box(4000,4000,6000); out=[]
        for p in c.build().children:
            for s in (p-k).solids(): s.label=p.label; s.color=p.color; out.append(s)
        print("SECID",n[1:3],model(bd.Compound(children=out,label="sec"),name=n+"_sec").id,flush=True)
