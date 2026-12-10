"""The axe the farmer holds while chopping: a straw-coloured handle along +y, a heavy iron head at its top with the
cutting edge running along the handle (+x side) and a blunt poll behind; nothing like the hoe's blade, which lies
across the handle.

Units: atelier art units, the grip at (0, 4, 0) like the hoe's, so personagem.py mounts both the same way.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_cylinder, export, material, prism, reset  # noqa: E402

reset()
handle = material("machado-cabo", (0.62, 0.42, 0.22))
iron = material("machado-cabeca", (0.34, 0.38, 0.44))
edge = material("machado-fio", (0.78, 0.8, 0.82))
art_cylinder("handle", 1.7, 30, (0, 15, 0), handle)
# the head (Lucas's reference, 2026-12-10): a short poll behind the eye, a narrow neck and a bit that flares wide
# toward a curved edge, so it reads as an axe and never as a hammer or the hoe; its bright edge follows the curve
HEAD_Y = 28.5
HEAD = [(-3.0, 1.8), (1.8, 2.5), (4.0, 2.0), (6.2, 3.6), (8.2, 6.2), (9.3, 3.2), (9.7, 0.0), (9.3, -3.2),
        (8.2, -6.2), (6.2, -3.6), (4.0, -2.0), (1.8, -2.5), (-3.0, -1.8)]
prism("head", HEAD, 2.6, iron, centre=(0, HEAD_Y, 0))
EDGE = [(7.5, 5.4), (8.4, 6.3), (9.5, 3.2), (9.9, 0.0), (9.5, -3.2), (8.4, -6.3), (7.5, -5.4), (8.5, -2.8),
        (8.8, 0.0), (8.5, 2.8)]
prism("edge", EDGE, 2.8, edge, centre=(0, HEAD_Y, 0))
export("machado.glb")
