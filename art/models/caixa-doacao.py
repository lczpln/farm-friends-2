"""The chapel's donation box (#174): a wooden alms box on a post before the chapel door, on two stone steps; a flat
lid with a coin slot (a coin going in), an iron band round its foot with a light edge, and a gold
cross on the face that looks the same way as the chapel door (+z, the face the camera sees on the left).

Units: art px at density 1 (pieces/caixa-doacao.json "unit": 2). Built like the mailbox at the farm gate, 1.15x its
scale so it has weight beside the chapel (critic r1).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, reset  # noqa: E402

S = 1.15                      # scale over the mailbox's sizes
STEP_LOW = (10.0, 1.6, 10.0)  # two stone steps under the post
STEP_HIGH = (7.0, 1.6, 7.0)
BASE = STEP_LOW[1] + STEP_HIGH[1]
POST = (3.5 * S, 12.0 * S, 3.5 * S)
BOX = (9.0 * S, 9.0 * S, 9.0 * S)   # x across, y up, z toward the eye
POST_TOP = BASE + POST[1]
BOX_Y = POST_TOP + BOX[1] / 2
LID = (BOX[0] + 1.6, 1.4, BOX[2] + 1.6)
LID_Y = POST_TOP + BOX[1] + 0.7
SLOT = (1.6, 0.4, 5.5)
COIN_IN = (2.6, 2.4, 0.5)      # a coin going into the slot, its face turned to the eye like the cross
BAND = (BOX[0] + 0.4, 1.2, BOX[2] + 0.4)
BAND_Y = BOX_Y - BOX[1] / 2 + 1.4
BAND_EDGE = (BOX[0] + 0.5, 0.35, BOX[2] + 0.5)
FACE_Z = BOX[2] / 2 + 0.25
CROSS_UP = (1.8, 6.4, 0.5)
CROSS_ARM = (5.0, 1.6, 0.5)
CROSS_Y = BOX_Y + 1.0

reset()
stone = material("pedra", (0.49, 0.35, 0.3))
dark = material("madeira-funda", (0.43, 0.19, 0.15))
wood = material("madeira-escura", (0.5, 0.27, 0.19))
iron = material("ferro", (0.35, 0.3, 0.3))
shine = material("brilho", (0.68, 0.74, 0.74))
slot = material("fenda", (0.19, 0.08, 0.06))
gold = material("ouro", (0.89, 0.71, 0.24))

art_box("step-low", STEP_LOW, (0, STEP_LOW[1] / 2, 0), stone)
art_box("step-high", STEP_HIGH, (0, STEP_LOW[1] + STEP_HIGH[1] / 2, 0), stone)
art_box("post", POST, (0, BASE + POST[1] / 2, 0), dark)
art_box("box", BOX, (0, BOX_Y, 0), wood)
art_box("lid", LID, (0, LID_Y, 0), dark)
art_box("slot", SLOT, (0, LID_Y + 0.6, 0), slot)
art_box("coin-in", COIN_IN, (0, LID_Y + 1.4, 0), gold)
art_box("band", BAND, (0, BAND_Y, 0), iron)
art_box("band-edge", BAND_EDGE, (0, BAND_Y + BAND[1] / 2, 0), shine)
art_box("cross-up", CROSS_UP, (0, CROSS_Y, FACE_Z), gold)
art_box("cross-arm", CROSS_ARM, (0, CROSS_Y + 1.2, FACE_Z), gold)

export("caixa-doacao.glb")
