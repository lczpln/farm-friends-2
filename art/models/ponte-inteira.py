"""The whole footbridge over the stream of the Morro de todos (pieces/ponte.json, Inteira), both landings in view: a gently
arched plank deck on four pairs of posts, with a rail on each side, spanning along x. The farm and the river have the
two halves of another bridge (ponte.py).

`mlab blender ponte-inteira.py --out ponte-inteira.glb`. Units: art px at density 1 ("unit": 2), atelier axes (y up, z
toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, reset  # noqa: E402

SPAN = 96.0      # length along x
WIDTH = 24.0     # deck width (z)
RISE = 6.0       # the arch's rise at mid-span
DECK_Y = 6.0     # deck height at the ends
PLANK = 5.0      # plank width along x
RAIL_H = 12.0


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def deck_y(x):
    """The arch: highest in the middle."""
    return DECK_Y + RISE * math.cos(math.pi * x / SPAN)


def slope(x):
    return math.degrees(math.atan(-RISE * math.pi / SPAN * math.sin(math.pi * x / SPAN)))


reset()
planks = slot("tabuas")
beams = slot("vigas")
count = int(SPAN / PLANK)
for k in range(count):
    x = -SPAN / 2 + (k + 0.5) * PLANK
    art_box(f"plank{k}", (PLANK - 0.6, 1.8, WIDTH), (x, deck_y(x), 0), planks, rot=(0, 0, slope(x)))
# Two stringers under the planks, as short straight pieces following the arch
for side in (-1, 1):
    for k in range(8):
        x0 = -SPAN / 2 + k * SPAN / 8
        x = x0 + SPAN / 16
        art_box(f"stringer{side}{k}", (SPAN / 8 + 0.5, 3, 2.5), (x, deck_y(x) - 2.4, side * (WIDTH / 2 - 3)), beams,
                rot=(0, 0, slope(x)))
# Posts at the ends and quarter points, rails on top
rail = slot("corrimao")
post_xs = (-SPAN / 2 + 2, -SPAN / 6, SPAN / 6, SPAN / 2 - 2)
for side in (-1, 1):
    for k, x in enumerate(post_xs):
        bottom = 0.0
        top = deck_y(x) + RAIL_H
        art_box(f"post{side}{k}", (2.5, top - bottom, 2.5), (x, (top + bottom) / 2, side * (WIDTH / 2 + 0.5)), rail)
    for k in range(len(post_xs) - 1):
        x0, x1 = post_xs[k], post_xs[k + 1]
        y0, y1 = deck_y(x0) + RAIL_H, deck_y(x1) + RAIL_H
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        art_box(f"rail{side}{k}", (math.hypot(x1 - x0, y1 - y0) + 1, 1.8, 1.8), (xm, ym, side * (WIDTH / 2 + 0.5)), rail,
                rot=(0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))))

export("ponte-inteira.glb")
