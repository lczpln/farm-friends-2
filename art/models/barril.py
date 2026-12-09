"""Barrel: bulging staves, two thin iron hoops, an open mouth with a dark inside."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, lathe, material, reset  # noqa: E402

HEIGHT = 1.0
RADIUS_END = 0.34
RADIUS_BELLY = 0.40
WALL = 0.05
INSIDE_DROP = 0.5     # dark inside sunk to this part of the height (kit "mouth")
HOOPS = (0.12, 0.88)  # hoop heights, parts of the barrel's height
HOOP_H = 0.06
HOOP_OUT = 0.02


def belly(t):
    return RADIUS_END + (RADIUS_BELLY - RADIUS_END) * (1 - (2 * t - 1) ** 2)


reset()
staves = material("aduelas", (0.68, 0.39, 0.19))
iron = material("ferro", (0.35, 0.3, 0.3))
dark = material("madeira-escura", (0.3, 0.17, 0.12))

steps = [i / 10 for i in range(11)]
outer = [(belly(t), t * HEIGHT) for t in steps]
lathe("staves", outer + [(belly(1) - WALL, HEIGHT)], staves, cap_bottom=True)
inner = [(belly(t) - WALL, t * HEIGHT) for t in reversed(steps) if t >= 1 - INSIDE_DROP]
floor_z = (1 - INSIDE_DROP) * HEIGHT
lathe("inside", inner + [(0.0, floor_z)], dark, facing_in=True)
for k, t in enumerate(HOOPS):
    r = belly(t) + HOOP_OUT
    z = t * HEIGHT
    lathe(f"hoop{k}", [(r, z - HOOP_H / 2), (r, z + HOOP_H / 2)], iron)

export("barril.glb")
