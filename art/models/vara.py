"""The fishing rod the farmer holds while fishing (#420): a cane along +y, thick at the butt and thin at the tip, a dark cord
bound round the butt (the grip), a small reel above it and raised rings (the cane's nodes) along it. The bamboo rod is the start; the forged
rods are the same rod in their metal (the character's wear item mao-vara swaps the colours per tier).

Units: atelier art units, origin at the butt; personagem.py holds it by GRIP and takes the tip (TIP) as its point.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_cone, export, material, reset  # noqa: E402

LENGTH = 48          # 1.4x the hoe's handle: a rod reads by its length, reaching well past the farmer
BUTT_R = 1.8
TIP_R = 1.0
GRIP_LEN = 8         # the cord bound round the butt, where the hand holds it
GRIP_R = BUTT_R + 0.4
NODES = (14, 24, 33, 41)  # the cane's nodes, closer toward the tip as on a real bamboo
NODE_LIFT = 0.45     # a node stands this proud of the cane
NODE_LEN = 1.4


TAPER_FROM = 0.6     # the cane keeps its butt's width for 60% of its length and thins only toward the tip (critic r1: taper the last part only)
REEL_Y = GRIP_LEN + 1.5  # a small reel just above the grip: what makes it read as a rod, not a spear
REEL_R = BUTT_R + 1.1
REEL_W = 1.8


def radius_at(y):
    start = LENGTH * TAPER_FROM
    return BUTT_R if y <= start else BUTT_R + (TIP_R - BUTT_R) * (y - start) / (LENGTH - start)


reset()
cane = material("vara-cana", (0.62, 0.66, 0.3))
node = material("vara-no", (0.45, 0.5, 0.2))
cord = material("vara-cabo", (0.85, 0.8, 0.7))
straight = LENGTH * TAPER_FROM
art_cone("cane", BUTT_R, BUTT_R, straight, (0, straight / 2, 0), cane)
art_cone("cane-tip", BUTT_R, TIP_R, LENGTH - straight, (0, straight + (LENGTH - straight) / 2, 0), cane)
art_cone("reel", REEL_R, REEL_R, REEL_W, (REEL_R - BUTT_R, REEL_Y, 0), node)
art_cone("grip", GRIP_R, GRIP_R, GRIP_LEN, (0, GRIP_LEN / 2 + 1, 0), cord)
for i, y in enumerate(NODES):
    r = radius_at(y) + NODE_LIFT
    art_cone(f"node{i}", r, r, NODE_LEN, (0, y, 0), node)
print(f"vara tip (ponta) at 0, {LENGTH}")
export("vara.glb")
