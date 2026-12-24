"""Rewrites every deliverable: STP/<name>.stp and STP_fluid/<name>_fluid.stp. Optional args: c01 c02 ..."""
import sys
from pathlib import Path
from cadgen import export, model
from chambers import ALL
R = Path(__file__).resolve().parent.parent
if __name__ == "__main__":
    for f in ALL:
        k = f.__name__
        if sys.argv[1:] and k not in sys.argv[1:]: continue
        c = f(); n = c.name
        export(model(c.build(), name=n), R/"STP"/f"{n}.stp"); export(model(c.fluid(), name=n+"_fluid"), R/"STP_fluid"/f"{n}_fluid.stp")
