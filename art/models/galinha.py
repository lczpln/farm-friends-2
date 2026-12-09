"""A hen (galinha caipira) in Blender (run by `mlab blender`, never by the game), rigged with her cycles, drawn by
atelier as the character characters/galinha.json.

    MLAB blender art/models/galinha.py --out art/models/      -> galinha.glb

Slots are named after what they are; the character file maps them to palette colours. Units: the hen stands about
1.1 units to the top of her comb; glb.height sets her art px.
"""
import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import (action, armature, bind, capsule, ellipsoid, export_rigged, key_world, lerp_keys, link,  # noqa: E402
                 out_dir)

# ---- shape (units; Blender axes: +Z up, -Y front, +X her left; origin on the floor between the feet)

HIP_Z = 0.4
HIP_X = 0.09
ANKLE_Z = 0.05
BODY_AT = (0, 0.05, 0.58)
BODY_R = (0.27, 0.36, 0.25)
BREAST_AT = (0, -0.17, 0.57)
BREAST_R = (0.22, 0.19, 0.21)
NECK_BASE = (0, -0.2, 0.66)
HEAD_AT = (0, -0.27, 0.99)
HEAD_R = (0.11, 0.13, 0.115)
TAIL_AT = (0, 0.36, 0.8)
WING_X = 0.235
LEG_R = 0.05
COMB = ((-0.33, 1.1, 0.045), (-0.27, 1.14, 0.055), (-0.2, 1.11, 0.045))  # (y, z, radius) from beak to back
EYE_X = 0.095

BONES = {
    # body: straight up, so its local y is the world's z (bobs are keyed as its location)
    "body": ((0, 0.05, HIP_Z - 0.02), (0, 0.05, 0.64), None),
    "neck": (NECK_BASE, (0, -0.26, 0.9), "body"),
    "head": ((0, -0.26, 0.9), (0, -0.28, 1.1), "neck"),
    "tail": ((0, 0.3, 0.66), (0, 0.42, 0.88), "body"),
    "wing.l": ((WING_X, -0.1, 0.66), (WING_X, 0.24, 0.56), "body"),
    "wing.r": ((-WING_X, -0.1, 0.66), (-WING_X, 0.24, 0.56), "body"),
    "leg.l": ((HIP_X, 0.02, HIP_Z), (HIP_X, 0, ANKLE_Z), None),
    "leg.r": ((-HIP_X, 0.02, HIP_Z), (-HIP_X, 0, ANKLE_Z), None),
}


def cone(name, base, tip, r, slot, segments=8):
    """A pointed cone from a round base to a tip: the beak, a toe's claw."""
    base, tip = Vector(base), Vector(tip)
    bm = bmesh.new()
    d = tip - base
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=0.0, depth=d.length)
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((base + tip) / 2) @ rot, verts=bm.verts)
    return link(name, bm, slot, smooth=False)


def tilted(obj, degrees, about):
    """Tip a mesh about the x axis through a point (positive lifts its back)."""
    pivot = Vector(about)
    obj.data.transform(Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(degrees), 4, "X") @ Matrix.Translation(-pivot))
    return obj


