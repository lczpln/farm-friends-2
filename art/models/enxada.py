"""The hoe the farmer holds while tilling: a long straw-coloured handle along +y, an iron eye at its top and a wide,
flat blade hanging forward from it, nearly square to the handle (Lucas 2026-12-10: the old blade, in the handle's
plane, read as an axe).

A hoe reads by two things an axe never has: the blade is WIDE across the swing (z) and thin, and it leaves the handle
at a steep angle (BLADE_ANGLE) on a short neck, its cutting edge far from the handle and parallel to the ground.

Units: atelier art units ("$art", pieces/enxada.json "unit": 1), the piece's origin kept so its anchors
(grip, grip2, lamina) stay where the character expects them; personagem.py reads the edge (EDGE below) as its point.
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_cylinder, export, material, mesh_object, reset  # noqa: E402

HANDLE_R = 1.6
HANDLE_LEN = 34
EYE_Y = HANDLE_LEN - 1.5        # the iron eye the handle passes through, near its top
NECK_LEN = 3                    # the iron neck standing the blade off the handle (an axe head sits on it)
BLADE_ANGLE = 62                # degrees between the handle (down from the eye) and the blade
BLADE_LEN = 7                   # from the neck to the cutting edge
BLADE_W_NECK = 7                # across the swing (z) where it meets the neck
BLADE_W_EDGE = 12               # across the swing at the edge: a hoe flares toward its edge
BLADE_T = 0.9                   # thickness


def plate(name, start, direction, length, w0, w1, t, mat):
    """A flat tapered plate in art units (x, y up, z toward the eye): from `start` along `direction` (in the x-y plane)
    for `length`, w0 wide across z at the start and w1 at the end, t thick."""
    dx, dy = direction
    nx, ny = -dy, dx  # the plate's normal in the x-y plane
    bm = bmesh.new()
    verts = []
    for along, w in ((0, w0), (length, w1)):
        for side in (-1, 1):
            for z in (-w / 2, w / 2):
                x = start[0] + dx * along + nx * side * t / 2
                y = start[1] + dy * along + ny * side * t / 2
                verts.append(bm.verts.new((x, -z, y)))  # atelier (x, y up, z front) -> Blender (x, -z, y)
    bmesh.ops.convex_hull(bm, input=verts)
    return mesh_object(name, bm, mat)


reset()
handle = material("cabo", (0.78, 0.6, 0.29))
iron = material("lamina", (0.34, 0.38, 0.44))
eye_iron = material("olho", (0.34, 0.38, 0.44))  # the eye and neck: their own slot, so the blade alone can turn
art_cylinder("handle", HANDLE_R, HANDLE_LEN, (0, HANDLE_LEN / 2, 0), handle)
art_cylinder("eye", HANDLE_R + 0.8, 3.5, (0, EYE_Y, 0), eye_iron)
neck_start = (HANDLE_R, EYE_Y + 0.6)
plate("neck", neck_start, (1, 0), NECK_LEN, 1.6, 1.6, 1.4, eye_iron)
a = math.radians(BLADE_ANGLE)
direction = (math.sin(a), -math.cos(a))  # forward, tipped down toward the butt
start = (HANDLE_R + NECK_LEN - 0.4, EYE_Y + 0.6)
plate("blade", start, direction, BLADE_LEN, BLADE_W_NECK, BLADE_W_EDGE, BLADE_T, iron)
EDGE = (start[0] + direction[0] * BLADE_LEN, start[1] + direction[1] * BLADE_LEN)
print(f"enxada edge (lamina) at {EDGE[0]:.1f}, {EDGE[1]:.1f}")
export("enxada.glb")
