"""The farm house: one model for both houses (pieces/casa.json in wood, pieces/casa-pedra.json in stone), each at its own size.

Every part is its own material slot, named like the part of the old solid piece, so each house maps it to its own
material. The drawn details (door, windows, lantern, ivy, flowers) stay drawn parts in the piece files, placed with
the same numbers. Units: art px at density 1 ("unit": 2), atelier axes through common.art_* (y up, z toward the eye).
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, mesh_object, reset  # noqa: E402

# The house's shape per house (the old pieces' "forma" parameters): the same model, two sizes.
# Pick one with an argument after the script: `mlab blender casa.py madeira --out casa.glb`.
SIZES = {
    "madeira": {"W": 88, "D": 78, "H": 63, "BASE": 14, "ROOF_H": 50, "PORCH_D": 20, "CHIM_H": 110},
    "pedra": {"W": 76, "D": 92, "H": 58, "BASE": 14, "ROOF_H": 40, "PORCH_D": 16, "CHIM_H": 94},
}


def house_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in SIZES:
        raise SystemExit(f"casa.py needs a house name: {', '.join(SIZES)}")
    return names[0]


SIZE = SIZES[house_name()]
W = float(SIZE["W"])            # width, eave side
D = float(SIZE["D"])            # depth, gable toward the porch
H = float(SIZE["H"])            # wall height
BASE = float(SIZE["BASE"])      # stone base height
ROOF_H = float(SIZE["ROOF_H"])
PORCH_D = float(SIZE["PORCH_D"])
CHIM_H = float(SIZE["CHIM_H"])
EAVE = 4.0      # roof overhang past the walls
GABLE = 3.0     # roof overhang past the gables
DECK = 10.0     # porch floor height
ROOF_T = 3.0    # roof slab thickness
CORNER = 3.0    # corner boards

HALF = W / 2 + EAVE
RISE = ROOF_H * (W + 2 * EAVE) / W
EAVE_Y = H - ROOF_H * EAVE / (W / 2) + ROOF_T
SLOPE = math.degrees(math.atan2(RISE, HALF))
FRONT = D / 2


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at(x, y, z):
    """An atelier point (y up, z toward the eye) in Blender's axes."""
    return (x, -z, y)


def prism(name, profile, depth, mat):
    """A profile (x, y) in the atelier's front plane extruded along z, centred on z = 0."""
    bm = bmesh.new()
    ends = [[bm.verts.new(at(x, y, z)) for x, y in profile] for z in (-depth / 2, depth / 2)]
    a, b = ends
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, mat)


