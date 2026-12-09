"""The hoe the farmer holds while tilling: a straw-coloured handle along +y, the iron blade at its top turned forward.

Units: atelier art units ("$art", pieces/enxada.json "unit": 1), the piece's origin kept so its anchors
(grip, grip2, lamina) stay where the character expects them.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, reset  # noqa: E402

reset()
handle = material("cabo", (0.78, 0.6, 0.29))
iron = material("lamina", (0.34, 0.38, 0.44))
art_cylinder("handle", 1.8, 32, (0, 16, 0), handle)
art_box("blade", (7, 1.2, 6), (3.5, 30.5, 0), iron, rot=(0, 0, -70))
art_cylinder("collar", 1.6, 2.5, (0, 31, 0), iron)
export("enxada.glb")
