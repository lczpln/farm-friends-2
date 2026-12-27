"""Trees and bushes: a bark trunk with limbs into a crown of leaf clumps. Art units (density 1), Blender axes.

Pick one with an argument after the script: `mlab blender arvores.py arvore --out arvore.glb`
(arvore, arvore-larga, arvore-cipos, arvore-alta, arvore-pequena, arvore-nova-alta, arvore-nova-larga,
arvore-nova-torta, arvore-nova-dupla, arvore-torta, arvore-dupla, arvore-cipos-alta, arvore-cipos-torta,
arvore-muda, pinheiro-muda, arbusto, arvore-caida, and the names in PINES and ARAUCARIAS).
arvore-caida is the big arvore blown down by a storm: lying on the grass toward the front, its root plate standing up.
Bark is slot "casca"; every clump of leaves is its own slot ("copa-1", "copa-2"...), so the piece draws a line where
two clumps meet and the wind can move each one on its own.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, material, mesh_object, reset, shave  # noqa: E402

BARK_SEGMENTS = 12
BARK_BUMP = 0.1          # how far the bark strays from round, part of the radius
CLUMP_SUBDIV = 3         # icosphere detail of a leaf clump
CLUMP_LUMPS = 0.16       # how far a clump's surface bulges in and out, part of its radius
CLUMP_LUMP_SCALE = 0.11  # the size of those bulges (noise frequency per art unit)
CLUMP_FLAT = 0.82        # a clump is this much lower than wide: leaves hang, they don't stand up
LEAF_NOTCH = 0.12        # small bites in a clump's rim, part of its radius: its edge reads as leaves, not a bubble
LEAF_NOTCH_SCALE = 0.55  # their size (noise frequency per art unit: about 2 art units, 4 px at density 2)
TUFT = {"L": 1.0, "M": 0.7, "m": 0.6, "S": 0.45}  # tuft sizes, part of a tree's big tuft: big in the core, small at the rim
FALLEN = "arvore-caida"
ARAUCARIA = "araucaria"
LICHEN_BLOTS = 5          # small blots in one patch of lichen
ROOT_PLATE = (14.0, 5.0)  # the torn-up earth around a fallen tree's foot: radius, thickness (art units)
ROOT_PLATE_LUMPS = 0.45   # how ragged the plate is, part of its size
ROOT_PLATE_TILT = -30     # degrees the plate leans back from the trunk end: a wall torn up, seen 3/4
PEBBLES = 9               # stones caught in the plate's rim
HAIR_ROOTS = 8            # thin roots hanging from the rim
ROOT_ENDS = 5             # torn root ends sticking out of the plate
FALLEN_REST = 0.6         # a lying crown's clumps flatten no lower than this over the grass
# A young crown's right side comes this much nearer than its left (per unit to the right), as the first young tree's:
# its shadow then falls down and to the right like every other tree's.
CROWN_TURN = 0.8
VINE_TOP = 48     # where a hanging vine starts inside the crown (art units up)
VINE_BEND = 10    # its first stretch, still coming out of the leaves
VINE_OUT = 9      # how far before the crown's middle it hangs
SEEN_DROP = 0.577  # how far up a thing must go to look as high as one unit further back (iso camera, 30 degrees)


def tufts(big, rows):
    """Clumps as (x, y toward the back, z up, size letter): radii from the tree's big tuft radius."""
    return [((x, y, z), (big * TUFT[k], big * TUFT[k] * 0.88, big * TUFT[k] * 0.85)) for x, y, z, k in rows]


def seen(right, near, up):
    """A point given as the iso camera sees it: art units to the right on screen, toward the viewer, and up."""
    half = math.sqrt(0.5)
    return (half * (right + near), half * (right - near), up)


def tufts_seen(big, rows):
    """Like tufts, placed as the camera sees them: (right, near, up, size letter)."""
    turned = [(right, near + CROWN_TURN * right, up + CROWN_TURN * right * SEEN_DROP, k) for right, near, up, k in rows]
    return tufts(big, [(*seen(right, near, up), k) for right, near, up, k in turned])


