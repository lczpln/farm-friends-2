"""Repair target (#278, #272): the farm's tree nursery (viveiro). Two plank benches of clay pots with seedlings under a
shade cloth stretched on four posts. Broken: the cloth torn with a flap hanging, a post snapped and the frame leaning,
one bench collapsed with its pots tipped and dry, weeds.

`mlab blender viveiro.py quebrado --out viveiro-quebrado.glb` (the repaired look comes with #269). Units: art px at
density 1 (pieces/viveiro.json "unit": 2), atelier axes (y up, z toward the eye); about 1.3x true size.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cone, export, lathe_at, material, reset  # noqa: E402
from conserto import loose_boards, state_arg  # noqa: E402

STATES = ("quebrado", "consertado")
STATE = state_arg("viveiro.py", STATES)
BROKEN = STATE == "quebrado"
FRAME = (46.0, 32.0, 24.0)     # posts' span along x, along z, height
BENCH = (38.0, 8.0, 9.0)       # bench length, height, depth
BENCH_Z = (-7.0, 8.0)          # the two benches
POT = [(1.6, 0), (2.4, 0.4), (2.8, 3.6), (3.0, 4.0)]  # a clay pot's lathe profile
POTS_PER_BENCH = 6

reset()
wood = material("madeira", (0.5, 0.33, 0.2))
dark = material("madeira-escura", (0.35, 0.22, 0.15))
cloth = material("sombrite", (0.2, 0.3, 0.2))
clay = material("vaso", (0.7, 0.45, 0.3))
leaf = material("muda", (0.35, 0.5, 0.25))
dry = material("seco", (0.55, 0.45, 0.3))

fx, fz, fh = FRAME
corners = [(-fx / 2, -fz / 2), (fx / 2, -fz / 2), (-fx / 2, fz / 2), (fx / 2, fz / 2)]
for k, (x, z) in enumerate(corners):
    if BROKEN and k == 3:
        art_box("esteio3", (2.4, fh * 0.4, 2.4), (x, fh * 0.2, z), dark)
        art_box("esteio3-caido", (2.4, fh * 0.6, 2.4), (x - 6, 1.2, z + 6), dark, rot=(0, 35, 88))
        continue
    art_box(f"esteio{k}", (2.4, fh, 2.4), (x, fh / 2, z), dark, rot=(0, 0, 4) if BROKEN else (0, 0, 0))
if BROKEN:
    # half the cloth left on the back rails, a torn flap hanging from the left
    art_box("sombrite", (fx + 2, 0.6, fz * 0.55), (0, fh + 0.3, -fz * 0.22), cloth, rot=(0, 0, -4))
    art_box("sombrite-aba", (fx * 0.35, 0.6, 12), (-fx / 2 + 8, fh - 5, fz * 0.18), cloth, rot=(55, 0, 8))
    art_box("travessa", (fx + 2, 2, 2), (0, fh - 1, -fz / 2), dark)
else:
    art_box("sombrite", (fx + 2, 0.6, fz + 2), (0, fh + 0.3, 0), cloth)
    for z in (-fz / 2, fz / 2):
        art_box(f"travessa{z}", (fx + 2, 2, 2), (0, fh - 1, z), dark)

bl, bh, bd = BENCH
for b, z in enumerate(BENCH_Z):
    fallen = BROKEN and b == 1
    if fallen:
        # the front bench down: its top slid to the ground, a leg kicked out
        art_box("banca1", (bl, 1.6, bd), (2, 2.4, z + 2), wood, rot=(0, 4, 6))
        art_box("banca1-pe", (2, bh, 2), (-bl / 2 + 6, 1, z + 9), dark, rot=(0, 20, 85))
    else:
        art_box(f"banca{b}", (bl, 1.6, bd), (0, bh, z), wood)
        for side in (-1, 1):
            art_box(f"banca{b}-pe{side}", (2, bh, bd - 2), (side * (bl / 2 - 2), bh / 2, z), dark)
    for p in range(POTS_PER_BENCH):
        x = -bl / 2 + 3.5 + p * (bl - 7) / (POTS_PER_BENCH - 1)
        if fallen:
            if p % 2 == 0:
                lathe_at(f"vaso{b}-{p}", POT, (x + 1, 0, z + 9 + (p % 3)), clay, segments=10)
            continue
        top = bh + 0.8
        lathe_at(f"vaso{b}-{p}", POT, (x, top, z), clay, segments=10)
        alive = not BROKEN or p in (1, 4)  # two seedlings still green on the standing bench
        if alive or p % 2:
            art_cone(f"muda{b}-{p}", 2.6 if alive else 1.2, 0.3, 5, (x, top + 6.4, z), leaf if alive else dry,
                     segments=6)
if BROKEN:
    loose_boards("tabua", ((14, 18, 10, -30),), wood)
    weeds("mato", ((-fx / 2 - 2, fz / 2 - 2, 6), (fx / 2 + 1, fz / 2 + 2, 5), (fx / 2, -fz / 2 + 4, 5),
                   (-10, 16, 5), (6, 0, 4)))

export(f"viveiro-{STATE}.glb")
