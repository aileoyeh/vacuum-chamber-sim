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

# Round 2 (branch accuracy)
Solver output of the references is not in git: `ref_*.py` rebuild it into `ccx/` (or $CCXDIR). Before = commit a231fa9, after = this branch; `table.mjs` + `compare.mjs` make the tables, inputs are app-like defaults, not the exact UI defaults (ports are blanks, no flange assigned).

## What changed
* Doors (`fem.js:doorLoad`): stiffness x1e-6, pressure moved to the opening edge. Reference `ref_door.py` (separate S6 door, normal coupling only): edge closing .3165 vs .3140 mm, wall centre 11.84 vs 11.96, back 9.81 vs 9.88 MPa. Flange thickening round the opening is not modelled, so this errs on the flexible side.
* `summarize`: main/rib at (other plate)/2 + (own t)/2 from the junction = 1t for equal plates; joint at the weld toe = (other plate)/2; raw nodal peak only in the hint text.
* `weldEval`: plate-end check for every type. Line force averaged over max(50 mm, 2t). On the ribbed box the solid gives about 160 N/mm over the 25 mm next to the corner (`Chex_22_3`, trapezoid by hand), the app 164-168.
* `remesh.js`: refinement at rib/corner points, 4+ layers, quadrilateral corner patch.

## Does the new stress hide an overstress?
Elastic-perfectly plastic solids, Sy 205, small displacement (`ref_limit.py`, coarse 1-layer mesh). The pressure the new criterion permits was compared with the highest pressure carried:
| case | permitted by main <= Sy/1.5 (and joint <= Sy) | carried in the plastic run without collapse | margin |
|---|---|---|---|
| ribbed box | .29 MPa | .90 | > 3 |
| ring box C1 | .11 MPa | .40 | > 3.5 |
| plain box 500 t12 | about .32 MPa (estimated from the round 1 value at 1t) | .90 | > 2.8 |
Limits: three box geometries, static, one coarse mesh each; not fatigue, not buckling, not brittle or heat-softened material.

## fast
| file | main | rib | joint(t/2) | raw peak | nozzle | defl | lambda | weld | fails |
|---|---|---|---|---|---|---|---|---|---|
| W/S02_cube600_front_door | 51.1→40.1 | 36.5→39.3 | 48.7 | 58.7 | 40.1→40.2 | 0.167→0.170 | 204→194 | 0.40→0.55 rib1#1 | - → - |
| W/S06_vertical_carrier_inline | 46.1→47.2 | 43.4→50.0 | 55.9 | 70.3 | 14.2→14.7 | 0.425→0.422 | 91→81 | 0.81→1.46 rib0#1 | - → weld |
| ten/04_cylinder_flat_lid_D400 | 19.1→16.7 | 0.0→0.0 | 18.1 | 19.1 | 27.3→27.3 | 0.041→0.041 | 122→122 | 0.12→0.22 seam0_6 | - → - |
| user | 426.9→305.5 | 241.6→280.6 | 342.6 | 400.5 | 0.0→0.0 | 1.505→1.648 | 52→41 | 3.03→2.40 rib2#1 | yield,defl,weld → yield,joint,defl,weld,win |
| ribbox | 39.5→51.0 | 32.7→34.0 | 64.7 | 78.3 | 0.0→0.0 | 0.133→0.153 | 250→208 | 0.38→0.56 rib0#0 | - → - |

