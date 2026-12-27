"""Cut wood: a stump with roots, and the firewood stack. Art units, atelier axes via common.art_*.

Pick one with an argument after the script: `mlab blender madeira.py toco --out toco.glb` (toco, toco-muda, toco-muda-pinheiro, lenha,
tora, feixe). toco-muda is the stump coming back: arvores.py's sapling (arvore-muda) growing from its cut top; toco-muda-pinheiro, the pine's.
The stump's bark is slot "casca", its cut top "corte" (the piece stamps the rings); the firewood's logs come from
toras.py (bark grain and ringed ends as small pictures, slots "casca-N" and "ponta-N").
"""
import math
import os
import random
import sys

import bmesh
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, material, mesh_object, reset  # noqa: E402
from arvores import pine_sapling, seen, tree  # noqa: E402
from toras import log  # noqa: E402

BARK_BUMP = 0.08     # how far the bark strays from round, part of the radius
SEGMENTS = 14
LOG_RADIUS = 3.3    # firewood about 1.3x true size beside the house, so the rings reach 2 art px
LOG_LENGTH = 13.0
LOG_TONES = (0.0, 0.12, -0.1, 0.06, -0.05, 0.1)  # each log's bark a little lighter or darker
MODELS = ("toco", "toco-muda", "toco-muda-pinheiro", "lenha", "tora", "feixe")
STUMP_TOP = 9.0  # the stump's cut top, where a sapling grows from when it comes back
SHOOT_AT = (1.2, 1.0)  # the shoot's foot on the cut, off its middle toward the back right (x, y toward the back)
PINE_SHOOT_AT = (1.4, 1.6)  # the little pine's foot on the cut (to the right as seen, toward the viewer): well on it, its rings still in sight
PINE_SHOOT_LIFT = 0.5  # more of its stem in sight between the cut and the skirt
# tora: one log off a felled tree (dropped, flying to the bag); feixe: a small bundle, the bag's lenha icon
ICON_RIM = 0.88  # icon logs: a 1 px bark rim at 32 px
BUNDLE = [(-3.4, 2.8), (3.4, 2.8), (0.0, 8.8)]  # (x, height) per log
BUNDLE_TOP_SETBACK = 1.0  # the top log sits back, so a dark gap parts its end from the front ends at 32 px
STACK = [(-6.4, 3.3), (0.0, 3.2), (6.4, 3.3), (-3.2, 8.8), (3.2, 8.8), (0.0, 14.3)]  # (x, height) per log


def model_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in MODELS:
        raise SystemExit(f"madeira.py needs a model name: {', '.join(MODELS)}")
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
rng = random.Random({"toco": 7, "toco-muda": 7, "toco-muda-pinheiro": 7, "lenha": 11, "tora": 3, "feixe": 5}[name])
if name.startswith("toco"):
    bark = material("casca", (0.3, 0.17, 0.12))
    # the old SDF stump: trunk r 4.6 to 9 high, a flare r 5.6 at the foot, three roots, a pale cut top
    cut = material("corte", (0.6, 0.53, 0.38))
    trunk("tronco", [(5.8, 0.0), (5.2, 1.2), (4.7, 2.6), (4.6, 6.0), (4.5, 9.0)], bark, cut, rng=rng)
    for k, (a, b, r1, r2) in enumerate([((4, 1, 3), (8.5, 0.0, 5), 1.4, 0.7), ((-4, 1, 2), (-8, 0.0, 4.5), 1.3, 0.6),
                                        ((1, 1, -4), (2, 0.0, -8), 1.3, 0.6)]):
        root(f"raiz{k}", a, b, r1, r2, bark)
    if name != "toco":
        # the same sapling as a planted tree's, so both read as the same stage (2 days left)
        before = set(bpy.data.objects)
        if name == "toco-muda":
            foot = SHOOT_AT
            tree("arvore-muda", bark)
        else:
            foot = seen(*PINE_SHOOT_AT, 0)[:2]
            pine_sapling(bark, PINE_SHOOT_LIFT)
        for obj in set(bpy.data.objects) - before:
            obj.location = (*foot, STUMP_TOP - 0.3)
elif name == "lenha":
    # three logs, two on them, one on top, front ends toward the eye; lengths, shifts and a small swing vary so
    # the ends do not line up like a wall
    for k, (x, y) in enumerate(STACK):
        r = LOG_RADIUS * (1 + 0.06 * (2 * rng.random() - 1))
        length = LOG_LENGTH * (1 + 0.13 * (2 * rng.random() - 1))
        shift = 1.6 * (2 * rng.random() - 1)  # the logs are not cut flush
        log(f"tora{k}", r, length, (x, shift, y), rng, bark_slot=f"casca-{k + 1}", end_slot=f"ponta-{k + 1}",
            turn=3 * (2 * rng.random() - 1), tone=LOG_TONES[k % len(LOG_TONES)])
elif name == "tora":
    log("tora", LOG_RADIUS, LOG_LENGTH, (0, 0, LOG_RADIUS), rng, bark_slot="casca-1", end_slot="ponta-1",
        rim=ICON_RIM, knots=False)
else:
    for k, (x, y) in enumerate(BUNDLE):
        setback = BUNDLE_TOP_SETBACK if k == len(BUNDLE) - 1 else 0.0
        log(f"tora{k}", 2.8, 9.0 + 1.2 * (2 * rng.random() - 1), (x, 1.2 * (2 * rng.random() - 1) + setback, y), rng,
            bark_slot=f"casca-{k + 1}", end_slot=f"ponta-{k + 1}", turn=4 * (2 * rng.random() - 1),
            tone=LOG_TONES[k], rim=ICON_RIM, knots=False)
export(f"{name}.glb")
