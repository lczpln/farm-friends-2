"""Farm gate: light rails and stiles with a dark diagonal brace, between two posts as tall as the fence's.

Units: art px at density 1 (pieces/porteira.json "unit": 2). Sizes follow the old solid piece, part by part.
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
art_box("postes0", (5.0, 19.0, 5.0), (-13.0, 9.5, 0.0), MATS["madeira-escura"], rot=(0, 0, 0))
art_box("postes1", (5.0, 19.0, 5.0), (13.0, 9.5, 0.0), MATS["madeira-escura"], rot=(0, 0, 0))
art_cone("tampas0", 2.75, 1.5, 2.0, (-13.0, 20.0, 0.0), MATS["madeira-escura"])
art_cone("tampas1", 2.75, 1.5, 2.0, (13.0, 20.0, 0.0), MATS["madeira-escura"])
art_box("porta0", (20.0, 2.5, 1.5), (0.0, 3.5, 0.0), MATS["madeira"], rot=(0, 0, 0))
art_box("porta1", (20.0, 2.5, 1.5), (0.0, 8.0, 0.0), MATS["madeira"], rot=(0, 0, 0))
art_box("porta2", (20.0, 2.5, 1.5), (0.0, 12.5, 0.0), MATS["madeira"], rot=(0, 0, 0))
art_box("porta3", (2.5, 13.0, 1.5), (-8.75, 8.0, 0.0), MATS["madeira"], rot=(0, 0, 0))
art_box("porta4", (2.5, 13.0, 1.5), (8.75, 8.0, 0.0), MATS["madeira"], rot=(0, 0, 0))
art_box("mao-francesa0", (21.0, 3.0, 1.0), (0.0, 8.0, 1.1), MATS["madeira-escura"], rot=(0, 0, -24))

export("porteira.glb")
