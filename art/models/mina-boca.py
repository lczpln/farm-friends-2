"""The mine mouth (#189): a timbered opening in the rocky hillside of the Pátio da Lavra, a lantern on each post.
`mina-boca-fechada` is the same mouth boarded up (the mine is closed before Nível 4).

Pick one with an argument after the script: `mlab blender mina-boca.py mina-boca --out mina-boca.glb`
(mina-boca, mina-boca-fechada).

The mouth is built facing +z and then turned 45 degrees about the vertical so it faces the eye: in the iso camera its
frame reads square on, as the mockup draws it, with the hill's rocks running away on both sides.
The dark of the tunnel is a flat face lit as if it faced away from the sun (a custom shading normal), as the dark
floor of mina-escada.py, so it stays near black.

Units: art px at density 1 (pieces/mina-boca.json "unit": 2), atelier axes (x across, y up, z toward the eye).
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, export, material, mesh_object, reset  # noqa: E402
from rocha import lump  # noqa: E402

MODELS = ("mina-boca", "mina-boca-fechada")
FACE_THE_EYE = 36.0     # degrees about the vertical: nearly facing the eye, the frame's right side still shows
SEED = 22
OPENING_W = 18.0        # the tunnel's width inside the frame
OPENING_H = 30.0        # up to the arch's crown: a head over the farmer (about 25)
ARCH = 5.0              # how far the arch rises above its springing
POST = 4.2              # the frame's square posts
LINTEL_H = 3.2
LINTEL_OVER = 3.5       # how far the lintel runs past each post
HILL_FACE = (OPENING_W + 10, OPENING_H + 6, 12)  # the rock face the mouth is cut in (x, y, depth behind z = 0)
DARK_SHADING = (0.99, 0.0, -0.14)  # Blender object axes before the turn: toward the shaded right side, a little down
# the hill's boulders round the face: (size x, y, z), centre, turn; left and right shoulders, the crown above
HILL = [((17, 26, 14), (-20, 13, -4), 10), ((14, 14, 12), (-31, 7, 1), -20), ((10, 8, 9), (-19, 4, 6), 25),
        ((17, 24, 14), (20, 12, -4), -10), ((14, 13, 12), (31, 6.5, 1), 15), ((9, 7, 8), (19, 3.5, 6), -30),
        ((22, 14, 14), (-7, 40, -9), 5), ((19, 13, 13), (10, 39, -8), -15)]
# the hill the mouth is cut into (Lucas 2026-12-18: "uma entrada em uma pedra com volume lá atrás"): big blocks
# rising behind and above the face, highest at the back, so the frame stands sunk in a rock mass, not before a wall
BACK = [((30, 30, 22), (-24, 15, -18), 8), ((28, 34, 22), (20, 17, -18), -12), ((34, 22, 20), (-2, 46, -18), 4),
        ((30, 40, 24), (-14, 30, -36), -6), ((30, 44, 24), (14, 32, -36), 10), ((28, 18, 18), (0, 52, -34), -3),
        ((22, 20, 18), (-38, 10, -22), 18), ((22, 18, 18), (38, 9, -22), -16)]
LANTERN_ARM = 4.0       # the bracket out of each post's front
LANTERN_GLASS = (4.0, 5.0)
BOARDS = [(6.0, 14.0), (13.0, -16.0), (21.5, 5.0)]  # nailed boards: height of their middle, tilt in degrees
BOARD = (OPENING_W + 6, 3.2, 1.2)
# the far glow of the open tunnel (#184 critic): arches stepping in from the dark, each smaller and warmer, standing on
# the floor deep inside (width and height shares of the opening); slots tunel-luz-1..3, coloured in the piece file
GLOW_STEPS = [(0.74, 0.62), (0.5, 0.4), (0.28, 0.22)]


def chosen():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for a in rest if a in MODELS]
    return names[0] if names else MODELS[0]


def arch_outline(w, h, rise, steps=8):
    """The tunnel's shape on the face (x, y): straight sides, a round arch of `rise` on top."""
    spring = h - rise
    top = [(w / 2 * math.cos(math.pi * i / steps), spring + rise * math.sin(math.pi * i / steps)) for i in range(steps + 1)]
    return [(-w / 2, 0.0), (w / 2, 0.0)] + top


