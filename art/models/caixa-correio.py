"""Mailbox at the farm gate: a dark post, a slate box with a round top, a red flag on its side.

Units: art px at density 1 (pieces/caixa-correio.json "unit": 2). Sizes follow the old solid piece.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, cylinder, export, material, reset  # noqa: E402

POST = (3.0, 13.0, 3.0)
BOX = (11.0, 4.0, 7.0)
BOX_Y = 15.0
LID_R = 3.5
LID_Y = 17.0
FLAG_POLE = (1.0, 7.0, 1.0)
FLAG = (3.5, 2.5, 1.0)
DOOR_T = 0.7       # the door on the box's front end (-x), a little proud of the box
DOOR_X = -BOX[0] / 2 - DOOR_T / 2 + 0.2

reset()
wood = material("madeira-escura", (0.5, 0.27, 0.19))
slate = material("ardosia", (0.34, 0.38, 0.44))
red = material("fruta", (0.75, 0.28, 0.23))
door = material("porta", (0.35, 0.3, 0.3))

art_box("post", POST, (0, POST[1] / 2, 0), wood)
art_box("box", BOX, (0, BOX_Y, 0), slate)
cylinder("lid", LID_R, BOX[0], (0, 0, LID_Y), slate, rot=(0, 90, 0), segments=16)
art_box("door", (DOOR_T, BOX[1] + 0.6, BOX[2] + 0.6), (DOOR_X, BOX_Y, 0), door)
cylinder("door-top", LID_R + 0.3, DOOR_T, (DOOR_X, 0, LID_Y), door, rot=(0, 90, 0), segments=16)
art_box("flag-pole", FLAG_POLE, (-3.0, 18.0, 4.2), red)
art_box("flag", FLAG, (-1.5, 20.5, 4.2), red)

export("caixa-correio.glb")
