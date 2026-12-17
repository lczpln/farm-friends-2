"""The guard dog's doghouse (#193): a little plank house with a gable roof, the arched door on the gable that faces the
eye, a water bowl by its foot. It appears beside the farmhouse when Tio Cedinho finishes the fence repair (#192).

`mlab blender casinha-cachorro.py --out casinha-cachorro.glb`

Units: art px at density 1 (pieces/casinha-cachorro.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, gable_roof, material, reset  # noqa: E402

W, D = 16.0, 19.0          # the walls' foot: across (x) and deep (z)
WALL_H = 10.0
RISE = 7.0
BASE_H = 1.6               # a plank floor raised off the ground
DOOR_W, DOOR_H = 7.0, 6.0  # the door's straight sides; its round top adds DOOR_W / 2
BOWL = (-8.5, 14.5)        # the bowl's place (x, z): before the door, to one side
BOWL_R = 2.6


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


def bowl(metal, water):
    x, z = BOWL
    art_cylinder("tigela", BOWL_R, 1.6, (x, 0.8, z), metal, segments=14)
    art_cylinder("agua", BOWL_R - 0.6, 0.3, (x, 1.5, z), water, segments=14)


if __name__ == "__main__":
    reset()
    wood = material("tabuas", (0.6, 0.35, 0.2))
    corner = material("cantos", (0.45, 0.25, 0.17))
    walls(wood, corner)
    gable_roof("", W, D, BASE_H + WALL_H, RISE, {"walls": wood, "roof": material("telhado", (0.45, 0.2, 0.15)),
                                                 "fascia": corner}, eave=2.0, gable_over=1.6, thick=1.6, ridge="z")
    door(material("porta", (0.12, 0.06, 0.05)), corner)
    bowl(material("tigela", (0.35, 0.38, 0.45)), material("agua", (0.25, 0.4, 0.55)))
    export("casinha-cachorro.glb")
