"""Rusty mine rails (#184): a short stretch of the cart's track left in the Pátio da Lavra, coming out of the mouth
down the yard. Ground dressing: flat, nothing stands on it and it blocks no walking.

`mlab blender mina-trilho.py --out mina-trilho.glb`

The rails and sleepers measure as the cart's (mina-cacamba.py), so the yard's track reads as the same line. The rails
run along z (down-left on the screen, the way the mouth faces); a few sleepers lie a little askew and one is missing,
so the track looks left behind, not new.

Units: art px at density 1 (pieces/mina-trilho.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, reset  # noqa: E402
from importlib import import_module  # noqa: E402

cart = import_module("mina-cacamba")

LENGTH = 130.0          # about three tiles
SLEEPERS = 13
MISSING = (9,)          # sleepers gone from the bed
SKEW = 8.0              # most a loose sleeper turns, degrees
SEED = 7
END_OVER = 0.3          # how far the rails run past the end sleepers' middle, in sleeper steps


def rails(sleeper_wood, rust):
    random.seed(SEED)
    step = LENGTH / SLEEPERS
    width, height, across = cart.SLEEPER
    for i in range(SLEEPERS):
        if i in MISSING:
            continue
        z = -LENGTH / 2 + step * (i + 0.5)
        turn = random.uniform(-SKEW, SKEW) if random.random() < 0.4 else 0.0
        art_box(f"dormente-{i}", (across, height, width), (0, height / 2, z), sleeper_wood, rot=(0, turn, 0))
    # the rails end over the first and last sleepers, so neither end of the track reads as two loose bars
    rail_w, rail_h = cart.RAIL
    rail_length = LENGTH - step * (1 - END_OVER)
    for side in (-1, 1):
        art_box(f"trilho-{side}", (rail_w, rail_h, rail_length), (side * cart.GAUGE / 2, height + rail_h / 2, 0), rust)


if __name__ == "__main__":
    reset()
    rails(material("dormente", (0.42, 0.28, 0.2)), material("trilho", (0.45, 0.25, 0.18)))
    export("mina-trilho.glb")