## std
| file | main | rib | joint(t/2) | raw peak | nozzle | defl | lambda | weld | fails |
|---|---|---|---|---|---|---|---|---|---|
| W/S01_cube400_front_door | 34.2→23.2 | 24.8→25.5 | 27.5 | 34.0 | 39.9→39.9 | 0.096→0.097 | 317→313 | 0.22→0.33 seam6_8 | - → - |
| W/S02_cube600_front_door | 60.3→37.8 | 36.3→39.4 | 46.0 | 54.2 | 41.3→41.6 | 0.173→0.175 | 205→195 | 0.46→0.54 rib1#1 | - → - |
| W/S03_loadlock_slit336 | 35.4→23.9 | 27.3→24.0 | 24.8 | 30.5 | 17.1→17.2 | 0.074→0.076 | 319→308 | 0.27→0.26 rib1#0 | - → - |
| W/S04_pass_through_double_door | 59.0→38.2 | 30.1→28.5 | 50.0 | 66.3 | 12.9→13.2 | 0.106→0.122 | 298→267 | 0.54→0.67 rib1#1 | - → - |
| W/S05_inline_process_module | 75.5→58.3 | 63.2→65.4 | 69.1 | 80.2 | 35.3→35.4 | 0.356→0.361 | 94→91 | 0.66→0.81 rib0#1 | - → - |
| W/S06_vertical_carrier_inline | 63.7→53.0 | 50.4→50.7 | 66.2 | 79.5 | 14.3→14.7 | 0.411→0.425 | 86→81 | 0.92→1.47 rib0#1 | - → weld |
| W/S07_long_buffer_2000 | 71.4→58.5 | 55.7→60.4 | 71.5 | 84.5 | 30.2→30.4 | 0.279→0.285 | 107→100 | 0.61→0.91 rib2#1 | - → - |
| W/S08_cassette_elevator | 84.7→55.3 | 38.1→37.0 | 68.9 | 81.5 | 26.6→27.0 | 0.106→0.108 | 222→208 | 0.45→0.48 rib2#0 | - → - |
| W/S09_vacuum_oven_shelf_800 | 47.7→35.3 | 27.2→29.5 | 40.9 | 48.6 | 9.6→9.7 | 0.131→0.135 | 232→221 | 0.47→0.71 rib1#2 | - → - |
| W/S10_square_transfer_4side | 55.1→33.8 | 60.3→57.3 | 58.0 | 67.1 | 17.0→20.3 | 0.397→0.409 | 104→100 | 0.62→1.06 rib1#0 | - → weld |
| ten/01_billet_box_300 | 3.1→2.2 | 0.0→0.0 | 2.2 | 3.1 | 0.0→0.0 | 0.002→0.002 | 29725→29725 | 0.02→0.02 seam5_9 | - → - |
| ten/02_billet_process_300mm | 3.2→2.9 | 0.0→0.0 | 2.9 | 3.2 | 0.3→0.3 | 0.007→0.007 | 2499→2499 | 0.02→0.02 seam0_4 | - → - |
| ten/03_billet_CF100_cube | 0.0→0.0 | 0.0→0.0 | 0.0 | 0.0 | 0.2→0.2 | 0.000→0.000 | 15228→15228 | 0.00→0.00 seam0_1 | - → - |
| ten/04_cylinder_flat_lid_D400 | 17.8→14.4 | 0.0→0.0 | 16.7 | 17.8 | 25.5→25.5 | 0.041→0.041 | 121→121 | 0.12→0.21 seam0_6 | - → - |
| ten/05_cylinder_dished_heads_D600 | 24.3→21.1 | 0.0→0.0 | 22.7 | 24.3 | 33.1→33.1 | 0.049→0.049 | 46→46 | 0.06→0.30 seam0_3 | - → - |
| ten/06_loadlock_300mm | 6.7→6.0 | 0.0→0.0 | 6.7 | 6.7 | 0.0→0.0 | 0.012→0.012 | 4322→4322 | 0.11→0.04 seam21_27 | - → - |
| ten/07_hex_transfer_module | 9.9→8.4 | 0.0→0.0 | 8.4 | 9.9 | 0.0→0.0 | 0.062→0.062 | 2483→2483 | 0.06→0.06 seam0_4 | - → - |
| ten/08_inline_carrier_chamber | 33.0→21.1 | 40.3→43.4 | 43.4 | 43.4 | 25.9→26.0 | 0.222→0.223 | 324→324 | 0.38→0.43 rib2#1 | - → - |
| ten/09_box_front_door_500 | 22.6→29.0 | 0.0→0.0 | 29.0 | 29.0 | 35.8→39.9 | 0.089→0.154 | 464→197 | 0.14→0.19 seam11_12 | - → - |
| ten/10_spherical_UHV_D400 | 11.0→9.5 | 0.0→0.0 | 10.5 | 11.0 | 17.9→17.9 | 0.008→0.008 | 186→186 | 0.03→0.14 seam2_26 | - → - |
| user | 364.2→306.9 | 236.2→289.9 | 337.8 | 384.1 | 0.0→0.0 | 1.527→1.674 | 50→39 | 3.55→2.56 rib2#1 | yield,defl,weld → yield,joint,defl,weld,win |
| ribbox | 58.0→48.3 | 34.3→34.7 | 67.0 | 90.6 | 0.0→0.0 | 0.143→0.155 | 241→212 | 0.49→0.56 rib0#0 | - → - |

