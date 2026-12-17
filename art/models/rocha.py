"""Rocks: chiselled stone lumps (flat facets), in art units like the old SDF pieces.

Pick one with an argument after the script: `mlab blender rocha.py pequena --out rocha-pequena.glb`
(pequena, grande, rochedo, pequena-veio, grande-veio). The rochedo's biggest flat tops ("musgo-1", ...) and a few big side facets
("racha-1", ...) are their own slots: the piece stamps a clump of moss or a crack on each. A "-veio" rock is the same rock with one
facet of its own ("veio"; the big one two, "veios-1" and "veios-2"): the piece stamps its ore nuggets there (#188).
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, material, reset, shave  # noqa: E402

# Each lump: size (x, y up, z toward the eye), centre, turn about the vertical (degrees), as the SDF pieces had them,
# but the main lump square to the camera, so its top, left and right faces take three clear steps of light.
ROCKS = {
    "pequena": {"seed": 3, "lumps": [((9, 6, 8), (0, 3, 0), 0), ((6, 4, 6), (-4, 2, 2), -20)], "cracks": 1, "moss": 0},
    "grande": {"seed": 5, "lumps": [((15, 10, 13), (-1, 5, 0), 0), ((8, 5, 8), (7, 2.5, 4), 30)], "cracks": 2, "moss": 0},
    "rochedo": {"seed": 8, "lumps": [((22, 26, 18), (-2, 13, 0), 0), ((16, 16, 14), (12, 8, 6), 35),
                                     ((14, 11, 12), (-14, 5.5, 4), -15), ((10, 7, 9), (4, 3.5, 14), 35)],
                "cracks": 3, "moss": 3, "boulder": True},
}
# the same rocks with a vein of ore, "<rock>-veio", and the slots of their vein: the small one's biggest facet turned to
# the eye; the big one's too ("veios-1") and its biggest top ("veios-2"), so the ore runs over two faces
VEINS = {"pequena-veio": ("veio",), "grande-veio": ("veios-1", "veios-2")}
BOULDER_CUTS = 2     # a boulder has its shoulders already: only a couple of chips
CUTS = 5             # planes shaved off each block: its chipped corners and bevels (5-7 planes seen per lump)
CUT_DEPTH = (0.74, 0.9)  # where a cut falls, part of the way from the centre to the farthest corner
TAPER = 0.82         # the top face is this part of the foot's size
BOULDER_LOW = 0.8    # a boulder's lumps are this part of the SDF piece's height
BOULDER_SKEW = 0.12  # how far a boulder lump's footprint leans, part of its depth
BOULDER_VARY = 0.15  # width and depth vary this much per lump
BOULDER_TILT = 9    # degrees a boulder lump's top leans, either way
SHOULDER = 1.6       # the shoulder planes' slope (higher = steeper, closer to the top)
SHOULDER_CUT = (0.9, 0.96)  # where the shoulders fall, part of the way to the farthest point
GROW = 1.0           # the blocks' size against the old SDF pieces' boxes
SINK = 0.12          # each lump sits this part of its height into the ground


def rock_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for a in rest if not a.startswith("--") and (rest.index(a) == 0 or rest[rest.index(a) - 1] != "--out")]
    if not names or (names[0] not in ROCKS and names[0] not in VEINS):
        raise SystemExit(f"rocha.py needs a rock name: {', '.join([*ROCKS, *VEINS])}")
    return names[0]


def lump(name, size, at, turn, rng, mats, boulder=False):
    """A chiselled block: a box narrowed toward its top, its corners and edges cut off by a few random planes.

    The flat top, the left face and the right face take the light in three clear steps; the cuts make the chips.
    """
    sx, sy, sz = (GROW * s / 2 for s in size)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    for v in bm.verts:
        narrow = TAPER if v.co.z > 0 else 1.0
        v.co.x *= sx * narrow
        v.co.y *= sz * narrow
        v.co.z = GROW * size[1] * (v.co.z + 1) / 2 - SINK * size[1]  # from the ground up
    if boulder:
        # a boulder, not a pillar: lower, a footprint skewed and not square, shoulders cut all round the top
        sk = BOULDER_SKEW * (2 * rng.random() - 1)
        wide, deep = 1 + BOULDER_VARY * (2 * rng.random() - 1), 1 + BOULDER_VARY * (2 * rng.random() - 1)
        for v in bm.verts:
            v.co.z *= BOULDER_LOW
            v.co.x = v.co.x * wide + sk * v.co.y
            v.co.y *= deep
        top = max(v.co.z for v in bm.verts)
        for nx, ny in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, 1), (1, -1), (-1, -1)):
            n = Vector((nx / (sx * wide), ny / (sz * deep), SHOULDER / top))
            n.normalize()
            far = max(v.co.dot(n) for v in bm.verts)
            shave(bm, n, far * (SHOULDER_CUT[0] + (SHOULDER_CUT[1] - SHOULDER_CUT[0]) * rng.random()))
    for _ in range(BOULDER_CUTS if boulder else CUTS):
        # a corner or an edge of the top (or a side edge) shaved off
        d = Vector((rng.choice((-1, 1)) * sx, rng.choice((-1, 1)) * sz, GROW * size[1] * rng.choice((1, 1, 0.5)) - SINK * size[1]))
        n = Vector((d.x / sx * (0.6 + 0.8 * rng.random()), d.y / sz * (0.6 + 0.8 * rng.random()), (d.z / (GROW * size[1])) * (0.8 + 0.8 * rng.random())))
        n.normalize()
        far = max(v.co.dot(n) for v in bm.verts)
        cut = far * (CUT_DEPTH[0] + (CUT_DEPTH[1] - CUT_DEPTH[0]) * rng.random())
        shave(bm, n, cut)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = False
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    for m in mats:
        obj.data.materials.append(m)
    # atelier (x, y up, z toward the eye) -> Blender (x, -z, y); the lump's foot at its centre's height minus half
    obj.location = (at[0], -at[2], at[1] - size[1] / 2)
    tilt = [math.radians(BOULDER_TILT * (2 * rng.random() - 1)) for _ in range(2)] if boulder else (0, 0)
    obj.rotation_euler = (tilt[0], tilt[1], math.radians(turn))
    return obj


def mark_vein(obj, slots):
    """The vein (slots of its own): the main lump's biggest unmarked facet turned to the eye, then its biggest top, where
    the piece stamps the ore."""
    wanted = (lambda p: p.normal.y < -0.3, lambda p: p.normal.z > 0.5)
    for slot, facing in zip(slots, wanted):
        obj.data.materials.append(material(slot, (0.6, 0.45, 0.3)))
        free = [p for p in obj.data.polygons if p.material_index == 0 and facing(p)]
        max(free, key=lambda p: p.area).material_index = len(obj.data.materials) - 1


def mark_faces(obj, moss, cracks, slot):
    """Cracks on the biggest facets facing the eye, moss on the biggest up-facing tops: each its own slot, from slot."""
    me = obj.data
    marks = []
    if moss:
        tops = sorted((p for p in me.polygons if p.normal.z > 0.9), key=lambda p: -p.area)
        marks += tops[:moss]
    sides = sorted((p for p in me.polygons if abs(p.normal.z) < 0.5 and p.normal.y < -0.2), key=lambda p: -p.area)
    marks += [p for p in sides if p not in marks][:cracks]
    for i, p in enumerate(marks):
        p.material_index = slot + i
    return len(marks)


def build(name):
    """One of ROCKS (a `-veio` name: the same rock with its ore vein), its cracks and moss on their own slots."""
    rock = ROCKS[name.removesuffix("-veio")]
    rng = random.Random(rock["seed"])
    stone = material("pedra-bruta", (0.55, 0.5, 0.46))
    cracks_left, moss_left, n_crack, n_moss = rock["cracks"], rock["moss"], 0, 0
    lumps = []
    for i, (size, at, turn) in enumerate(rock["lumps"]):
        cracks = min(cracks_left, 1 if i else 2)
        moss = min(moss_left, 1)
        mats = [stone] + [material(f"musgo-{n_moss + k + 1}", (0.3, 0.45, 0.2)) for k in range(moss)] \
            + [material(f"racha-{n_crack + k + 1}", (0.3, 0.28, 0.26)) for k in range(cracks)]
        obj = lump(f"lump{i}", size, at, turn, rng, mats, rock.get("boulder", False))
        mark_faces(obj, moss, cracks, 1)
        lumps.append(obj)
        n_moss, n_crack = n_moss + moss, n_crack + cracks
        cracks_left, moss_left = cracks_left - cracks, moss_left - moss
    if name in VEINS:
        mark_vein(lumps[0], VEINS[name])


if __name__ == "__main__":
    reset()
    build(rock_name())
    export(f"rocha-{rock_name()}.glb")
