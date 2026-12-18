"""Repair target (#278, #272): the garden's bamboo water spout (bica). A spring basin of stacked stones with a bamboo
pipe rising out of it, and a split-bamboo channel on forked sticks running along the garden's back edge, one opening
over each row. Quebrada: the stones fallen, the bamboo split, dry and lying on the ground. Levels 1, 2, 3: the channel
has 2, 4 and 6 openings, each with a thin trickle and loose drops.

`mlab blender bica.py quebrada|nivel1|nivel2|nivel3 --out bica-<state>.glb`. Units: art px at density 1
(pieces/bica.json "unit": 2), atelier axes (y up, z toward the eye); the channel runs along x.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cylinder, art_tube, export, material, reset  # noqa: E402
from conserto import loose_stones, state_arg  # noqa: E402

STATES = ("quebrada", "nivel1", "nivel2", "nivel3")
STATE = state_arg("bica.py", STATES)
BROKEN = STATE == "quebrada"
ROWS = {"quebrada": 0, "nivel1": 2, "nivel2": 4, "nivel3": 6}[STATE]
ROW = 12.0                     # channel length per garden row it waters (kept short so the levels grow a little)
BASIN = (14.0, 7.0)            # the stone basin's radius, height
PIPE_TOP = 18.0                # where the bamboo pipe leaves the basin
CHANNEL_Y = 11.0               # the channel's height over the ground
BAMBOO_R = 1.5

reset()
stone = material("pedra", (0.55, 0.5, 0.45))
bamboo = material("bambu", (0.6, 0.55, 0.3))
dry = material("bambu-seco", (0.6, 0.5, 0.35))
stick = material("forquilha", (0.35, 0.22, 0.15))
water = material("agua", (0.25, 0.45, 0.6))
moss = material("musgo", (0.35, 0.45, 0.25))
node = material("no", (0.45, 0.4, 0.2))
NODE_GAP = 7.0                 # bamboo node spacing along the channel

# the spring basin: a ring of stones (fewer, and some fallen, when broken)
br, bh = BASIN
ring = 9 if not BROKEN else 6
for k in range(ring):
    a = 2 * math.pi * k / 9
    x, z = br * 0.75 * math.cos(a), br * 0.75 * math.sin(a)
    art_cylinder(f"pedra{k}", 3.6, bh, (x, bh / 2, z), stone, segments=8)
art_cylinder("pedra-topo", br * 0.6, 2, (0, bh + 1, 0), stone, segments=10)
if BROKEN:
    loose_stones("pedra-caida", ((br + 4, 6, 3.2), (br + 1, 12, 2.6), (-4, br + 5, 3.0)), stone)
    # the pipe snapped off, split halves of the channel lying dry in the grass
    art_cylinder("cano-toco", BAMBOO_R, 6, (0, bh + 4, 0), dry, segments=8)
    art_tube("calha-caida0", ((8, 1.2, -6), (30, 1.2, -2)), BAMBOO_R, dry, segments=8)
    art_tube("calha-caida1", ((14, 1.2, 8), (34, 1.2, 14)), BAMBOO_R, dry, segments=8)
    art_box("forquilha-caida", (1.4, 12, 1.4), (24, 0.8, 4), stick, rot=(0, 40, 88))
    weeds("mato", ((-br, 4, 6), (4, -br, 5), (br + 6, -2, 5), (26, 8, 5)))
else:
    art_cylinder("agua", br * 0.55, 0.6, (0, bh + 2.1, 0), water, segments=10)
    art_box("musgo", (br, 0.8, 4), (-2, bh + 2.2, br * 0.5), moss)
    length = ROWS * ROW
    start = br * 0.6
    art_tube("cano", ((0, bh + 2, -2), (0, PIPE_TOP, -2), (start, CHANNEL_Y + 1, -2)), BAMBOO_R, bamboo, segments=8)
    art_cylinder("calha", BAMBOO_R + 0.4, length, (start + length / 2, CHANNEL_Y, -2), bamboo, rot=(0, 0, 90),
                 segments=8)
    art_box("calha-agua", (length - 1, 0.6, BAMBOO_R * 1.2), (start + length / 2, CHANNEL_Y + BAMBOO_R - 0.2, -2), water)
    for k in range(int(length // NODE_GAP)):
        art_cylinder(f"no{k}", BAMBOO_R + 0.7, 1.0, (start + (k + 0.7) * NODE_GAP, CHANNEL_Y, -2), node, rot=(0, 0, 90),
                     segments=8)
    for r in range(ROWS):
        x = start + (r + 0.5) * ROW
        # a forked stick under every other opening, each opening a dark notch on top
        if r % 2 == 1 or r == ROWS - 1:
            for side in (-1, 1):
                art_box(f"forquilha{r}{side}", (1.4, CHANNEL_Y + 2, 1.4), (x - 3 + side * 1.2, (CHANNEL_Y + 2) / 2, -2),
                        stick, rot=(0, 0, side * 10))
        art_box(f"boca{r}", (3, 0.6, 2), (x + 2, CHANNEL_Y + BAMBOO_R + 0.2, -2), node)
        # the trickle: a short broken stream, loose drops, a small splash
        art_box(f"fio{r}", (1.6, 4.5, 1.6), (x + 3.6, CHANNEL_Y - 2.6, -2), water, rot=(0, 0, 6))
        for j, (dy, dx) in enumerate(((CHANNEL_Y - 7.5, 0.4), (2.5, -0.3))):
            art_box(f"gota{r}{j}", (1.6, 1.8, 1.6), (x + 4 + dx, dy, -2), water)
        for j, (dx, dz) in enumerate(((-1.6, 0.6), (1.8, -0.4), (0.4, 1.6))):
            art_box(f"respingo{r}{j}", (1.6, 0.6, 1.6), (x + 4 + dx, 0.3, -2 + dz), water)

export(f"bica-{STATE}.glb")
