"""Repair target (#278, #272): the farm's glass house (estufa), about 3x3 tiles. A low stone knee wall, a wooden frame
of posts and rafters glazed on the walls and the gable roof, a glass door in the gable toward the eye, earth inside.
Quebrada: panes missing and cracked, the ridge sagging, the door hanging open on one hinge, weeds inside and round it.
Restaurada: every pane whole.

`mlab blender estufa.py quebrada --out estufa-quebrada.glb`, `... restaurada --out estufa.glb`. Units: art px at density
1 (pieces/estufa.json "unit": 2), atelier axes (y up, z toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, export, material, prism, reset  # noqa: E402
from conserto import loose_stones, state_arg  # noqa: E402

STATES = ("quebrada", "restaurada", "brotos", "cheia")
STATE = state_arg("estufa.py", STATES)
BROKEN = STATE == "quebrada"
SIDE = 64.0        # the square floor's side
BAYS = 4           # glazed bays per wall and per roof slope
KNEE = 6.0         # the stone knee wall's height
WALL = 24.0        # the frame's height at the eaves
RISE = 16.0        # the roof's rise to the ridge
POST = 2.2         # frame timber section
GLASS = 0.6        # pane thickness
DOOR = (12.0, 17.0)
# Quebrada: bays (wall, index) with no glass, and bays with a cracked pane; walls: s back, n front, w left, e right,
# rw/re the roof slopes.
MISSING = {("re", 1), ("re", 2), ("n", 0)}
CRACKED = {("n", 3), ("e", 0), ("re", 3)}
JAGGED = {("e", 2)}   # a pane broken in place: its lower part left, with a toothed top edge
SHINE = (1.4, 0.3)   # the diagonal shine strip on each pane: width, thickness

reset()
stone = material("pedra", (0.55, 0.5, 0.45))
frame = material("madeira", (0.5, 0.33, 0.2))
# the broken house's glass is a tone darker (dirty); every pane keeps a diagonal shine
glass = material("vidro-sujo" if BROKEN else "vidro", (0.7, 0.8, 0.82))
cracked = material("vidro-rachado", (0.55, 0.62, 0.62))
shine = material("brilho", (0.9, 0.95, 0.95))
crack = material("trinca", (0.3, 0.3, 0.3))
earth = material("terra", (0.45, 0.33, 0.22))
half = SIDE / 2
bay = SIDE / BAYS


def pane_mat(wall, k):
    if BROKEN and (wall, k) in MISSING:
        return None
    return cracked if BROKEN and (wall, k) in CRACKED else glass


def on_face(wall, at, along, up, out):
    """A point on a wall pane: `along` the wall, `up`, and `out` of its face toward the outside."""
    x, y, z = at
    sign = -1 if wall in ("s", "w") else 1
    if wall in ("s", "n"):
        return (x + along, y + up, z + sign * out)
    return (x + sign * out, y + up, z + along)


def face_rot(wall, deg):
    """Turn a strip lying flat on a wall pane by `deg` within the pane's plane."""
    return (0, 0, deg) if wall in ("s", "n") else (deg, 0, 0)


def wall_shine(name, wall, at):
    w, t = SHINE
    size = (w, (WALL - KNEE) * 0.8, t) if wall in ("s", "n") else (t, (WALL - KNEE) * 0.8, w)
    art_box(f"brilho-{name}", size, on_face(wall, at, -2, 0, GLASS), shine, rot=face_rot(wall, 35))


def zigzag(name, wall, at):
    """A zigzag crack down a pane: three short strips at alternating angles."""
    for j, (along, up, deg) in enumerate(((2, 5, 30), (0.5, 1, -35), (2.5, -3, 30))):
        size = (0.5, 5, 0.3) if wall in ("s", "n") else (0.3, 5, 0.5)
        art_box(f"trinca-{name}{j}", size, on_face(wall, at, along, up, GLASS), crack, rot=face_rot(wall, deg))


