"""The mine's stair down (#186): a square shaft cut into the floor, a timber collar round its mouth, and a wooden
ladder leaning on its far wall, its top poking out above the floor. `mina-escada-buraco` is the same shaft without
the ladder.

Pick one with an argument after the script: `mlab blender mina-escada.py mina-escada --out mina-escada.glb`
(mina-escada, mina-escada-buraco).

A piece has no floor around it to hide what lies below the ground, so nothing here goes below it: what the eye would
see down the shaft (the far walls, the ladder's lower part) is laid flat inside the mouth, where the iso camera
(pitch 30, turned 45) would show it. A point `d` below the ground shows where a ground point `d * SINK` nearer the
eye along both x and z does. The near walls face away from the camera and are never seen.

Units: art px at density 1 (pieces/mina-escada.json "unit": 2), atelier axes (x across, y up, z toward the eye).
One tile's side on the ground is about 22.6 units; the collar keeps inside the tile.
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, mesh_object, reset  # noqa: E402

MODELS = ("mina-escada", "mina-escada-buraco")
PITCH = 30.0
SINK = 1 / (math.tan(math.radians(PITCH)) * math.sqrt(2))
HOLE = 13.0            # the shaft's inner side
WALL_SHOWN = 3.2       # how far down the far walls show before the dark
FLAT = 0.05            # the laid-flat layers sit this little above each other, back to front
COLLAR_W = 2.6         # timber beams round the mouth
COLLAR_H = 1.2
RAIL_W = 1.2
RAIL_GAP = 6.0         # between the two rails
RAIL_TOP = 5.0         # how far the rails stand above the floor
RAIL_FOOT = 9.0        # how far down the rails reach (their foot is lost in the dark)
LEAN = 2.4             # the rails' feet stand this far out from the far wall
RUNG = 0.9
RUNG_STEP = 3.0
HALF = HOLE / 2
LADDER_X = -2.4       # the ladder stands left of the middle
AWAY_FROM_SUN = (0.7, 0.7, -0.14)  # Blender axes: toward atelier +x and away from the eye, a little down


def chosen():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for a in rest if a in MODELS]
    return names[0] if names else MODELS[0]


def flat(name, corners, lift, mat, shading=None):
    """A flat face on the ground (atelier x, z corners), `lift` above it, facing up. `shading` (Blender axes) lights
    it as if it faced that way instead: the shaft's dark floor faces away from the sun, as the house's shaded side."""
    bm = bmesh.new()
    face = bm.faces.new([bm.verts.new((x, -z, lift)) for x, z in corners])
    face.normal_update()
    if face.normal.z < 0:
        face.normal_flip()
    obj = mesh_object(name, bm, mat)
    if shading:
        obj.data.use_auto_smooth = True
        obj.data.normals_split_custom_set([shading] * len(obj.data.loops))
    return obj


def inside(x, z):
    """Clamps a ground point into the shaft's mouth."""
    return max(-HALF, min(HALF, x)), max(-HALF, min(HALF, z))


def sunk(x, depth, z):
    """Where a point `depth` below the ground shows, as a ground point inside the mouth."""
    return inside(x + depth * SINK, z + depth * SINK)


name = chosen()
reset()
dark = material("fundo", (0.12, 0.08, 0.07))
back_wall = material("parede", (0.36, 0.3, 0.29))
side_wall = material("parede-sombra", (0.28, 0.23, 0.22))
beam = material("madeira", (0.68, 0.39, 0.19))
ladder = material("escada", (0.5, 0.27, 0.19))

# the dark fills the mouth; the far walls show down to WALL_SHOWN, the left one in shade (light from the upper left)
flat("fundo", [(-HALF, -HALF), (HALF, -HALF), (HALF, HALF), (-HALF, HALF)], FLAT, dark, shading=AWAY_FROM_SUN)
flat("parede-fundo", [(-HALF, -HALF), (HALF, -HALF), sunk(HALF, WALL_SHOWN, -HALF), sunk(-HALF, WALL_SHOWN, -HALF)],
     2 * FLAT, back_wall)
