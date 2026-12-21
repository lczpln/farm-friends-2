"""Cutaway greenhouse. mlab blender estufa-sala.py 3|4|5 --out estufa-sala-<n>.glb.

Same axis, scale, glass and wooden frame as estufa.py. The eye-side walls and most
of the roof are omitted to keep crops and the whole walkway visible from above.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, export, material, reset  # noqa: E402
from conserto import state_arg  # noqa: E402

n = int(state_arg("estufa-sala.py", ("3", "4", "5")))
tile = 32 / math.sqrt(2)
side = (n + 2) * tile
half = side / 2
bed = tile * n
reset()
wood, plank, stone, glass, sky, shine, sun = (
    material(name) for name in ("madeira", "tabua", "pedra", "vidro", "ceu", "brilho", "sol")
)

# The greenhouse contains no soil mesh. The garden's own GroundLayer shows through.
for sign in (-1, 1):
    t = sign * (bed+tile)/2
    art_box("base", (side, 3, tile), (0, -2, t), wood)
    art_box("base", (tile, 3, bed), (t, -2, 0), wood)
# Slender sleepers edge the bed. The entrance lines up with the left middle tile.
for sign in (-1, 1):
    art_box("borda", (bed + 2, 2, 1), (0, 0, sign * (bed + 1)/2), wood)
    art_box("borda", (1, 2, bed), (sign * (bed + 1)/2, 0, 0), wood)
    for j in range(3):
        t = sign * (bed/2 + (j + 0.5)*tile/3)
        art_box("tabua", (side, 1, tile/3 - 0.18), (0, -0.5, t), plank)
        art_box("tabua", (tile/3 - 0.18, 1, bed), (t, -0.5, 0), plank)
        if sign > 0:
            art_box("soleira", (tile, 2, tile/3 - 0.15),
                    (-(1-n%2)*tile/2, -1, t + tile), plank)
# Two clipped roof slopes over the back path. Double glazing catches the sky.
for flip in (False, True):
    def wall(name, size, at, mat, angle=0, glint=0):
        rot = (angle, 0, glint)
        if flip:
            size, at = size[::-1], at[::-1]
            rot = (-glint, 0, -angle)
        art_box(name, size, at, mat, rot)

    wall("mureta", (side+3, 6, 3), (0, 2, -half), stone)
    for y, h, d in ((5, 2, 3), (20, 1.1, 1.5), (33, 2, 3)):
        wall("travessa", (side + 2, h, d), (0, y, -half), wood)
    for j in range(n + 3):
        t = -half + tile*j
        wall("esteio", (2, 34, 2.5), (t, 16, -half), wood)
        if j:
            wall("caibro", (1.8, 1.6, 15), (t, 35.3, -half + 6), wood, -20)
        if j == n + 2:
            break
        t += tile/2
        wall("vidro", (tile-1.8, 15, 0.6), (t, 12.5, -half), glass)
        wall("janela", (tile-1.8, 13, 0.6), (t, 26.5, -half), sky)
        wall("reflexo", (1.4, 10, 0.24), (t - 3, 13, -half + 0.5), shine, glint=-34)
        wall("risco", (0.7, 6, 0.24), (t, 14, -half + 0.5), shine, glint=-34)
        inset = 10 if j == 0 else 0
        wall("teto", (tile-1.6-inset, 0.55, 14), (t+inset/2, 35.3, -half+6), sky, -20)
        if j:
            wall("luz", (1.1, 0.25, 10), (t + 3, 35.8, -half+6.2), shine, -20)
    wall("viga", (side-10, 2, 2), (6, 37.7, -half+12), wood)
# A diagonal timber joins the two glass slopes.
art_box("espigao", (2.2, 1.6, 18), (-half+6, 35.9, -half+6), wood, rot=(-15, 45, 0))
# An herb shelf at the back, raised clear of the path.
pot, herb, tip = material("vaso"), material("erva"), material("folha")
art_box("prateleira", (tile * 1.6, 1.4, 5.5), (half - tile, 10, -half + 3), plank)
for k, x in enumerate((half-1.5*tile, half-1.02*tile, half-0.61*tile)):
    z = -half+3
    art_cone("vaso", 1.6, 2.6, 4, (x, 12.6, z), pot, segments=8)
    art_cone("boca", 2.9, 2.9, 1, (x, 14.4, z), pot, segments=8)
    for j in range(-1, 2):
        art_box("folha", (1.8, 4 + (k+j)%3, 1.8), (x + j*1.7, 16.5, z),
                herb if j else tip, rot=(j*15, 0, -j*42))
for j in (0, 1, 2):
    for i in (0, 1):
        art_box("raio", (8.8, 0.22, 5.6), (-half+tile*(j+1.4), 0.18, -half+6+i*tile/3), sun)
export(f"estufa-sala-{n}.glb")
