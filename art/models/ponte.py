"""The footbridge to the Rio da estrada (pieces/ponte.json), Tio Cedinho's fishing repair, spanning along z.

The bridge is cut in two by the edge of the maps, like the ground itself: the farm holds its first half, climbing from
the lawn to mid-span at the map's back edge, and the river's map holds the other half, coming down from mid-span at its
front edge. Deck and rails are sliced flush with no post at the cut, so each half reads as going on past it. The river's
half goes on a cell further, over the bank of earth under that edge: cut at the edge itself, in plain view, it would
read as a deck ending in mid-air over the grass.

One model, three states (`mlab blender ponte.py <state> --out <file>`):
  restaurada -> ponte.glb, ruina -> ponte-ruina.glb   the farm's half (edge at the back, landing at the front)
  chegada -> ponte-chegada.glb                        the river's half (edge at the front, landing at the back)
Units: art px at density 1 ("unit": 2), atelier axes (y up, z toward the eye). The origin is the middle of the two map
cells the half stands on, so its foot goes on the line between them.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cone, art_cylinder, export, material, reset  # noqa: E402
from conserto import state_arg  # noqa: E402

STATE = state_arg("ponte.py", ("restaurada", "ruina", "chegada"))
RUIN = STATE == "ruina"
TILE = 32 * math.sqrt(2) / 2   # a map cell's side
ARRIVING = STATE == "chegada"
LENGTH = (3 if ARRIVING else 2) * TILE   # landing to the cut
TO_EDGE = 1 if ARRIVING else -1   # the edge's side along z
WIDTH = 24.0
LANDING_Y = 1.6                # the first plank's middle: one low step up from the ground
RISE = 7.5                     # from the landing to mid-span, where the bridge is cut
RAIL_TO = 1.1 if ARRIVING else 1.0   # the river's cut faces the eye: rails reaching past the planks lead on
PLANKS = 13 if ARRIVING else 9
PLANK_GAP = 0.6
RAIL_H = 12.0
POST = 2.8
POSTS_AT = (0.035, 0.38, 0.74) if ARRIVING else (0.05, 0.56)   # shares of the length: none at the cut
SIDE_X = WIDTH / 2 + 0.5


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at_z(share):
    """The z of a share of the way from the landing (0), a cell from the origin, to the cut (1)."""
    return TO_EDGE * (LENGTH * share - TILE)


def deck_y(share):
    """Half an arch: steep at the landing, level where it is cut."""
    return LANDING_Y + RISE * math.sin(math.pi / 2 * share)


def tilt(share0, share1, lift=0.0):
    """The turn about x that lays a piece from one share to the other along the arch."""
    rise = deck_y(share1) + lift - deck_y(share0) - lift
    return -TO_EDGE * math.degrees(math.atan2(rise, LENGTH * (share1 - share0)))


def along(name, share0, share1, x, lift, section, mat, extra=0.0):
    """A straight timber along the arch between two shares, `lift` over the deck."""
    y0, y1 = deck_y(share0) + lift, deck_y(share1) + lift
    run = LENGTH * (share1 - share0)
    art_box(name, (section[0], section[1], math.hypot(run, y1 - y0) + extra),
            (x, (y0 + y1) / 2, at_z((share0 + share1) / 2)), mat, rot=(tilt(share0, share1), 0, 0))


reset()
planks, beams, rail, stone = slot("tabuas"), slot("vigas"), slot("corrimao"), slot("lajes")

holes = {4, 5} if RUIN else set()
step = 1 / PLANKS
for k in range(PLANKS):
    if k in holes:
        continue
    along(f"plank{k}", k * step, (k + 1) * step, 0, 0, (WIDTH, 1.8), planks, extra=-PLANK_GAP)
for side in (-1, 1):
    for k in range(4):
        along(f"stringer{side}{k}", k / 4, (k + 1) / 4, side * (WIDTH / 2 - 2.5), -2.2, (2.6, 2.8), beams, extra=0.3)

for side in (-1, 1):
    broken = RUIN and side == 1
    for k, share in enumerate(POSTS_AT):
        top = deck_y(share) + RAIL_H + (1.5 if k == 0 else 0)
        size = POST + (0.8 if k == 0 else 0)
        if broken and k == 1:
            top = deck_y(share) + 4
        # Past the map's edge there is no ground to stand on: that post is bolted to the deck's side.
        foot = deck_y(share) - 4 if LENGTH * share > 2 * TILE else 0
        art_box(f"post{side}{k}", (size, top - foot, size), (side * SIDE_X, (top + foot) / 2, at_z(share)), rail)
        if not (broken and k == 1):
            art_cone(f"cap{side}{k}", size * 0.85, 0.4, 1.8, (side * SIDE_X, top + 0.9, at_z(share)), rail, segments=4)
    if broken:
        # The rail lost its far post: it hangs from the landing's and lies on the deck.
        z0, z1 = at_z(POSTS_AT[0]), at_z(0.5)
        y0, y1 = deck_y(POSTS_AT[0]) + RAIL_H - 1, deck_y(0.5) + 2
        art_box("rail-hanging", (1.9, 1.9, math.hypot(z1 - z0, y1 - y0)), (SIDE_X, (y0 + y1) / 2, (z0 + z1) / 2), rail,
                rot=(-TO_EDGE * math.degrees(math.atan2(y1 - y0, abs(z1 - z0))), 0, 0))
        continue
    joints = (*POSTS_AT, RAIL_TO) if ARRIVING else (*POSTS_AT, 0.8, RAIL_TO)
    for k, (a, b) in enumerate(zip(joints, joints[1:])):
        along(f"rail{side}{k}", a, b, side * SIDE_X, RAIL_H - 1, (1.9, 2.0), rail, extra=0.3 if b < RAIL_TO else 0)
        along(f"midrail{side}{k}", a, b, side * SIDE_X, RAIL_H / 2 - 0.5, (1.3, 1.4), rail, extra=0.3 if b < RAIL_TO else 0)

# Fieldstones hold the landing's posts, and flat ones lead off it into the grass.
for k, (x, off, r) in enumerate(((-15.5, 1.5, 3.4), (15.8, 0.5, 3.8), (-14.6, -4.5, 2.6), (15.4, -5.0, 2.8))):
    art_cylinder(f"stone{k}", r, r * 0.9, (x, r * 0.45, at_z(0) + TO_EDGE * -off), stone, segments=7)
for k, (x, off, r) in enumerate(((-6.5, 6.5, 5.2), (5.2, 8.0, 5.8), (-2.0, 16.5, 4.6), (8.5, 18.5, 3.6))):
    art_cylinder(f"flag{k}", r, 0.9, (x, 0.45, at_z(0) - TO_EDGE * off), stone, segments=7)

if RUIN:
    art_box("plank-hanging", (WIDTH * 0.8, 1.8, 4.4), (-2, deck_y(0.5) - 3.4, at_z(0.5)), planks, rot=(38, 6, 0))
    art_box("plank-fallen", (WIDTH * 0.8, 1.6, 4.4), (SIDE_X + 9, 0.8, at_z(0.18)), planks, rot=(0, 62, 0))
    art_box("post-fallen", (2.6, 2.6, RAIL_H + 3), (SIDE_X + 7, 1.3, at_z(0.62)), rail, rot=(0, 28, 0))
    # Moss in ragged patches: uneven discs run into each other.
    for k, (x, share, r) in enumerate(((-6.5, 0.16, 3.0), (-3.2, 0.2, 2.2), (-8.6, 0.24, 1.6), (-1.2, 0.12, 1.3),
                                       (5.0, 0.86, 2.8), (8.0, 0.8, 2.1), (2.4, 0.92, 1.5), (9.0, 0.9, 1.2))):
        art_cylinder(f"moss{k}", r, 0.7, (x, deck_y(share) + 1.1, at_z(share)), slot("musgo"), segments=5 + k % 3)
    weeds("weeds", ((-SIDE_X - 3, at_z(0.1), 6), (SIDE_X + 3, at_z(0.42), 6), (2, at_z(0.5), 7), (-SIDE_X - 2, at_z(0.6), 5)))

export(f"ponte-{STATE}.glb")
