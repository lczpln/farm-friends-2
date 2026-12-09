"""The village chapel's nave (pieces/capela.json): whitewashed stone, red tile roof, the facade toward the eye.

One model, two states: `mlab blender capela.py restaurada --out capela.glb` or `... ruina --out capela-ruina.glb`.
The ruin has a hole in the roof with bare rafters, a broken side wall, a boarded door and rubble at its foot.
The bell tower is its own piece (torre.py). Units: art px at density 1 ("unit": 2), atelier axes (y up, z toward the
eye) through `at`.
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, mesh_object, reset  # noqa: E402

STATES = ("restaurada", "ruina")


def state_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in STATES:
        raise SystemExit(f"capela.py needs a state: {', '.join(STATES)}")
    return names[0]


RUIN = state_name() == "ruina"
W = 76.0        # nave width (x)
D = 104.0       # nave depth (z), the facade at +z
H = 62.0        # wall height
BASE = 8.0      # stone plinth
ROOF_H = 36.0   # roof rise
EAVE = 4.0
GABLE = 3.0
ROOF_T = 3.0
FRONT = D / 2
FACADE_T = 4.0  # the facade stands proud of the walls
FACADE_UP = 10.0  # and rises above the roof line

HALF = W / 2 + EAVE
RISE = ROOF_H * (W + 2 * EAVE) / W
EAVE_Y = H - ROOF_H * EAVE / (W / 2) + ROOF_T


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at(x, y, z):
    return (x, -z, y)


def prism(name, profile, z0, z1, mat):
    """A profile (x, y) in the front plane extruded from z0 to z1."""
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


reset()
walls = slot("paredes-velhas" if RUIN else "paredes")
art_box("plinth", (W + 2, BASE, D + 2), (0, BASE / 2, 0), slot("base"))
if RUIN:
    # A shell of walls so the hole shows the dark nave inside; the right wall's back half fell to jagged stumps
    T = 4.0
    WALL_H = H - BASE
    art_box("floor", (W - 2 * T, 1, D - 2 * T), (0, BASE + 0.5, 0), slot("interior"))
    art_box("wall-left", (T, WALL_H, D), (-W / 2 + T / 2, BASE + WALL_H / 2, 0), walls)
    art_box("wall-back", (W, WALL_H, T), (0, BASE + WALL_H / 2, -D / 2 + T / 2), walls)
    art_box("wall-right-front", (T, WALL_H, D / 2), (W / 2 - T / 2, BASE + WALL_H / 2, D / 4), walls)
    # The inside faces in shade, so the hole reads as an open, dark nave
    lining = slot("parede-dentro")
    art_box("lining-left", (0.6, WALL_H, D - 2 * T), (-W / 2 + T + 0.3, BASE + WALL_H / 2, 0), lining)
    art_box("lining-back", (W - 2 * T, WALL_H, 0.6), (0, BASE + WALL_H / 2, -D / 2 + T + 0.3), lining)
    art_box("lining-right", (0.6, WALL_H, D / 2 - T), (W / 2 - T - 0.3, BASE + WALL_H / 2, D / 4 - T / 2), lining)
    for k, top in enumerate((48, 36, 42, 27, 33, 22)):
        z = -D / 2 + (k + 0.5) * (D / 2) / 6
        art_box(f"stump{k}", (T, top - BASE, D / 12), (W / 2 - T / 2, (top + BASE) / 2, z), walls)
else:
    art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
back = [(-W / 2, 0), (0, 0), (0, ROOF_H)] if RUIN else [(-W / 2, 0), (W / 2, 0), (0, ROOF_H)]
prism("gable-back", back, -D / 2, -D / 2 + 4, walls).location = at(0, H - 0.5, 0)

# Facade: a gable wall standing proud, rising above the roof, with a small cornice
facade = slot("fachada")
art_box("facade", (W + 4, H - BASE, FACADE_T), (0, (H + BASE) / 2, FRONT + FACADE_T / 2), facade)
# The frontao: shoulders, then concave curves up to a small flat top, like a colonial chapel's facade
TOP = ROOF_H + FACADE_UP
SHOULDER = 7.0
crest = []
for k in range(7):
    t = k / 6
    crest.append((-(W / 2 + 2) + t * (W / 2 + 2 - 7), SHOULDER + (TOP - SHOULDER) * t * t))
profile = [(-W / 2 - 2, 0), (W / 2 + 2, 0)] + [(-x, y) for x, y in reversed(crest)] + crest
profile = [(-W / 2 - 2, 0), (W / 2 + 2, 0), (W / 2 + 2, SHOULDER)] + [(-x, y) for x, y in crest[1:][::-1]][::-1][::-1]
right_side = [(-x, y) for x, y in crest]
left_side = list(reversed(crest))
profile = [(-W / 2 - 2, 0), (W / 2 + 2, 0)] + right_side + [(-7, TOP)] + left_side[1:]
profile = [(-W / 2 - 2, 0), (W / 2 + 2, 0)] + right_side + [(7, TOP), (-7, TOP)] + left_side
prism("facade-gable", profile, FRONT, FRONT + FACADE_T, facade).location = at(0, H - 0.5, 0)
art_box("crest-cap", (16, 2.5, FACADE_T + 2), (0, H + TOP, FRONT + FACADE_T / 2), slot("cornija"))
cross = slot("cruz")
if RUIN:
    art_box("cross-fallen", (2.5, 14, 2.5), (-24, 1.5, FRONT + 14), cross, rot=(0, 30, 80))
else:
    art_box("cross-post", (2.5, 14, 2.5), (0, H + TOP + 8, FRONT + FACADE_T / 2), cross)
    art_box("cross-arm", (9, 2.5, 2.5), (0, H + TOP + 10, FRONT + FACADE_T / 2), cross)
art_box("cornice", (W + 8, 3, FACADE_T + 3), (0, H, FRONT + FACADE_T / 2), slot("cornija"))
for side in (-1, 1):
    art_box(f"pilaster{side}", (5, H - BASE, 3), (side * (W / 2 - 1), (H + BASE) / 2, FRONT + FACADE_T + 1),
            slot("cornija"))

# Door, oculus and side windows: boxes set into the faces
art_box("door-frame", (24, 36, 1.5), (0, BASE + 18, FRONT + FACADE_T + 0.6), slot("moldura"))
art_box("door", (18, 32, 1.5), (0, BASE + 16, FRONT + FACADE_T + 1.2), slot("porta"))
art_box("oculus-frame", (14, 14, 1.5), (0, H + 12, FRONT + FACADE_T + 0.6), slot("moldura"))
art_box("oculus", (10, 10, 1.5), (0, H + 12, FRONT + FACADE_T + 1.2), slot("vitral"))
for z in (-28.0, 8.0):
    if RUIN and z < 0:
        continue
    art_box(f"window-frame{z}", (1.5, 22, 13), (W / 2 + 0.6, BASE + 30, z), slot("moldura"))
    art_box(f"window{z}", (1.5, 18, 9), (W / 2 + 1.2, BASE + 30, z), slot("vitral"))
if RUIN:
    planks = slot("tabuas-porta")
    for k, (y, tilt) in enumerate(((BASE + 10, 12), (BASE + 22, -9))):
        art_box(f"board{k}", (24, 3, 1.2), (0, y, FRONT + FACADE_T + 2.2), planks, rot=(0, 0, tilt))

# Roof: two slopes, ridge along z; the ruin loses the back of the right slope and shows its rafters
roof = slot("telhado")
SLOPE = math.degrees(math.atan2(RISE, HALF))
length = D + 2 * GABLE
left = [(-HALF, 0), (0, RISE), (0, RISE - ROOF_T), (-HALF, -ROOF_T)]
right = [(0, RISE), (HALF, 0), (HALF, -ROOF_T), (0, RISE - ROOF_T)]
prism("roof-left", left, -length / 2, FRONT, roof).location = at(0, EAVE_Y, 0)
if RUIN:
    prism("roof-right", right, 0, FRONT, roof).location = at(0, EAVE_Y, 0)
    rafters = slot("caibros")
    board = math.hypot(HALF, RISE)
    for k, share in enumerate((0.75, 0.45, 0.6)):
        z = -length / 2 + 8 + k * 16
        piece = board * share
        cx = (HALF - piece * math.cos(math.radians(SLOPE))) / 2 * 0 + piece * math.cos(math.radians(SLOPE)) / 2
        cy = EAVE_Y + RISE - 1 - piece * math.sin(math.radians(SLOPE)) / 2
        art_box(f"rafter{k}", (piece, 2.2, 2.2), (cx, cy, z), rafters, rot=(0, 0, -SLOPE))
    art_box("ridge-beam", (2.5, 2.5, length / 2), (0, EAVE_Y + RISE - 1.5, -length / 4), rafters)
    rubble = slot("entulho")
    for k, (x, z, s) in enumerate(((W / 2 + 8, -20, 7), (W / 2 + 12, -34, 5), (W / 2 + 6, -44, 6), (-W / 2 - 6, 20, 4),
                                   (16, FRONT + 12, 4), (-20, FRONT + 9, 3))):
        art_box(f"rubble{k}", (s, s * 0.7, s * 0.9), (x, s * 0.35, z), rubble, rot=(0, 20 * k, 8 * k))
else:
    prism("roof-right", right, -length / 2, FRONT, roof).location = at(0, EAVE_Y, 0)

export(f"capela-{state_name()}.glb")
