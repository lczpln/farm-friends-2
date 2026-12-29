"""Guilherme's stable (Vila do Sino, #888): a long low plank building, its eave side to the eye, two boxes with half doors
and the way in between them under a gable of its own with a horseshoe on it. Out front the water trough and a rail with a saddle.

The loft hatch and the window of the end toward the right are drawn by pieces/estabulo.json.

Units: art px at density 1 (pieces/estabulo.json "unit": 2), atelier axes through common (y up, z toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, art_sphere, at, export, gable_roof, material, prism, reset, torus_arc  # noqa: E402

W = 92.0        # along the eave (x)
D = 50.0        # depth (z)
H = 33.0        # wall height
BASE = 5.0
RISE = 19.0     # the ridge over the walls
FRONT = D / 2
BOX = (18.0, 27.0)       # a box's opening: width, height
HALF = 14.0              # its half door
BOX_X = 29.5             # how far from the middle each box is
WAY_IN = (21.0, 31.0)    # the way in: width, height
PORCH = (32.0, 9.0, 38.0, 17.0)  # the gable over it: width, how far it stands out, wall height, rise
FRAME = 2.6


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def opening(name, x, width, height, front):
    """A dark opening with its light frame."""
    trim = slot("acabamento")
    art_box(f"{name}-vao", (width, height, 1.0), (x, BASE + height / 2, front + 0.2), slot("vao"))
    for side in (-1, 1):
        art_box(f"{name}-batente{side}", (FRAME, height + FRAME, 1.6), (x + side * (width + FRAME) / 2, BASE + (height + FRAME) / 2, front + 0.8), trim)
    art_box(f"{name}-verga", (width + 2 * FRAME, FRAME, 1.8), (x, BASE + height + FRAME / 2, front + 0.9), trim)


reset()
walls, corners, trim = slot("paredes"), slot("cantos"), slot("acabamento")
art_box("base", (W + 1, BASE, D + 1), (0, BASE / 2, 0), slot("base"))
art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
for cx in (-1, 1):
    for cz in (-1, 1):
        art_box(f"canto{cx}{cz}", (3, H - BASE, 3), (cx * (W / 2 - 1), (H + BASE) / 2, cz * (FRONT - 1)), corners)
roofs = {"walls": walls, "roof": slot("telhado"), "fascia": slot("beiral")}
gable_roof("", W, D, H, RISE, roofs, ridge="x", eave=5.0, gable_over=4.0)

# The boxes: dark over a half door with its brace, hay on the sill
for side in (-1, 1):
    x, (width, height) = side * BOX_X, BOX
    opening(f"baia{side}", x, width, height, FRONT)
    art_box(f"meia-porta{side}", (width - 0.6, HALF, 1.8), (x, BASE + HALF / 2, FRONT + 1.2), slot("portas"))
    lean = math.degrees(math.atan2(HALF - 2, width - 3))
    for turn in (lean, -lean):
        art_box(f"trava{side}{turn}", (math.hypot(width - 3, HALF - 2), 1.7, 0.8), (x, BASE + HALF / 2, FRONT + 2.3), trim, rot=(0, 0, turn))
    for y in (BASE + 0.9, BASE + HALF - 0.6):
        art_box(f"travessa{side}{y}", (width - 0.6, 1.8, 0.9), (x, y, FRONT + 2.3), trim)
    for k, dx in enumerate((-5.5, -1, 4.5)):
        art_box(f"feno-baia{side}{k}", (5.5, 2.4 + k % 2, 2.0), (x + dx, BASE + HALF + 1, FRONT + 0.8), slot("feno"), rot=(0, 0, 9 * (k - 1)))

# The way in, under its own gable
wide, out, tall, rise = PORCH
face = FRONT + out
for side in (-1, 1):
    art_box(f"esteio{side}", (3.4, tall, 3.4), (side * (wide / 2 - 1.7), tall / 2, face - 1.7), corners)
    art_box(f"mao{side}", (9, 2, 2), (side * (wide / 2 - 5.6), tall - 4.2, face - 1.7), corners, rot=(0, 0, side * -42))
art_box("viga", (wide, 3, 3), (0, tall - 0.5, face - 1.7), corners)
gable_roof("entrada-", wide, D / 2 + out, tall, rise, roofs, ridge="z", eave=3.0, gable_over=2.5, centre=(0, (D / 2 + out) / 2))
opening("entrada", 0, *WAY_IN, FRONT)
straw = slot("palha-chao")
for k, (x, z, w, d, turn) in enumerate(((-2, 7, 15, 9, 10), (4, 12, 11, 7, -20))):
    art_box(f"palha{k}", (w, 0.5 + 0.1 * k, d), (x, 0.3, FRONT + z), straw, rot=(0, turn, 0))
art_box("degrau", (WAY_IN[0] + 4, BASE - 1.5, 3), (0, (BASE - 1.5) / 2, FRONT + 1.5), slot("base"))
for k, (x, y, s) in enumerate(((-5.4, BASE + 4.5, 8.4), (4.2, BASE + 4, 7.6), (-1, BASE + 11, 7.6))):
    art_box(f"fardo{k}", (s, s * 0.8, 1.2), (x, y, FRONT + 0.7), slot("feno"))
# The horseshoe, points up for luck to stay in
shoe = torus_arc("ferradura", 3.7, 1.25, -240, 60, slot("ferradura"), segments=18, sides=6)
shoe.location = at(0, tall + 4.4, face + 3.4)

# A lantern on the porch's right post
art_box("lampiao-braco", (5, 1.2, 1.2), (wide / 2 + 1.6, tall - 7, face - 1.7), corners)
art_box("lampiao-tampa", (4.4, 1.2, 4.4), (wide / 2 + 3.4, tall - 8.6, face - 1.7), slot("ferro"))
art_box("lampiao", (3.2, 4.6, 3.2), (wide / 2 + 3.4, tall - 11.4, face - 1.7), slot("luz"))
art_box("lampiao-pe", (4.0, 1.0, 4.0), (wide / 2 + 3.4, tall - 14.2, face - 1.7), slot("ferro"))

# Out front, to the left: a rail with a saddle on its blanket
rail_x, rail_z = -33.0, FRONT + 12
for dx in (-10, 10):
    art_box(f"cavalete{dx}", (2.4, 13, 2.4), (rail_x + dx, 6.5, rail_z), corners)
art_box("cavalete-barra", (26, 2.6, 2.6), (rail_x, 13.6, rail_z), corners)


def draped(name, x, half, drop, thick, mat, length):
    """Something laid over the rail: a bent strip seen from its side."""
    outer = [(-half, -drop), (-half + 0.6, 0.5), (-1.8, 2.4), (1.8, 2.4), (half - 0.6, 0.5), (half, -drop)]
    inner = [(z * (1 - thick / half), y - thick * 0.6) for z, y in reversed(outer)]
    prism(name, outer + inner, length, mat, along="x", centre=(x, 13.4, rail_z))


draped("manta", rail_x + 1, 5.0, 7.5, 1.2, slot("manta"), 14)
draped("sela", rail_x + 1, 5.6, 4.0, 1.4, slot("sela"), 8.5)
art_box("sela-tras", (2, 3.4, 6.4), (rail_x - 3.4, 17, rail_z), slot("sela"), rot=(0, 0, 14))
art_sphere("sela-pito", 1.7, (rail_x + 5, 17.6, rail_z), slot("sela"))

# ... and to the right the water trough
tx, tz = 33.0, FRONT + 10
wood = slot("cocho")
art_box("cocho-frente", (25, 8, 1.8), (tx, 5.4, tz + 4.6), wood)
art_box("cocho-tras", (25, 8, 1.8), (tx, 5.4, tz - 4.6), wood)
for side in (-1, 1):
    art_box(f"cocho-ponta{side}", (1.8, 8, 9), (tx + side * 11.6, 5.4, tz), wood)
    art_box(f"cocho-pe{side}", (2.4, 3, 11.4), (tx + side * 8, 1.5, tz), corners)
art_box("agua", (21.6, 1, 7.6), (tx, 7.8, tz), slot("agua"))

export("estabulo.glb")
