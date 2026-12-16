"""The farm's barn (pieces/celeiro.json), one of Tio Cedinho's repairs: plank walls on a stone plinth, a gambrel roof with
its ridge along z, big double doors and a hayloft hatch on the gable toward the eye.

One model, two states: `mlab blender celeiro.py restaurado --out celeiro.glb` or `... ruina --out celeiro-ruina.glb`.
The ruin has holes in the roof with bare rafters, missing wall planks, one door fallen and hay spilling out.
Units: art px at density 1 ("unit": 2), atelier axes (y up, z toward the eye).
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import grime_front, grime_side, moss, vine_front, vine_side, weeds  # noqa: E402
from common import art_box, export, material, mesh_object, reset  # noqa: E402

STATES = ("restaurado", "ruina")


def state_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in STATES:
        raise SystemExit(f"celeiro.py needs a state: {', '.join(STATES)}")
    return names[0]


RUIN = state_name() == "ruina"
W = 84.0       # width (x)
D = 96.0       # depth (z), the gable with the doors at +z
H = 46.0       # wall height
BASE = 7.0
KNEE = 22.0    # gambrel: the steep lower slope rises this much
KNEE_IN = 14.0  # ... and steps this far in
TOP = 18.0     # the shallow upper slope
T = 3.0        # roof thickness
EAVE = 4.0
FRONT = D / 2


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at(x, y, z):
    return (x, -z, y)


def prism(name, profile, z0, z1, mat):
    bm = bmesh.new()
    a = [bm.verts.new(at(x, y, z0)) for x, y in profile]
    b = [bm.verts.new(at(x, y, z1)) for x, y in profile]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, mat)


# The gambrel outline (x, y above the wall top), half-width at each step
HW = W / 2
KNEE_X = HW - KNEE_IN
GABLE = [(-HW, 0), (HW, 0), (KNEE_X, KNEE), (0, KNEE + TOP), (-KNEE_X, KNEE)]

reset()
walls = slot("paredes")
art_box("plinth", (W + 2, BASE, D + 2), (0, BASE / 2, 0), slot("base"))
if RUIN:
    # A shell so the gaps show the dark inside; planks missing low on the right wall
    S = 3.0
    WALL_H = H - BASE
    art_box("floor", (W - 2 * S, 1, D - 2 * S), (0, BASE + 0.5, 0), slot("interior"))
    art_box("wall-left", (S, WALL_H, D), (-HW + S / 2, BASE + WALL_H / 2, 0), walls)
    art_box("wall-back", (W, WALL_H, S), (0, BASE + WALL_H / 2, -D / 2 + S / 2), walls)
    art_box("wall-right-top", (S, WALL_H - 16, D), (HW - S / 2, BASE + 16 + (WALL_H - 16) / 2, 0), walls)
    for k, z in enumerate((-36.0, -20.0, 4.0, 30.0)):
        art_box(f"wall-right-plank{k}", (S, 16, 8), (HW - S / 2, BASE + 8, z), walls)
    side_w = (W - 30.0 - 4.0) / 2
    for side in (-1, 1):
        art_box(f"wall-front{side}", (side_w, WALL_H, S), (side * (HW - side_w / 2), BASE + WALL_H / 2, FRONT - S / 2),
                walls)
    art_box("wall-front-top", (W, WALL_H - 37, S), (0, BASE + 37 + (WALL_H - 37) / 2, FRONT - S / 2), walls)
    lining = slot("dentro")
    art_box("lining-left", (0.6, WALL_H, D - 2 * S), (-HW + S + 0.3, BASE + WALL_H / 2, 0), lining)
    art_box("lining-back", (W - 2 * S, WALL_H, 0.6), (0, BASE + WALL_H / 2, -D / 2 + S + 0.3), lining)
else:
    art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
prism("gable-back", GABLE, -D / 2, -D / 2 + 3, walls).location = at(0, H - 0.5, 0)
prism("gable-front", GABLE, FRONT - 3, FRONT, walls).location = at(0, H - 0.5, 0)
trim = slot("acabamento")
for cx in (-HW, HW):
    art_box(f"corner{cx}", (3, H - BASE, 3), (cx - math.copysign(1, cx) * 0.5, (H + BASE) / 2, FRONT - 0.5), trim)

# Doors: two big leaves with an X brace, a hayloft hatch above
DOOR_W, DOOR_H = 30.0, 34.0
door = slot("porta")
art_box("door-frame", (DOOR_W + 4, DOOR_H + 3, 1.2), (0, BASE + DOOR_H / 2 + 1, FRONT + 0.6), trim)
leaves = (-1,) if RUIN else (-1, 1)
for side in leaves:
    cx = side * DOOR_W / 4
    art_box(f"door{side}", (DOOR_W / 2 - 0.5, DOOR_H, 1.2), (cx, BASE + DOOR_H / 2, FRONT + 1.2), door)
    for tilt in (1, -1):
        art_box(f"brace{side}{tilt}", (math.hypot(DOOR_W / 2, DOOR_H) - 4, 2, 0.8),
                (cx, BASE + DOOR_H / 2, FRONT + 2.0), trim,
                rot=(0, 0, tilt * math.degrees(math.atan2(DOOR_H, DOOR_W / 2))))
if RUIN:
    art_box("door-dark", (DOOR_W / 2 - 0.5, DOOR_H, 1.0), (DOOR_W / 4, BASE + DOOR_H / 2, FRONT + 0.9), slot("interior"))
    art_box("door-fallen", (DOOR_W / 2, 1.5, DOOR_H), (DOOR_W / 2 + 6, 1.5, FRONT + DOOR_H / 2 + 2), door,
            rot=(0, 12, 4))
    hay = slot("feno")
    for k, (x, z, s) in enumerate(((6, FRONT + 5, 8), (12, FRONT + 9, 6), (-2, FRONT + 8, 5))):
        art_box(f"hay{k}", (s, s * 0.35, s * 0.7), (x, s * 0.17, z), hay, rot=(0, 20 * k, 0))
art_box("hatch-frame", (16, 14, 1.2), (0, H + KNEE - 6, FRONT + 0.6), trim)
art_box("hatch", (12, 10, 1.2), (0, H + KNEE - 6, FRONT + 1.2), slot("interior" if RUIN else "porta"))
art_box("hoist", (2.5, 2.5, 10), (0, H + KNEE + 4, FRONT + 4), trim)

# Gambrel roof: four slabs (two per side), along z with an overhang; the ruin loses parts of the right ones
roof = slot("telhado")
length = D + 6


def slab(name, x0, y0, x1, y1, z0, z1):
    profile = [(x0, y0), (x1, y1), (x1, y1 - T), (x0, y0 - T)]
    if x1 < x0:
        profile = [(x1, y1), (x0, y0), (x0, y0 - T), (x1, y1 - T)]
    return prism(name, profile, z0, z1, roof)


base_y = H + 0.5
for side in (-1, 1):
    lower = (side * (HW + EAVE), base_y - EAVE * KNEE / KNEE_IN * 0.4, side * KNEE_X, base_y + KNEE)
    upper = (side * KNEE_X, base_y + KNEE, 0, base_y + KNEE + TOP)
    if RUIN and side == 1:
        slab("roof-low-r", *lower, 0, length / 2)
        slab("roof-up-r", *upper, length / 6, length / 2)
    else:
        slab(f"roof-low{side}", *lower, -length / 2, length / 2)
        slab(f"roof-up{side}", *upper, -length / 2, length / 2)
if RUIN:
    rafters = slot("caibros")
    for k, z in enumerate((-length / 2 + 6, -length / 2 + 22, -10.0)):
        art_box(f"rafter-up{k}", (math.hypot(KNEE_X, TOP), 2, 2), (KNEE_X / 2, base_y + KNEE + TOP / 2 - 1, z), rafters,
                rot=(0, 0, -math.degrees(math.atan2(TOP, KNEE_X))))
    for k, z in enumerate((-length / 2 + 14, -20.0)):
        art_box(f"rafter-low{k}", (math.hypot(KNEE_IN + EAVE, KNEE), 2, 2),
                ((HW + KNEE_X) / 2, base_y + KNEE / 2 - 1, z), rafters,
                rot=(0, 0, -math.degrees(math.atan2(KNEE, -(KNEE_IN + EAVE)))))

if RUIN:
    grime_front("grime-front", -HW, HW, BASE, 5, FRONT)
    grime_side("grime-side", -D / 2, FRONT, BASE + 16, 4, HW)
    moss("moss", ((-HW + 8, BASE - 1, FRONT + 2, 14, 3), (HW + 1.5, BASE - 1, -10, 3, 18)))
    vine_front("vine", -HW + 6, BASE, 30, FRONT, seed=0.7)
    vine_side("vine-side", FRONT - 8, BASE, 24, HW, seed=2.0)
    weeds("weeds", ((-HW - 3, FRONT + 3, 6), (HW + 3, FRONT - 6, 5), (HW + 4, -22, 6), (-12, FRONT + 6, 4),
                    (HW + 3, 16, 4)))

export(f"celeiro-{state_name()}.glb")
