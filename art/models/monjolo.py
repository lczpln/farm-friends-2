"""Repair target (#278, #272): the farm's monjolo, a water-driven pestle. A long beam on a forked pivot, a water trough
at its far end under a bamboo spout, a pestle at the near end over a wooden mortar, a small plank roof over the mortar.
Broken: the beam fallen and split on the ground, the trough tipped over, the roof sagging on a broken post, the spout
dry and fallen, weeds.

`mlab blender monjolo.py quebrado --out monjolo-quebrado.glb` (the repaired look comes with #269). Units: art px at
density 1 (pieces/monjolo.json "unit": 2), atelier axes (y up, z toward the eye); about 1.3x true size.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cylinder, art_tube, export, material, reset  # noqa: E402
from conserto import state_arg  # noqa: E402

STATES = ("quebrado", "consertado", "enchendo", "subindo", "virando", "despejando")
STATE = state_arg("monjolo.py", STATES)
BROKEN = STATE == "quebrado"
BEAM = (50.0, 4.0, 4.0)        # the lever beam (length along x, height, depth)
PIVOT = (6.0, 12.0)            # pivot x along the beam, height of the axle
MORTAR = (-18.0, 5.0, 9.0)     # mortar x, radius, height
ROOF = (20.0, 18.0, 17.0)      # roof width (x), depth (z), height of its low eave

reset()
wood = material("madeira", (0.5, 0.33, 0.2))
dark = material("madeira-escura", (0.35, 0.22, 0.15))
roof = material("telhado", (0.42, 0.2, 0.16))
bamboo = material("bambu", (0.6, 0.55, 0.3))
earth = material("terra", (0.45, 0.33, 0.22))

# the mortar (pilão): a thick log standing on the ground with a dark mouth
mx, mr, mh = MORTAR
art_cylinder("pilao", mr, mh, (mx, mh / 2, 0), wood, segments=12)
art_cylinder("pilao-boca", mr - 1.4, 0.6, (mx, mh + 0.1, 0), dark, segments=12)

# the forked pivot: two posts either side of the beam and the axle through them
px, py = PIVOT
for side in (-1, 1):
    art_box(f"forquilha{side}", (3, py + 2, 3), (px, (py + 2) / 2, side * 4.5), dark)
art_cylinder("eixo", 1.0, 12, (px, py, 0), dark, rot=(90, 0, 0), segments=8)

# the roof over the mortar: four posts and a sloping plank roof
rw, rd, rh = ROOF
posts = [(mx - rw / 2 + 2, -rd / 2 + 2), (mx + rw / 2 - 2, -rd / 2 + 2), (mx - rw / 2 + 2, rd / 2 - 2),
         (mx + rw / 2 - 2, rd / 2 - 2)]
for k, (x, z) in enumerate(posts):
    tall = rh + 4 if z < 0 else rh
    if BROKEN and k == 3:
        art_box(f"esteio{k}", (2.4, tall * 0.45, 2.4), (x, tall * 0.225, z), dark)
        art_box(f"esteio{k}-caido", (2.4, tall * 0.5, 2.4), (x + 7, 1.2, z + 3), dark, rot=(0, 20, 88))
    else:
        art_box(f"esteio{k}", (2.4, tall, 2.4), (x, tall / 2, z), dark)
tilt = (14, 0, -16) if BROKEN else (12, 0, 0)
sag = -7 if BROKEN else 0
art_box("telhado", (rw + 4, 2.0, rd + 4), (mx, rh + 2.6 + sag / 2, 0), roof, rot=tilt)

if BROKEN:
    # the beam fallen beside the mortar; the pestle lying across it
    art_box("viga-a", (BEAM[0] * 0.55, BEAM[1], BEAM[2]), (-2, BEAM[1] / 2, 10), wood, rot=(0, -8, 0))
    art_box("mao", (3, 14, 3), (-8, 1.5, 14), dark, rot=(0, 70, 88))
    # the trough tipped on its side, the spout fallen and dry
    art_box("cocho", (10, 6, 7), (30, 3.5, -2), wood, rot=(0, 15, 70))
    art_tube("bica", ((40, 1.2, -16), (30, 1.2, -12)), 1.2, bamboo, segments=8)
    weeds("mato", ((mx - 8, 8, 6), (mx + 9, -9, 5), (px + 5, 6, 5), (30, 8, 6), (36, -10, 5)))
else:
    # the beam on its axle, tipped toward the trough, the pestle hanging over the mortar
    angle = {"consertado": 6, "enchendo": 6, "subindo": 0, "virando": -6, "despejando": -12}[STATE]
    slope = angle / 57.3
    top = py + 1 + 17 * slope
    art_box("viga", BEAM, (px - 4, py + 1 - 4 * slope, 0), wood, rot=(0, 0, angle))
    art_box("mao", (3, 8, 3), (mx, py - 3 - 24 * slope, 0), dark)
    art_box("cocho", (12, 5, 8), (23, top + 3, 0), wood, rot=(0, 0, angle))
    art_box("boca", (10, 1, 6), (23, top + 5.2, 0), dark, rot=(0, 0, angle))
    art_tube("bica", ((40, 32, -12), (24, 29, 0)), 1.2, bamboo, segments=8)
    art_box("suporte", (2, 30, 2), (34, 15, -8), dark)
    if STATE != "consertado":
        water = material("agua", (0.3, 0.7, 0.9))
        art_tube("fio", ((24, 29, 0), (23, top + 5, 0)), 0.85, water, segments=8)
        art_box("nivel", (8, 1, 5), (23, top + 5.6, 0), water, rot=(0, 0, angle))
        if STATE == "despejando":
            art_tube("queda", ((26, top + 5, 0), (30, top + 4, 0), (33, 1, 0)), 1.45, water, segments=8)

export(f"monjolo-{STATE}.glb")
