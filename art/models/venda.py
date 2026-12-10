"""Tia Lurdinha's venda (Vila do Sino): a tall whitewashed plank shop on a stone base, its gable front the shop face
(double door, two windows under an awning, the sign above), a storeroom lean-to on the side and goods out front.

Units: art px at density 1 (pieces/venda.json "unit": 2), atelier axes through common (y up, z toward the eye).
Drawn details (doors, windows, sign letters) are drawn parts in the piece file, placed with the numbers below.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, gable_roof, lathe_at, material, prism, reset  # noqa: E402

W = 92.0        # gable front, the shop's face (along x)
D = 84.0        # depth (along z)
H = 56.0        # wall height (a tall shop: storeroom under the roof)
BASE = 14.0     # stone base
ROOF_RISE = 34.0
DECK = 8.0      # front step platform height
DECK_D = 14.0   # platform depth in front of the facade
AWNING_Y = 40.0 # the awning's edge over the door and windows
AWNING_D = 12.0
SIGN_BOTTOM = AWNING_Y + 16.0  # the VENDA board sits clear above the awning, which hides its bottom from the iso eye
FRONT = D / 2
ANNEX = (26.0, 34.0, 40.0)   # storeroom lean-to on the right side: depth (x), height at the wall, length (z)


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


reset()
walls = slot("paredes")
art_box("base", (W, BASE, D), (0, BASE / 2, 0), slot("base"))
art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
corners = slot("cantos")
for cx, cz in ((W / 2 - 1, FRONT - 1), (1 - W / 2, FRONT - 1), (W / 2 - 1, 1 - FRONT)):
    art_box(f"corner{cx}{cz}", (3, H - BASE, 3), (cx, (H + BASE) / 2, cz), corners)
gable_roof("", W, D, H, ROOF_RISE, {"walls": walls, "roof": slot("telhado"), "fascia": slot("beiral")}, ridge="z")

# Storeroom lean-to on the right side, its roof sloping away from the wall
ax, ah, al = ANNEX
annex_z = -FRONT + al / 2 + 6
art_box("annex-base", (ax, BASE, al), (W / 2 + ax / 2, BASE / 2, annex_z), slot("base"))
art_box("annex", (ax, ah - BASE - 8, al), (W / 2 + ax / 2, (ah - 8 + BASE) / 2, annex_z), walls)
prism("annex-roof", [(0, 0), (ax + 4, -10), (ax + 4, -13), (0, -3)], al + 6, slot("telhado-anexo"), along="z",
      centre=(W / 2, ah + 1, annex_z))

# Front platform and steps
art_box("deck", (W - 8, 3, DECK_D), (0, DECK - 1.5, FRONT + DECK_D / 2), slot("deque"))
art_box("deck-skirt", (W - 8, DECK - 3, 2), (0, (DECK - 3) / 2, FRONT + DECK_D - 1), slot("pernas"))
art_box("step", (24, DECK / 2, 6), (0, DECK / 4, FRONT + DECK_D + 3), slot("degraus"))

# Awning over the shop front, on two iron brackets (the door and windows stay in view under it)
prism("awning", [(0, 0), (AWNING_D, -6), (AWNING_D, -8), (0, -2)], W - 14, slot("toldo"), along="x",
      centre=(0, AWNING_Y + 8, FRONT))
brackets = slot("ferragens")
for bx in (-(W - 18) / 2, (W - 18) / 2):
    art_box(f"bracket{bx}", (1.5, 1.5, AWNING_D - 2), (bx, AWNING_Y + 1, FRONT + (AWNING_D - 2) / 2), brackets,
            rot=(-25, 0, 0))

# Sign board on the gable, above the awning (its letters are a drawn part)
art_box("sign", (46, 12, 2), (0, SIGN_BOTTOM + 6, FRONT + 1.5), slot("placa"))

# Goods out front: grain sacks, crates and a barrel on the platform and the ground
sacks = slot("sacos")
for i, (sx, sy, sz) in enumerate(((-36, DECK, FRONT + 6), (-28, DECK, FRONT + 5), (-32, DECK, FRONT + 11))):
    lathe_at(f"sack{i}", [(0, 0), (4.6, 0), (5.4, 3), (5.0, 7.5), (2.6, 10), (1.3, 10.6), (1.8, 12.2), (0, 12.6)],
             (sx, sy, sz), sacks, segments=10)
    lathe_at(f"sack-tie{i}", [(0, 0), (1.6, 0), (1.6, 0.8), (0, 0.8)], (sx, sy + 10.2, sz), slot("corda"), segments=8)
crates = slot("caixotes")
art_box("crate-a", (12, 10, 11), (36, DECK + 5, FRONT + 8), crates)
art_box("crate-b", (10, 8, 9), (36, DECK + 14, FRONT + 8), crates)
art_box("crate-c", (12, 10, 11), (W / 2 + 4, 5, FRONT + 12), crates)
lathe_at("barrel", [(0, 0), (5.6, 0), (6.6, 6.5), (5.6, 13), (0, 13)], (-W / 2 + 2, 0, FRONT + 18), slot("barril"),
         segments=16)

export("venda.glb")