# Each tree: the trunk (foot radius, top radius, height, lean), its limbs (from height, to a clump's middle), the
# clumps ((x, y toward the back, z up) middle, (rx, ry, rz) radii) and the roots. The front is Blender -y.
TREES = {
    "arvore": {
        "seed": 1,
        "trunk": (6.0, 3.4, 30.0, (0.0, 0.0)),
        "clumps": tufts(18, [(0, 4, 64, "L"), (-14, 3, 57, "L"), (14, 0, 59, "L"),
                             (-25, 0, 52, "M"), (25, -2, 53, "M"), (3, -9, 54, "M"),
                             (-4, 8, 76, "S"), (9, 4, 75, "S"), (-31, -3, 46, "S"), (32, -4, 47, "S")]),
        "limbs": [(24, 1), (26, 2), (20, 3), (21, 4), (17, 8), (18, 9)],
        "roots": 3,
    },
    "arvore-larga": {
        "seed": 2,
        "trunk": (6.4, 3.8, 26.0, (0.0, 0.0)),
        "clumps": tufts(19, [(0, 4, 58, "L"), (-17, 2, 53, "L"), (17, 1, 54, "L"),
                             (-31, 0, 48, "M"), (31, -1, 49, "M"), (-2, 12, 66, "M"),
                             (-42, -3, 43, "S"), (42, -4, 44, "S"), (-22, -11, 45, "S"), (8, 6, 70, "S")]),
        "limbs": [(19, 1), (21, 2), (18, 3), (20, 4), (16, 6), (17, 7), (15, 8)],
        "roots": 3,
    },
    "arvore-cipos": {
        "seed": 2,
        "trunk": (6.4, 3.8, 26.0, (0.0, 0.0)),
        "clumps": tufts(19, [(-7, 4, 64, "L"), (-23, 1, 57, "L"), (15, 1, 57, "L"),
                             (-35, 0, 52, "M"), (33, 0, 49, "L"), (-17, 10, 72, "M"),
                             (-45, -3, 45, "S"), (46, -3, 45, "S"), (-16, -12, 46, "S"),
                             (25, -10, 48, "M"), (5, -10, 54, "M")]),
        "limbs": [(19, 1), (21, 2), (18, 3), (20, 4), (16, 6), (17, 7), (15, 8)],
        "roots": 3,
    },
    # the same trunk and vines under a tall crown in floors
    "arvore-cipos-alta": {
        "seed": 43,
        "trunk": (6.4, 3.8, 34.0, (0.0, 0.0)),
        "clumps": tufts_seen(17, [(-10, 0, 62, "L"), (11, 0, 64, "L"), (0, 1, 74, "L"), (-24, 1, 55, "M"), (25, 1, 57, "M"),
                                  (0, 10, 56, "M"), (-10, 2, 78, "M"), (9, 2, 80, "M"), (-31, 2, 49, "S"), (33, 2, 50, "S")]),
        "limbs": [(28, 0), (30, 1), (24, 3), (26, 4)],
        "roots": 3,
        "vines": [(-27, 14), (-14, 26), (28, 10)],
    },
    # leaning, its crown and its vines to one side
    "arvore-cipos-torta": {
        "seed": 44,
        "trunk": (6.4, 3.8, 30.0, seen(-10, 0, 0)[:2]),
        "clumps": tufts_seen(18, [(-16, 0, 62, "L"), (-31, 0, 55, "L"), (0, 1, 59, "L"), (14, 6, 52, "M"), (-43, 1, 48, "M"),
                                  (-17, 9, 52, "M"), (-22, -2, 75, "M"), (-7, -2, 72, "M"), (22, 3, 46, "S")]),
        "limbs": [(26, 0), (24, 1), (25, 2), (17, 3)],
        "roots": 3,
        "vines": [(-42, 22), (-32, 30), (14, 18)],
    },
    "arvore-alta": {
        "seed": 6,
        "trunk": (5.4, 3.2, 34.0, (0.0, 0.0)),
        "clumps": tufts(15, [(0, 3, 76, "L"), (-6, 2, 64, "L"), (7, 1, 66, "L"),
                             (1, 4, 90, "M"), (-12, 3, 78, "M"), (13, 2, 80, "M"),
                             (-16, -2, 57, "S"), (16, -3, 59, "S"), (-3, 5, 100, "S"), (0, -9, 60, "S")]),
        "limbs": [(28, 1), (30, 2), (26, 6), (27, 7)],
        "roots": 3,
    },
    # big trees of the wood with another crown (same trunk foot)
    "arvore-torta": {
        "seed": 41,
        "trunk": (6.0, 3.6, 32.0, seen(11, 0, 0)[:2]),
        "clumps": tufts_seen(18, [(18, 0, 62, "L"), (3, 1, 58, "L"), (32, 0, 55, "L"), (-12, 2, 52, "M"), (44, 1, 49, "M"),
                                  (20, 9, 52, "M"), (12, -3, 74, "M"), (26, -2, 73, "S"), (-21, 3, 46, "S")]),
        "limbs": [(28, 0), (24, 1), (27, 2), (18, 3), (25, 4)],
        "roots": 3,
    },
    "arvore-dupla": {
        "seed": 42,
        "trunk": (6.4, 4.0, 22.0, (0.0, 0.0)),
        "clumps": tufts_seen(17, [(-16, 0, 70, "L"), (-27, 1, 61, "M"), (-5, 0, 63, "M"), (-13, -2, 83, "M"), (-34, 2, 54, "S"),
                                  (21, 2, 57, "L"), (33, 2, 50, "M"), (12, 4, 49, "M"), (18, 0, 69, "S"), (39, 3, 44, "S")]),
        "limbs": [(18, 0), (15, 5), (20, 1), (17, 6)],
        "roots": 3,
    },
    "arvore-pequena": {
        "seed": 5,
        "trunk": (4.4, 2.6, 20.0, (0.0, 0.0)),
        "clumps": tufts(13, [(0, 3, 40, "L"), (-8, 1, 35, "M"), (9, 0, 36, "M"),
                             (-14, -2, 30, "S"), (14, -3, 31, "S"), (2, 5, 49, "S")]),
        "limbs": [(15, 1), (16, 2), (13, 3), (14, 4)],
        "roots": 3,
    },
    # the other young trees a planted seed grows into: the same tree and trunk foot, another crown
    "arvore-nova-alta": {
        "seed": 11,
        "trunk": (4.3, 2.4, 24.0, (0.0, 0.0)),
        "clumps": tufts_seen(12, [(0, 0, 47, "L"), (-9, 1, 42, "M"), (9, 1, 44, "M"), (0, 8, 38, "M"),
                                  (-11, 2, 34, "S"), (14, 1, 34, "S"), (-7, 0, 51, "S"), (6, 1, 49, "S"), (0, 1, 54, "M")]),
        "limbs": [(18, 1), (19, 2), (16, 4), (15, 5), (21, 0)],
        "roots": 3,
    },
    "arvore-nova-larga": {
        "seed": 12,
        "trunk": (4.6, 2.8, 16.0, (0.0, 0.0)),
        "clumps": tufts_seen(12, [(-7, 0, 38, "L"), (8, -1, 39, "M"), (1, 8, 35, "M"),
                                  (-16, 1, 34, "M"), (17, 0, 35, "M"), (-21, 3, 29, "S"), (0, -4, 46, "S")]),
        "limbs": [(12, 0), (13, 1), (10, 3), (11, 4)],
        "roots": 3,
    },
    "arvore-nova-torta": {
        "seed": 13,
        "trunk": (4.4, 2.6, 23.0, seen(9, 0, 0)[:2]),
        "clumps": tufts_seen(12, [(15, 0, 43, "L"), (4, 1, 40, "M"), (26, 1, 38, "M"),
                                  (-6, 2, 35, "S"), (17, -2, 53, "S"), (17, 9, 36, "M")]),
        "limbs": [(20, 0), (15, 1), (19, 2), (12, 3)],
        "roots": 3,
    },
    "arvore-nova-dupla": {
        "seed": 14,
        "trunk": (4.6, 2.8, 14.0, (0.0, 0.0)),
        "clumps": tufts_seen(12, [(-9, 0, 47, "L"), (-16, 2, 41, "S"), (-6, -2, 56, "S"),
                                  (10, 2, 40, "L"), (18, 3, 35, "S"), (8, -3, 48, "S"), (0, 2, 39, "S")]),
        "limbs": [(11, 0), (9, 4)],
        "roots": 3,
    },
    # the sapling planted from a tree seed: a thin stem forking low into two twigs under three small tufts of
    # different sizes, the grown arvore's shape in small. Its tufts are one slot "tufo" (finer leaves than a crown's).
    "arvore-muda": {
        "seed": 7,
        "trunk": (2.0, 1.6, 9.0, (0.0, 0.0)),
        "clumps": tufts(5, [(0, 2, 23, "L"), (-7, 0, 14, "M"), (7, -3, 14, "m")]),
        "limbs": [(5, 1), (6.5, 2), (8, 0)],
        "roots": 0,
        "clump_slot": "tufo",
    },
    "arbusto": {
        "seed": 4,
        "trunk": None,
        "clumps": [((1, 4, 11), (10, 9, 9)),
                   ((-10, -2, 4), (12, 10, 9)), ((10, -3, 4), (12, 10, 9))],
        "limbs": [],
        "roots": 0,
        "flat_foot": True,
    },
}


