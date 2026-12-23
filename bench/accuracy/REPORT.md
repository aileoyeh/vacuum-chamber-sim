# Accuracy audit of the snapshot (SUS304, 0.101325 MPa)
References: CalculiX 2.21. Solids = 1/8 models with C3D20 (`ref_hex.py`) or C3D10 (`ref_solid.py`); shells = S6 full mid-surface models (`ref_shell.py`, linear *BUCKLE, no follower load). App side = snapshot modules via `app.mjs`. "Linearised" = membrane+bending through the plate, von Mises (vM) at the faces.
Reference uncertainty (from its own refinement): deflection about 1 %, stress away from junctions about 1 %, box/cylinder lambda <1 %, ribbed-box lambda at least 7 % (still falling).

## 1 FEM comparison (app std / fine)
| case | quantity | reference series -> last | app |
|---|---|---|---|
| A box 500, t12 | deflection | .2781/.2828/.2840 | .2920/.2915 (+3 %) |
| | centre vM in/out | 23.5/25.9 | 24.1/26.5, 24.0/26.5 (+2 %) |
| | edge, 6 mm inside the inner face line | 41.7/41.2 | 43.4/40.3, 43.0/39.9; app peak at the mid-surface corner 51-52 |
| | lambda | 226.4/225.2 | 219.7/218.8 (-3 %) |
| B cylinder R200 L500 t5, ends t20 | deflection | solid .0602/.0608; shell .0667/.0671 | .0663/.0665 (+9 % vs solid, -1 % vs shell) |
| | lambda without follower load | 79.3/78.8 | 79.0/79.0; with follower load (app default) 74.8/74.9 |
| C box 600 t8, ribs 50x8 at +-100 on all axes (ribs entered by hand) | deflection | solid .1445/.1465/.1470; shell .1523/.1545 | .1333 fast/.1427/.1447/.1489 (h16) |
| | peak vM (singular) | 62.6/87.4/99.3 | 39.5 fast/58.0/66.4/88.3 (h16) |
| | wall vM at 1t from junctions | 45.0 | 28.6 fast/38.9/43.3 |
| | rib outer edge, mid-span (z=356) | 31.6 | 26.7/28.1/29.8 (h16) |
| | lambda (local rib buckling) | 218/203 | 249.6 fast/241/230/222 (h17) |
| C1 same box, 3 rings normal to X | deflection | solid 2.502/2.527; shell 2.518/2.531/2.539 | 2.586/2.581 (+2 %) |
| | lambda | 65.3/65.2 (one h=32 run also gave 7.99, treated as a solver artefact because h=45 and h=37 do not show it) | 63.5/63.1 |
| D box 500 t10, nozzle ID150 t3 | X-face centre | .4637/.4725/.4737 | .4879/.4873 (+3 %) |
| | nozzle root, linearised | 121.5/119.9 at z=261 | 122.2/121.8 reported as local |
| | wall beside the hole r=83.5 | 30.7/28.9 | 34.1/34.3 (+11-19 %, conservative) |

Rib ring corner (case C, tip y=z=356): reference 2 MPa, app 31-33 MPa at every mesh, and this tip was the reported rib maximum on fast. The true rib maximum near the tip is about 34 MPa, on the outer edge at y=296. Case C1 also reports its rib maximum at the tip (fast, std); its reference was not sampled there.

## 2 Convergence fast/std/fine
| file | main | rib | nozzle | deflection | lambda | fillet2 rib weld util.* |
|---|---|---|---|---|---|---|
| W/S02 | 51.2/60.3/54.0 | 36.5/36.3/38.4 | 40.1/41.3/39.9 | .167/.173/.177 | 204/205/197 | .162/.183/.207 |
| W/S06 | 45.7/63.3/80.6 | 44.3/52.0/58.6 | 14.3/14.4/15.1 | .417/.406/.427 | 91/86/82 | .319/.368/.482 |
| user.step | 427/364/381 | 242/236/248 | - | 1.505/1.527/1.627 | 52/50/47 | 1.21/1.42/1.47 |
| ten/04 | 19.1/17.8/17.3 | - | 27.3/25.5/24.7 | .0408/.0413/.0406 | 122/121/121 | - |
*leg 5, eff 1, ratio 1: my settings, not the app default.

Prototype hot-spot value (`hotspot.mjs`, max at >=1t from every junction line, walls on main faces only):
C 28.6/38.9/43.3; S06 37.0/43.7/49.9; S02 38.6/40.5/38.0; user 145/139/165 (its 364-427 MPa headline sits on a non-main face, so this row does not cover it). At 1.5t: C 27.4/33.1/33.8; S06 33.9/37.1/39.2; S02 35.3/35.2/31.6; user 132/132/153. Better than the peak, still not converged on S06 without local refinement.

## 3 Formulas (`formulas.mjs`, `ode.py`)
* weldEval full: N/t = S gives 0.667; pure bending 1.5S gives 1.000.
* fillet2 leg 5, N=1000: 1.254. With 0.55*S on leg area (my recollection of ASME UW-18(d); code text not retrieved) 1.330; with 0.3*550 MPa on the throat (AISC style) 0.857.
* fillet1 leg 5, M=500: 1.065; elastic 6M/a^2 gives 2.129, plastic 4M/a^2 would give 1.42. Eccentricity of N about the plate centre is not added.
* coverEval stress: round and rectangular agree with theory/Navier series. Rectangular deflection fit vs Roark at a/b 1.2,1.4,1.6,1.8,2,3,4,5: -2,-6,-11,-14,-16,-18,-16,-14 %.
* Pump-down against scipy LSODA: 25751 vs 25446 s, 99.0 vs 96.9 s (app 1-2 % long). Mean instead of inlet pressure in the viscous term: 103.2 s for the long thin pipe (app 4 % short).
* Molecular conductance vs Clausing: L/d=5 191 vs 174 (+10 %), L/d=1 519 vs 468 (+11 %), L/d=0.1 846 vs 828 (+2 %).

## 4 Assumptions
* Pressure resultant / area <= 4e-16 on all six files checked: closed and self-balanced. Supports are statically determinate, so they add no stress.
* Pressure on the mid-surface instead of the wetted face: load +4.9 % (case A). Enclosed mid-surface volume / inner volume: user 1.04, S04 1.05, 04 1.08, S06 1.10, ten/09 1.12, S03 1.16.
* Rectangular doors (`door.mjs`, std): rigid plate vs plate removed with its load put on the opening edge (parabolic per side). Flange thickening is absent from both.
| file | main | p99.9 | wall deflection |
|---|---|---|---|
| ten/09 | 22.6 -> 29.0 | 19.0 -> 28.6 | .091 -> .160 |
| W/S03 | 35.2 -> 39.0 | 20.1 -> 20.5 | .081 -> .083 |
| W/S06 | 63.3 -> 68.0 | 41.3 -> 44.5 | .426 -> .446 |
| user | 364 -> 381 | 201 -> 224 | 1.527 -> 1.703 |
`sens.mjs`/`sens.txt` (soft cap) is superseded: a soft cap still puts a clamped-edge moment on the wall.
* One-piece ring ribs: C and C1 return ribs=[] and warnings=[].
