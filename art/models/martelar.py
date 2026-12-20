"""Rebuild homem.glb with Tio's hammer. Run mlab blender art/models/martelar.py --out art/models/."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import personagem as rig  # noqa: E402


def hammer(arm, bones, art_per_unit):
    original_tools(arm, bones, art_per_unit)
    hand = rig.Vector(bones["forearm.r"][1])
    turn = rig.basis((-0.55, -1.2, 0.1), (0, 0, -1))
    transform = rig.Matrix.Translation(hand) @ turn.to_4x4() @ rig.Matrix.Scale(1 / art_per_unit, 4)
    for slot, size, centre in [
        ("martelo-cabo", (3, 3, 21), (0, 0, 7)),
        ("martelo-cabeca", (13, 6, 6), (0, 0, 16)),
        ("martelo-face", (3, 7, 7), (7, 0, 16)),
    ]:
        piece = rig.box(slot, size, centre, slot)
        piece.data.transform(transform)
        rig.bind(piece, arm, "forearm.r")
    rig.point("martelo.face", transform @ rig.Vector((8.5, 0, 16)), arm, "forearm.r")


original_tools = rig.tools
rig.tools = hammer
rig.build("homem", rig.BUILDS["homem"])
