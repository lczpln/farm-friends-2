"""The hoe the farmer holds while tilling (Lucas 2026-12-10, after his reference picture): a long straw-coloured
handle along +y, an iron socket (olho) round its top and a long, flat, rectangular blade leaving the socket and hanging
forward and down at BLADE_ANGLE to the handle, its straight edge to the ground.

An axe's head sits on the handle with its edge in line with it; a hoe's blade hangs off the end, wide across the swing
(z), thin, and long toward its edge.

Units: atelier art units ("$art", pieces/enxada.json "unit": 1), the piece's origin kept so its anchors
(grip, grip2, lamina) stay where the character expects them; personagem.py takes the edge (EDGE below) as its point
and the socket (start) as giro.enxada.
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_cylinder, export, material, mesh_object, reset  # noqa: E402

HANDLE_R = 1.6
HANDLE_LEN = 34
EYE_Y = HANDLE_LEN - 2         # the iron socket (olho) round the handle's top
EYE_R = HANDLE_R + 1
EYE_LEN = 4.5
BLADE_ANGLE = 60                # degrees between the handle (down from the eye) and the blade
BLADE_LEN = 9                   # from the socket to the cutting edge: about a third of the handle (Lucas's reference)
BLADE_W_TOP = 4.5               # across the swing (z) at the socket, narrow
BLADE_W_EDGE = 8                # across the swing at the edge: the blade flares to a wide straight edge
BLADE_T = 1                     # thickness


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
eye_iron = material("olho", (0.34, 0.38, 0.44))  # the socket: its own slot, so the blade alone can turn
art_cylinder("handle", HANDLE_R, HANDLE_LEN, (0, HANDLE_LEN / 2, 0), handle)
art_cylinder("eye", EYE_R, EYE_LEN, (0, EYE_Y, 0), eye_iron)
a = math.radians(BLADE_ANGLE)
direction = (math.sin(a), -math.cos(a))  # forward, tipped down toward the butt
start = (EYE_R - 0.4, EYE_Y + 1)  # the blade leaves the socket itself, no neck
plate("blade", start, direction, BLADE_LEN, BLADE_W_TOP, BLADE_W_EDGE, BLADE_T, iron)
EDGE = (start[0] + direction[0] * BLADE_LEN, start[1] + direction[1] * BLADE_LEN)
print(f"enxada edge (lamina) at {EDGE[0]:.1f}, {EDGE[1]:.1f}")
export("enxada.glb")