## fine
| file | main | rib | joint(t/2) | raw peak | nozzle | defl | lambda | weld | fails |
|---|---|---|---|---|---|---|---|---|---|
| W/S02_cube600_front_door | 54.0→36.7 | 38.4→39.5 | 44.4 | 60.2 | 39.9→40.0 | 0.177→0.178 | 197→195 | 0.52→0.58 rib1#1 | - → - |
| W/S06_vertical_carrier_inline | 80.8→51.7 | 58.1→50.2 | 65.5 | 84.7 | 15.0→14.9 | 0.428→0.444 | 82→80 | 1.21→1.47 rib0#1 | weld → weld |
| ten/04_cylinder_flat_lid_D400 | 17.3→14.5 | 0.0→0.0 | 16.4 | 17.3 | 24.7→24.7 | 0.041→0.041 | 121→121 | 0.13→0.20 seam0_6 | - → - |
| user | 380.8→308.8 | 248.0→308.4 | 345.2 | 387.8 | 0.0→0.0 | 1.627→1.684 | 47→39 | 3.67→2.67 rib2#1 | yield,defl,weld → yield,joint,defl,weld,win |
| ribbox | 66.4→46.8 | 40.1→34.9 | 68.6 | 100.1 | 0.0→0.0 | 0.145→0.156 | 230→212 | 0.56→0.57 rib0#0 | - → - |


# Round 3 (merged master 188e6ce)
## Door frame: `ref_frame.py` (C3D20R quarter solid, separate door tied to the frame in the normal direction only, seal 15 mm from the opening edge) against `frame.mjs`
No ribs. Reference changes < 1 % on refinement (wall centre z 2 %, wall max 4 %). Seal at the outer part of the flange instead: edge -4 to -22 %, wall +1 to +6 %.
| | solid | merged code | at real offset | no frame | old rigid door |
|---|---|---|---|---|---|
| thick (500x500, t20, frame 40x22): edge closing | .0294 | .0321 (+9 %) | .0311 | .157 | .001 |
| wall-centre deflection | .0861 | .0891 (+3 %) | .0886 | .104 | .072 |
| wall-centre vM | 11.4 | 11.6 | 11.5 | 12.4 | 10.5 |
| wall max >=1t from junctions | 14.9 | 17.9 (+20 %) | 17.8 | 27.4 | 20.6 |
| frame outer edge vM | 13.3 | 11.6 (-13 %) | 11.8 | - | - |
| thin (800x600, t10, frame 40x26): edge closing, long side | .633 | .664 (+5 %) | .630 | 9.76 | .001 |
| wall-centre deflection, long side | 2.309 | 2.371 (+3 %) | 2.342 | 5.21 | 1.76 |
| wall-centre vM, long side | 77.1 | 77.5 | 76.9 | 103 | 72.3 |
| wall max >=1t | 126.5 | 135.9 (+7 %) | 135.6 | 245 | 154 |
| frame outer edge vM | 82.5 | 70.8 (-14 %) | 70.1 | - | - |
Four strips over the frame width instead of two: outer edge 12.4 (-7 %) and 77.2 (-6 %). "Edge closing" is half the approach of opposite sides.

## Rib ends: `snip.mjs`, `round3_copy.py` (experimental copy), std mesh
STEP sections: the S06 ring rib ends at the outer wall corner on each face, 50x50 chamfer, corner square empty. S10 has only single-face ribs, stopping at the inner face of the 45 mm walls with 40x40 chamfers: there is no corner to connect. The shell strip cannot end exactly there, so "stopped" starts one mesh node further in, which overstates the gap; read it as a bound.
| | main | rib | deflection | lambda | weld: node value | 2t | 50 mm | 100 mm pitch |
|---|---|---|---|---|---|---|---|---|
| S06 connected | 49.2 | 52.9 | .424 | 81 | 2.01 | 2.01 | 1.47 | .84 |
| S06 stopped + chamfer | 88.6 | 70.8 | .541 | 64 | 2.42 | 2.42 | 1.56 | .81 |
| S10 connected | 34.7 | 57.4 | .412 | 100 | 1.06 | 1.06 | 1.05 | .44 |
| S10 stopped + chamfer | 68.3 | 59.2 | .437 | 97 | 2.12 | 1.84 | 1.06 | .61 |
Node value = the force of one node over its own mesh length, so it is not mesh-independent.
Solid check of the stopped corner (`ref_hex.py CS`, ribbed box): deflection .225 vs .249 app (+11 %), rib 47.9 vs 48.8, against .147 and about 34 when connected.

