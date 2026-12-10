"""The axe the farmer holds while chopping: a straw-coloured handle along +y, a heavy iron head at its top with the
cutting edge running along the handle (+x side) and a blunt poll behind; nothing like the hoe's blade, which lies
across the handle.

Units: atelier art units, the grip at (0, 4, 0) like the hoe's, so personagem.py mounts both the same way.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cylinder, export, material, reset  # noqa: E402

reset()
handle = material("machado-cabo", (0.62, 0.42, 0.22))
iron = material("machado-cabeca", (0.34, 0.38, 0.44))
edge = material("machado-fio", (0.78, 0.8, 0.82))
art_cylinder("handle", 1.7, 30, (0, 15, 0), handle)
# the eye: a block round the handle's top
art_box("eye", (3.6, 4.4, 3.4), (0, 28.5, 0), iron)
# the cheek: a wedge thinning toward the edge (two steps), taller at the edge than at the eye
art_box("cheek", (4.0, 6.4, 2.8), (3.6, 28.5, 0), iron)
art_box("bit", (2.2, 8.4, 2.0), (6.4, 28.5, 0), iron)
# the bright ground edge, the full height of the bit
art_box("edge", (1.0, 9.2, 1.2), (8.0, 28.5, 0), edge)
# the poll: a short blunt block behind the eye
art_box("poll", (2.0, 3.6, 3.0), (-2.6, 28.5, 0), iron)
export("machado.glb")
