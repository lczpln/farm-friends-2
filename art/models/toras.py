"""Cut logs lying down (the firewood stack, the carpentry's log pile): bark with long grain, ringed cut ends.

Each log carries two small packed pictures the piece draws with textureMode "albedo" (palette only, lit by the
engine): its bark ("casca-N") runs its grain along the log, its cut ends ("ponta-N") hold the rings; a slot of each per
log, so the line runs between neighbouring logs. A log is modelled
along Blender -y (atelier z, toward the eye), so its front end faces the camera.
"""
import math
import random

import bmesh
import bpy

from common import material, mesh_object

SEGMENTS = 24          # around a log: enough that a cut end reads round, not as a polygon
BARK_SIZE = (48, 96)   # bark picture: around, along
END_SIZE = 24          # cut end picture (square)
BUMP = 0.05            # how far a log strays from round, part of the radius
END_RIM = 0.8          # the cut wood inside the bark rim, part of the radius
RIM_UV = (0.5, 0.01)   # where the rim reads the bark picture: its bottom row, kept plain

# Bark (roles madeira-escura, its furrows terra-molhada, ridges and knot rims madeira): a mid brown with broken dark
# furrows along the grain, a light ridge on the lit side of each, a knot or two.
BARK_MID = (0.50, 0.27, 0.19)
BARK_DARK = (0.06, 0.03, 0.02)
BARK_RIDGE = (0.68, 0.39, 0.19)
# Cut end, edge to pith (role palha; the bark rim around it is geometry): pale sapwood, a ring line, the warmer
# heart, the pith; the ring and pith are stamped again crisp by the piece.
END_SAP = (0.98, 0.84, 0.56)
END_RING = (0.40, 0.28, 0.13)
END_HEART = (0.80, 0.62, 0.34)
END_PITH = (0.30, 0.20, 0.09)


def picture(name, width, height, colour_at):
    """A small packed colour picture, colour_at(x, y) -> rgb, y from the bottom."""
    img = bpy.data.images.new(name, width, height)
    px = []
    for y in range(height):
        for x in range(width):
            px.extend((*colour_at(x, y), 1.0))
    img.pixels = px
    img.pack()
    return img


