"""The foice (a long-handled brush hook) the farmer sweeps through tall weeds: a long straw-coloured handle along +y
and a curved iron blade at its top, hooking forward and down, its bright edge on the inside of the curve.

Units: atelier art units, the grip at (0, 4, 0) like the hoe's.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, prism, reset  # noqa: E402

reset()
handle = material("foice-cabo", (0.62, 0.42, 0.22))
iron = material("foice-lamina", (0.34, 0.38, 0.44))
edge = material("foice-fio", (0.78, 0.8, 0.82))
art_cylinder("handle", 1.6, 34, (0, 17, 0), handle)
art_box("ferrule", (3.2, 3.0, 3.2), (0, 33, 0), iron)
# the blade (Lucas 2026-12-10: like a real foice, as in the icon): a broad crescent on the handle's top, 4 units thick
# at its back where it leaves the ferrule, arching over forward (+x) and tapering to a point hooked down; drawn from two
# circles, the inner one offset toward the tip so the blade thins evenly; the bright edge is a band inside the curve.
# Lucas 2026-12-10: a little less curved: wider circles and a hook that drops about half as far (critic r5: not flat)
OUTER_C, OUTER_R = (4.9, 41.2), 11.2
INNER_C, INNER_R = (7.6, 41.6), 8.3
BACK_DEG, TIP_DEG = 235, -18


def arc(centre, radius, a0, a1, n):
    return [(centre[0] + radius * math.cos(math.radians(a0 + (a1 - a0) * i / n)),
             centre[1] + radius * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


outer = arc(OUTER_C, OUTER_R, BACK_DEG, TIP_DEG, 22)
inner = arc(INNER_C, INNER_R, TIP_DEG, BACK_DEG - 12, 20)
prism("blade", outer + inner, 2.0, iron)
band = arc(INNER_C, INNER_R + 0.9, TIP_DEG + 8, BACK_DEG - 30, 16) + list(
    reversed(arc(INNER_C, INNER_R - 0.1, TIP_DEG + 8, BACK_DEG - 30, 16)))
prism("edge", band, 1.6, edge)
export("foice.glb")
