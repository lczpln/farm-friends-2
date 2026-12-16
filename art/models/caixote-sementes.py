"""Tia Lurdinha's seed crate (issue #136): the farm crate of caixote_base.py with two open seed sacks standing in it,
their cuffs rolled down over a mound of seeds, and a paper price tag tied to the front bar.

It must read apart from the shipping box (the plain crate) at a glance on a phone: the sacks change the silhouette,
the seeds and the tag add colours the plain crate never has.

Units: art px at density 1 (pieces/caixote.json "unit": 2). Profiles in the atelier's axes (y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caixote_base import D, FRAME, H, W, build_crate  # noqa: E402
from common import art_box, export, lathe_at, marker, material, reset  # noqa: E402

SACK_SINK = 2.5  # how deep each sack stands inside the crate
# (radius, height) bottom to top: a belly, a neck, then the cuff rolled down and out at the mouth
SACK = [(0, 0), (3.7, 0), (4.15, 2.6), (3.95, 4.9), (3.3, 6.0), (3.95, 6.6), (4.25, 7.1), (3.8, 7.5), (0, 7.5)]
SEEDS = [(0, 0), (3.3, 0), (2.7, 0.7), (1.5, 1.15), (0, 1.3)]  # the mound of seeds in the open mouth
SEEDS_AT = 6.9
# (x, z) of each sack on the crate's top, and its seeds' slot: corn-gold on the left, black beans on the right, side by side to the eye
SACKS = (((-3.6, 2.8), "semente-a"), ((3.6, -2.8), "semente-b"))
SACK_SEGMENTS = 14

TAG = (5.0, 3.6, 0.5)    # the paper tag (w, h, thickness)
TAG_X = -1.2             # on the front side, left of the middle bar's nail
TAG_Y = H / 2 - 2.6      # hangs below the middle bar
STRING = (0.5, 2.0, 0.3)  # the string from the bar to the tag

reset()
build_crate()

sack = material("saco", (0.6, 0.53, 0.38))
for (sx, sz), seed_slot in SACKS:
    base = (sx, H - SACK_SINK, sz)
    lathe_at(f"sack{sx}", SACK, base, sack, segments=SACK_SEGMENTS)
    lathe_at(f"seeds{sx}", SEEDS, (sx, H - SACK_SINK + SEEDS_AT, sz), material(seed_slot, (0.85, 0.7, 0.25)),
             segments=SACK_SEGMENTS)

front = D / 2
tag = material("etiqueta", (0.87, 0.83, 0.75))
art_box("tag", TAG, (TAG_X, TAG_Y, front + TAG[2] / 2 + 0.1), tag)
art_box("string", STRING, (TAG_X, TAG_Y + TAG[1] / 2 + STRING[1] / 2 - 0.2, front + 0.15), material("cordao", (0.78, 0.6, 0.29)))

# a sprout drawn on the tag: the piece stamps it on this marker
marker("etiqueta-marca", (TAG_X, -(front + TAG[2] + 0.12), TAG_Y), (1.2, 0.2, 1.2))

export("caixote-sementes.glb")
