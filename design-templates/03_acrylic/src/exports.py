import sys, json, itertools
from pathlib import Path
import build123d as bd
from cadgen import export, model
from small import ALL
from random_gen import sound, openings, props
R=Path(__file__).resolve().parent.parent
if __name__=="__main__":
    (R/"truth").mkdir(exist_ok=True)
    for f in ALL:
        if sys.argv[1:] and f.__name__ not in sys.argv[1:]: continue
        try:
            c=f(); n=c.name; a=c.build(); fl=c.fluid(); ps=list(a.children)
            assert all(p.is_valid for p in ps+[fl]); [sound(p) for p in ps+[fl]]
            ov=[(p.label,q.label) for p,q in itertools.combinations(ps+[fl],2) if sum(z.volume for g in (p.intersect(q) or []) for z in g.solids())>.01]; assert not ov,ov
            op=openings(fl,ps)
            json.dump(dict(name=n,units="mm",params=c.info,hand_calc=[dict(item=x[0],what=x[1],t=x[2],stress_MPa=round(x[3],2),deflection_mm=round(x[4],3)) for x in c.calc],parts=[dict(name=p.label,**props(p)) for p in ps],fluid=props(fl),openings=op),open(R/"truth"/f"{n}.json","w"),indent=1,ensure_ascii=False)
            export(model(a,name=n),R/"STP_solid"/f"{n}.stp"); export(model(fl,name=n+"_fluid"),R/"STP_fluid"/f"{n}_fluid.stp")
            cut=bd.Pos(1000,-1000,0)*bd.Box(2000,2000,4000); sc=[]
            for p in c.build().children:
                for s in (p-cut).solids(): s.label=p.label; s.color=p.color; sc.append(s)
            print("SECID",n[:3],model(bd.Compound(children=sc,label="sec"),name=n+"_sec").id)
            print("OK",n,c.info,"L %.2f"%(fl.volume/1e6),"open",len(op),"max %.1fMPa %.2fmm"%(max(x[3] for x in c.calc),max(x[4] for x in c.calc)),"| ".join("%s t%g %.1f/%.2f"%(x[0],x[2],x[3],x[4]) for x in c.calc),flush=True)
        except Exception as e: import traceback; print("ERR",f.__name__,repr(e)[:300]); traceback.print_exc(limit=-2)
