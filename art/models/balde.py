"""Bucket: tapering staves, an iron hoop near each end, a dark inside and an iron handle arched over the mouth.

Units: art px at density 1 (pieces/balde.json "unit": 2).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, lathe, material, reset, torus_arc  # noqa: E402

H = 8.0
R_TOP = 5.0
R_BOTTOM = 4.0
WALL = 1.0
INSIDE_DROP = 0.5
HOOPS = (0.15, 0.85)
HOOP_H = 1.2
HOOP_OUT = 0.5
HANDLE_RISE = 5.0
HANDLE_TUBE = 0.6


def radius(t):
    return R_BOTTOM + (R_TOP - R_BOTTOM) * t


reset()
staves = material("aduelas", (0.68, 0.39, 0.19))
iron = material("ferro", (0.35, 0.3, 0.3))
dark = material("contorno", (0.19, 0.08, 0.06))

steps = [i / 6 for i in range(7)]
lathe("staves", [(radius(t), t * H) for t in steps] + [(R_TOP - WALL, H)], staves, cap_bottom=True)
floor_z = (1 - INSIDE_DROP) * H
lathe("inside", [(R_TOP - WALL, H), (radius(1 - INSIDE_DROP) - WALL, floor_z), (0.0, floor_z)], dark, facing_in=True)
for k, t in enumerate(HOOPS):
    r = radius(t) + HOOP_OUT
    lathe(f"hoop{k}", [(r, t * H - HOOP_H / 2), (r, t * H + HOOP_H / 2)], iron)
handle = torus_arc("handle", R_TOP - WALL / 2, HANDLE_TUBE, 0, 180, iron)
handle.scale = (1.0, 1.0, HANDLE_RISE / R_TOP)
handle.location = (0, 0, H - 0.5)

export("balde.glb")
