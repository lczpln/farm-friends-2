"""The foice (a long-handled brush hook) the farmer sweeps through tall weeds: a long straw-coloured handle along +y
and a curved iron blade at its top, hooking forward and down, its bright edge on the inside of the curve.

Units: atelier art units, the grip at (0, 4, 0) like the hoe's.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, reset, torus_arc  # noqa: E402

reset()
handle = material("foice-cabo", (0.62, 0.42, 0.22))
iron = material("foice-lamina", (0.34, 0.38, 0.44))
edge = material("foice-fio", (0.78, 0.8, 0.82))
art_cylinder("handle", 1.6, 34, (0, 17, 0), handle)
art_box("ferrule", (3.2, 3.0, 3.2), (0, 33, 0), iron)
# the blade: a flattened ring arc in the handle's plane (Blender x-z) round a centre forward of and above the handle's
# top: it rises from the top (210 degrees), arches over and hooks down forward (+x, to -40 degrees); the bright edge is
# a thinner arc on the inside of the curve
RADIUS = 7.0
CENTRE = (RADIUS * 0.75, 0, 34 + RADIUS * 0.5)
blade = torus_arc("blade", RADIUS, 1.5, -40, 210, iron, segments=22, sides=6)
blade.scale = (1, 0.45, 1)
blade.location = CENTRE
fio = torus_arc("edge", RADIUS - 1.4, 0.6, -30, 180, edge, segments=20, sides=6)
fio.scale = (1, 0.5, 1)
fio.location = CENTRE
export("foice.glb")
