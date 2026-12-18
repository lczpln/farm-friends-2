"""Repair target (#278, #272): the farm's wood-fired clay oven (forno de barro), broken. A clay dome on a square stone
plinth, an arched mouth toward the eye under a brick lip, a short brick chimney at the back. Broken: a hole caved in
the dome's top with the fallen clay and bricks at its foot, the chimney toppled, weeds round the plinth.

`mlab blender forno.py quebrado --out forno-quebrado.glb` (the repaired look comes with #269). Units: art px at density 1
(pieces/forno.json "unit": 2), atelier axes (y up, z toward the eye); about 1.3x true size beside the house.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import weeds  # noqa: E402
from common import art_box, art_cylinder, export, lathe_at, material, reset  # noqa: E402
from conserto import loose_stones, state_arg  # noqa: E402

STATES = ("quebrado", "consertado")
PLINTH = (34.0, 10.0, 30.0)   # the stone plinth (x, y, z)
DOME_R = 13.0                  # the clay dome's radius at its foot
DOME_H = 15.0                  # its height over the plinth
MOUTH = (9.0, 8.0)             # the arched mouth (width, height)
CHIMNEY = (5.0, 9.0)           # side, height


STATE = state_arg("forno.py", STATES)
BROKEN = STATE == "quebrado"
reset()
stone = material("pedra", (0.55, 0.5, 0.45))
clay = material("barro", (0.7, 0.45, 0.3))
brick = material("tijolo", (0.6, 0.3, 0.22))
rim = material("borda", (0.8, 0.55, 0.4))
scar = material("falha", (0.85, 0.7, 0.55))
soot = material("fuligem", (0.15, 0.12, 0.1))
wood = material("lenha", (0.5, 0.33, 0.2))

# the plinth, with a lighter slab on top
art_box("base", PLINTH, (0, PLINTH[1] / 2, 0), stone)
art_box("laje", (PLINTH[0] + 2, 1.6, PLINTH[2] + 2), (0, PLINTH[1] + 0.8, 0), stone)
top = PLINTH[1] + 1.6

# the dome: a lathe profile, cut open at the crown when broken
steps = 10
profile = [(DOME_R * math.cos(0.5 * math.pi * k / steps), DOME_H * math.sin(0.5 * math.pi * k / steps))
           for k in range(steps + 1)]
if BROKEN:
    # the crown caved in: stop the shell below the top and leave a dark hole in it
    profile = [p for p in profile if p[1] < DOME_H * 0.8]
profile[-1] = (max(profile[-1][0], 0.01), profile[-1][1])
lathe_at("cupula", profile, (0, top, -2), clay, segments=20)
if BROKEN:
    hole_y = top + profile[-1][1]
    # bricks gone from the dome's skin: light clay scars on the side toward the eye and the right
    for k, (x, y, z, a) in enumerate(((7, top + 9, 8, 40), (-8, top + 6, 8, -35), (10, top + 4, 3, 75))):
        art_box(f"falha{k}", (4.5, 2.4, 1.0), (x, y, z), scar, rot=(0, a, 0))
    art_cylinder("buraco", profile[-1][0] - 0.8, 0.6, (0, hole_y + 0.1, -2), soot, segments=16)

# the arched mouth toward the eye: a dark opening framed by a brick lip
mouth_z = DOME_R - 2.6
art_box("boca", (MOUTH[0], MOUTH[1], 4), (0, top + MOUTH[1] / 2, mouth_z), soot)
art_cylinder("boca-arco", MOUTH[0] / 2, 4, (0, top + MOUTH[1], mouth_z), soot, rot=(90, 0, 0), segments=12)
for k, x in enumerate((-MOUTH[0] / 2 - 1.4, MOUTH[0] / 2 + 1.4)):
    art_box(f"umbral{k}", (2.6, MOUTH[1] + 1, 3), (x, top + (MOUTH[1] + 1) / 2, mouth_z + 1), rim)
art_box("verga", (MOUTH[0] + 5.4, 2.4, 3), (0, top + MOUTH[1] + MOUTH[0] / 2 + 0.6, mouth_z + 0.6), rim)
art_box("soleira", (MOUTH[0] + 4, 1.4, 5), (0, top + 0.7, mouth_z + 2.5), brick)

# the chimney at the back: standing, or toppled onto the plinth when broken
chim_y = top + DOME_H - 4
if BROKEN:
    art_box("chamine-toco", (CHIMNEY[0], 4, CHIMNEY[0]), (0, top + DOME_H * 0.55, -DOME_R + 3), brick)
    art_box("chamine-caida", (CHIMNEY[0], CHIMNEY[1], CHIMNEY[0]), (11, top + CHIMNEY[0] / 2, -9), brick, rot=(0, 30, 85))
else:
    art_box("chamine", (CHIMNEY[0], CHIMNEY[1], CHIMNEY[0]), (0, chim_y + CHIMNEY[1] / 2, -DOME_R + 3), brick)

if BROKEN:
    # fallen clay lumps and loose bricks at the foot, weeds round the plinth
    loose_stones("torrao", ((-13, 17, 2.6), (-9, 19, 1.8), (14, 16, 2.2)), clay)
    for k, (x, z, a) in enumerate(((7, 19, 20), (10, 21, -35), (-17, 13, 60))):
        art_box(f"tijolo-solto{k}", (5, 2, 2.6), (x, 1, z), brick, rot=(0, a, 0))
    weeds("mato", ((-PLINTH[0] / 2 - 1, PLINTH[2] / 2, 6), (PLINTH[0] / 2 + 1, PLINTH[2] / 2 - 4, 5),
                   (PLINTH[0] / 2, -PLINTH[2] / 2 + 3, 6), (-PLINTH[0] / 2 + 3, -PLINTH[2] / 2, 5)))
else:
    # a stack of firewood by the plinth
    for k in range(3):
        art_cylinder(f"lenha{k}", 1.6, 12, (PLINTH[0] / 2 + 4, 1.6 + k * 2.8, 4 + (k % 2) * 3), wood, rot=(90, 0, 0),
                     segments=8)

export(f"forno-{STATE}.glb")
