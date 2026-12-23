"""The guard dog's doghouse (#193): a little plank house with a gable roof, the arched door on the gable that faces the
eye, a water bowl by its foot. It appears beside the farmhouse when Tio Cedinho finishes the fence repair (#192).

`mlab blender casinha-cachorro.py --out casinha-cachorro.glb`; `... quebrada --out casinha-cachorro-quebrada.glb` is the
repair target (#272, Lucas 2026-12-18: the first repair is the doghouse itself): the roof slid off onto the ground, the
right wall fallen in, planks missing, the bowl tipped over and dry, weeds round it.

Units: art px at density 1 (pieces/casinha-cachorro.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cylinder, export, gable_roof, material, prism, reset  # noqa: E402

BROKEN = "quebrada" in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])

W, D = 16.0, 19.0          # the walls' foot: across (x) and deep (z)
WALL_H = 10.0
RISE = 7.0
BASE_H = 1.6               # a plank floor raised off the ground
DOOR_W, DOOR_H = 7.0, 6.0  # the door's straight sides; its round top adds DOOR_W / 2
BOWL = (-8.5, 14.5)        # the bowl's place (x, z): before the door, to one side
BOWL_R = 3.4


def walls(wood, corner):
    art_box("base", (W + 2, BASE_H, D + 2), (0, BASE_H / 2, 0), corner)
    art_box("paredes", (W, WALL_H, D), (0, BASE_H + WALL_H / 2, 0), wood)
    # corner posts a tone darker, so the box reads as built, not cut from one block
    for sx in (-1, 1):
        for sz in (-1, 1):
            art_box(f"canto-{sx}-{sz}", (1.4, WALL_H, 1.4), (sx * (W / 2 - 0.4), BASE_H + WALL_H / 2, sz * (D / 2 - 0.4)), corner)


def door(dark, trim):
    """The arched door: a dark hole on the front gable wall, framed by a plank trim."""
    z = D / 2 + 0.2
    y0 = BASE_H
    art_box("porta", (DOOR_W, DOOR_H, 0.6), (0, y0 + DOOR_H / 2, z), dark)
    art_cylinder("porta-arco", DOOR_W / 2, 0.6, (0, y0 + DOOR_H, z), dark, rot=(90, 0, 0), segments=16)
    art_cylinder("porta-moldura", DOOR_W / 2 + 1.0, 0.4, (0, y0 + DOOR_H, z - 0.2), trim, rot=(90, 0, 0), segments=16)
    for sx in (-1, 1):
        art_box(f"porta-ombro-{sx}", (1.0, DOOR_H, 0.4), (sx * (DOOR_W / 2 + 0.5), y0 + DOOR_H / 2, z - 0.2), trim)


def bowl(metal, rim, water):
    """A round metal bowl: a pale rim standing over the darker side, the water inside it, so it reads as a bowl."""
    x, z = BOWL
    art_cylinder("tigela", BOWL_R, 1.6, (x, 0.8, z), metal, segments=24)
    art_cylinder("borda", BOWL_R + 0.2, 0.5, (x, 1.85, z), rim, segments=24)
    art_cylinder("agua", BOWL_R - 0.9, 0.3, (x, 2.0, z), water, segments=24)


def ruin(wood, corner, roof, dark, metal, rim):
    """The doghouse fallen in, still read by its arched door, its front gable and one slope of its roof: the right wall
    down on the grass, the right slope sagging onto that wall's stub, the left slope slid off behind."""
    walls_low = WALL_H * 0.85
    art_box("base", (W + 2, BASE_H, D + 2), (0, BASE_H / 2, 0), corner)
    art_box("parede-fundo", (W, walls_low, 1.4), (0, BASE_H + walls_low / 2, -D / 2 + 0.7), wood)
    art_box("parede-esquerda", (1.4, WALL_H, D), (-W / 2 + 0.7, BASE_H + WALL_H / 2, 0), wood)
    art_box("parede-frente", (W, WALL_H, 1.4), (0, BASE_H + WALL_H / 2, D / 2 - 0.7), wood)
    art_box("parede-direita-toco", (1.4, WALL_H * 0.35, D), (W / 2 - 0.7, BASE_H + WALL_H * 0.175, 0), wood)
    for sx, sz in ((-1, -1), (-1, 1), (1, 1)):
        art_box(f"canto-{sx}-{sz}", (1.4, WALL_H, 1.4), (sx * (W / 2 - 0.4), BASE_H + WALL_H / 2, sz * (D / 2 - 0.4)), corner)
    door(dark, corner)
    # the left slope still on, sagging toward the fallen right side; its ridge board along the top
    slope = math.hypot(W / 2 + 2, RISE) + 1
    angle = math.degrees(math.atan2(RISE, W / 2 + 2))
    # the front gable still stands over the door: the house's outline, roof line and all
    prism("empena-frente", [(-W / 2, 0), (W / 2, 0), (0, RISE)], 1.4, wood, along="z", centre=(0, BASE_H + WALL_H, D / 2 - 0.7))
    # the front part of the right slope (the one the eye sees) still on, its eave sunk onto the right wall's stub;
    # its back part gone, a hole into the dark inside
    sag = 14
    art_box("telhado-direita", (slope, 1.6, D * 0.6), (W / 4 + 0.5, BASE_H + WALL_H + RISE / 2 - 2.2, D * 0.22), roof,
            rot=(0, 0, -(angle + sag)))
    art_box("cumeeira", (1.8, 1.8, D * 0.7), (0, BASE_H + WALL_H + RISE + 0.8, D * 0.15), corner)
    # the left slope slid off behind, lying tipped on the grass
    art_box("telhado-esquerda", (slope, 1.6, D * 0.9), (-W / 2 - 4, 2.4, -D / 2 - 5), roof, rot=(0, 18, 14))
    # the right wall fallen flat, its planks the same brown as the house, one lighter plank loose
    art_box("parede-caida", (WALL_H, 1.4, D * 0.8), (W / 2 + WALL_H / 2 + 1.5, 0.7, 2), corner, rot=(0, 8, 0))
    art_box("tabua-solta", (WALL_H - 2, 1.2, 2.2), (W / 2 + 8, 1.4, D / 2 + 4), wood, rot=(0, -28, 0))
    # the bowl tipped on its side, out in the clear before the door
    x, z = BOWL
    lean, at = 55, (x + 1, BOWL_R * 0.8, z + 1)
    up, out = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    # side, rim, inside and its shade stacked along the tipped bowl's axis: its empty mouth faces the eye, the shade a
    # crescent under the upper rim (raised on the mouth's plane), so it reads as hollow
    for name, radius, h, along, raised, slot in (("tigela", BOWL_R, 1.6, 0, 0, metal), ("borda", BOWL_R + 0.2, 0.5, 1.0, 0, rim),
                                                 ("sombra", BOWL_R - 0.7, 0.3, 1.2, 0, dark),
                                                 ("fundo", BOWL_R - 1.3, 0.3, 1.4, -0.6, metal)):
        art_cylinder(name, radius, h, (at[0], at[1] + along * up + raised * out, at[2] + along * out - raised * up), slot, rot=(lean, 0, 0), segments=24)
    weeds("mato", ((-W / 2 - 3, -D / 2 + 2, 6), (W / 2 + 3, -D / 2 - 6, 5), (W / 2 + 2, D / 2 + 1, 5)))


if __name__ == "__main__" and BROKEN:
    reset()
    ruin(material("tabuas", (0.6, 0.35, 0.2)), material("cantos", (0.45, 0.25, 0.17)),
         material("telhado", (0.45, 0.2, 0.15)), material("porta", (0.12, 0.06, 0.05)),
         material("tigela", (0.35, 0.38, 0.45)), material("borda", (0.7, 0.72, 0.72)))
    export("casinha-cachorro-quebrada.glb")
elif __name__ == "__main__":
    reset()
    wood = material("tabuas", (0.6, 0.35, 0.2))
    corner = material("cantos", (0.45, 0.25, 0.17))
    walls(wood, corner)
    gable_roof("", W, D, BASE_H + WALL_H, RISE, {"walls": wood, "roof": material("telhado", (0.45, 0.2, 0.15)),
                                                 "fascia": corner}, eave=2.0, gable_over=1.6, thick=1.6, ridge="z")
    door(material("porta", (0.12, 0.06, 0.05)), corner)
    bowl(material("tigela", (0.35, 0.38, 0.45)), material("borda", (0.7, 0.72, 0.72)), material("agua", (0.25, 0.4, 0.55)))
    export("casinha-cachorro.glb")
