"""Shared helpers for the farm's Blender models (run by `mlab blender`, never by the game).

Each slot is named after the project material it stands for, so pieces/<id>.json maps it 1:1.
"""
import math
import os
import sys

import bmesh
import bpy
import mathutils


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


def art_rot(rot):
    """An atelier rotation (degrees about x, y up, z toward the eye) as Blender's (about x, y, z up)."""
    return (rot[0], -rot[2], rot[1])


def art_box(name, size, at, mat, rot=(0, 0, 0)):
    """A box sized and placed like an atelier solid: (x, y up, z toward the eye), in art units."""
    return box(name, (size[0], size[2], size[1]), (at[0], -at[2], at[1]), mat, art_rot(rot))


def art_cone(name, r1, r2, h, at, mat, segments=10):
    """An upright cone like an atelier solid (centred on its height), in art units: a post's cap."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=h)
    obj = mesh_object(name, bm, mat)
    obj.location = (at[0], -at[2], at[1])
    return obj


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


# The farm fence (art units = art px at density 1): posts with cone caps, two rails across their front.
FENCE_GAP = 13.0
FENCE_POST = (5.0, 16.0, 5.0)
FENCE_CAP = (2.75, 1.5, 2.0)
FENCE_RAIL_Y = (12.6, 4.5)
FENCE_RAIL = (3.0, 1.5)      # height, thickness
FENCE_RAIL_Z = -1.0          # rails sit on the posts' back face side, as in the old pieces


def fence_run(prefix, posts, post_mat, rail_mat, x0=0.0, z=0.0, along_z=False):
    """A straight run of `posts` posts from x0 (or along z), rails between the first and the last."""
    length = FENCE_GAP * (posts - 1)

    def place(u, y, w):
        return (w, y, x0 + u) if along_z else (x0 + u, y, z + w)

    for i in range(posts):
        u = i * FENCE_GAP
        art_box(f"{prefix}post{i}", FENCE_POST, place(u, FENCE_POST[1] / 2, 0), post_mat)
        art_cone(f"{prefix}cap{i}", *FENCE_CAP, place(u, FENCE_POST[1] + FENCE_CAP[2] / 2, 0), post_mat)
    for k, y in enumerate(FENCE_RAIL_Y):
        size = (FENCE_RAIL[1], FENCE_RAIL[0], length) if along_z else (length, FENCE_RAIL[0], FENCE_RAIL[1])
        at = place(length / 2, y, FENCE_RAIL_Z)
        if along_z:
            at = (FENCE_RAIL_Z, y, x0 + length / 2)
        art_box(f"{prefix}rail{k}", size, at, rail_mat)


def art_cylinder(name, r, h, at, mat, rot=(0, 0, 0), segments=12):
    """An upright cylinder like an atelier solid (centred), in art units, turned by an atelier rotation."""
    obj = cylinder(name, r, h, (at[0], -at[2], at[1]), mat, segments=segments)
    obj.rotation_euler = [math.radians(a) for a in art_rot(rot)]
    return obj


def art_sphere(name, r, at, mat, segments=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=segments // 2 + 1, radius=r)
    for f in bm.faces:
        f.smooth = True
    obj = mesh_object(name, bm, mat)
    obj.location = (at[0], -at[2], at[1])
    return obj


def art_tube(name, points, r, mat, segments=10):
    """A round tube through atelier points (a spout, a handle): a cylinder per span, a ball at each joint."""
    pts = [mathutils.Vector((p[0], -p[2], p[1])) for p in points]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        d = b - a
        obj = cylinder(f"{name}{i}", r, d.length, tuple((a + b) / 2), mat, segments=segments)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = mathutils.Vector((0, 0, 1)).rotation_difference(d.normalized())
    for i, p in enumerate(pts):
        art_sphere(f"{name}-joint{i}", r, (p.x, p.z, -p.y), mat, segments)


def shave(bm, n, cut):
    """Cut away everything beyond the plane at distance cut along n, and close the hole with a flat face."""
    geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
    res = bmesh.ops.bisect_plane(bm, geom=geom, plane_co=n * cut, plane_no=n, clear_outer=True)
    edges = [e for e in res["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if edges:
        bmesh.ops.contextual_create(bm, geom=edges)


def marker(name, at, size, rgb=(0.3, 0.2, 0.15)):
    """A tiny box of its own slot on a surface, where the piece stamps a detail (a nail, a knot, rust, moss).

    The stamp lands on the box's visible pixels; a marker hidden from the camera gets no stamp.
    """
    return box(name, size, at, material(name, rgb))


# Building helpers (the village's buildings): profiles in the atelier's axes (y up, z toward the eye), art units.
def at(x, y, z):
    """An atelier point (y up, z toward the eye) in Blender's axes."""
    return (x, -z, y)


def prism(name, profile, depth, mat, along="z", centre=(0.0, 0.0, 0.0)):
    """A closed profile extruded `depth` along an axis, centred on `centre` (an atelier point).

    along "z": the profile is (x, y) in the front plane (a gable seen from the front);
    along "x": the profile is (z, y) in the side plane (a gable seen from the side, ridge running across the front).
    """
    bm = bmesh.new()
    cx, cy, cz = centre

    def point(p, t):
        return at(cx + p[0], cy + p[1], cz + t) if along == "z" else at(cx + t, cy + p[1], cz + p[0])

    ends = [[bm.verts.new(point(p, t)) for p in profile] for t in (-depth / 2, depth / 2)]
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
    """A (radius, height) profile spun round an upright axis standing on `base` (an atelier point): sacks, pots."""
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


def gable_roof(prefix, w, d, wall_h, rise, mats, eave=4.0, gable_over=3.0, thick=3.0, ridge="z", centre=(0.0, 0.0)):
    """A slab gable roof over a w x d box whose walls are wall_h high, with the gable infill walls under it.

    ridge "z": gables face the camera (like the farm house); ridge "x": the long eave side faces the camera.
    mats: dict with "walls" (gable infill), "roof" and "fascia". Returns the eave height.
    """
    span, length = (w, d) if ridge == "z" else (d, w)
    half = span / 2 + eave
    full_rise = rise * (span + 2 * eave) / span
    eave_y = wall_h - rise * eave / (span / 2) + thick
    cx, cz = centre
    prism(f"{prefix}gables", [(-span / 2, 0), (span / 2, 0), (0, rise)], length, mats["walls"], along=ridge,
          centre=(cx, wall_h - 0.5, cz))
    prism(f"{prefix}roof", [(-half, 0), (0, full_rise), (half, 0), (half, -thick), (0, full_rise - thick),
                           (-half, -thick)], length + 2 * gable_over, mats["roof"], along=ridge,
          centre=(cx, eave_y, cz))
    slope = math.degrees(math.atan2(full_rise, half))
    board = math.hypot(half, full_rise) + 1
    board_y = eave_y + full_rise / 2 + 0.5
    for side in (-1, 1):
        if ridge == "z":
            art_box(f"{prefix}fascia{side}", (board, 2.5, 2.0), (cx + side * half / 2, board_y,
                                                                 cz + length / 2 + gable_over), mats["fascia"],
                    rot=(0, 0, -side * slope))
        else:
            art_box(f"{prefix}fascia{side}", (2.0, 2.5, board), (cx + length / 2 + gable_over, board_y,
                                                                 cz + side * half / 2), mats["fascia"],
                    rot=(side * slope, 0, 0))
    return eave_y
