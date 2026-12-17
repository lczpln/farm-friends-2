"""The mine's stair down (#186): a square shaft cut into the floor, a timber collar round its mouth, and a wooden
ladder leaning on its far wall, going down into the dark with only its top above the collar. `mina-escada-buraco` is
the same shaft without the ladder (the arrival spot on the floor below).

Pick one with an argument after the script: `mlab blender mina-escada.py mina-escada --out mina-escada.glb`
(mina-escada, mina-escada-buraco).

A piece has no floor around it to hide what lies below the ground, so nothing here goes below it: what the eye would
see down the shaft (the far walls, the ladder's lower part) is laid flat inside the mouth, where the iso camera
(pitch 30, turned 45) would show it. A point `d` below the ground shows where a ground point `d * SINK` nearer the
eye along both x and z does. The near walls face away from the camera and are never seen.

Units: art px at density 1 (pieces/mina-escada.json "unit": 2), atelier axes (x across, y up, z toward the eye).
One tile's side on the ground is about 22.6 units; the collar fills the tile.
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
HOLE = 14.0            # the shaft's inner side
COLLAR_W = 4.0         # timber beams round the mouth: hole + collar = one tile
COLLAR_H = 1.6
COLLAR_STEP = 1.2      # the shaded lip the collar steps down to at the mouth
COLLAR_STEP_H = 0.7
EDGE_W = 1.0           # the lit edge along the near beams' outer side
EDGE_H = 0.2
# The far walls, top to bottom: the collar's shadow, the lit rock, the rock going dark, then the black floor.
WALL_BANDS = (("sombra-borda", 0.4), ("parede", 1.4), ("parede-funda", 2.6))
LIGHT_SPOT = 3.0       # the daylight falling on the floor: its side
LIGHT_SPOT_AT = 2.5    # and its middle (x = z) on the mouth's diagonal toward the eye
FLAT = 0.05            # the laid-flat layers sit this little above each other, back to front
LADDER_X = -4.0        # the ladder stands left of the middle, so more of it shows before the near rim hides it
RAIL_W = 1.2
RAIL_GAP = 5.0         # between the two rails
RAIL_TOP = 2.6         # how far the rails stand above the floor (just over the collar)
RAIL_FOOT = 9.0        # how far down the rails reach (their foot is lost in the dark)
LEAN = 2.0             # the rails' feet stand this far out from the far wall
RUNG = 1.0
RUNG_STEP = 2.0
RUNG_FIRST = 0.4      # the top rung, just under the collar's edge
HALF = HOLE / 2
AWAY_FROM_SUN = (0.7, 0.7, -0.14)  # Blender axes: toward atelier +x and away from the eye, a little down
TOWARD_SUN = (0.0, -0.8, 0.6)      # Blender axes: the rungs' lit front, as a box's left face (no white top)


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


def shaft(ladder):
    """The shaft with its collar, and the ladder going down it when `ladder`; the bare one has daylight on its floor.
    The passage rock's broken state (pedra-passagem.py) builds on it."""
    dark = material("fundo", (0.12, 0.08, 0.07))
    spot = material("fundo-luz", (0.2, 0.15, 0.13))
    walls = {band: material(band, (0.36 - 0.06 * i, 0.3 - 0.05 * i, 0.29 - 0.05 * i))
             for i, (band, _) in enumerate(WALL_BANDS)}
    side_walls = {band: material(f"{band}-lado", (0.3 - 0.06 * i, 0.25 - 0.05 * i, 0.24 - 0.05 * i))
                  for i, (band, _) in enumerate(WALL_BANDS)}
    beam = material("madeira", (0.68, 0.39, 0.19))
    rail = material("trilho", (0.5, 0.27, 0.19))
    rung = material("degrau", (0.8, 0.5, 0.25))

    # the dark fills the mouth; the bare hole gets a patch of daylight on the floor far below (it shows behind the near
    # collar's top, so it sits a little back from the front corner); with the ladder it would only clutter the rungs
    flat("fundo", [(-HALF, -HALF), (HALF, -HALF), (HALF, HALF), (-HALF, HALF)], FLAT, dark, shading=AWAY_FROM_SUN)
    if not ladder:
        s0, s1 = LIGHT_SPOT_AT - LIGHT_SPOT / 2, LIGHT_SPOT_AT + LIGHT_SPOT / 2
        flat("fundo-luz", [(s0, s0), (s1, s0), (s1, s1), (s0, s1)], 2 * FLAT, spot)

    # the far walls in bands, each laid from the ground (or the band above) down to its depth, deepest first so the
    # upper bands lie over it; the left wall takes the shaded tones (light from the upper left falls on the far one)
    lift = 3 * FLAT
    for band, depth in reversed(WALL_BANDS):
        flat(f"{band}-fundo", [(-HALF, -HALF), (HALF, -HALF), sunk(HALF, depth, -HALF), sunk(-HALF, depth, -HALF)],
             lift, walls[band])
        flat(f"{band}-esquerda", [(-HALF, -HALF), sunk(-HALF, depth, -HALF), sunk(-HALF, depth, HALF), (-HALF, HALF)],
             lift + FLAT / 2, side_walls[band])
        lift += FLAT

    # the timber collar round the mouth, its long beams front and back over the short ones; each steps down into the
    # mouth (a lower, shaded lip, so the collar has depth) and the near beam's outer edge catches the light (critic, #180)
    outer = HOLE + 2 * COLLAR_W
    top_w = COLLAR_W - COLLAR_STEP
    lip = material("madeira-sombra", (0.4, 0.22, 0.12))
    edge = material("aresta", (0.8, 0.55, 0.3))
    art_box("viga-fundo", (outer, COLLAR_H, top_w), (0, COLLAR_H / 2, -HALF - COLLAR_STEP - top_w / 2), beam)
    art_box("viga-frente", (outer, COLLAR_H, top_w), (0, COLLAR_H / 2, HALF + COLLAR_STEP + top_w / 2), beam)
    art_box("viga-esquerda", (top_w, COLLAR_H, HOLE + 2 * COLLAR_STEP),
            (-HALF - COLLAR_STEP - top_w / 2, COLLAR_H / 2, 0), beam)
    art_box("viga-direita", (top_w, COLLAR_H, HOLE + 2 * COLLAR_STEP),
            (HALF + COLLAR_STEP + top_w / 2, COLLAR_H / 2, 0), beam)
    inner = HOLE + 2 * COLLAR_STEP
    art_box("degrau-fundo", (inner, COLLAR_STEP_H, COLLAR_STEP), (0, COLLAR_STEP_H / 2, -HALF - COLLAR_STEP / 2), lip)
    art_box("degrau-frente", (inner, COLLAR_STEP_H, COLLAR_STEP), (0, COLLAR_STEP_H / 2, HALF + COLLAR_STEP / 2), lip)
    art_box("degrau-esquerda", (COLLAR_STEP, COLLAR_STEP_H, HOLE), (-HALF - COLLAR_STEP / 2, COLLAR_STEP_H / 2, 0), lip)
    art_box("degrau-direita", (COLLAR_STEP, COLLAR_STEP_H, HOLE), (HALF + COLLAR_STEP / 2, COLLAR_STEP_H / 2, 0), lip)
    art_box("aresta-frente", (outer, EDGE_H, EDGE_W), (0, COLLAR_H + EDGE_H / 2, HALF + COLLAR_W - EDGE_W / 2), edge)
    art_box("aresta-direita", (EDGE_W, EDGE_H, outer), (HALF + COLLAR_W - EDGE_W / 2, COLLAR_H + EDGE_H / 2, 0), edge)

    if ladder:
        # Dark rails, light rungs (they read against the black). Above the ground only the rails' tops stand out of the
        # collar; below it everything is laid flat (see sunk), cut where the near rim would hide it.
        wall_z = -HALF + 0.6
        top_lean = LEAN * RAIL_TOP / (RAIL_TOP + RAIL_FOOT)
        tilt = math.degrees(math.atan2(top_lean, RAIL_TOP))
        rails = [LADDER_X - RAIL_GAP / 2, LADDER_X + RAIL_GAP / 2]
        lift += FLAT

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

        foot = min(deepest(x) for x in rails)
        for i, x in enumerate(rails):
            art_box(f"trilho-{i}", (RAIL_W, math.hypot(RAIL_TOP, top_lean), RAIL_W),
                    (x, RAIL_TOP / 2, wall_z + top_lean / 2), rail, (-tilt, 0, 0))
            z0 = wall_z + top_lean
            a = (x, z0)
            b = (x + foot * SINK, wall_z + out_at(foot) + foot * SINK)
            nx = RAIL_W / 2
            flat(f"trilho-baixo-{i}", [(a[0] - nx, a[1]), (a[0] + nx, a[1]), (b[0] + nx, b[1]), (b[0] - nx, b[1])],
                 lift, rail)
        depth = RUNG_FIRST
        while depth + RUNG <= foot:
            z = wall_z + out_at(depth)
            l = (rails[0] + depth * SINK, z + depth * SINK)
            r = (rails[1] + depth * SINK, z + depth * SINK)
            flat(f"degrau-{depth:.1f}", [l, r, (r[0], r[1] + RUNG), (l[0], l[1] + RUNG)], lift + FLAT, rung,
                 shading=TOWARD_SUN)
            depth += RUNG_STEP


if __name__ == "__main__":
    name = chosen()
    reset()
    shaft(name == "mina-escada")
    export(f"{name}.glb")
