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
# (critic r1: the 1 px head vanished on the grass) thick over the eye, 3 to 4 units, thinning toward both ends
HEAD = [(-11.6, -3.4), (-11.2, -0.6), (-7.0, 1.8), (-3.0, 3.2), (0.0, 3.5), (3.0, 3.2), (7.0, 1.6), (10.6, -1.6),
        (13.4, -5.0), (10.2, -3.4), (6.6, -1.2), (3.0, -0.4), (0.0, -0.4), (-3.0, -0.4), (-7.0, -1.4), (-10.6, -3.4),
        (-12.2, -4.0)]
prism("head", HEAD, 3.0, iron, centre=(0, HEAD_Y, 0))
# the eye: a collar round the handle where the head sits
art_box("eye", (3.6, 4.0, 3.2), (0, HEAD_Y + 0.6, 0), iron)
# the worn bright point of the pick and the chisel's edge
POINT = [(10.4, -1.8), (13.4, -5.0), (10.0, -3.3)]
prism("point", POINT, 3.2, edge, centre=(0, HEAD_Y, 0))
CHISEL = [(-11.6, -3.4), (-11.2, -0.8), (-12.2, -4.0)]
prism("chisel", CHISEL, 3.2, edge, centre=(0, HEAD_Y, 0))
export("picareta.glb")