def jagged(name, wall, size, at, mat):
    """The lower third of a pane still in its frame, its top a row of glass teeth."""
    x, y, z = at
    h = size[1] / 3
    low = (size[0], h, size[2])
    art_box(f"vidro-{name}", low, (x, KNEE + h / 2, z), mat)
    width = bay - POST
    for j, (along, tall, deg) in enumerate(((-width * 0.3, 5, 20), (-width * 0.05, 3, -25), (width * 0.25, 6, 15))):
        tooth = (2.6, tall, size[2]) if wall in ("s", "n") else (size[0], tall, 2.6)
        art_box(f"dente-{name}{j}", tooth, on_face(wall, (x, KNEE + h + tall / 2 - 1, z), along, 0, 0), mat,
                rot=face_rot(wall, deg))


# floor and knee wall
art_box("chao", (SIDE - 2, 0.6, SIDE - 2), (0, 0.3, 0), earth)
for name, size, at in (("mureta-s", (SIDE + 3, KNEE, 3), (0, KNEE / 2, -half)),
                       ("mureta-w", (3, KNEE, SIDE + 3), (-half, KNEE / 2, 0)),
                       ("mureta-e", (3, KNEE, SIDE + 3), (half, KNEE / 2, 0))):
    art_box(name, size, at, stone)
door_gap = DOOR[0] + 2 * POST
for side in (-1, 1):  # the front knee wall either side of the door
    w = (SIDE + 3 - door_gap) / 2
    art_box(f"mureta-n{side}", (w, KNEE, 3), (side * (door_gap / 2 + w / 2), KNEE / 2, half), stone)

# posts, eave plates and wall panes
for k in range(BAYS + 1):
    t = -half + k * bay
    for x, z in ((t, -half), (t, half), (-half, t), (half, t)):
        art_box(f"esteio{x:.0f}_{z:.0f}", (POST, WALL, POST), (x, WALL / 2, z), frame)
for z in (-half, half):
    art_box(f"frechal{z:.0f}", (SIDE + POST, POST, POST), (0, WALL, z), frame)
for x in (-half, half):
    art_box(f"frechal{x:.0f}x", (POST, POST, SIDE + POST), (x, WALL, 0), frame)
pane_h = WALL - KNEE
door_bay = BAYS // 2
for k in range(BAYS):
    mid = -half + (k + 0.5) * bay
    for wall, size, at in (("s", (bay - POST, pane_h, GLASS), (mid, KNEE + pane_h / 2, -half)),
                           ("n", (bay - POST, pane_h, GLASS), (mid, KNEE + pane_h / 2, half)),
                           ("w", (GLASS, pane_h, bay - POST), (-half, KNEE + pane_h / 2, mid)),
                           ("e", (GLASS, pane_h, bay - POST), (half, KNEE + pane_h / 2, mid))):
        if wall == "n" and k in (door_bay - 1, door_bay):
            continue  # the door's two bays are built below
        mat = pane_mat(wall, k)
        if BROKEN and (wall, k) in JAGGED:
            jagged(f"{wall}{k}", wall, size, at, mat)
        elif mat:
            art_box(f"vidro-{wall}{k}", size, at, mat)
            wall_shine(f"{wall}{k}", wall, at)
            if BROKEN and (wall, k) in CRACKED:
                zigzag(f"{wall}{k}", wall, at)
    art_box(f"travessa-n{k}", (bay, 1.4, 1.4), (mid, KNEE + pane_h * 0.55, half + 0.4), frame)

# the door bays: a framed glass door in the middle and glass over it
door_x = -half + door_bay * bay
for side in (-1, 1):
    art_box(f"batente{side}", (POST, DOOR[1], POST), (door_x + side * (DOOR[0] / 2 + POST / 2), DOOR[1] / 2, half), frame)
art_box("verga", (DOOR[0] + 2 * POST, POST, POST), (door_x, DOOR[1] + POST / 2, half), frame)
for side in (-1, 1):  # glass beside the door frame, within the door bays
    w = bay - POST - (DOOR[0] / 2 + POST)
    art_box(f"vidro-porta{side}", (w, pane_h, GLASS),
            (door_x + side * (DOOR[0] / 2 + POST + w / 2), KNEE + pane_h / 2, half), glass)
