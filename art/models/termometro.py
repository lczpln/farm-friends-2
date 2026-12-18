"""The thermometer on the farm house's front wall (#307/#308): a small wood board with a glass tube, a red column
and its bulb, the panel's first line. Built standing on its own foot; the map hangs it on the wall.

`mlab blender termometro.py --out termometro.glb`. Units: art px at density 1 (pieces/termometro.json "unit": 2),
axes like the atelier's (y up, z toward the eye): the face looks toward +z.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, art_sphere, export, material, reset  # noqa: E402

BOARD = (8.0, 18.0, 1.6)      # about 1.3x true size beside the house, so the tube reaches 2 art px
TUBE_R = 1.3
TUBE = (4.0, 16.0)            # bottom and top of the glass tube (y)
COLUMN_TOP = 12.5             # the red column's top: a mild day
BULB_R = 2.3
BULB_Y = 3.0
FACE_Z = BOARD[2] / 2 + TUBE_R * 0.6
TICKS_Y = (5.5, 8.0, 10.5, 13.0)
TICK = (1.6, 0.6, 0.4)

reset()
wood = material("madeira", (0.55, 0.36, 0.22))
glass = material("vidro", (0.85, 0.88, 0.86))
red = material("mercurio", (0.75, 0.25, 0.2))
tick = material("marca", (0.25, 0.18, 0.14))

art_box("tabua", BOARD, (0, BOARD[1] / 2, 0), wood)
art_cylinder("tubo", TUBE_R, TUBE[1] - TUBE[0], (0, (TUBE[0] + TUBE[1]) / 2, FACE_Z), glass)
art_cylinder("coluna", TUBE_R * 0.75, COLUMN_TOP - TUBE[0], (0, (TUBE[0] + COLUMN_TOP) / 2, FACE_Z + TUBE_R * 0.75), red)
art_sphere("bulbo", BULB_R, (0, BULB_Y, FACE_Z), red)
for k, y in enumerate(TICKS_Y):
    for side in (-1, 1):
        art_box(f"marca{k}{side}", TICK, (side * 2.6, y, BOARD[2] / 2 + TICK[2] / 2), tick)
export("termometro.glb")
