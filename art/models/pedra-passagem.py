"""The passage rock (#187): a big cracked boulder that stops the way down from a mine floor, cold light shining from
its crack. Everyone breaks it together (#183); `pedra-passagem-quebrada` is what it leaves: the open stair (the shaft
of mina-escada.py with its ladder) with rubble from the rock round the collar.

Pick one with an argument after the script: `mlab blender pedra-passagem.py pedra-passagem --out pedra-passagem.glb`
(pedra-passagem, pedra-passagem-quebrada).

The crack is a thin tube laid on the boulder's faces that look at the eye: each of its points is found by a ray from
the eye onto the rock, so it follows the chiselled facets. Its slot `fenda` glows in the piece (pieces/pedra-passagem.json),
which also keeps it unlit in the game's light (a glowing pixel gets the emissive normal).

Units: art px at density 1 (pieces/pedra-passagem.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import importlib.util
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from common import art_tube, export, material, reset  # noqa: E402
from rocha import lump  # noqa: E402


def load(script):
    """A model script beside this one whose name is not a module name (mina-escada.py)."""
    spec = importlib.util.spec_from_file_location(script.replace("-", "_"), os.path.join(HERE, f"{script}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


MODELS = ("pedra-passagem", "pedra-passagem-quebrada")
SEED = 11
# the boulder: one tile across, taller than the farmer, a big lump and two shoulders (size x, y up, z; centre; turn)
LUMPS = [((21, 24, 18), (-1, 12, -1), 0), ((11, 10, 10), (9, 5, 5), 15), ((10, 8, 9), (-9, 4, 7), -15)]
# the crack on the big lump, as seen: (across the screen to the right, height), top to bottom, with a fork at its foot
CRACK = [(-0.8, 19.0), (1.4, 16.0), (-0.6, 13.0), (1.2, 9.0), (-0.4, 5.0), (0.4, 2.0)]
CRACK_FORK = [(-0.4, 5.0), (-2.6, 2.5)]
CRACK_R = 0.5          # the tube's radius: about 2 art px wide at unit 2
CRACK_OUT = 0.15       # how far the tube stands off the face, so it is never under the stone
PITCH = 30.0
EYE = Vector((math.cos(math.radians(PITCH)) / math.sqrt(2), math.sin(math.radians(PITCH)),
              math.cos(math.radians(PITCH)) / math.sqrt(2)))     # atelier axes, toward the eye
RIGHT = Vector((1, 0, -1)).normalized()                         # atelier axes, the screen's right
# rubble round the open stair: (size, where (x, z) on the ground, turn); blocks of the broken rock, one big as a piece
# of the boulder left on the near left corner, one in the way in, the mouth itself clear
RUBBLE = [((10, 8, 9), (-13, 8), 20), ((6, 4.5, 5), (11, -11), -15), ((4, 3, 4), (-9, -13), 30),
          ((3, 2.2, 3), (13.5, 4), 45), ((2.5, 1.8, 2.5), (6, 14), 10)]


def chosen():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for a in rest if a in MODELS]
    return names[0] if names else MODELS[0]


def to_blender(p):
    return Vector((p.x, -p.z, p.y))


def to_atelier(p):
    return Vector((p.x, p.z, -p.y))


def on_face(obj, centre, across, up):
    """The point of `obj` the eye sees at `across`, `up` from the lump's centre line, a little off the face."""
    bpy.context.view_layer.update()
    start = Vector((centre[0], 0, centre[2])) + RIGHT * across + Vector((0, up, 0)) + EYE * 80
    inv = obj.matrix_world.inverted()
    origin, direction = inv @ to_blender(start), (inv.to_3x3() @ to_blender(-EYE)).normalized()
    hit, where, normal, _ = obj.ray_cast(origin, direction)
    if not hit:
        raise SystemExit(f"the crack's point {across}, {up} misses the rock")
    world_normal = (obj.matrix_world.to_3x3() @ normal).normalized()
    return to_atelier(obj.matrix_world @ where + world_normal * (CRACK_R * 0.5 + CRACK_OUT))


def boulder():
    rng = random.Random(SEED)
    stone = material("pedra-bruta", (0.55, 0.5, 0.46))
    lumps = [lump(f"lump{i}", size, at, turn, rng, [stone], True) for i, (size, at, turn) in enumerate(LUMPS)]
    glow = material("fenda", (0.68, 0.74, 0.74))
    size, centre, _ = LUMPS[0]
    for i, path in enumerate((CRACK, CRACK_FORK)):
        art_tube(f"fenda-{i}", [on_face(lumps[0], centre, a, b) for a, b in path], CRACK_R, glow, segments=6)


def rubble():
    rng = random.Random(SEED + 1)
    stone = material("pedra-bruta", (0.55, 0.5, 0.46))
    for i, (size, (x, z), turn) in enumerate(RUBBLE):
        lump(f"entulho{i}", size, (x, size[1] / 2, z), turn, rng, [stone])


if __name__ == "__main__":
    name = chosen()
    reset()
    if name == "pedra-passagem":
        boulder()
    else:
        load("mina-escada").shaft(True)
        rubble()
    export(f"{name}.glb")
