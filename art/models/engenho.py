"""Repair target (#278, #272): the farm's small sugar mill (engenho). A wooden frame holding three upright iron-banded
rollers, the long sweep arm an ox walks round, a copper pan on a brick stove beside it. Broken: the frame leaning, one
roller fallen out, the sweep arm down on the ground, the pan tipped off its cold stove, dry cane strewn, weeds.

`mlab blender engenho.py quebrado --out engenho-quebrado.glb` (the repaired look comes with #269). Units: art px at
density 1 (pieces/engenho.json "unit": 2), atelier axes (y up, z toward the eye); about 1.3x true size.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cylinder, export, lathe_at, material, reset  # noqa: E402
from conserto import loose_stones, state_arg  # noqa: E402

STATES = ("quebrado", "consertado")
STATE = state_arg("engenho.py", STATES)
BROKEN = STATE == "quebrado"
FRAME = (22.0, 20.0, 8.0)      # frame width (x), height, depth (z)
ROLLER = (3.4, 13.0)           # radius, height
ARM = 40.0                     # sweep arm length
STOVE = (22.0, -4.0, 12.0, 9.0)  # stove x, z, side, height

reset()
wood = material("madeira", (0.5, 0.33, 0.2))
dark = material("madeira-escura", (0.35, 0.22, 0.15))
iron = material("ferro", (0.3, 0.28, 0.28))
brick = material("tijolo", (0.6, 0.3, 0.22))
copper = material("cobre", (0.7, 0.4, 0.25))
cane = material("cana", (0.65, 0.6, 0.35))

fw, fh, fd = FRAME
lean = (0, 0, 9) if BROKEN else (0, 0, 0)
# the sill and the two side posts
art_box("soleira", (fw + 6, 3, fd + 4), (0, 1.5, 0), dark)
for side in (-1, 1):
    art_box(f"poste{side}", (3, fh, fd), (side * (fw / 2 - 1.5) + (2 * side if BROKEN else 0), fh / 2 + 3, 0), dark,
            rot=lean)
art_box("travessa", (fw + 4, 3, fd + 1), (3 if BROKEN else 0, fh + 3.5 - (2 if BROKEN else 0), 0), wood,
        rot=(0, 0, 12) if BROKEN else (0, 0, 0))

# the three rollers with an iron band each; the right one fallen out when broken
rr, rh = ROLLER
for k, x in enumerate((-rr * 2.1, 0, rr * 2.1)):
    if BROKEN and k == 2:
        art_cylinder("rolo2", rr, rh, (-fw / 2 + 2, rr, 13), wood, rot=(90, 30, 0), segments=12)
        art_cylinder("rolo2-aro", rr + 0.4, 2, (-fw / 2 + 2, rr, 13), iron, rot=(90, 30, 0), segments=12)
        continue
    art_cylinder(f"rolo{k}", rr, rh, (x, 3 + rh / 2, 0), wood, segments=12)
    art_cylinder(f"rolo{k}-aro", rr + 0.4, 2, (x, 3 + rh * 0.7, 0), iron, segments=12)

if BROKEN:
    art_box("almanjarra", (ARM, 2.6, 2.6), (-22, 1.3, 4), wood, rot=(0, -25, 0))
else:
    art_box("almanjarra", (ARM, 2.6, 2.6), (-ARM / 2 + 4, fh + 7, 0), wood, rot=(0, 0, -6))
    art_cylinder("eixo", 1.6, 6, (0, fh + 6, 0), iron, segments=8)

# the brick stove and its copper pan
sx, sz, ss, sh = STOVE
art_box("fogao", (ss, sh, ss), (sx, sh / 2, sz), brick)
art_box("fogao-boca", (5, 3, 0.6), (sx, 2.5, sz + ss / 2 + 0.2), dark)
pan = [(3.0, 0), (5.5, 1.2), (6.5, 3.2), (6.6, 3.6)]
if BROKEN:
    lathe_at("tacho", pan, (sx + 3, 0, sz + 15), copper, segments=16)
    art_cylinder("tacho-fundo", 5.4, 0.4, (sx + 3, 3.4, sz + 15), dark, segments=16)
    loose_stones("tijolo-solto", ((sx - 8, sz + 9, 2.0), (sx + 9, sz - 4, 1.6)), brick)
    for k, (x, z, a) in enumerate(((-6, 14, 70), (-2, 17, 55), (6, 18, 80), (-22, 4, 20))):
        art_cylinder(f"cana{k}", 0.8, 16, (x, 0.8, z), cane, rot=(90, a, 0), segments=6)
    weeds("mato", ((-fw / 2 - 2, 6, 6), (fw / 2 + 2, -6, 5), (sx + ss / 2, sz - 4, 5), (-4, -8, 5), (-28, 12, 5)))
else:
    lathe_at("tacho", pan, (sx, sh, sz), copper, segments=16)
    for k in range(4):
        art_cylinder(f"cana{k}", 0.8, 18, (-18 + k * 1.8, 0.8 + (k % 2) * 1.4, 12), cane, rot=(90, 75, 0), segments=6)

export(f"engenho-{STATE}.glb")
