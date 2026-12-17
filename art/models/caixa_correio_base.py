"""Mailbox by the house, shared by its two presets (#291): flag down (every letter read) and flag up (a letter
waits). The flag's arm turns on one pin on the side toward the eye: up, the red flag stands clear above the round top
so it reads at a glance from across the farm; down, the arm lies along the box and the flag hangs against its side.

Units: art px at density 1 (pieces/caixa-correio.json "unit": 2). Axes like the atelier's (y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, box, cylinder, material, reset  # noqa: E402

POST = (3.0, 13.0, 3.0)
BOX = (11.0, 4.0, 7.0)
BOX_Y = 15.0
LID_R = 3.5
LID_Y = 17.0
DOOR_T = 0.7       # the door on the box's end toward the eye (+x), a little proud of the box: a dark arch
DOOR_X = BOX[0] / 2 + DOOR_T / 2 - 0.2
DOOR_RIM = 1.0     # the slate left round the door, so it reads as an arch in the end
SHINE_Y = -1.6
SHINE_Z = 3.15
SHINE_TILT = 27

ARM_T = 1.0              # the flag's arm, square in section
ARM_LONG = 6.0           # from the pin to its tip, lying down along the box
ARM_UP = 10.5            # standing: long enough that the flag clears the round top seen from above
FLAG = (4.5, 3.5)        # the red flag at the arm's tip (along the arm, across it)
FLAG_DOWN_DROP = 1.2     # down, the flag lies flat along the arm, close to the side (critic r1: not a red blot)
PIN = (-1.0, 15.5)        # where the arm turns on the side (x, y)
SIDE_Z = BOX[2] / 2 + ARM_T / 2 + 0.1  # the arm and flag stand just off the side toward the eye
PIN_R = 0.9


def build(flag_up):
    reset()
    wood = material("madeira-escura", (0.5, 0.27, 0.19))
    slate = material("ardosia", (0.34, 0.38, 0.44))
    red = material("fruta", (0.75, 0.28, 0.23))
    door = material("porta", (0.35, 0.3, 0.3))
    shine = material("brilho", (0.68, 0.74, 0.74))

    art_box("post", POST, (0, POST[1] / 2, 0), wood)
    art_box("box", BOX, (0, BOX_Y, 0), slate)
    cylinder("lid", LID_R, BOX[0], (0, 0, LID_Y), slate, rot=(0, 90, 0), segments=16)
    art_box("door", (DOOR_T, BOX[1] + 0.2, BOX[2] - DOOR_RIM * 2), (DOOR_X, BOX_Y + 0.1, 0), door)
    cylinder("door-top", LID_R - DOOR_RIM, DOOR_T, (DOOR_X, 0, LID_Y), door, rot=(0, 90, 0), segments=16)
    # a metal shine along the round top, on the side toward the light
    box("shine", (BOX[0] - 1.5, 0.5, 0.3), (0.5, SHINE_Y, LID_Y + SHINE_Z), shine, rot=(SHINE_TILT, 0, 0))

    px, py = PIN
    if flag_up:
        # the arm stands straight up from the pin, the flag at its top pointing back (+x)
        art_box("flag-arm", (ARM_T, ARM_UP, ARM_T), (px, py + ARM_UP / 2, SIDE_Z), red)
        art_box("flag", (FLAG[0], FLAG[1], ARM_T), (px + FLAG[0] / 2, py + ARM_UP - FLAG[1] / 2, SIDE_Z), red)
    else:
        # turned a quarter down: the arm lies back along the box, the flag hangs from its tip against the side
        art_box("flag-arm", (ARM_LONG, ARM_T, ARM_T), (px + ARM_LONG / 2 - ARM_T / 2, py, SIDE_Z), red)
        art_box("flag", (FLAG[1], FLAG_DOWN_DROP, ARM_T),
                (px + ARM_LONG - FLAG[1] / 2 - ARM_T / 2, py - FLAG_DOWN_DROP / 2, SIDE_Z), red)
    cylinder("flag-pin", PIN_R, ARM_T + 0.4, (px, -(SIDE_Z + 0.2), py), door, rot=(90, 0, 0), segments=8)
