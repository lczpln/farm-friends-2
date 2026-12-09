"""Repair target: the farm fence with a leaning post, a hanging rail and a fallen plank.

Units: art px at density 1 (pieces/cerca-quebrada.json "unit": 2). Sizes follow the old solid piece, part by part.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, export, material, reset  # noqa: E402

reset()
MATS = {
    "madeira-escura": material("madeira-escura", (0.5, 0.27, 0.19)),
    "madeira": material("madeira", (0.68, 0.39, 0.19)),
}
art_box("postes0", (5.0, 16.0, 5.0), (-13.0, 8.0, 0.0), MATS["madeira-escura"], rot=(0, 0, 0))
art_box("postes1", (5.0, 16.0, 5.0), (0.0, 8.0, 0.0), MATS["madeira-escura"], rot=(0, 0, 0))
art_box("postes2", (5.0, 14.0, 5.0), (13.5, 6.6, 0.0), MATS["madeira-escura"], rot=(0, 0, -18))
art_cone("tampas0", 2.75, 1.5, 2.0, (-13.0, 17.0, 0.0), MATS["madeira-escura"])
art_cone("tampas1", 2.75, 1.5, 2.0, (0.0, 17.0, 0.0), MATS["madeira-escura"])
art_box("travessas0", (18.0, 3.0, 1.0), (-6.5, 12.6, -1.0), MATS["madeira"], rot=(0, 0, 0))
art_box("travessas1", (18.0, 3.0, 1.0), (-6.5, 4.5, -1.0), MATS["madeira"], rot=(0, 0, 0))
art_box("travessas2", (15.0, 3.0, 1.0), (6.8, 8.0, -1.0), MATS["madeira"], rot=(0, 0, -22))
art_box("tabua-caida0", (14.0, 1.0, 3.0), (4.0, 0.3, 6.0), MATS["madeira"], rot=(0, 25, 0))

export("cerca-quebrada.glb")