def textured(name, img):
    """A slot named after its piece material, carrying a picture read nearest-pixel."""
    mat = material(name, (0.6, 0.6, 0.6))
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Closest"
    mat.node_tree.links.new(tex.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    return mat


def bark_picture(name, seed, tone=0.0, knots=True):
    """Broken furrows of uneven length along the log (y), each with a light ridge on its lit side, and a knot or two
    (a dark eye in a light rim). tone lifts or lowers the whole bark a little, so neighbouring logs differ."""
    w, h = BARK_SIZE
    rng = random.Random(seed)
    mid = tuple(min(1.0, max(0.0, c * (1 + tone))) for c in BARK_MID)
    grid = [[mid] * w for _ in range(h)]
    furrows = 5
    for k in range(furrows):
        x = int((k + 0.3 * rng.random()) * w / furrows)
        y = rng.randint(0, h - 1)
        for _ in range(rng.randint(2, 3)):  # two or three runs, each its own length, with gaps between
            run = rng.randint(h // 5, h // 2)
            for yy in range(y, y + run):
                grid[yy % h][x] = grid[yy % h][(x + 1) % w] = BARK_DARK
                grid[yy % h][(x - 1) % w] = BARK_RIDGE
            y += run + rng.randint(4, 10)
            x = (x + rng.choice((-1, 1))) % w  # the next run steps aside, as bark splits do
    for _ in range(rng.randint(1, 2) if knots else 0):
        kx, ky = rng.randrange(w), rng.randrange(h)
        for dy in range(-2, 4):
            for dx in range(-2, 4):
                ring = dx in (-2, 3) or dy in (-2, 3)
                grid[(ky + dy) % h][(kx + dx) % w] = BARK_RIDGE if ring else BARK_DARK
    grid[0] = [mid] * w  # the rim of the cut ends reads this row
    return picture(name, w, h, lambda x, y: grid[y][x])


def end_picture():
    """Rings of a cut end on a disc (centre at the middle), with one radial check toward the lower right."""
    n = END_SIZE
    c = (n - 1) / 2

    def colour_at(x, y):
        dx, dy = x - c, y - c
        r = math.hypot(dx, dy) / c
        if 0.35 < r < 0.8 and abs(math.atan2(dy, dx) + 0.7) < 0.1:  # the check, a thin crack out from the heart
            return END_PITH
        if r > 0.68:
            return END_SAP
        if r > 0.46:
            return END_RING
        if r > 0.2:
            return END_HEART
        return END_PITH
    return picture("ponta", n, n, colour_at)


def log_slots(bark_slot, end_slot, seed, tone, knots):
    """A log's bark and cut end slots: one of each per log, so the line runs between neighbouring logs, and each
    log's bark its own picture (furrows and knots elsewhere, a tone apart)."""
    end_img = bpy.data.images.get("ponta") or end_picture()
    bark = bpy.data.materials.get(bark_slot) or textured(bark_slot, bark_picture(bark_slot, seed, tone, knots))
    end = bpy.data.materials.get(end_slot) or textured(end_slot, end_img)
    return bark, end


def log(name, radius, length, at, rng, bark_slot="casca", end_slot="ponta", turn=0.0, tone=0.0, rim=END_RIM,
        knots=True):
    """A bark log of `length` along the eye's axis centred at `at` (Blender axes), both ends cut and ringed.

    turn swings it about the vertical (degrees), so a stack is not ruled straight; tone shades its bark (about
    -0.15 to 0.15); rim is the cut wood's share of the end's radius inside the bark; knots off keeps a small icon clean.
    """
    bark, end = log_slots(bark_slot, end_slot, rng.randrange(1 << 16), tone, knots)
    bm = bmesh.new()
    uv = bm.loops.layers.uv.verify()
    bumps = [1 + BUMP * (2 * rng.random() - 1) for _ in range(SEGMENTS)]
    rings = []
    for t in (-length / 2, length / 2):
        rings.append([bm.verts.new((radius * bumps[i] * math.cos(2 * math.pi * i / SEGMENTS), t,
                                    radius * bumps[i] * math.sin(2 * math.pi * i / SEGMENTS)))
                      for i in range(SEGMENTS)])
    v0 = rng.random()  # where on the bark picture this log starts, so neighbours differ
    along = length / (2 * math.pi * radius)  # keep the grain's pitch: the picture is twice as long as it is round
    for i in range(SEGMENTS):
        j = i + 1
        a, b = rings[0], rings[1]
        f = bm.faces.new((a[i], a[j % SEGMENTS], b[j % SEGMENTS], b[i]))
        for loop, (u, v) in zip(f.loops, ((i, 0), (j, 0), (j, 1), (i, 1))):
            loop[uv].uv = (u / SEGMENTS, v0 + v * along / 2)
        f.smooth = True
    for ring, sign in ((rings[0], -1), (rings[1], 1)):
        # the cut face: a thin rim of bark (the bark slot, a plain mid texel of its picture) around the cut wood
        y = sign * length / 2
        inner = [bm.verts.new((v.co.x * rim, y, v.co.z * rim)) for v in ring]
        for i in range(SEGMENTS):
            j = (i + 1) % SEGMENTS
            f = bm.faces.new((ring[i], ring[j], inner[j], inner[i]))
            for loop in f.loops:
                loop[uv].uv = RIM_UV
        centre = bm.verts.new((0, y, 0))
        spin = rng.random() * 2 * math.pi  # each end's check points its own way
        for i in range(SEGMENTS):
            j = (i + 1) % SEGMENTS
            f = bm.faces.new((centre, inner[i], inner[j]))
            f.material_index = 1
            for loop in f.loops:
                p = loop.vert.co
                if loop.vert is centre:
                    loop[uv].uv = (0.5, 0.5)
                    continue
                a = math.atan2(p.z, p.x) + spin
                r = math.hypot(p.x, p.z) / (radius * rim * (1 + BUMP))
                loop[uv].uv = (0.5 + 0.5 * r * math.cos(a), 0.5 + 0.5 * r * math.sin(a))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, bark)
    obj.data.materials.append(end)
    obj.location = at
    obj.rotation_euler = (0, 0, math.radians(turn))
    return obj
