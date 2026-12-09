"""Cut wood: a stump with roots, and the firewood stack. Art units, atelier axes via common.art_*.

Pick one with an argument after the script: `mlab blender madeira.py toco --out toco.glb` (toco, lenha).
Bark is slot "casca"; every cut face is its own slot ("corte", "ponta-1"...) that the piece stamps the rings on.
"""
import math
import os
import random
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, material, mesh_object, reset  # noqa: E402

BARK_BUMP = 0.08     # how far the bark strays from round, part of the radius
SEGMENTS = 14


def model_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in ("toco", "lenha"):
        raise SystemExit("madeira.py needs a model name: toco, lenha")
    return names[0]


def trunk(name, rings, bark, top, bottom=None, rng=None, axis="z"):
    """A bark tube through (radius, position) rings, its last ring closed by a cut face of its own slot.

    axis "z" stands it up (Blender z); "y" lays it toward the eye (Blender -y = atelier front).
    """
    bm = bmesh.new()
    bumps = [1 + BARK_BUMP * (2 * rng.random() - 1) for _ in range(SEGMENTS)]
    loops = []
    for r, t in rings:
        loop = []
        for i in range(SEGMENTS):
            a = 2 * math.pi * i / SEGMENTS
            u, v = r * bumps[i] * math.cos(a), r * bumps[i] * math.sin(a)
            loop.append(bm.verts.new((u, v, t) if axis == "z" else (u, -t, v)))
        loops.append(loop)
    for a, b in zip(loops, loops[1:]):
        for i in range(SEGMENTS):
            j = (i + 1) % SEGMENTS
            bm.faces.new((a[i], a[j], b[j], b[i]))
    cut = bm.faces.new(loops[-1])
    cut.material_index = 1
    if bottom is not None:
        end = bm.faces.new(list(reversed(loops[0])))
        end.material_index = 2
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = f.material_index == 0
    obj = mesh_object(name, bm, bark)
    obj.data.materials.append(top)
    if bottom is not None:
        obj.data.materials.append(bottom)
    return obj


def root(name, a, b, r1, r2, bark):
    """A tapering root from a (at the trunk) to b (in the ground), atelier axes."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r1, radius2=r2, depth=1.0)
    obj = mesh_object(name, bm, bark)
    pa = (a[0], -a[2], a[1])
    pb = (b[0], -b[2], b[1])
    d = [pb[i] - pa[i] for i in range(3)]
    length = math.sqrt(sum(c * c for c in d))
    obj.scale = (1, 1, length)
    obj.location = [(pa[i] + pb[i]) / 2 for i in range(3)]
    obj.rotation_mode = "QUATERNION"
    from mathutils import Vector
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(d))
    for f in obj.data.polygons:
        f.use_smooth = True
    return obj


reset()
name = model_name()
rng = random.Random(7 if name == "toco" else 11)
bark = material("casca", (0.3, 0.17, 0.12))
if name == "toco":
    # the old SDF stump: trunk r 4.6 to 9 high, a flare r 5.6 at the foot, three roots, a pale cut top
    cut = material("corte", (0.6, 0.53, 0.38))
    trunk("tronco", [(5.8, 0.0), (5.2, 1.2), (4.7, 2.6), (4.6, 6.0), (4.5, 9.0)], bark, cut, rng=rng)
    for k, (a, b, r1, r2) in enumerate([((4, 1, 3), (8.5, 0.0, 5), 1.4, 0.7), ((-4, 1, 2), (-8, 0.0, 4.5), 1.3, 0.6),
                                        ((1, 1, -4), (2, 0.0, -8), 1.3, 0.6)]):
        root(f"raiz{k}", a, b, r1, r2, bark)
else:
    # the old stack: three logs, two on them, one on top; front ends toward the eye, each its own slot
    back = material("pontas", (0.6, 0.53, 0.38))
    logs = [(-5.3, 2.6), (0.0, 2.6), (5.3, 2.6), (-2.65, 7.0), (2.65, 7.0), (0.0, 11.4)]
    for k, (x, y) in enumerate(logs):
        r = 2.6 * (1 + 0.06 * (2 * rng.random() - 1))
        half = 6.0 + 0.8 * (2 * rng.random() - 1)
        shift = 0.35 * (2 * rng.random() - 1)  # the logs are not cut flush
        front = material(f"ponta-{k + 1}", (0.6, 0.53, 0.38))
        obj = trunk(f"tora{k}", [(r, -half + shift), (r, half + shift)], bark, front, bottom=back, rng=rng, axis="y")
        obj.location = (x, 0, y)
export(f"{name}.glb")
