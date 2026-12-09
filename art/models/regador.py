"""The watering can the farmer holds while watering: a tin can a bit taller than wide, a loop handle standing clear
over the top, a thick spout angled up forward (+x) ending in a rose.

Units: atelier art units ("$art", pieces/regador.json "unit": 1); the origin is kept for the grip and bico anchors.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_cylinder, art_tube, export, lathe, material, reset  # noqa: E402

reset()
tin = material("corpo", (0.34, 0.38, 0.44))
handle = material("alca", (0.34, 0.38, 0.44))
rose_mat = material("crivo", (0.5, 0.52, 0.56))
# a can with a slight belly and a bevelled (not domed) shoulder to a flat top: (radius, height), bottom to top
CAN = [(5.0, 0), (5.4, 0.5), (5.6, 2.0), (5.7, 7.0), (5.6, 11.4), (5.1, 12.6), (4.2, 13.1)]
lathe("body", CAN, tin, segments=20, cap_top=True, cap_bottom=True)
lathe("rim", [(4.4, 13.0), (4.6, 13.5), (4.0, 13.6)], tin, segments=20, cap_top=True)
# the spout leaves the low front of the can and rises about 35 degrees, ending in a rose (a sprinkler disc)
SPOUT_FROM, SPOUT_LEN, SPOUT_UP = (4.5, 3.0), 12.0, math.radians(35)
tip = (SPOUT_FROM[0] + SPOUT_LEN * math.cos(SPOUT_UP), SPOUT_FROM[1] + SPOUT_LEN * math.sin(SPOUT_UP))
art_tube("spout", [(SPOUT_FROM[0], SPOUT_FROM[1], 0), (tip[0], tip[1], 0)], 1.1, tin)
art_cylinder("rose", 2.4, 1.2, (tip[0] + 0.5, tip[1] + 0.35, 0), rose_mat, rot=(0, 0, -55), segments=16)
# a loop handle over the top, from the back shoulder up and over to the front shoulder, clear of the lid
art_tube("handle", [(-4.0, 12.5, 0), (-3.8, 18.0, 0), (0.0, 19.6, 0), (3.8, 18.0, 0), (4.0, 12.5, 0)], 0.9, handle)
print("bico (x2 for the anchor):", round(tip[0] + 1.2, 2), round(tip[1] + 0.8, 2))
export("regador.glb")
