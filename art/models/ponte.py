"""The farm's footbridge over the water (pieces/ponte.json), Tio Cedinho's fishing repair: a gently arched plank deck on
two pairs of posts, with a rail on each side, spanning along x.

One model, two states: `mlab blender ponte.py restaurada --out ponte.glb` or `... ruina --out ponte-ruina.glb`.
The ruin has gaps in the deck, a sagging broken rail and a fallen post. Units: art px at density 1 ("unit": 2),
atelier axes (y up, z toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import moss, weeds  # noqa: E402
from common import art_box, export, material, reset  # noqa: E402

STATES = ("restaurada", "ruina")


def state_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in STATES:
        raise SystemExit(f"ponte.py needs a state: {', '.join(STATES)}")
    return names[0]


RUIN = state_name() == "ruina"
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
gaps = {5, 9, 10, 11} if RUIN else set()  # a three-plank hole mid-span reads at phone size
count = int(SPAN / PLANK)
for k in range(count):
    if k in gaps:
        continue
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
        if RUIN and side == 1 and k == 2:
            art_box("post-fallen", (2.5, 2.5, RAIL_H + 4), (x + 6, 1.2, side * (WIDTH / 2 + 8)), rail, rot=(0, 25, 0))
            continue
        bottom = 0.0
        top = deck_y(x) + RAIL_H
        art_box(f"post{side}{k}", (2.5, top - bottom, 2.5), (x, (top + bottom) / 2, side * (WIDTH / 2 + 0.5)), rail)
    for k in range(len(post_xs) - 1):
        x0, x1 = post_xs[k], post_xs[k + 1]
        if RUIN and side == 1 and k in (1, 2):
            if k == 1:
                xm = (x0 + x1) / 2
                art_box("rail-sag", (x1 - x0, 1.6, 1.6), (xm, deck_y(xm) + 4, side * (WIDTH / 2 + 0.5)), rail,
                        rot=(0, 0, -22))
            continue
        y0, y1 = deck_y(x0) + RAIL_H, deck_y(x1) + RAIL_H
        xm, ym = (x0 + x1) / 2, (y0 + y1) / 2
        art_box(f"rail{side}{k}", (math.hypot(x1 - x0, y1 - y0) + 1, 1.8, 1.8), (xm, ym, side * (WIDTH / 2 + 0.5)), rail,
                rot=(0, 0, math.degrees(math.atan2(y1 - y0, x1 - x0))))

if RUIN:
    # Moss on the planks, weeds at the ends and one pushing up through a gap
    gap_x = -SPAN / 2 + 5.5 * PLANK
    # one plank dropped into the hole, one lying on the bank below
    hole_x = -SPAN / 2 + 10.5 * PLANK
    art_box("plank-hanging", (PLANK - 0.6, 1.8, WIDTH * 0.8), (hole_x, deck_y(hole_x) - 3, -2), planks, rot=(0, 8, 35))
    art_box("plank-fallen", (PLANK - 0.6, 1.8, WIDTH * 0.9), (SPAN / 2 + 6, 0.9, WIDTH / 2 + 4), planks, rot=(0, 60, 0))
    moss("moss", ((-SPAN / 2 + 8, deck_y(-SPAN / 2 + 8) + 0.6, -4, 6, 10), (SPAN / 2 - 14, deck_y(SPAN / 2 - 14) + 0.6, 5, 5, 8)))
    weeds("weeds", ((-SPAN / 2 - 3, WIDTH / 2 + 2, 6), (SPAN / 2 + 3, -WIDTH / 2 - 1, 6), (gap_x, 2, 7),
                    (SPAN / 2 + 2, WIDTH / 2 + 3, 4)))

export(f"ponte-{state_name()}.glb")