def lathe_at(name, profile, base, mat, segments=24):
    """A profile (radius, height) spun round an upright axis standing on `base` (atelier point)."""
    bm = bmesh.new()
    rings = [[bm.verts.new(at(base[0] + r * math.cos(2 * math.pi * k / segments), base[1] + y,
                              base[2] + r * math.sin(2 * math.pi * k / segments))) for k in range(segments)]
             for r, y in profile]
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            bm.faces.new((r0[k], r0[j], r1[j], r1[k]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return mesh_object(name, bm, mat)


def torus_at(name, r, tube, centre, mat, segments=24, sides=8):
    bm = bmesh.new()
    rings = []
    for k in range(segments):
        a = 2 * math.pi * k / segments
        rings.append([bm.verts.new(at(centre[0] + (r + tube * math.cos(b)) * math.cos(a),
                                      centre[1] + tube * math.sin(b),
                                      centre[2] + (r + tube * math.cos(b)) * math.sin(a)))
                      for b in (2 * math.pi * s / sides for s in range(sides))])
    for k in range(segments):
        r0, r1 = rings[k], rings[(k + 1) % segments]
        for s in range(sides):
            t = (s + 1) % sides
            bm.faces.new((r0[s], r0[t], r1[t], r1[s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return mesh_object(name, bm, mat)


def curve(points, steps=4):
    """A smooth profile through the points (Catmull-Rom), like the old lathe's "curve": true."""
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2 = points[max(i - 1, 0)], points[i], points[i + 1]
        p3 = points[min(i + 2, len(points) - 1)]
        for s in range(steps):
            t = s / steps
            out.append(tuple(0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t
                                    + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t ** 3) for c in (0, 1)))
    out.append(points[-1])
    return out


reset()
# Body
art_box("base", (W, BASE, D), (0, BASE / 2, 0), slot("base"))
walls = slot("paredes")
art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
gable = prism("gables", [(-W / 2, 0), (W / 2, 0), (0, ROOF_H)], D, walls)
gable.location = at(0, H - 0.5, 0)
corners = slot("cantos")
for cx, cz in ((W / 2 - 1, D / 2 - 1), (1 - W / 2, D / 2 - 1), (W / 2 - 1, 1 - D / 2)):
    art_box(f"corner{cx}{cz}", (CORNER, H - BASE, CORNER), (cx, (H + BASE) / 2, cz), corners)

# Roof: a slab ROOF_T thick, ridge along z, overhanging the eaves and the gables
roof = prism("roof", [(-HALF, 0), (0, RISE), (HALF, 0), (HALF, -ROOF_T), (0, RISE - ROOF_T), (-HALF, -ROOF_T)],
             D + 2 * GABLE, slot("telhado"))
roof.location = at(0, EAVE_Y, 0)
fascia = slot("beiral")
board = math.hypot(HALF, RISE) + 1
board_y = EAVE_Y + RISE / 2 + 0.5
for side in (-1, 1):
    art_box(f"fascia{side}", (board, 2.5, 2.0), (side * HALF / 2, board_y, FRONT + GABLE), fascia,
            rot=(0, 0, -side * SLOPE))

# Chimney
art_box("chimney", (11, 38, 11), (20, CHIM_H - 21, -22), slot("chamine"))
art_box("chimney-cap", (12.5, 2, 12.5), (20, CHIM_H - 1, -22), slot("chamine-topo"))
art_box("chimney-mouth", (7, 0.5, 7), (20, CHIM_H, -22), slot("chamine-boca"))

# Porch
art_box("deck", (W + 6, 4, PORCH_D), (-3, DECK - 2, FRONT + PORCH_D / 2), slot("deque"))
legs = slot("pernas")
for lx in (-W / 2 - 4, W / 2 - 2, -8):
    art_box(f"leg{lx}", (3, DECK - 4, 3), (lx, (DECK - 4) / 2, FRONT + PORCH_D - 2), legs)
steps = slot("degraus")
art_box("step-low", (24, DECK / 2, 10), (-10, DECK / 4, FRONT + PORCH_D + 5), steps)
art_box("step-high", (24, DECK, 5), (-10, DECK / 2, FRONT + PORCH_D + 2.5), steps)
art_box("doormat", (14, 1, 8), (-4, DECK + 0.5, FRONT + 6), slot("capacho"))

# Flower boxes under the windows
art_box("flowerbox-front", (14, 4, 4), (22, 30, FRONT + 2), slot("floreira-frente"))
art_box("flowerbox-side", (4, 4, 14), (W / 2 + 2, 31, -5), slot("floreira-lado"))

# Barrel on the porch
BARREL = (-34, DECK, FRONT + 7)
lathe_at("barrel", [(0, 0)] + curve([(5.6, 0), (6.6, 6.5), (5.6, 13)]) + [(0, 13)], BARREL, slot("barril"))
hoops = slot("aros")
for y in (2.5, 10.5):
    torus_at(f"hoop{y}", 6.2, 0.7, (BARREL[0], DECK + y, BARREL[2]), hoops)
lathe_at("barrel-lid", [(0, 0), (5.2, 0), (5.2, 0.6), (0, 0.6)], (BARREL[0], DECK + 12.8, BARREL[2]), slot("tampa"))

# Bench
bench = slot("banco")
art_box("bench-seat", (17, 1.5, 5), (18, DECK + 5, FRONT + 4.5), bench)
for y in (8.5, 11):
    art_box(f"bench-back{y}", (17, 1.5, 1), (18, DECK + y, FRONT + 1.5), bench)
for x in (10.2, 25.8):
    art_box(f"bench-post{x}", (1.2, 12, 1.2), (x, DECK + 6, FRONT + 1.5), bench)
    art_box(f"bench-leg{x}", (1.2, 4.5, 1.2), (x, DECK + 2.25, FRONT + 6.5), bench)

# Flower pot
lathe_at("pot", [(0, 0), (3, 0), (4.5, 7), (4.5, 8), (0, 8)], (38, DECK, FRONT + 14), slot("vaso"))

export(f"casa-{house_name()}.glb")
