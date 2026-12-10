"""The village bandstand (pieces/coreto.json) on the chapel square: an octagonal stone platform with steps toward
the eye, eight slim posts with a railing, and an eight-sided tiled roof with a finial.

One model, two states: `mlab blender coreto.py restaurado --out coreto.glb` or `... ruina --out coreto-ruina.glb`.
The ruin keeps the platform and a few posts; the roof lies collapsed and the railing is broken. Units: art px at
density 1 ("unit": 2), atelier axes (y up, z toward the eye).
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import moss, vine_side, weeds  # noqa: E402
from common import art_box, art_sphere, export, material, mesh_object, reset  # noqa: E402

STATES = ("restaurado", "ruina")


def state_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in STATES:
        raise SystemExit(f"coreto.py needs a state: {', '.join(STATES)}")
    return names[0]


RUIN = state_name() == "ruina"
R = 34.0          # platform radius (corner)
DECK = 12.0       # platform height
POST_R = 29.0     # posts on this radius
POST_H = 44.0
ROOF_R = 37.0
ROOF_H = 20.0
RAIL_H = 10.0
SIDES = 8


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at(x, y, z):
    return (x, -z, y)


def corner(k, r):
    """The k-th corner of the octagon, a flat side toward the eye."""
    a = 2 * math.pi * (k + 0.5) / SIDES + math.pi / 2
    return r * math.cos(a), r * math.sin(a)


def octagon_prism(name, r, y0, y1, mat):
    bm = bmesh.new()
    lo = [bm.verts.new(at(*_xz(k, r, y0))) for k in range(SIDES)]
    hi = [bm.verts.new(at(*_xz(k, r, y1))) for k in range(SIDES)]
    bm.faces.new(lo)
    bm.faces.new(list(reversed(hi)))
    for k in range(SIDES):
        j = (k + 1) % SIDES
        bm.faces.new((lo[k], lo[j], hi[j], hi[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, mat)


def _xz(k, r, y):
    x, z = corner(k, r)
    return x, y, z


def roof_cone(name, r, h, y0, mat, keep=range(SIDES)):
    """The eight-sided roof as its own triangles (a slab with a little thickness), only the sides in `keep`."""
    bm = bmesh.new()
    apex_top = bm.verts.new(at(0, y0 + h, 0))
    apex_low = bm.verts.new(at(0, y0 + h - 1.2, 0))
    rim_top = [bm.verts.new(at(*_xz(k, r, y0))) for k in range(SIDES)]
    rim_low = [bm.verts.new(at(*_xz(k, r - 0.8, y0 - 1.2))) for k in range(SIDES)]
    for k in keep:
        j = (k + 1) % SIDES
        bm.faces.new((apex_top, rim_top[k], rim_top[j]))
        bm.faces.new((apex_low, rim_low[j], rim_low[k]))
        bm.faces.new((rim_top[k], rim_low[k], rim_low[j], rim_top[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, mat)


reset()
stone = slot("base")
octagon_prism("platform", R, 0, DECK, stone)
octagon_prism("deck", R - 1, DECK, DECK + 1.5, slot("deque"))
steps = slot("degraus")
for k, (d, h) in enumerate(((10, DECK * 2 / 3), (5, DECK / 3))):
    art_box(f"step{k}", (20, h, d), (0, h / 2, R * math.cos(math.pi / SIDES) + d / 2 - 1), steps)

posts = slot("colunas")
rail = slot("gradil")
missing = {1, 2, 5} if RUIN else set()
broken = {6: 18.0, 3: 26.0} if RUIN else {}
for k in range(SIDES):
    if k in missing:
        continue
    x, z = corner(k, POST_R)
    h = broken.get(k, POST_H)
    art_box(f"post{k}", (3, h, 3), (x, DECK + h / 2, z), posts)
# Railing between posts, open at the steps (the side toward the eye)
front = SIDES // 2 - 1  # the side whose middle faces +z
for k in range(SIDES):
    j = (k + 1) % SIDES
    (x0, z0), (x1, z1) = corner(k, POST_R), corner(j, POST_R)
    if abs((z0 + z1) / 2 - POST_R * math.cos(math.pi / SIDES)) < 1:
        continue
    if RUIN and k in (1, 4, 5):
        continue
    length = math.hypot(x1 - x0, z1 - z0)
    turn = -math.degrees(math.atan2(z1 - z0, x1 - x0))
    art_box(f"rail{k}", (length, 1.5, 1.5), ((x0 + x1) / 2, DECK + RAIL_H, (z0 + z1) / 2), rail, rot=(0, turn, 0))
    for t in (0.25, 0.5, 0.75):
        art_box(f"baluster{k}{t}", (1, RAIL_H, 1), (x0 + (x1 - x0) * t, DECK + RAIL_H / 2, z0 + (z1 - z0) * t), rail)

roof = slot("telhado")
if RUIN:
    # Three roof sides slid down to the deck on the left, the rest gone; a beam hangs from a post
    piece = roof_cone("roof-fallen", ROOF_R * 0.8, ROOF_H * 0.6, 0, roof, keep=range(0, 3))
    piece.rotation_euler = (math.radians(18), math.radians(-12), 0.4)
    piece.location = at(-14, DECK + 6, -6)
    art_box("beam", (36, 2.5, 2.5), (4, DECK + 22, -10), slot("caibros"), rot=(0, 20, 35))
    rubble = slot("entulho")
    for k, (x, z, s) in enumerate(((R + 4, 6, 5), (-R - 3, 14, 4), (10, R + 14, 3), (R - 2, -R + 6, 4))):
        art_box(f"rubble{k}", (s, s * 0.7, s * 0.9), (x, s * 0.35, z), rubble, rot=(0, 30 * k, 10 * k))
else:
    octagon_prism("ring-beam", POST_R + 2, DECK + POST_H, DECK + POST_H + 3, slot("cornija"))
    roof_cone("roof", ROOF_R, ROOF_H, DECK + POST_H + 3, roof)
    # A lit rim under the roof's edge and a ball finial lighten the roof over the slim posts
    octagon_prism("roof-rim", ROOF_R - 1, DECK + POST_H + 1.5, DECK + POST_H + 3, slot("cornija"))
    art_box("finial", (2, 6, 2), (0, DECK + POST_H + 3 + ROOF_H + 2, 0), slot("cornija"))
    art_sphere("finial-ball", 2.6, (0, DECK + POST_H + 3 + ROOF_H + 6, 0), slot("cornija"))

if RUIN:
    moss("moss", ((-10, DECK + 1.5, 12, 14, 4), (16, DECK + 1.5, -14, 10, 4)))
    weeds("weeds", ((-R - 2, 8, 5), (R, 16, 5), (12, R + 6, 4), (-16, R + 2, 4)))
    vine_side("vine", -6, 2, 10, R * math.cos(math.pi / SIDES), seed=0.5)

export(f"coreto-{state_name()}.glb")