art_box("vidro-bandeira", (DOOR[0], WALL - DOOR[1] - POST, GLASS), (door_x, (WALL + DOOR[1] + POST) / 2, half), glass)
if BROKEN:
    # hanging open on its left hinge, dropped at the free end
    hinge = door_x - DOOR[0] / 2
    a = 62
    cx = hinge + math.cos(math.radians(a)) * DOOR[0] / 2
    cz = half + math.sin(math.radians(a)) * DOOR[0] / 2
    art_box("porta", (DOOR[0], DOOR[1] - 1, 1.4), (cx, DOOR[1] / 2 - 1, cz), frame, rot=(0, -a, -5))
    art_box("porta-vidro", (DOOR[0] - 4, DOOR[1] - 6, 0.8), (cx, DOOR[1] / 2, cz + 0.3), cracked, rot=(0, -a, -5))
else:
    art_box("porta", (DOOR[0], DOOR[1], 1.4), (door_x, DOOR[1] / 2, half + 0.6), frame)
    art_box("porta-vidro", (DOOR[0] - 4, DOOR[1] - 5, 0.8), (door_x, DOOR[1] / 2 + 0.6, half + 1.2), glass)

# the gables: glass triangles with a frame edge
for z, name in ((-half, "s"), (half, "n")):
    prism(f"empena-{name}", [(-half, 0), (half, 0), (0, RISE)], GLASS, glass, along="z", centre=(0, WALL, z))

# the roof: rafters and a pane per bay on each slope; the ridge sags when broken
sag = 3.0 if BROKEN else 0.0
slope = math.hypot(half, RISE - sag)
angle = math.degrees(math.atan2(RISE - sag, half))
for side, wall in ((-1, "rw"), (1, "re")):
    cx = side * half / 2
    cy = WALL + (RISE - sag) / 2 + 0.8
    for k in range(BAYS):
        mid = -half + (k + 0.5) * bay
        mat = pane_mat(wall, k)
        if mat:
            art_box(f"telhado-{wall}{k}", (slope, GLASS, bay - POST), (cx, cy, mid), mat, rot=(0, 0, -side * angle))
            art_box(f"brilho-{wall}{k}", (slope * 0.7, SHINE[1], SHINE[0]), (cx, cy + GLASS, mid - bay * 0.2), shine,
                    rot=(0, 0, -side * angle))
    for k in range(BAYS + 1):
        t = -half + k * bay
        art_box(f"caibro-{wall}{k}", (slope, POST, POST), (cx, cy - 0.6, t), frame, rot=(0, 0, -side * angle))
art_box("cumeeira", (POST + 1, POST + 1, SIDE + 4), (0, WALL + RISE - sag + 0.6, 0), frame,
        rot=(4, 0, 0) if BROKEN else (0, 0, 0))

if BROKEN:
    loose_stones("caco", ((half + 6, 8, 1.6), (half + 5, -6, 1.2), (-6, half + 10, 1.4), (10, half + 8, 1.2)), cracked)
    loose_stones("pedra-solta", ((-half - 4, half - 6, 2.2), (half + 3, -half + 8, 1.8)), stone)
    weeds("mato", ((-18, -14, 7), (12, -6, 8), (-6, 16, 6), (20, 18, 6), (-half - 3, 6, 6), (half + 2, half - 2, 6),
                   (6, half + 3, 5)))

# Soft silhouettes under the pane reflections. Empty uses the original restored mesh.
if STATE in ("brotos", "cheia"):
    deep, light = material("folhagem"), material("broto")
    for face, bays in (("x", range(4)), ("z", (0, 3))):
        for k in bays:
            if STATE == "brotos" and k not in (0, 2):
                continue
            mid = -half + (k + 0.5) * bay
            for i, (x, height, direction) in enumerate(((-3, 8, -1), (0, 12, 1), (3, 7, 1))):
                h = (height - (k % 3)) * (0.7 if STATE == "brotos" else 1)
                profile = [(0, 0), (-2, h*0.45), (-1, h*0.78), (direction*3, h),
                           (direction*2 + 1, h*0.65), (2, h*0.35), (1, 0)]
                a = half + 0.38 + i*0.04
                location = (a, KNEE, mid+x) if face == "x" else (mid+x, KNEE, a)
                prism("cultivo", profile, 0.05, light if i == 2 else deep, along=face, centre=location)

export(f"estufa-{STATE}.glb")
