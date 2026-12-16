"""Tio Cedinho's carpentry (Vila do Sino): a dark plank workshop, its gable front open by a wide double door, a loft door
under the ridge, planks and logs stacked under a lean-to on the right, a sawhorse with a plank out front.

Units: art px at density 1 (pieces/carpintaria.json "unit": 2), atelier axes through common (y up, z toward the eye).
"""
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, at, export, gable_roof, material, prism, reset  # noqa: E402
from toras import log  # noqa: E402

W = 66.0        # gable front (along x)
D = 70.0        # depth (along z)
H = 42.0        # wall height
BASE = 6.0
ROOF_RISE = 34.0
FRONT = D / 2
DOOR = (30.0, 30.0)          # the open double door: width, height
LEAF = 2.0                   # door leaf thickness
LEANTO = (24.0, 30.0, 22.0)  # lean-to on the right: depth (x), height at the wall, at the posts
POST = 3.0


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

# The open door: a dark opening, the two leaves swung out against the wall, a lintel over it
dw, dh = DOOR
art_box("doorway", (dw, dh, 1), (0, BASE + dh / 2, FRONT + 0.2), slot("vao"))
leaves = slot("portas")
for side in (-1, 1):
    art_box(f"leaf{side}", (dw / 2, dh, LEAF), (side * (dw / 2 + dw / 4 + 1), BASE + dh / 2, FRONT + LEAF / 2 + 0.3),
            leaves)
art_box("lintel", (dw + 6, 3, 2.5), (0, BASE + dh + 1.5, FRONT + 1.2), corners)
art_box("sill", (dw + 2, 1.5, 4), (0, BASE - 0.75, FRONT + 2), corners)

# Lean-to with stacked planks and a log pile
lx, lh, llow = LEANTO
lz = -FRONT / 2 + 4
ll = D * 0.62
posts = slot("pernas")
for pz in (lz + ll / 2 - 2, lz - ll / 2 + 2):
    art_box(f"lean-post{pz}", (POST, llow, POST), (W / 2 + lx - 2, llow / 2, pz), posts)
prism("lean-roof", [(0, 0), (lx + 4, -(lh - llow) - 2), (lx + 4, -(lh - llow) - 4.5), (0, -2.5)], ll + 4,
      slot("telhado-puxado"), along="z", centre=(W / 2, lh + 2, lz))
planks = slot("tabuas-pilha")
for i in range(5):
    art_box(f"plank{i}", (16, 2, ll - 8), (W / 2 + 9 + (i % 2) * 0.8, 1 + i * 2.1, lz), planks)
rng = random.Random(4)
for i, (ly, lxo) in enumerate(((3.3, 0), (3.3, 7.4), (3.3, 14.8), (9.2, 3.7), (9.2, 11.1))):  # firewood logs
    length = 20 * (1 + 0.13 * (2 * rng.random() - 1))
    log(f"log{i}", 3.3, length, at(W / 2 + 6 + lxo, ly, FRONT + 6 + 1.6 * rng.random()), rng,
        bark_slot=f"toras-{i + 1}", end_slot=f"toras-ponta-{i + 1}", turn=3 * (2 * rng.random() - 1),
        tone=(0.0, 0.12, -0.1, 0.06, -0.05)[i])

# Out front: a sawhorse with a plank on it, sawdust under it
saw = slot("cavalete")
sx, sz = -W / 2 + 12, FRONT + 14
for dx in (-7, 7):
    for dz in (-2.5, 2.5):
        art_box(f"saw-leg{dx}{dz}", (1.6, 12, 1.6), (sx + dx, 6, sz + dz), saw, rot=(dz * 5, 0, 0))
art_box("saw-bar", (18, 2, 2), (sx, 12, sz), saw)
art_box("saw-plank", (30, 1.8, 7), (sx + 3, 13.9, sz), planks, rot=(0, 18, 0))
art_box("sawdust", (14, 0.6, 9), (sx + 1, 0.3, sz), slot("serragem"))

export("carpintaria.glb")
