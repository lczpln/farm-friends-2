"""A standing torch for the mine floors (#180): a rough stake wedged in a little cairn of stones, its head wrapped in
tarred cloth, burning. The mine has no day and night (Lucas 2026-12-17): these torches light every floor, always.

`mlab blender tocha.py --out tocha.glb`

The flame is three leaning tongues and a bright core, two slots: the piece makes both glow and gives them
no dark line (pieces/tocha.json), as the forge's embers.

Units: art px at density 1 (pieces/tocha.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, export, material, reset  # noqa: E402
from rocha import lump  # noqa: E402

SEED = 7
STAKE = 2.6            # the stake's square section
STAKE_H = 19.0         # up to the wrapped head
HEAD = (3.8, 4.2)      # the tarred cloth wrapped round the stake's top: side, height
# the cairn round the stake's foot: (size x, y, z), centre, turn
CAIRN = [((8, 5, 6), (-3.4, 2.5, 1.4), 15), ((6.5, 4.4, 6), (3.4, 2.2, 1.8), -25), ((6, 3.6, 5), (0.4, 1.8, -3.2), 40),
         ((4, 2.6, 4), (-1.2, 1.3, 4.4), 10)]
# the flame: tongues as (radius at the foot, height, lean about x and z in degrees, offset x, z), the tallest first
TONGUES = [(2.8, 9.5, (0, 0), (0, 0)), (1.7, 6.0, (8, 24), (-1.3, 0.3)), (1.5, 5.0, (-6, -26), (1.4, -0.2))]
CORE = (1.5, 5.5)      # the bright core, low in the flame and in front of the tongues


def stake(wood, cloth):
    art_box("estaca", (STAKE, STAKE_H, STAKE), (0, STAKE_H / 2, 0), wood)
    side, h = HEAD
    art_box("pano", (side, h, side), (0, STAKE_H + h / 2 - 1.0, 0), cloth, (0, 12, 0))


def cairn(stone):
    rng = random.Random(SEED)
    for i, (size, at, turn) in enumerate(CAIRN):
        lump(f"pedra{i}", size, at, turn, rng, [stone])


def flame(outer, core):
    foot = STAKE_H + HEAD[1] - 1.6
    for i, (r, h, (lean_x, lean_z), (dx, dz)) in enumerate(TONGUES):
        tongue = art_cone(f"chama-{i}", r, 0.15, h, (dx, foot + h / 2, dz), outer, segments=6)
        tongue.rotation_euler = (math.radians(lean_x), math.radians(-lean_z), 0)
    r, h = CORE
    art_cone("chama-nucleo", r, 0.15, h, (0, foot + h / 2, 1.9), core, segments=6)


if __name__ == "__main__":
    reset()
    stake(material("madeira", (0.5, 0.27, 0.19)), material("pano", (0.4, 0.32, 0.22)))
    cairn(material("pedra-bruta", (0.55, 0.5, 0.46)))
    flame(material("chama", (0.85, 0.48, 0.18)), material("chama-nucleo", (0.9, 0.75, 0.3)))
    export("tocha.glb")
