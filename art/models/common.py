"""Shared helpers for the farm's Blender models (run by `mlab blender`, never by the game).

Each slot is named after the project material it stands for, so pieces/<id>.json maps it 1:1.
"""
import math
import os
import sys

import bmesh
import bpy


def out_path(default):
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    return rest[rest.index("--out") + 1] if "--out" in rest else default


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, rgb=(0.6, 0.6, 0.6)):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb, 1.0)
    return mat


def mesh_object(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def lathe(name, profile, mat, segments=24, cap_top=False, cap_bottom=False, facing_in=False,
          smooth=True):
    """Spin a (radius, height) profile, listed bottom to top, around the vertical axis.

    facing_in turns the faces toward the axis: the inside of a cup seen from above.
    smooth gives round normals, so the rim turns away from the light like a kit lathe.
    """
    bm = bmesh.new()
    rings = []
    for r, z in profile:
        ring = [bm.verts.new((r * math.cos(2 * math.pi * i / segments), r * math.sin(2 * math.pi * i / segments), z))
                for i in range(segments)]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if facing_in:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = smooth
    return mesh_object(name, bm, mat)


def box(name, size, at, mat, rot=(0, 0, 0)):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    obj = mesh_object(name, bm, mat)
    obj.location = at
    obj.rotation_euler = [math.radians(a) for a in rot]
    return obj


def cylinder(name, radius, depth, at, mat, rot=(0, 0, 0), segments=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=radius, radius2=radius, depth=depth)
    obj = mesh_object(name, bm, mat)
    obj.location = at
    obj.rotation_euler = [math.radians(a) for a in rot]
    return obj


def export(default):
    out = out_path(default)
    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True,
                              export_materials="EXPORT", export_animations=False)


def gable(name, span, rise, length, base_z, mat):
    """A triangular prism along x: the closed space under a gable roof, its ends the gable boards."""
    bm = bmesh.new()
    ends = []
    for x in (-length / 2, length / 2):
        ends.append([bm.verts.new((x, -span / 2, base_z)), bm.verts.new((x, span / 2, base_z)),
                     bm.verts.new((x, 0, base_z + rise))])
    a, b = ends
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return mesh_object(name, bm, mat)


def art_box(name, size, at, mat, rot=(0, 0, 0)):
    """A box sized and placed like an atelier solid: (x, y up, z toward the eye), in art units."""
    return box(name, (size[0], size[2], size[1]), (at[0], -at[2], at[1]), mat, rot)


def torus_arc(name, radius, tube, start, end, mat, segments=16, sides=6):
    """Part of a ring standing in the x-z plane (a bucket's handle): angles in degrees from +x, counterclockwise."""
    bm = bmesh.new()
    rings = []
    for i in range(segments + 1):
        a = math.radians(start + (end - start) * i / segments)
        cx, cz = radius * math.cos(a), radius * math.sin(a)
        ring = []
        for k in range(sides):
            b = 2 * math.pi * k / sides
            off = tube * math.cos(b)
            ring.append(bm.verts.new((cx + off * math.cos(a), tube * math.sin(b), cz + off * math.sin(a))))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            j = (k + 1) % sides
            bm.faces.new((r0[k], r0[j], r1[j], r1[k]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for face in bm.faces:
        face.smooth = True
    return mesh_object(name, bm, mat)