def model_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in TREES and names[0] not in (*PINES, PINE_SAPLING, *ARAUCARIAS, FALLEN):
        raise SystemExit(f"arvores.py needs a model name: {', '.join([*TREES, *PINES, PINE_SAPLING, *ARAUCARIAS])}, {FALLEN}")
    return names[0]


def tube(name, rings, mat, rng, close_top=True):
    """A bark tube through (radius, centre) rings, bottom to top, its bumps the same all along it."""
    bm = bmesh.new()
    bumps = [1 + BARK_BUMP * (2 * rng.random() - 1) for _ in range(BARK_SEGMENTS)]
    loops = []
    for k, (r, c) in enumerate(rings):
        nxt = rings[min(k + 1, len(rings) - 1)][1]
        prv = rings[max(k - 1, 0)][1]
        axis = (Vector(nxt) - Vector(prv)).normalized()
        side = axis.cross(Vector((0, 0, 1)) if abs(axis.z) < 0.9 else Vector((1, 0, 0))).normalized()
        if abs(axis.z) >= 0.9:
            side = Vector((1, 0, 0))
        up = axis.cross(side).normalized()
        loop = []
        for i in range(BARK_SEGMENTS):
            a = 2 * math.pi * i / BARK_SEGMENTS
            off = side * (r * bumps[i] * math.cos(a)) + up * (r * bumps[i] * math.sin(a))
            loop.append(bm.verts.new(Vector(c) + off))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for i in range(BARK_SEGMENTS):
            j = (i + 1) % BARK_SEGMENTS
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(loops[0])))
    if close_top:
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return mesh_object(name, bm, mat)


