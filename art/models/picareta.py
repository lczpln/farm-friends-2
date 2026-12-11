"""The pickaxe the farmer breaks rocks with: a straw-coloured handle along +y and an iron head across its top, a long
curved bar drooping at both ends: a sharp pick on the striking side (+x, toward the rock at the blow) and a short flat
chisel behind. Its head lies across the handle like the hoe's blade but curves down at both ends and is twice as
long, so it never reads as the hoe or the axe.

Units: atelier art units, the grip at (0, 4, 0) like the hoe's, so personagem.py mounts it the same way.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, prism, reset  # noqa: E402

reset()
handle = material("picareta-cabo", (0.62, 0.42, 0.22))
iron = material("picareta-cabeca", (0.34, 0.38, 0.44))
edge = material("picareta-ponta", (0.78, 0.8, 0.82))
art_cylinder("handle", 1.7, 30, (0, 15, 0), handle)
HEAD_Y = 29.0
# the head as one bent bar (x along it, y up): thick over the eye, arching down and thinning to the pick's point at
# +x and to the chisel's flat edge at -x
HEAD = [(-11.0, -2.6), (-10.6, -0.4), (-7.0, 1.4), (-3.0, 2.4), (0.0, 2.6), (3.0, 2.4), (7.0, 1.2), (10.5, -1.6),
        (12.8, -4.2), (10.0, -2.8), (6.5, -0.6), (3.0, 0.4), (0.0, 0.5), (-3.0, 0.4), (-7.0, -0.6), (-10.4, -2.8),
        (-11.6, -3.2)]
prism("head", HEAD, 2.4, iron, centre=(0, HEAD_Y, 0))
# the eye: a collar round the handle where the head sits
art_box("eye", (3.6, 4.0, 3.2), (0, HEAD_Y + 0.6, 0), iron)
# the worn bright point of the pick and the chisel's edge
POINT = [(10.2, -1.9), (12.8, -4.2), (9.8, -2.9)]
prism("point", POINT, 2.6, edge, centre=(0, HEAD_Y, 0))
CHISEL = [(-11.0, -2.6), (-10.8, -1.2), (-11.6, -3.2)]
prism("chisel", CHISEL, 2.6, edge, centre=(0, HEAD_Y, 0))
export("picareta.glb")
