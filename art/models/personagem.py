"""The player's base body in Blender (run by `mlab blender`, never by the game): a bare chibi farmer on a skeleton.

One armature carries the body and, later, every worn item (hair, shirt, trousers, boots, hat), each bound rigidly to
its bones, so clothes follow every cycle in every direction. Material slots are named after palette roles so
pieces/<id>.json maps them 1:1. Blender axes: +Z up, -Y front (toward the viewer at yaw 0), +X the body's left.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# Proportions in head heights (the body is about 2.9 heads tall, as the approved drawn body).
HEAD_R = 0.5
HEAD_Z = 2.3
NECK_Z = 1.78
SHOULDER_Z = 1.66
SHOULDER_X = 0.42
HIP_Z = 0.78
HIP_X = 0.17
KNEE_Z = 0.4
ELBOW_DROP = 0.36
HAND_DROP = 0.72
LEG_R = 0.16
ARM_R = 0.125

# The face turns up toward the iso camera (30 deg down), as the drawn body's pitch 20: otherwise the brow hides the eyes.
FACE_PITCH = 22

WALK_FRAMES = 8
WALK_SWING = 28
ARM_SWING = 24


def out_path(default):
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return rest[rest.index("--out") + 1] if "--out" in rest else default


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


def link(name, bm, mat, smooth=True):
    for f in bm.faces:
        f.smooth = smooth
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def ellipsoid(name, radii, at, mat, segments=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=radii, verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    return link(name, bm, mat)


def capsule(name, a, b, r1, r2, mat, segments=12):
    """A tapered limb from a to b: a cone with a ball at each end, so a bent joint stays closed."""
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    d = b - a
    bmesh.ops.create_cone(bm, cap_ends=False, segments=segments, radius1=r1, radius2=r2, depth=d.length)
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    for at, r in ((a, r1), (b, r2)):
        bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=8, radius=r,
                                  matrix=Matrix.Translation(at))
    return link(name, bm, mat)


# ---- skeleton

BONES = {
    # name: (head, tail, parent)
    "hips": ((0, 0, HIP_Z - 0.05), (0, 0, HIP_Z + 0.25), None),
    "spine": ((0, 0, HIP_Z + 0.25), (0, 0, NECK_Z), "hips"),
    "head": ((0, 0, NECK_Z), (0, 0, HEAD_Z + HEAD_R), "spine"),
}
for side, sx in (("l", 1), ("r", -1)):
    BONES[f"upperarm.{side}"] = ((sx * SHOULDER_X, 0, SHOULDER_Z), (sx * (SHOULDER_X + 0.05), 0, SHOULDER_Z - ELBOW_DROP), "spine")
    BONES[f"forearm.{side}"] = (BONES[f"upperarm.{side}"][1], (sx * (SHOULDER_X + 0.07), 0, SHOULDER_Z - HAND_DROP), f"upperarm.{side}")
    BONES[f"thigh.{side}"] = ((sx * HIP_X, 0, HIP_Z), (sx * HIP_X, 0, KNEE_Z), "hips")
    BONES[f"shin.{side}"] = ((sx * HIP_X, 0, KNEE_Z), (sx * HIP_X, 0, 0.08), f"thigh.{side}")


def armature():
    data = bpy.data.armatures.new("rig")
    arm = bpy.data.objects.new("rig", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in BONES.items():
        b = data.edit_bones.new(name)
        b.head, b.tail = head, tail
        if parent:
            b.parent = data.edit_bones[parent]
            b.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def bind(obj, arm, bone):
    obj.parent = arm
    obj.vertex_groups.new(name=bone).add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
    obj.modifiers.new(name="Armature", type="ARMATURE").object = arm


# ---- the bare body (neutral cotton underwear: a family game)

def base_body(arm):
    pele, olho, roupa = material("pele"), material("olho"), material("algodao")
    tilt = Matrix.Translation((0, 0, HEAD_Z)) @ Matrix.Rotation(math.radians(-FACE_PITCH), 4, "X") @ Matrix.Translation((0, 0, -HEAD_Z))
    head = [ellipsoid("cabeca", (HEAD_R, HEAD_R * 0.95, HEAD_R * 0.96), (0, 0, HEAD_Z), pele, 20, 14)]
    for sx in (1, -1):
        head.append(ellipsoid(f"olho.{sx}", (0.08, 0.06, 0.11), (sx * 0.18, -HEAD_R * 0.9, HEAD_Z - 0.08), olho, 8, 6))
    for obj in head:
        obj.data.transform(tilt)
        bind(obj, arm, "head")
    bind(capsule("pescoco", (0, 0, NECK_Z - 0.1), (0, 0, HEAD_Z - 0.3), 0.14, 0.13, pele), arm, "spine")
    bind(ellipsoid("tronco", (0.42, 0.3, 0.46), (0, 0, 1.3), roupa, 16, 10), arm, "spine")
    bind(ellipsoid("quadril", (0.36, 0.28, 0.26), (0, 0, HIP_Z + 0.08), roupa, 16, 8), arm, "hips")
    for side, sx in (("l", 1), ("r", -1)):
        ua, fa = BONES[f"upperarm.{side}"], BONES[f"forearm.{side}"]
        bind(capsule(f"braco.{side}", ua[0], ua[1], ARM_R * 1.15, ARM_R, pele), arm, f"upperarm.{side}")
        bind(capsule(f"antebraco.{side}", fa[0], fa[1], ARM_R, ARM_R * 0.9, pele), arm, f"forearm.{side}")
        bind(ellipsoid(f"mao.{side}", (0.12, 0.11, 0.13), fa[1], pele, 10, 8), arm, f"forearm.{side}")
        th, sh = BONES[f"thigh.{side}"], BONES[f"shin.{side}"]
        bind(capsule(f"coxa.{side}", th[0], th[1], LEG_R * 1.15, LEG_R, pele), arm, f"thigh.{side}")
        bind(capsule(f"canela.{side}", sh[0], sh[1], LEG_R, LEG_R * 0.85, pele), arm, f"shin.{side}")
        bind(ellipsoid(f"pe.{side}", (0.14, 0.22, 0.09), (sx * HIP_X, -0.07, 0.07), pele, 10, 6), arm, f"shin.{side}")


# ---- cycles (NLA tracks, one action each)

def key_world(arm, bone, euler_deg, frame):
    """Turn a bone by a rotation given about the world axes, whatever its roll."""
    pb = arm.pose.bones[bone]
    rest = arm.data.bones[bone].matrix_local.to_3x3()
    rot_w = Euler([math.radians(a) for a in euler_deg]).to_matrix()
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = (rest.inverted() @ rot_w @ rest).to_quaternion()
    pb.keyframe_insert("rotation_quaternion", frame=frame)


def key_lift(arm, z, frame):
    pb = arm.pose.bones["hips"]
    pb.location = (0, z, 0)  # the hips bone points up: its local y is the world's z
    pb.keyframe_insert("location", frame=frame)


def action(arm, name, frames, pose_at):
    arm.animation_data_create()
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    for f in range(frames + 1):
        pose_at(f / frames, f + 1)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 1, act)
    arm.animation_data.action = None


def walk(arm):
    def pose(t, frame):
        s = math.sin(2 * math.pi * t)
        c = math.cos(2 * math.pi * t)
        for side, k in (("l", 1), ("r", -1)):
            key_world(arm, f"thigh.{side}", (k * s * WALK_SWING, 0, 0), frame)
            key_world(arm, f"shin.{side}", (min(0, -k * c) * 30, 0, 0), frame)
            key_world(arm, f"upperarm.{side}", (-k * s * ARM_SWING, 0, 0), frame)
            key_world(arm, f"forearm.{side}", (-abs(s) * 10 - 8, 0, 0), frame)
        key_lift(arm, abs(c) * 0.06, frame)
    action(arm, "walk", WALK_FRAMES, pose)


def idle(arm):
    def pose(t, frame):
        b = math.sin(2 * math.pi * t)
        for side in ("l", "r"):
            key_world(arm, f"thigh.{side}", (0, 0, 0), frame)
            key_world(arm, f"shin.{side}", (0, 0, 0), frame)
            key_world(arm, f"upperarm.{side}", (0, 0, 0), frame)
            key_world(arm, f"forearm.{side}", (-6, 0, 0), frame)
        key_lift(arm, b * 0.015, frame)
    action(arm, "idle", 4, pose)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm = armature()
    base_body(arm)
    idle(arm)
    walk(arm)
    out = out_path("art/models/personagem.glb")
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_materials="EXPORT",
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_skins=True)


main()