def clump(name, centre, radii, rng, mat, flat_foot=False):
    """A clump of leaves: a ball pushed in and out by noise, lower than wide."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=CLUMP_SUBDIV, radius=1.0)
    off = Vector((rng.random() * 100, rng.random() * 100, rng.random() * 100))
    for v in bm.verts:
        d = v.co.normalized()
        p = Vector((d.x * radii[0], d.y * radii[1], d.z * radii[2] * CLUMP_FLAT))
        bulge = 1 + CLUMP_LUMPS * noise.noise(p * CLUMP_LUMP_SCALE + off) + LEAF_NOTCH * noise.noise(p * LEAF_NOTCH_SCALE - off)
        v.co = Vector(centre) + p * bulge
    if flat_foot:
        # a bush sits on the ground: its clumps are cut flat at the ground line, a mound and not a floating ball
        shave(bm, Vector((0, 0, -1)), 0.0)
    for f in bm.faces:
        f.smooth = True
    return mesh_object(name, bm, mat)


def trunk_and_limbs(spec, bark, rng):
    foot, top, height, lean = spec["trunk"]
    rings = [(foot * 1.35, (0, 0, 0)), (foot * 1.1, (0, 0, 1.5)), (foot, (0, 0, 4))]
    steps = 4
    for s in range(1, steps + 1):
        t = s / steps
        rings.append((foot + (top - foot) * t, (lean[0] * t, lean[1] * t, 4 + (height - 4) * t)))
    tube("tronco", rings, bark, rng)
    trunk_top = Vector(rings[-1][1])
    for k, (from_z, to) in enumerate(spec["limbs"]):
        target = Vector(spec["clumps"][to][0])
        start = Vector((lean[0] * from_z / height, lean[1] * from_z / height, from_z))
        # a limb leaves the trunk outward, then bends up into its clump
        mid = start.lerp(target, 0.5)
        mid.z = start.z + (target.z - start.z) * 0.35
        # the limb ends at its clump's middle, thick enough there that a clump moved by the wind still covers it
        entry = start.lerp(target, 0.75)
        r0 = top * 0.8
        tube(f"galho{k}", [(r0, tuple(start)), (r0 * 0.75, tuple(mid)), (r0 * 0.6, tuple(entry)),
                           (r0 * 0.5, tuple(target))], bark, rng)
    return trunk_top


def roots(count, foot, bark, rng):
    for k in range(count):
        a = math.radians(-90 + 120 * k + rng.uniform(-20, 20))  # one toward the front, two to the sides
        out = Vector((math.cos(a), math.sin(a), 0))
        tube(f"raiz{k}", [(foot * 0.55, tuple(out * foot * 0.6 + Vector((0, 0, 1.2)))),
                          (foot * 0.35, tuple(out * foot * 1.25 + Vector((0, 0, 0.4)))),
                          (foot * 0.15, tuple(out * foot * 1.8 + Vector((0, 0, -0.3))))], bark, rng)


def skirt(name, at, radius, height, rng, segments=16, ragged=0.12):
    """A skirt of needles around `at` (its foot's middle): an underside dish, the rim, then the cone up to its tip."""
    bm = bmesh.new()
    lump = [1 + ragged * (2 * rng.random() - 1) for _ in range(segments)]
    x, y, z = at
    prof = [(radius * 0.3, z + height * 0.4), (radius * 0.9, z + height * 0.04), (radius, z),
            (radius * 0.45, z + height * 0.3), (0.5, z + height)]
    rings = []
    for rr, zz in prof:
        rings.append([bm.verts.new((x + rr * lump[i] * math.cos(2 * math.pi * i / segments),
                                    y + rr * lump[i] * math.sin(2 * math.pi * i / segments), zz)) for i in range(segments)])
    for a, b in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    mesh_object(name, bm, material(name, (0.25, 0.4, 0.2)))


# Each pine: its dice, the trunk's height and its skirts of needles, bottom to top: (foot z, radius, height, how far
# it sits to the right as seen).
PINES = {
    "pinheiro": {"seed": 9, "top": 78, "tiers": [(22, 18, 24, 0), (37, 15, 22, 0), (51, 12, 20, 0), (64, 9, 17, 0), (76, 5.5, 15, 0)]},
    # narrow and tall, its skirts close together
    "pinheiro-fino": {"seed": 21, "top": 88, "tiers": [(18, 13.5, 20, 0), (30, 12.5, 19, 0), (42, 11, 18, 0), (54, 9.5, 17, 0),
                                                       (66, 7.5, 16, 0), (77, 5.5, 14, 0), (87, 3.5, 12, 0)]},
    # low and wide, heavy skirts on a short trunk
    "pinheiro-largo": {"seed": 22, "top": 64, "tiers": [(20, 21, 25, 0), (35, 17, 22, 0), (49, 12, 20, 0), (64, 5.5, 14, 0)]},
    # an old one: bare below, its skirts apart and off the middle, the top bent
    "pinheiro-velho": {"seed": 23, "top": 76, "tiers": [(33, 17, 17, 2), (47, 12.5, 15, -3), (58, 13, 16, 3), (71, 8.5, 15, -1),
                                                        (81, 5, 14, 2)]},
}
# The pine's sapling, as tall as the broadleaf one (arvore-muda): a thin stem under three little skirts, already a
# point, so whoever plants a pine sees a pine grow. Each skirt is a slot of its own ("agulhas-N", finer needles than a
# grown pine's), so each has its lit edge above and its shade below.
PINE_SAPLING = "pinheiro-muda"
PINE_SAPLING_SPEC = {"seed": 1, "stem": (1.9, 0.9, 24), "tiers": [(10, 7.4, 6.5, 0.5), (16, 5.6, 6.5, -0.5), (22, 3.6, 7.5, 0)]}


def pine(name, bark):
    """A conifer: a straight trunk under stacked skirts of needles, each tier narrower, the top a point."""
    spec = PINES[name]
    rng = random.Random(spec["seed"])
    tube("tronco", [(4.4, (0, 0, 0)), (3.4, (0, 0, 2.5)), (2.8, (0, 0, 24)), (1.4, (0, 0, spec["top"]))], bark, rng)
    for k, (z, r, h, right) in enumerate(spec["tiers"]):
        skirt(f"copa-{k + 1}", seen(right, 0, z), r, h, rng)


def pine_sapling(bark, lift=0):
    """The little pine at the origin, on its own or on a stump (madeira.py); `lift` shows more stem under its skirts."""
    foot, tip, top = PINE_SAPLING_SPEC["stem"]
    rng = random.Random(PINE_SAPLING_SPEC["seed"])
    tube("tronco", [(foot, (0, 0, 0)), (tip, (0, 0, top + lift))], bark, rng)
    for k, (z, r, h, right) in enumerate(PINE_SAPLING_SPEC["tiers"]):
        skirt(f"agulhas-{k + 1}", seen(right, 0, z + lift), r, h, rng)


def lichen(spots, rng):
    """Pale crusts on the bark (slot "liquen") at (right, near, up, size): each a ragged patch of small blots."""
    for k, (right, near, up, size) in enumerate(spots):
        for j in range(LICHEN_BLOTS):
            r = size * rng.uniform(0.35, 0.6)
            at = seen(right + size * rng.uniform(-0.6, 0.6), near, up + size * 1.7 * (j / (LICHEN_BLOTS - 1) * 2 - 1))
            clump(f"liquen{k}.{j}", at, (r, r, r * 1.1), rng, material("liquen", (0.7, 0.75, 0.55)))


# Each araucaria: its dice, the trunk's top (right, up) and its tufts: (middle as seen, radius, limb's height on the
# trunk). The rim's tufts, the crown's middle, one short low limb: three sizes of tuft and gaps between them, so the
# crown is a candelabra and not one cap.
ARAUCARIAS = {
    ARAUCARIA: {
        "seed": 22,
        "top": 78,
        "tufts": [((-30, 0, 75), 9, 57), ((30, -2, 77), 7, 61), ((-17, 9, 74), 6, 56), ((18, 9, 75), 9, 59),
                  ((-16, -7, 79), 7.5, 66), ((14, -8, 80), 9, 68), ((0, 5, 79), 7.5, 66), ((-1, -5, 84), 6.5, 74),
                  ((-12, 3, 46), 6, 39)],
        "lichen": True,
    },
    # still young: shorter, a thin trunk, short limbs all the way up at uneven heights, a round tip
    "araucaria-jovem": {
        "seed": 31,
        "top": 58,
        "girth": 0.62,
        "tufts": [((-21, 2, 33), 6.5, 23), ((17, 1, 39), 6, 29), ((4, 8, 31), 5.5, 23), ((-13, 2, 48), 6, 37),
                  ((19, 0, 51), 5.5, 41), ((-3, 7, 44), 5, 36), ((-10, 1, 60), 5, 50), ((8, 1, 56), 5, 47),
                  ((1, 0, 66), 6.5, 56)],
        "lichen": False,
    },
    # two crowns, one over the other, on a taller trunk
    "araucaria-alta": {
        "seed": 32,
        "top": 88,
        "tufts": [((-24, 1, 62), 7, 47), ((25, 0, 65), 8, 50), ((-9, 9, 61), 6.5, 48), ((10, 8, 63), 6, 50),
                  ((-19, 0, 87), 8, 74), ((20, 0, 86), 7, 73), ((-7, 6, 88), 7, 76), ((8, -4, 91), 8, 79),
                  ((-3, -5, 94), 6.5, 84)],
        "lichen": True,
    },
}


def araucaria(name, bark):
    """The serra's own pine, grown old: a bare trunk and a flat crown of limbs that curve up into tufts, like a candelabra."""
    spec = ARAUCARIAS[name]
    rng = random.Random(spec["seed"])
    girth, top = spec.get("girth", 1.0), spec["top"]
    trunk = [(6.2, 0, 0), (4.6, 0, 3), (3.8, -1, 24), (3.2, 0, min(50, top - 8)), (2.4, 1, top)]
    tube("tronco", [(radius * girth, seen(right, 0, up)) for radius, right, up in trunk], bark, rng)
    roots(3, 4.6 * girth, bark, rng)
    for k, ((right, near, up), r, from_z) in enumerate(spec["tufts"]):
        clump(f"copa-{k + 1}", seen(right, near, up), (r, r, r * 0.55), rng, material(f"copa-{k + 1}", (0.25, 0.4, 0.2)))
        rise = up - from_z
        # an arm goes out rising a little, then turns up under its tuft
        arm = [(0.0, 0.0), (0.35, 0.1), (0.65, 0.27), (0.87, 0.55), (1.0, 1.0)]
        tube(f"galho{k}", [(1.6 - 0.8 * out, seen(right * out, near * out, from_z + rise * lift)) for out, lift in arm], bark, rng)
    if not spec["lichen"]:
        return
    lichen([(0, 4, 13, 2.4), (-2, 3.4, 28, 2.2), (0.5, 3.2, 44, 2.0),
            (0, -3.8, 19, 2.6), (-1, -3.3, 36, 2.2)], rng)  # the last two show on the turned preset


def tree(name, bark):
    """Builds one of TREES (its trunk, limbs, roots and leaf clumps) at the origin."""
    spec = TREES[name]
    rng = random.Random(spec["seed"])
    if spec["trunk"]:
        trunk_and_limbs(spec, bark, rng)
        roots(spec["roots"], spec["trunk"][0], bark, rng)
    for k, (centre, radii) in enumerate(spec["clumps"]):
        slot = spec.get("clump_slot", f"copa-{k + 1}")
        clump(f"copa-{k + 1}", centre, radii, rng, material(slot, (0.25, 0.4, 0.2)), spec.get("flat_foot", False))


def vine(k, right, end, rng):
    """A vine hanging from the crown to `end` over the grass, `right` of the trunk as seen, small leaves on both sides."""
    near = CROWN_TURN * right
    lift = near * SEEN_DROP
    # it leaves from inside the crown and hangs a little before it
    stem = [(1.25, seen(right + 1.4 * math.sin(z / 4), near + VINE_OUT * min(1.0, (VINE_TOP - z) / VINE_BEND), z + lift))
            for z in range(end, VINE_TOP, 3)]
    tube(f"cipo{k}", stem, material("cipo", (0.2, 0.3, 0.1)), rng)
    for j, z in enumerate(range(end, min(end + 26, VINE_TOP - VINE_BEND), 6)):
        side = 2.8 if j % 2 else -2.8
        clump(f"folha{k}.{j}", seen(right + side, near + VINE_OUT, z + lift), (2.8, 2.8, 2.3), rng, material("folha", (0.4, 0.5, 0.2)))


def root_plate(rng, bark):
    """The earth torn up with the roots: a ragged lump under the foot (slot "terra"), root ends poking out of it."""
    radius, thick = ROOT_PLATE
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    off = Vector((rng.random() * 100, rng.random() * 100, rng.random() * 100))
    for v in bm.verts:
        d = v.co.normalized()
        p = Vector((d.x * radius, d.y * radius, d.z * thick))
        v.co = p * (1 + ROOT_PLATE_LUMPS * noise.noise(p * 0.25 + off)) + Vector((0, 0, -thick * 0.4))
    for f in bm.faces:
        f.smooth = True
    mesh_object("terra", bm, material("terra", (0.45, 0.33, 0.22)))
    for k in range(PEBBLES):
        a = 2 * math.pi * rng.random()
        at = Vector((math.cos(a), math.sin(a), 0)) * radius * rng.uniform(0.75, 1.05) + Vector((0, 0, -thick * rng.uniform(0.1, 0.7)))
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rng.uniform(1.0, 1.6))
        bmesh.ops.translate(bm, vec=at, verts=bm.verts)
        mesh_object(f"pedrinha{k}", bm, material("pedrinha", (0.55, 0.55, 0.52)))
    for k in range(HAIR_ROOTS):
        a = 2 * math.pi * (k + rng.random()) / HAIR_ROOTS
        out = Vector((math.cos(a), math.sin(a), 0))
        tube(f"raiz-fina{k}", [(0.7, tuple(out * radius * 0.9 + Vector((0, 0, -thick * 0.3)))),
                               (0.5, tuple(out * (radius + 2.5) + Vector((0, 0, -thick * 0.6)))),
                               (0.3, tuple(out * (radius + 3.5) + Vector((0, 0, -thick * 1.4))))], bark, rng)
    for k in range(ROOT_ENDS):
        # thick torn roots: out along the plate, then bending away from the trunk, thinning to a blunt end
        a = 2 * math.pi * (k + rng.uniform(-0.25, 0.25)) / ROOT_ENDS
        out = Vector((math.cos(a), math.sin(a), 0))
        reach = radius * rng.uniform(0.55, 0.85)
        tube(f"raiz-ponta{k}", [(2.4, tuple(out * reach * 0.8 + Vector((0, 0, -thick * 0.5)))),
                                (2.0, tuple(out * (reach + 1.5) + Vector((0, 0, -thick * 0.9)))),
                                (1.5, tuple(out * (reach + 3.0) + Vector((0, 0, -thick * 1.6)))),
                                (1.1, tuple(out * (reach + 3.4) + Vector((0, 0, -thick * 2.3))))], bark, rng)