def model(arm):
    # body: an egg lifted at the back, the breast full and low in front
    bind(tilted(ellipsoid("corpo", BODY_R, BODY_AT, "penas", 18, 12), -12, BODY_AT), arm, "body")
    bind(ellipsoid("peito", BREAST_R, BREAST_AT, "penas", 16, 10), arm, "body")
    # tail: a fan of two feathered lobes tipped up and back, its own slot so it reads a tone apart
    bind(tilted(ellipsoid("rabo", (0.1, 0.13, 0.2), TAIL_AT, "rabo", 12, 10), -30, TAIL_AT), arm, "tail")
    bind(tilted(ellipsoid("rabo.alto", (0.07, 0.09, 0.14), (0, 0.4, 0.95), "rabo", 10, 8), -35, (0, 0.4, 0.95)), arm, "tail")
    # wings folded on her sides
    for side, sx in (("l", 1), ("r", -1)):
        at = (sx * WING_X, 0.08, 0.6)
        bind(tilted(ellipsoid(f"asa.{side}", (0.06, 0.25, 0.15), at, "asa", 12, 8), -10, at), arm, f"wing.{side}")
    # neck and head
    bind(capsule("pescoco", NECK_BASE, (0, -0.26, 0.92), 0.13, 0.1, "penas"), arm, "neck")
    bind(ellipsoid("cabeca", HEAD_R, HEAD_AT, "cabeca", 14, 10), arm, "head")
    for i, (y, z, r) in enumerate(COMB):
        bind(ellipsoid(f"crista.{i}", (r * 0.6, r, r), (0, y, z), "crista", 8, 6), arm, "head")
    bind(ellipsoid("barbela", (0.03, 0.035, 0.055), (0, -0.36, 0.88), "crista", 8, 6), arm, "head")
    bind(cone("bico", (0, -0.36, 0.98), (0, -0.46, 0.95), 0.04, "bico"), arm, "head")
    # eyes: one slot each, stamped as a crisp pixel by the character's glb.stamps
    for side, sx in (("e", 1), ("d", -1)):
        bind(ellipsoid(f"olho.{side}", (0.03, 0.035, 0.035), (sx * EYE_X, -0.32, 1.01), f"olho-{side}", 8, 6), arm, "head")
    # legs and three toes forward, one back
    for side, sx in (("l", 1), ("r", -1)):
        x = sx * HIP_X
        bind(capsule(f"coxa.{side}", (x, 0.02, HIP_Z + 0.04), (x, 0.01, HIP_Z - 0.1), 0.07, 0.05, "penas"), arm, f"leg.{side}")
        bind(capsule(f"canela.{side}", (x, 0.01, HIP_Z - 0.1), (x, 0, ANKLE_Z), LEG_R, LEG_R, "pernas"), arm, f"leg.{side}")
        for k, spread in enumerate((-0.05, 0, 0.05)):
            bind(capsule(f"dedo.{side}{k}", (x, 0, ANKLE_Z * 0.6), (x + spread, -0.12, 0.02), LEG_R * 0.8, LEG_R * 0.6, "pernas", 8),
                 arm, f"leg.{side}")
        bind(capsule(f"dedo.{side}t", (x, 0, ANKLE_Z * 0.6), (x, 0.07, 0.02), LEG_R * 0.7, LEG_R * 0.5, "pernas", 8), arm, f"leg.{side}")


# ---- cycles. Rotations about the world axes (key_world), relative to the parent: about X, positive tips an upright
# bone (body, neck, head) forward and down, negative swings a hanging leg forward.

def key_body(arm, frame, lift):
    pb = arm.pose.bones["body"]
    pb.location = (0, lift, 0)
    pb.keyframe_insert("location", frame=frame)


def pose(arm, frame, v):
    key_world(arm, "body", (v.get("body", 0), 0, 0), frame)
    key_world(arm, "neck", (v.get("neck", 0), 0, 0), frame)
    key_world(arm, "head", (v.get("head", 0), 0, 0), frame)
    key_world(arm, "tail", (v.get("tail", 0), 0, 0), frame)
    for side, sx in (("l", 1), ("r", -1)):
        key_world(arm, f"wing.{side}", (0, v.get("wing", 0) * sx, 0), frame)
        key_world(arm, f"leg.{side}", (v.get(f"leg.{side}", 0), 0, 0), frame)
    key_body(arm, frame, v.get("lift", 0))


def walk(arm):
    """A strut: legs swing in turn, the body rocks, the head thrusts forward on each step and pulls back."""
    def at(t, frame):
        s, c = math.sin(2 * math.pi * t), math.cos(2 * math.pi * t)
        thrust = math.sin(4 * math.pi * t)
        pose(arm, frame, {"leg.l": -s * 20, "leg.r": s * 20, "lift": abs(c) * 0.03, "body": s * 3,
                          "neck": 8 + thrust * 12, "head": -thrust * 10, "tail": -c * 4})
    action(arm, "walk", 8, at)


CYCLES = {
    # idle holds still: a sub-pixel breath only reshuffles shading (reads as flicker)
    "idle": (4, [(0, {}), (1, {})]),
    # ciscar: tip forward, two quick pecks at the ground (the pecks on frames 2 and 5), back up
    "ciscar": (8, [(0, {}),
                   (0.25, {"body": 28, "neck": 105, "head": 35, "tail": -14, "lift": -0.03}),
                   (0.38, {"body": 22, "neck": 75, "head": 20, "tail": -10, "lift": -0.02}),
                   (0.62, {"body": 28, "neck": 108, "head": 38, "tail": -14, "lift": -0.03}),
                   (0.8, {"body": 12, "neck": 40, "head": 8, "wing": 6}),
                   (1, {})]),
}


def build():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm = armature(BONES)
    model(arm)
    for name, (frames, keys) in CYCLES.items():
        action(arm, name, frames, lambda t, frame, k=keys: pose(arm, frame, lerp_keys(k, t)))
    walk(arm)
    export_rigged(os.path.join(out_dir(), "galinha.glb"))


build()
