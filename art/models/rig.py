"""Shared helpers for the rigged Blender models (run by `mlab blender`, never by the game): meshes named by material
slot, an armature from a bone table, meshes bound whole to one bone, empties on bones, and cycles keyed as NLA tracks
(one action each), exported as a skinned, animated .glb that atelier draws as a character (characters/<id>.json "glb").

Blender axes: +Z up, -Y front, +X the model's left. The origin is the floor under the model.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

def out_dir():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return rest[rest.index("--out") + 1] if "--out" in rest else "art/models"

def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)

def link(name, bm, slot, smooth=True):
    for f in bm.faces:
        f.smooth = smooth
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material(slot))
    return obj

def ellipsoid(name, radii, at, slot, segments=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=radii, verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    return link(name, bm, slot)

def capsule(name, a, b, r1, r2, slot, segments=12, caps=True):
    """A tapered limb from a to b: a cone with a ball at each end, so a bent joint stays closed."""
    a, b = Vector(a), Vector(b)
    bm = bmesh.new()
    d = b - a
    bmesh.ops.create_cone(bm, cap_ends=not caps, segments=segments, radius1=r1, radius2=r2, depth=d.length)
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=bm.verts)
    if caps:
        for at, r in ((a, r1), (b, r2)):
            bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=8, radius=r, matrix=Matrix.Translation(at))
    return link(name, bm, slot)

def disc(name, r, h, at, slot, segments=20):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r, radius2=r, depth=h)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    return link(name, bm, slot, smooth=False)

def box(name, size, at, slot):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    bmesh.ops.translate(bm, vec=at, verts=bm.verts)
    return link(name, bm, slot, smooth=False)

def armature(bones):
    data = bpy.data.armatures.new("rig")
    arm = bpy.data.objects.new("rig", data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (head, tail, parent) in bones.items():
        eb = data.edit_bones.new(name)
        eb.head, eb.tail = head, tail
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm

def bind(obj, arm, bone):
    obj.parent = arm
    obj.vertex_groups.new(name=bone).add([v.index for v in obj.data.vertices], 1.0, "REPLACE")
    obj.modifiers.new(name="Armature", type="ARMATURE").object = arm
    return obj

def point(name, at, arm, bone):
    """An empty parented to a bone: atelier writes where it is on every frame (meta.points)."""
    return marker(f"point.{name}", at, arm, bone)

def marker(name, at, arm, bone):
    """An empty parented to a bone, kept where it is put."""
    empty = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(empty)
    empty.location = at
    empty.parent = arm
    empty.parent_type = "BONE"
    empty.parent_bone = bone
    # a bone parent measures from the bone's tail, turned as the bone: undo that so the empty stays where it was put
    rest = arm.data.bones[bone].matrix_local @ Matrix.Translation((0, arm.data.bones[bone].length, 0))
    empty.matrix_parent_inverse = rest.inverted()
    return empty

def key_world(arm, bone, euler_deg, frame):
    pb = arm.pose.bones[bone]
    rest = arm.data.bones[bone].matrix_local.to_3x3()
    rot_w = Euler([math.radians(a) for a in euler_deg]).to_matrix()
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = (rest.inverted() @ rot_w @ rest).to_quaternion()
    pb.keyframe_insert("rotation_quaternion", frame=frame)

def action(arm, name, frames, pose_at, first=1):
    """Key the clip at frames first..first+frames. The glTF keeps those times as they are and atelier stretches a clip
    from time 0 to its last key, so with first=1 its sheet frame f shows the pose at t=(7f/6 - 1)/6 (between two keys);
    first=0 makes sheet frame f the pose at t=f/frames exactly."""
    arm.animation_data_create()
    act = bpy.data.actions.new(name)
    arm.animation_data.action = act
    for f in range(frames + 1):
        pose_at(f / frames, f + first)
    track = arm.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, first, act)
    arm.animation_data.action = None

def lerp_keys(keys, t):
    """Values between keyframes [(t, {name: value})], eased (smoothstep)."""
    for (t0, k0), (t1, k1) in zip(keys, keys[1:]):
        if t0 <= t <= t1:
            u = (t - t0) / max(1e-6, t1 - t0)
            u = u * u * (3 - 2 * u)
            return {n: k0.get(n, 0) + (k1.get(n, 0) - k0.get(n, 0)) * u for n in set(k0) | set(k1)}
    return dict(keys[-1][1])

def export_rigged(path):
    """Write the scene as a .glb with its skins and every NLA track as an animation clip."""
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_materials="EXPORT",
                              export_animations=True, export_animation_mode="NLA_TRACKS", export_skins=True)


def loft(name, rings, slot, segments=20, power=2.4):
    """A closed tube through horizontal rings (z, half width, half depth), each a superellipse (power 2 = an ellipse,
    higher = squarer): a torso that narrows at the waist and slopes into the shoulders, which no ellipsoid can."""
    bm = bmesh.new()
    loops = []
    for z, rx, ry in rings:
        loop = []
        for j in range(segments):
            a = 2 * math.pi * j / segments
            c, s = math.cos(a), math.sin(a)
            loop.append(bm.verts.new((rx * math.copysign(abs(c) ** (2 / power), c), ry * math.copysign(abs(s) ** (2 / power), s), z)))
        loops.append(loop)
    for lo, hi in zip(loops, loops[1:]):
        for j in range(segments):
            k = (j + 1) % segments
            bm.faces.new((lo[j], lo[k], hi[k], hi[j]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm, slot)
