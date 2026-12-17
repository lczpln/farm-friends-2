"""The mine cart (#190): an iron-banded wooden tub on four iron wheels, standing empty on a short stretch of rails laid
on wooden sleepers, in A Lavra. The farmer is drawn over it in the game when they ride it.

`mlab blender mina-cacamba.py --out mina-cacamba.glb`

The tub flares a little toward its rim, its staves show as planks, and iron straps run round the rim, round the foot
and down each corner, as on the barrel and the seed crate. The rails run along x (down-right on the screen), so the
tub's long side and both wheels of that side face the eye.

Units: art px at density 1 (pieces/mina-cacamba.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, reset  # noqa: E402

RAIL_LENGTH = 46.0
TUB_FOOT = (22.0, 11.0)  # the floor's length (x) and width (z)
WHEEL_R = 3.8
WHEEL_W = 1.8
# the wheels run just outside the tub's foot, so their faces show under its rim; the rails under them
GAUGE = TUB_FOOT[1] + WHEEL_W + 0.8
RAIL = (1.0, 1.6)       # a rail's width and height: thin, so it stays a line beside the wheels
SLEEPER = (3.6, 1.4, 21.0)  # across the rails, under them
SLEEPERS = 5
AXLES_X = (-7.5, 7.5)
FLOOR_Y = SLEEPER[1] + RAIL[1] + WHEEL_R * 1.5  # the tub's floor sits on its axles, the wheels half under it
TUB_H = 11.0
FLARE = 2.0             # how far each wall leans out at the rim
WALL = 1.6
STAVES = 3              # planks up each wall, the gaps between them grooves
STRAP = 0.9             # iron straps: how far they stand off the wall, and their height
STRAP_H = 1.6


def track(sleeper_wood, rail_iron):
    step = RAIL_LENGTH / SLEEPERS
    for i in range(SLEEPERS):
        x = -RAIL_LENGTH / 2 + step * (i + 0.5)
        art_box(f"dormente-{i}", SLEEPER, (x, SLEEPER[1] / 2, 0), sleeper_wood)
    for side in (-1, 1):
        art_box(f"trilho-{side}", (RAIL_LENGTH, RAIL[1], RAIL[0]), (0, SLEEPER[1] + RAIL[1] / 2, side * GAUGE / 2), rail_iron)


def wheels(iron, hub):
    y = SLEEPER[1] + RAIL[1] + WHEEL_R
    for x in AXLES_X:
        for side in (-1, 1):
            z = side * (GAUGE / 2)
            art_cylinder(f"roda-{x}-{side}", WHEEL_R, WHEEL_W, (x, y, z), iron, rot=(90, 0, 0), segments=12)
            art_cylinder(f"cubo-{x}-{side}", WHEEL_R * 0.4, WHEEL_W + 0.6, (x, y, z), hub, rot=(90, 0, 0), segments=8)
            # a worn tread: a thin lighter ring on the wheel's face, so the wheel stands apart from the rail and shadow
            art_cylinder(f"aro-{x}-{side}", WHEEL_R, 0.3, (x, y, z + side * (WHEEL_W / 2 + 0.1)), hub, rot=(90, 0, 0), segments=12)
            art_cylinder(f"miolo-{x}-{side}", WHEEL_R - 0.9, 0.4, (x, y, z + side * (WHEEL_W / 2 + 0.15)), iron, rot=(90, 0, 0), segments=12)
        art_box(f"eixo-{x}", (1.2, 1.2, GAUGE), (x, y, 0), hub)


def wall(name, length, at_x, at_z, along_x, lean, wood, gap_wood):
    """One wall of planks leaning out by `lean` degrees: a plank per stave with a dark groove between."""
    stave_h = TUB_H / STAVES
    for i in range(STAVES):
        y = FLOOR_Y + stave_h * (i + 0.5)
        out = FLARE * (stave_h * (i + 0.5)) / TUB_H
        size = (length + out * 2, stave_h - 0.35, WALL) if along_x else (WALL, stave_h - 0.35, length + out * 2)
        x = at_x + (0 if along_x else (out if at_x > 0 else -out))
        z = at_z + ((out if at_z > 0 else -out) if along_x else 0)
        rot = (lean, 0, 0) if along_x else (0, 0, lean)
        art_box(f"{name}-tabua-{i}", size, (x, y, z), wood, rot)
    groove = (length, TUB_H - 0.4, WALL * 0.6) if along_x else (WALL * 0.6, TUB_H - 0.4, length)
    art_box(f"{name}-fresta", groove, (at_x, FLOOR_Y + TUB_H / 2, at_z), gap_wood)


def tub(wood, inside, iron):
    lit = material("forro", (0.55, 0.32, 0.22))
    lx, lz = TUB_FOOT
    art_box("fundo", (lx, 1.4, lz), (0, FLOOR_Y + 0.7, 0), inside)
    art_box("fundo-dentro", (lx - WALL * 2, 0.4, lz - WALL * 2), (0, FLOOR_Y + 1.5, 0), inside)
    tilt = 9.0
    wall("frente", lx, 0, lz / 2 - WALL / 2, True, tilt, wood, inside)
    wall("fundo-parede", lx, 0, -(lz / 2 - WALL / 2), True, -tilt, wood, inside)
    wall("direita", lz - WALL * 2, lx / 2 - WALL / 2, 0, False, -tilt, wood, inside)
    wall("esquerda", lz - WALL * 2, -(lx / 2 - WALL / 2), 0, False, tilt, wood, inside)
    lining(lit)
    straps(iron)
    rivets(material("rebite", (0.6, 0.55, 0.5)))


def lining(wood):
    """The far walls' inner faces, lit, over the dark floor: what tells the eye the tub is open and empty."""
    lx, lz = TUB_FOOT
    h = TUB_H - 1.0
    y = FLOOR_Y + 1.5 + h / 2
    art_box("forro-fundo", (lx - WALL * 2, h, 0.4), (0, y, -(lz / 2 - WALL - 0.2)), wood)
    art_box("forro-esquerda", (0.4, h, lz - WALL * 2), (-(lx / 2 - WALL - 0.2), y, 0), wood)


