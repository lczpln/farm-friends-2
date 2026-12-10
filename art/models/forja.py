"""Dona Cida's forge (Vila do Sino): a stone smithy, its long side and slate roof toward the street, and an open
yard on the right: the hearth glows in the open under its tall brick chimney, the anvil stands on its stump by the\nstreet, iron and coal stay dry under a lean-to at the back. The order rack
(tools waiting for their owners) hangs on the front wall beside the door.

Units: art px at density 1 (pieces/forja.json "unit": 2), atelier axes through common (y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, export, gable_roof, lathe_at, material, prism, reset  # noqa: E402

W = 70.0        # front wall (along x), the eave side
D = 56.0        # depth (along z)
H = 44.0        # wall height
BASE = 8.0
ROOF_RISE = 24.0
FRONT = D / 2
SHED_W = 34.0   # open shed on the right (along x)
SHED_H = 38.0   # shed roof height at the wall
SHED_LOW = 30.0 # at its outer posts
POST = 3.5
HEARTH = (18.0, 14.0, 18.0)   # brick hearth: w, h, d
CHIMNEY = (12.0, 92.0, 12.0)  # its chimney: w, top height, d
HOOD_DEPTH = 12.0             # the closed hood over the hearth, from its back


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


reset()
walls = slot("paredes")
art_box("base", (W, BASE, D), (0, BASE / 2, 0), slot("base"))
art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
corners = slot("cantos")
for cx, cz in ((W / 2 - 1.5, FRONT - 1.5), (1.5 - W / 2, FRONT - 1.5), (W / 2 - 1.5, 1.5 - FRONT)):
    art_box(f"corner{cx}{cz}", (4, H - BASE, 4), (cx, (H + BASE) / 2, cz), corners)
gable_roof("", W, D, H, ROOF_RISE, {"walls": walls, "roof": slot("telhado"), "fascia": slot("beiral")}, ridge="x",
           gable_over=0.5)

# The yard on the right: packed earth; the back half under a lean-to (iron and coal kept dry), the front half open
sx0 = W / 2
art_box("yard", (SHED_W, 1.5, D), (sx0 + SHED_W / 2, 0.75, 0), slot("chao-forja"))
posts = slot("pernas")
shed_d = D / 2
shed_z = -FRONT + shed_d / 2
for pz in (-1.5, -FRONT + 3):
    art_box(f"post{pz}", (POST, SHED_LOW, POST), (sx0 + SHED_W - 3, SHED_LOW / 2, pz), posts)
art_box("shed-beam", (3, 3, shed_d + 2), (sx0 + SHED_W - 3, SHED_LOW - 1.5, shed_z), posts)
prism("shed-roof", [(0, 0), (SHED_W + 5, -(SHED_H - SHED_LOW) - 3), (SHED_W + 5, -(SHED_H - SHED_LOW) - 5.5),
                    (0, -2.5)], shed_d + 4, slot("telhado-galpao"), along="z", centre=(sx0, SHED_H + 2, shed_z))
iron = slot("ferro")
for i in range(4):
    art_box(f"bar{i}", (14, 1.8, 1.8), (sx0 + 12, 2 + i * 1.9, -FRONT + 6 + (i % 2) * 2), iron)
lathe_at("coal-heap", [(0, 0), (8, 0), (6, 3.5), (2.5, 6), (0, 6.5)], (sx0 + 24, 0, -FRONT + 10), slot("carvao"),
         segments=12)

# The hearth in the open front half, coals glowing, its tall brick chimney the forge's landmark
hx, hz = sx0 + 10, 4.0
bricks = slot("tijolos")
art_box("hearth", HEARTH, (hx, HEARTH[1] / 2, hz), bricks)
# Coals: a red bed, an orange heap on it, a yellow core, embers rising (a light source at night too)
art_box("coals", (HEARTH[0] - 6, 2.5, HEARTH[2] - 7), (hx, HEARTH[1] + 0.5, hz + 1.5), slot("brasas"))
art_box("coals-mid", (HEARTH[0] - 10, 2.0, HEARTH[2] - 10), (hx, HEARTH[1] + 2.4, hz + 1.5), slot("brasas-quentes"))
art_box("coals-core", (4.5, 1.2, 4.5), (hx, HEARTH[1] + 3.6, hz + 1.5), slot("brasas-nucleo"))
for i, (ex, ey, ez) in enumerate(((-2.5, 7.5, 1), (2, 10, 2.5), (0.5, 13, 0))):
    art_box(f"ember{i}", (0.6, 0.6, 0.6), (hx + ex, HEARTH[1] + ey, hz + 1.5 + ez), slot("fagulhas"))
# Warm light spilling on the ground in front of the hearth
art_box("glow-spill", (HEARTH[0] + 6, 0.2, 10), (hx, 1.6, hz + HEARTH[2] / 2 + 5), slot("luz-chao"))
art_box("hearth-rim", (HEARTH[0] + 1, 2, HEARTH[2] + 1), (hx, HEARTH[1] - 1, hz), slot("tijolos-topo"))
cw, ctop, cd = CHIMNEY
# The hood closes the hearth's back and both sides up to the chimney (Lucas, 2026-12-10: open sides read as unfinished);
# only the front stays open, a mouth onto the coals.
hood_d = HOOD_DEPTH
hood_z = hz - HEARTH[2] / 2 + hood_d / 2
art_box("hood", (HEARTH[0], 8, hood_d), (hx, HEARTH[1] + 12, hood_z), bricks)
for side, sx in (("l", -1), ("r", 1)):
    art_box(f"hood-cheek-{side}", (2.5, 8, hood_d), (hx + sx * (HEARTH[0] / 2 - 1.25), HEARTH[1] + 4, hood_z), bricks)
art_box("hood-lintel", (HEARTH[0] + 1, 1.5, 1.5), (hx, HEARTH[1] + 8.25, hz - HEARTH[2] / 2 + hood_d + 0.25),
        slot("tijolos-topo"))
art_box("chimney", (cw, ctop - HEARTH[1] - 16, cd), (hx, (ctop + HEARTH[1] + 16) / 2, hz - HEARTH[2] / 2 + cd / 2),
        bricks)
art_box("chimney-cap", (cw + 2, 2, cd + 2), (hx, ctop + 1, hz - HEARTH[2] / 2 + cd / 2), slot("tijolos-topo"))
art_box("chimney-mouth", (cw - 5, 0.5, cd - 5), (hx, ctop + 2.1, hz - HEARTH[2] / 2 + cd / 2), slot("boca"))
# Bellows on the hearth's left side
art_box("bellows", (6, 4, 11), (hx - HEARTH[0] / 2 - 3, 10, hz + 2), slot("couro"), rot=(0, 0, 12))

# Anvil on its stump toward the street, and the quench barrel
ax, az = sx0 + 14, FRONT + 4
lathe_at("stump", [(0, 0), (6.5, 0), (6.0, 2), (5.6, 11), (0, 11)], (ax, 0, az), slot("toco"), segments=14)
art_box("anvil-foot", (7, 3, 6), (ax, 12.5, az), iron)
art_box("anvil-waist", (4, 4, 4), (ax, 16, az), iron)
art_box("anvil-face", (14, 3.5, 6), (ax + 1, 19.5, az), iron)
art_cone("anvil-horn", 2.6, 0.4, 7, (ax - 9.5, 19.5, az), iron, segments=8).rotation_euler = (0, 1.5708, 0)
lathe_at("quench", [(0, 0), (5.6, 0), (6.4, 5), (5.8, 11), (0, 11)], (sx0 + SHED_W - 4, 0, FRONT - 2),
         slot("barril"), segments=16)
art_box("water", (8.6, 0.5, 8.6), (sx0 + SHED_W - 4, 10.6, FRONT - 2), slot("agua"))

# Order rack on the front wall: a board with pegs (the tools hanging are a drawn part)
art_box("rack", (17, 3, 2), (25.5, 30, FRONT + 1), slot("prateleira"))
for px in (19.5, 25.5, 31.5):
    art_box(f"peg{px}", (1.2, 1.2, 3), (px, 28, FRONT + 2.5), iron)

export("forja.glb")
