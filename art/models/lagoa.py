"""Pond: flat water sunk in a bank of earth, ringed by small chiselled stones. Art units, atelier (x, z) on the ground.

The water is one flat slot ("agua") that the piece maps to the drawn water material; the stones are the rocks'
blocks, smaller, in a few clusters along the water's edge; most of the bank stays plain earth.
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, material, mesh_object, reset, shave  # noqa: E402

# (x, z, radius) circles, as the old SDF piece had them
BANK = [(0, 0, 24.5), (17, -11, 16.5)]
WATER = [(0, 0, 21), (17, -11, 13), (9, -6, 10)]
BANK_TOP = 1.0
WATER_TOP = 1.3
STONE_OUT = 0.4      # stones sit this far outside the water's edge
STONE = ((3.2, 5.0), (1.3, 2.4), (2.6, 4.2))  # size ranges of the small stones: width, height, depth
ANCHOR = 1.4         # each cluster's anchor stone is this much bigger
# stone clusters: (degrees round the water circle, which circle, how many stones); about a third of the edge
CLUSTERS = [(200, 0, 6), (285, 1, 5), (100, 0, 4)]
CLUSTER_SPREAD = 30  # degrees a cluster spans
LIT_W = 0.5          # the lit line along the near edge
SEGMENTS = 40


def disc(name, circles, top, mat):
    """Flat cylinders (one mesh): a bank or the water's sheet."""
    bm = bmesh.new()
    for x, z, r in circles:
        geom = bmesh.ops.create_cone(bm, cap_ends=True, segments=SEGMENTS, radius1=r, radius2=r, depth=top)
        bmesh.ops.translate(bm, vec=(x, -z, top / 2), verts=geom["verts"])
    for f in bm.faces:
        f.smooth = False
    return mesh_object(name, bm, mat)


def inside(x, z, circles, pad=0.0):
    return any((x - cx) ** 2 + (z - cz) ** 2 < (r + pad) ** 2 for cx, cz, r in circles)


def on_edge(circle, deg):
    """The point at deg round water circle `circle`, just outside its edge, unless another circle covers it."""
    cx, cz, r = WATER[circle]
    x, z = cx + (r + STONE_OUT) * math.cos(math.radians(deg)), cz + (r + STONE_OUT) * math.sin(math.radians(deg))
    return None if inside(x, z, WATER, pad=STONE_OUT - 0.01) else (x, z)


def edge_band(name, lo, hi, width, mat):
    """A thin flat band just inside the water's outline, between angles lo..hi (degrees, atelier x-z), over the water."""
    bm = bmesh.new()
    for cx, cz, r in WATER:
        steps = 48
        for k in range(steps):
            a0, a1 = (math.radians(lo + (hi - lo) * t / steps) for t in (k, k + 1))
            mid = (a0 + a1) / 2
            mx, mz = cx + (r - width / 2) * math.cos(mid), cz + (r - width / 2) * math.sin(mid)
            if any((mx - ox) ** 2 + (mz - oz) ** 2 < (orr - width) ** 2 for ox, oz, orr in WATER if (ox, oz, orr) != (cx, cz, r)):
                continue  # inside another circle: not the outline
            quad = [(cx + rr * math.cos(a), cz + rr * math.sin(a)) for rr, a in ((r, a0), (r, a1), (r - width, a1), (r - width, a0))]
            bm.faces.new([bm.verts.new((x, -z, WATER_TOP + 0.02)) for x, z in quad])
    for f in bm.faces:
        f.normal_update()
        if f.normal.z < 0:
            f.normal_flip()  # a flat sheet: always facing up
    return mesh_object(name, bm, mat)


def stone(name, at, rng, mat, grow=1.0, sink=0.4):
    """A small chiselled block: a box narrowed to its top with three corners shaved off."""
    w, h, d = (grow * (lo + (hi - lo) * rng.random()) for lo, hi in STONE)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    for v in bm.verts:
        narrow = 0.88 if v.co.z > 0 else 1.0
        v.co.x *= w / 2 * narrow
        v.co.y *= d / 2 * narrow
        v.co.z = h * (v.co.z + 1) / 2
    for _ in range(2):
        n = Vector((rng.choice((-1, 1)) * (0.6 + 0.8 * rng.random()) / w, rng.choice((-1, 1)) * (0.6 + 0.8 * rng.random()) / d,
                    (0.6 + 0.8 * rng.random()) / h))
        n.normalize()
        far = max(v.co.dot(n) for v in bm.verts)
        shave(bm, n, far * (0.8 + 0.15 * rng.random()))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = False
    obj = mesh_object(name, bm, mat)
    obj.location = (at[0], -at[1], BANK_TOP - sink)
    obj.rotation_euler = (0, 0, math.radians(360 * rng.random()))
    return obj


reset()
rng = random.Random(21)
disc("margem", BANK, BANK_TOP, material("terra", (0.45, 0.33, 0.22)))
disc("agua", WATER, WATER_TOP, material("agua", (0.2, 0.35, 0.5)))
# the water's near edge catches the light: a lit line along it
edge_band("brilho", 20, 160, LIT_W, material("agua-brilho", (0.5, 0.65, 0.75)))
rocks = material("pedra-bruta", (0.55, 0.5, 0.46))
n = 0
for deg, circle, count in CLUSTERS:
    for k in range(count):
        at = on_edge(circle, deg + CLUSTER_SPREAD * (k / max(1, count - 1) - 0.5) + 4 * (2 * rng.random() - 1))
        if at is None:
            continue
        anchor = k == count // 2
        # a couple of stones half under water: sunk deeper and pushed in over the edge
        wet = not anchor and rng.random() < 0.35
        if wet:
            cx, cz, _ = WATER[circle]
            at = (at[0] + (cx - at[0]) * 0.08, at[1] + (cz - at[1]) * 0.08)
        stone(f"pedra{n}", at, rng, rocks, grow=ANCHOR if anchor else 1.0, sink=1.0 if wet else 0.4)
        n += 1
export("lagoa.glb")