def straps(iron):
    """Round the rim and the foot, and down each corner."""
    lx, lz = TUB_FOOT
    for name, y, grow in (("aro-pe", FLOOR_Y + STRAP_H / 2 + 0.6, 0.2), ("aro-boca", FLOOR_Y + TUB_H - STRAP_H / 2, FLARE)):
        w, d = lx + 2 * grow + STRAP, lz + 2 * grow + STRAP
        art_box(f"{name}-f", (w, STRAP_H, STRAP), (0, y, d / 2), iron)
        art_box(f"{name}-t", (w, STRAP_H, STRAP), (0, y, -d / 2), iron)
        art_box(f"{name}-d", (STRAP, STRAP_H, d), (w / 2, y, 0), iron)
        art_box(f"{name}-e", (STRAP, STRAP_H, d), (-w / 2, y, 0), iron)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x = sx * (lx / 2 + FLARE / 2 + STRAP / 2)
            z = sz * (lz / 2 + FLARE / 2 + STRAP / 2)
            art_box(f"canto-{sx}-{sz}", (STRAP * 1.4, TUB_H, STRAP * 1.4), (x, FLOOR_Y + TUB_H / 2, z), iron)


def rivets(head):
    """Light rivet heads along the rim strap on the two faces the eye sees: what says "cart", not "box"."""
    lx, lz = TUB_FOOT
    y = FLOOR_Y + TUB_H - STRAP_H / 2
    out = FLARE + STRAP + 0.3
    for i, x in enumerate((-lx / 3, 0, lx / 3)):
        art_box(f"rebite-f-{i}", (0.9, 0.9, 0.6), (x, y, lz / 2 + out), head)
    for i, z in enumerate((-lz / 4, lz / 4)):
        art_box(f"rebite-d-{i}", (0.6, 0.9, 0.9), (lx / 2 + out, y, z), head)


if __name__ == "__main__":
    reset()
    track(material("dormente", (0.42, 0.28, 0.2)), material("trilho", (0.3, 0.28, 0.28)))
    wheels(material("ferro", (0.35, 0.3, 0.3)), material("cubo", (0.25, 0.22, 0.22)))
    tub(material("madeira", (0.5, 0.27, 0.19)), material("madeira-dentro", (0.3, 0.17, 0.12)), material("cinta", (0.35, 0.3, 0.3)))
    export("mina-cacamba.glb")