def topple(trunk_radius):
    """Lays the whole tree down toward the front (Blender -y), resting on its trunk; clumps flatten on the grass."""
    from mathutils import Matrix
    turn = Matrix.Rotation(math.radians(90), 4, "X")
    for obj in bpy.data.objects:
        obj.data.transform(turn @ obj.matrix_world)
        obj.matrix_world = Matrix.Identity(4)
        obj.data.transform(Matrix.Translation((0, 0, trunk_radius)))
        rest = FALLEN_REST if obj.name.startswith("copa") else 0.0
        for v in obj.data.vertices:
            v.co.z = max(v.co.z, rest)
        obj.data.update()


if __name__ == "__main__":  # frutiferas.py and madeira.py import the helpers above
    reset()
    name = model_name()
    bark = material("casca", (0.3, 0.17, 0.12))
    if name in PINES:
        pine(name, bark)
    elif name == PINE_SAPLING:
        pine_sapling(bark)
    elif name in ARAUCARIAS:
        araucaria(name, bark)
    elif name == FALLEN:
        tree("arvore", bark)
        before = set(bpy.data.objects)
        root_plate(random.Random(3), bark)
        from mathutils import Matrix
        lean = Matrix.Rotation(math.radians(ROOT_PLATE_TILT), 4, "X")
        for obj in set(bpy.data.objects) - before:
            obj.matrix_world = lean @ obj.matrix_world
        topple(TREES["arvore"]["trunk"][0])
    else:
        tree(name, bark)
    if name == "arvore-cipos":
        rng = random.Random(12)
        for side, end in [(-1, 10), (1, 15)]:
            stem = [(1.25, (side * (33 + 2 * math.sin(z / 4)), -9, z)) for z in range(end, 52, 3)]
            tube(f"cipo{side}", stem, material("cipo", (0.2, 0.3, 0.1)), rng)
            for k, (_, (x, y, z)) in enumerate(stem[:10:2]):
                dx = 2.6 if k % 2 else -2.6
                clump(f"folha{side}.{k}", (x + dx, y, z), (3.5, 1.9, 2.3), rng,
                      material("folha", (0.4, 0.5, 0.2)))
    for k, (right, end) in enumerate(TREES.get(name, {}).get("vines", [])):
        vine(k, right, end, random.Random(50 + k))
    export(f"{name}.glb")