flat("parede-esquerda", [(-HALF, -HALF), sunk(-HALF, WALL_SHOWN, -HALF), sunk(-HALF, WALL_SHOWN, HALF), (-HALF, HALF)],
     3 * FLAT, side_wall)

# the timber collar round the mouth, its long beams front and back over the short ones
outer = HOLE + 2 * COLLAR_W
art_box("viga-fundo", (outer, COLLAR_H, COLLAR_W), (0, COLLAR_H / 2, -HALF - COLLAR_W / 2), beam)
art_box("viga-frente", (outer, COLLAR_H, COLLAR_W), (0, COLLAR_H / 2, HALF + COLLAR_W / 2), beam)
art_box("viga-esquerda", (COLLAR_W, COLLAR_H, HOLE), (-HALF - COLLAR_W / 2, COLLAR_H / 2, 0), beam)
art_box("viga-direita", (COLLAR_W, COLLAR_H, HOLE), (HALF + COLLAR_W / 2, COLLAR_H / 2, 0), beam)

if name == "mina-escada":
    # The ladder leans on the far wall left of the middle, so more of it shows down the shaft before the near right
    # rim hides it. Above the ground its rails and top rungs are boxes; below it they are laid flat (see sunk), cut
    # where the near rim would hide them.
    wall_z = -HALF + 0.6
    top_lean = LEAN * RAIL_TOP / (RAIL_TOP + RAIL_FOOT)
    tilt = math.degrees(math.atan2(top_lean, RAIL_TOP))
    rails = [LADDER_X - RAIL_GAP / 2, LADDER_X + RAIL_GAP / 2]

    def out_at(depth):
        """How far from the far wall the ladder stands at `depth` (negative = above the ground)."""
        return LEAN * (depth + RAIL_TOP) / (RAIL_TOP + RAIL_FOOT)

    def shown(x, depth):
        """Whether a point of the ladder at `depth` still shows past the near rims."""
        z = wall_z + out_at(depth)
        return x + RAIL_W / 2 + depth * SINK <= HALF and z + depth * SINK <= HALF

    def deepest(x):
        depth = 0.0
        while depth < RAIL_FOOT and shown(x, depth + 0.1):
            depth += 0.1
        return depth

    for i, x in enumerate(rails):
        art_box(f"trilho-{i}", (RAIL_W, math.hypot(RAIL_TOP, top_lean), RAIL_W),
                (x, RAIL_TOP / 2, wall_z + top_lean / 2), ladder, (-tilt, 0, 0))
        foot = deepest(x)
        z0 = wall_z + top_lean
        a = (x, z0)
        b = (x + foot * SINK, wall_z + out_at(foot) + foot * SINK)
        nx = RAIL_W / 2
        flat(f"trilho-baixo-{i}", [(a[0] - nx, a[1]), (a[0] + nx, a[1]), (b[0] + nx, b[1]), (b[0] - nx, b[1])],
             4 * FLAT, ladder)
    depth = -RAIL_TOP + RUNG_STEP / 2
    while depth < RAIL_FOOT:
        z = wall_z + out_at(depth)
        if depth < 0:
            art_box(f"degrau-{depth:.1f}", (RAIL_GAP, RUNG, RUNG), (LADDER_X, -depth, z), ladder)
        elif shown(rails[1], depth + RUNG):
            l = (rails[0] + depth * SINK, z + depth * SINK)
            r = (rails[1] + depth * SINK, z + depth * SINK)
            flat(f"degrau-{depth:.1f}", [l, r, (r[0], r[1] + RUNG), (l[0], l[1] + RUNG)], 5 * FLAT, ladder)
        depth += RUNG_STEP

export(f"{name}.glb")
