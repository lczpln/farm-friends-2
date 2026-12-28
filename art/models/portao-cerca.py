"""The decoration fence's gate: one run of the garden fence with a leaf between its end posts, closed, half open and open.

Same side, posts and rails as cerca-horta, so the gate joins any run. The leaf hangs on the left post and swings
towards the viewer.
"""
import math
import os
import sys

import bpy
import mathutils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import FENCE_CAP, FENCE_POST, art_box, art_cone, export, material, out_path, reset  # noqa: E402

TILE_SIDE = 16 * math.sqrt(2)
HINGE_X = -TILE_SIDE / 2
LEAF_FROM = 2.6
LEAF_TO = TILE_SIDE - 2.6
LEAF_Y = (4.5, 12.0)
STILE_Y = 8.2
THICK = 1.5
SWINGS = {"portao-cerca": 0, "portao-cerca-meio": 40, "portao-cerca-aberto": 80}


def build(name, swing):
    reset()
    posts = material("madeira-escura", (0.5, 0.27, 0.19))
    rails = material("madeira", (0.68, 0.39, 0.19))
    for i, x in enumerate((-TILE_SIDE / 2, TILE_SIDE / 2)):
        art_box(f"post{i}", FENCE_POST, (x, FENCE_POST[1] / 2, 0), posts)
        art_cone(f"cap{i}", *FENCE_CAP, (x, FENCE_POST[1] + FENCE_CAP[2] / 2, 0), posts)
    width = LEAF_TO - LEAF_FROM
    middle = HINGE_X + (LEAF_FROM + LEAF_TO) / 2
    leaf = [art_box(f"rail{k}", (width, 2.2, THICK), (middle, y, 0), rails) for k, y in enumerate(LEAF_Y)]
    for k, x in enumerate((LEAF_FROM + 1, LEAF_TO - 1)):
        leaf.append(art_box(f"stile{k}", (2.2, 9.8, THICK), (HINGE_X + x, STILE_Y, 0), rails))
    rise = math.degrees(math.atan2(LEAF_Y[1] - LEAF_Y[0], width))
    leaf.append(art_box("brace", (width - 1, 2.0, 1.0), (middle, STILE_Y, 0.9), posts, rot=(0, 0, rise)))
    hinge = mathutils.Matrix.Translation((HINGE_X, 0, 0))
    turn = hinge @ mathutils.Matrix.Rotation(math.radians(-swing), 4, "Z") @ hinge.inverted()
    bpy.context.view_layer.update()
    for part in leaf:
        part.matrix_world = turn @ part.matrix_world
    export(name + ".glb")


# One script, three models: the name of the file asked for says which.
model = os.path.splitext(os.path.basename(out_path("portao-cerca.glb")))[0]
build(model, SWINGS[model])