`round3_ribs.patch` detects the empty corner square and drops the corner patch (chamfer ignored); also 4 strips in the frame. Before -> after on std:
| file | main | rib | joint(t/2) | raw peak | nozzle | defl | lambda | weld | fails |
|---|---|---|---|---|---|---|---|---|---|
| W/S01_cube400_front_door | 23.7→25.9 | 25.5→25.2 | 31.0 | 36.4 | 40.2→40.4 | 0.097→0.096 | 313→318 | 0.32→0.32 seam6_8 | - → - |
| W/S02_cube600_front_door | 37.1→40.6 | 39.3→38.6 | 48.0 | 56.8 | 40.6→40.8 | 0.175→0.171 | 195→199 | 0.54→0.30 seam7_8 | - → - |
| W/S03_loadlock_slit336 | 18.8→20.8 | 24.0→27.7 | 28.3 | 39.7 | 17.0→18.2 | 0.076→0.087 | 308→263 | 0.26→0.29 rib1#0 | - → - |
| W/S04_pass_through_double_door | 37.2→46.2 | 28.5→40.5 | 64.5 | 88.6 | 12.6→16.8 | 0.122→0.165 | 267→187 | 0.68→0.39 seam5_8 | - → - |
| W/S05_inline_process_module | 59.1→59.3 | 65.3→65.3 | 70.4 | 81.7 | 35.0→34.8 | 0.361→0.365 | 91→91 | 0.81→0.81 rib0#1 | - → - |
| W/S06_vertical_carrier_inline | 49.4→51.8 | 51.2→61.4 | 69.5 | 88.4 | 15.7→18.7 | 0.426→0.526 | 81→64 | 1.47→1.15 rib1#2 | weld → defl,weld |
| W/S07_long_buffer_2000 | 57.3→57.7 | 60.4→60.6 | 70.8 | 84.3 | 30.3→31.3 | 0.285→0.287 | 100→100 | 0.90→0.90 rib2#1 | - → - |
| W/S08_cassette_elevator | 55.8→59.5 | 37.0→38.7 | 72.3 | 84.9 | 26.9→28.2 | 0.107→0.111 | 208→193 | 0.47→0.47 rib3#0 | - → - |
| W/S09_vacuum_oven_shelf_800 | 34.4→38.2 | 29.5→29.0 | 44.0 | 55.0 | 10.3→10.1 | 0.135→0.130 | 221→225 | 0.71→0.37 rib1#1 | - → - |
| W/S10_square_transfer_4side | 34.7→34.7 | 57.4→57.4 | 58.1 | 67.2 | 27.6→27.6 | 0.412→0.412 | 100→100 | 1.05→1.05 rib1#0 | weld → weld |
| ten/08_inline_carrier_chamber | 20.8→20.8 | 43.4→43.4 | 43.4 | 43.4 | 34.9→34.9 | 0.222→0.222 | 319→319 | 0.44→0.44 rib2#1 | - → - |
| ten/09_box_front_door_500 | 21.5→21.5 | 11.4→12.3 | 21.9 | 22.9 | 27.7→27.7 | 0.103→0.103 | 457→457 | 0.19→0.19 seam11_12 | - → - |
| user | 317.8→317.8 | 294.4→294.4 | 337.7 | 385.8 | 0.0→0.0 | 1.671→1.671 | 39→39 | 2.64→2.64 rib2#1 | yield,joint,defl,weld,win → yield,joint,defl,weld,win |

## Averaging length
No standard was opened: the hosts tried (structuremag.org, app.aws.org, infosteel.be) are blocked here. A web search summary of lecture notes gives a 30 mm / 6 throat minimum load-carrying length in EN 1993-1-8; the clause itself was not read. The proposal in the hand-back rests on statics only.