def tunnel_dark(mat):
    """The dark in the mouth, a flat face just in front of the rock face, shaded away from the sun."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, -0.05, y)) for x, y in arch_outline(OPENING_W, OPENING_H, ARCH)]
    face = bm.faces.new(verts)
    face.normal_update()
    if face.normal.y > 0:  # Blender -y is atelier +z, toward the eye before the turn
        face.normal_flip()
    obj = mesh_object("tunel", bm, mat)
    obj.data.use_auto_smooth = True
    obj.data.normals_split_custom_set([DARK_SHADING] * len(obj.data.loops))
    return obj


def tunnel_glow():
    """Lamplight far down the open tunnel: stepped arches over the dark, the smallest and warmest lowest and deepest."""
    for i, (w_share, h_share) in enumerate(GLOW_STEPS, start=1):
        w, h = OPENING_W * w_share, OPENING_H * h_share
        bm = bmesh.new()
        verts = [bm.verts.new((x, -0.05 - 0.05 * i, y)) for x, y in arch_outline(w, h, ARCH * w_share)]
        face = bm.faces.new(verts)
        face.normal_update()
        if face.normal.y > 0:
            face.normal_flip()
        obj = mesh_object(f"tunel-luz-{i}", bm, material(f"tunel-luz-{i}", (0.3 + 0.1 * i, 0.15, 0.08)))
        obj.data.use_auto_smooth = True
        obj.data.normals_split_custom_set([DARK_SHADING] * len(obj.data.loops))


def frame(wood):
    half = OPENING_W / 2 + POST / 2
    for side in (-1, 1):
        art_box(f"esteio-{side}", (POST, OPENING_H + LINTEL_H, POST), (side * half, (OPENING_H + LINTEL_H) / 2, POST / 2), wood)
    span = 2 * half + POST + 2 * LINTEL_OVER
    art_box("verga", (span, LINTEL_H, POST + 0.6), (0, OPENING_H + LINTEL_H * 1.5, POST / 2), wood)


def lanterns(wood, iron, glass):
    """A lantern hanging from a short bracket on each post's front, a little below the lintel."""
    half = OPENING_W / 2 + POST / 2
    w, h = LANTERN_GLASS
    for side in (-1, 1):
        x = side * (half + POST / 2 + 0.6)
        y = OPENING_H - 2
        art_box(f"braco-{side}", (1.4, 1.4, LANTERN_ARM), (x, y, POST + LANTERN_ARM / 2 - 0.4), wood)
        z = POST + LANTERN_ARM - 1.2
        art_box(f"gancho-{side}", (0.8, 2.0, 0.8), (x, y - 1.6, z), iron)
        cap_y = y - 3.0
        art_cone(f"chapeu-{side}", w / 2 + 1.2, 0.5, 2.2, (x, cap_y, z), iron, segments=4)
        mid = cap_y - 1.1 - h / 2
        art_box(f"vidro-{side}", (w, h, w), (x, mid, z), glass)
        art_box(f"base-{side}", (w + 1.2, 1.0, w + 1.2), (x, mid - h / 2 - 0.5, z), iron)


def hill(stone, face):
    rng = random.Random(SEED)
    fw, fh, fd = HILL_FACE
    art_box("encosta", (fw, fh, fd), (0, fh / 2, -fd / 2 - 0.1), face)
    for i, (size, at, turn) in enumerate(HILL):
        lump(f"morro{i}", size, at, turn, rng, [stone], True)
    for i, (size, at, turn) in enumerate(BACK):
        lump(f"fundo{i}", size, at, turn, rng, [stone], True)


def boards(plank):
    for i, (y, tilt) in enumerate(BOARDS):
        art_box(f"tabua-{i}", BOARD, (0, y, 0.9 + 0.05 * i), plank, (0, 0, tilt))


def face_the_eye():
    """Turns everything built facing +z about the vertical through the foot, so it faces the eye."""
    turn = Matrix.Rotation(math.radians(FACE_THE_EYE), 4, "Z")
    bpy.context.view_layer.update()
    for obj in bpy.context.scene.objects:
        obj.matrix_world = turn @ obj.matrix_world


if __name__ == "__main__":
    name = chosen()
    reset()
    stone = material("pedra-bruta", (0.55, 0.5, 0.46))
    wood = material("madeira", (0.5, 0.27, 0.19))
    hill(stone, material("encosta", (0.45, 0.4, 0.37)))
    tunnel_dark(material("tunel", (0.12, 0.08, 0.07)))
    closed = name == "mina-boca-fechada"
    if not closed:
        tunnel_glow()
    frame(wood)
    # a closed mine keeps its lanterns out (their own slot, so the game's lamp list can skip them)
    glass = material("vidro-apagado", (0.3, 0.25, 0.2)) if closed else material("vidro", (0.9, 0.75, 0.4))
    lanterns(wood, material("ferro", (0.35, 0.3, 0.3)), glass)
    if closed:
        boards(material("tabua", (0.68, 0.39, 0.19)))
    face_the_eye()
    export(f"{name}.glb")
