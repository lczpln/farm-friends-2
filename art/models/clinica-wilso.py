"""Clínica do Wilso, Vila do Sino. Same coordinates as venda.py, with a centered street door.

The x/z origin is the middle of the stone base. The gable faces +z (+v in the village).
The house, sign and herb boxes are built in model units. The windows, door and enamel
emblem are placed on their faces in pieces/clinica-wilso.json.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, gable_roof, lathe_at, material, prism, reset  # noqa: E402

W, D = 70.0, 72.0
H, BASE, RISE = 48.0, 7.0, 27.0
FRONT = D / 2
SIDE = W / 2
SIGN_BOTTOM = 46.0


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def box(name, size, centre, finish, rot=(0, 0, 0)):
    return art_box(name, size, centre, slot(finish), rot=rot)


def house():
    box("stone", (W, BASE, D), (0, BASE / 2, 0), "base")
    box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), "paredes")
    box("sill", (W + 1, 1.6, D + 1), (0, BASE - 0.7, 0), "cantos")
    for i, (x, z) in enumerate(((1 - SIDE, FRONT - 1), (SIDE - 1, FRONT - 1), (SIDE - 1, 1 - FRONT))):
        box(f"post{i}", (3.2, H - BASE, 3.2), (x, (H + BASE) / 2, z), "cantos")
    gable_roof("", W, D, H, RISE,
               {"walls": slot("paredes"), "roof": slot("telhado"), "fascia": slot("beiral")},
               ridge="z", eave=2.3, gable_over=1.5, thick=2.8)
    box("side-trim", (1.5, 2, D), (SIDE + 0.5, H - 3, 0), "cantos")


def entrance():
    box("step", (28, 3.5, 13), (0, 1.75, FRONT + 6.5), "base")
    box("landing", (26, 3.5, 8.5), (0, 5.25, FRONT + 4.25), "degrau")
    box("threshold", (25, 1.3, 2.5), (0, 7, FRONT + 1.5), "cantos")
    # The thin pitched rain cap leaves the full doorway visible below the emblem.
    prism("rain-cap", [(0, 0), (6, -1.8), (6, -3.5), (0, -1.7)], 27, slot("toldo"), along="x",
          centre=(0, 45, FRONT))
    for x in (-11, 11):
        box(f"bracket{x}", (1.45, 1.8, 5), (x, 40, FRONT + 2), "cantos", rot=(-35, 0, 0))
    box("sign-rim", (23, 21, 2.6), (0, SIGN_BOTTOM + 10.5, FRONT + 1.2), "moldura")
    box("enamel", (20, 18, 1.8), (0, SIGN_BOTTOM + 10.5, FRONT + 2.9), "placa")


def sprig(name, x, y, z, size=1.0, turn=0):
    # Tapered herbs, broad highlights on the blades on the sunny side.
    for i, (vx, vz, reach, tone) in enumerate(((-1, 0, 1, "folhas"), (0, -1, 1.3, "sombra-folhas"),
                                                (1, 0, 0.9, "sombra-folhas"), (0, 1, 1, "folhas"))):
        length = reach * size
        blade = lathe_at(name + str(i), [(0, 0), (1.45, 2.7), (1.3, 4.3), (0.15, 6.3)],
                         (0, 0, 0), slot(tone), segments=6)
        blade.scale = (size, size, length)
        blade.location = (x, -z, y)
        blade.rotation_euler = (vz * 0.64, vx * 0.67, turn)


def windows():
    for i, x in enumerate((-22, 22)):
        box(f"sill-front{i}", (17, 1.7, 3.1), (x, 16.8, FRONT + 1.1), "cantos")
    for i, z in enumerate((-15, 15)):
        box(f"sill-side{i}", (3.5, 1.8, 20), (SIDE + 1.1, 17, z), "cantos")
        for side in (-1, 1):
            box(f"shutter{i}{side}", (1.2, 16, 4), (SIDE + 0.6, 25.8, z + side * 10.7), "veneziana")
        # The herb boxes sit under the sills. They stop short of the corner of the lot.
        box(f"planter{i}", (5.5, 5, 18), (SIDE + 2.7, 12.3, z), "vaso")
        box(f"rim{i}", (6.3, 1.3, 19), (SIDE + 3.1, 14.6, z), "aro")
        for k in range(3):
            sprig(f"mint{i}-{k}", SIDE + 4.5, 14.6, z - 6 + 6 * k, (0.8, 1, 0.8)[k], k * 0.7)
    lathe_at("pot", [(0, 0), (3.8, 0), (5.5, 6.5), (6, 6.5), (6, 8.6), (0, 8.6)],
             (-21, 0, FRONT + 6), slot("vaso"), segments=12)
    for i, (x, z, scale) in enumerate(((-22, 43, 1.2), (-19, 41, 1), (-23, 40, 0.9))):
        sprig(f"rosemary{i}", x, 8.2, z, scale, i)


reset()
house()
entrance()
windows()
export("clinica-wilso.glb")
