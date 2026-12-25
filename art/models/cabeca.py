"""The head of the player's bodies (imported by personagem.py and cabelos.py, never run alone): its measures, its shape and
the marks modelled on it (eyes, their shine, closed lids, her blush), all turned by the engine with the hair (Lucas 2026-12-23: the
eyes belong to the 3D model and follow the head).

Points are given in head radii from the head's middle: x to her left, y to the back, z up (`at`).
"""
import math

import bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from rig import bind, ellipsoid, link, marker

HEAD_R = 0.5
HEAD_Z = 2.3
MIDDLE = Vector((0, 0, HEAD_Z))
# half depth of the head behind and before its middle, half height: the face is flatter than the back
BACK_DEPTH = 0.95
FACE_DEPTH = 0.84
HALF_HEIGHT = 0.96
# how square the head is below its middle: 2 is a ball (a pointed chin), more fills the cheeks
FULL_CHEEKS = 2.8
# The face turns up toward the iso camera (30 deg down), as the drawn body's pitch 20: otherwise the brow hides the eyes.
FACE_PITCH = 22
HEAD_TILT = Matrix.Translation(MIDDLE) @ Matrix.Rotation(math.radians(-FACE_PITCH), 4, "X") @ Matrix.Translation(-MIDDLE)

# An eye's middle and size. On the farm sheets it is two pixels by three, its shine one: the character's glb.snap lays
# them whole on the pixel grid
EYE_X, EYE_Z = 0.345, 0.02
EYE_SIZE = (0.26, 0.38)
SHINE_SIZE = 0.135
# a closed eye: the line of its lid, one pixel high (a character's cycle trades the eyes for it: a blink, a sneeze)
LID_DROP = 0.08
LID_SIZE = (0.26, 0.11)
BLUSH_AT = (0.405, -0.34)
BLUSH_SIZE = (0.24, 0.12)
# A mark lies this far over the skin, the shine over its eye, a mark in cells over both
MARK_LIFT, SHINE_LIFT, CELLS_LIFT = 0.02, 0.05, 0.07
EAR_AT = (0.97, 0.14, -0.14)
EAR_SIZE = (0.12, 0.17, 0.22)
# One pixel of the farm sheets: the cell glasses and the moustache are modelled in
CELL = 0.118
# a half of the moustache: its place is two cells out from the middle of the lip
LIP_AT = (2 * CELL, -0.42)
# where its halves are counted from: this far before the lip and above them, so that in three quarters the far half goes one
# cell behind the near one, and no nod or roll of the head moves one without the other
LIP_MIDDLE = (0.075, 0.095)
# the place of the moustache seen from the side: round the cheek, where only a side view looks straight at it
LIP_SIDE_AT = (0.765, -0.42)
SIDES = (("e", 1), ("d", -1))


def at(x, y, z):
    """The point at x, y, z head radii from the head's middle."""
    return MIDDLE + Vector((x, y, z)) * HEAD_R


def on_head(obj, arm, bone="head"):
    obj.data.transform(HEAD_TILT)
    return bind(obj, arm, bone)


def full_cheeks(obj):
    """A round head with full cheeks: below its middle it narrows later than a ball, so the chin is soft and not a point."""
    for v in obj.data.vertices:
        low = min(1.0, max(0.0, (HEAD_Z - v.co.z) / (HEAD_R * HALF_HEIGHT)))
        if 0 < low < 1:
            fuller = (1 - low ** FULL_CHEEKS) ** (1 / FULL_CHEEKS) / math.sqrt(1 - low * low)
            v.co.x *= fuller
            v.co.y *= 1 + (fuller - 1) * 0.5
    return obj


def skull(name, slot, segments=36, rings=28):
    """The head's own shape: a round skull with full cheeks and a flatter face."""
    ball = full_cheeks(ellipsoid(name, (HEAD_R, HEAD_R * BACK_DEPTH, HEAD_R * HALF_HEIGHT), tuple(MIDDLE), slot, segments, rings))
    for v in ball.data.vertices:
        if v.co.y < 0:
            v.co.y *= FACE_DEPTH / BACK_DEPTH
    return ball


def face_y(x, z=0.0, out=0.0):
    """How far forward the face lies at x, z, and out over it (head radii)."""
    return -math.sqrt(max(0.03, 1 - x * x - z * z)) * FACE_DEPTH - out


def facing_out(bm):
    """The mark's faces turned to the front."""
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) > 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)


class Mark:
    """A flat mark modelled on the face: a piece of the head's own surface, lifted a little, so it turns, tips and
    shortens with the head. It keeps its middle and which way its right and its top run (before the head's tilt)."""

    ROUND = 2.6  # a square rounded at its corners

    def __init__(self, head, name, middle, size, slot, lift, cells=10):
        x, z = middle
        bm, grid = bmesh.new(), {}
        for i in range(cells + 1):
            for j in range(cells + 1):
                u, v = self.rounded(2 * i / cells - 1, 2 * j / cells - 1)
                hit, normal, _, _ = head.ray_cast(at(x + u * size[0] / 2, -3, z + v * size[1] / 2), Vector((0, 1, 0)))
                grid[i, j] = bm.verts.new(hit + normal * lift * HEAD_R)
        for i in range(cells):
            for j in range(cells):
                bm.faces.new((grid[i, j], grid[i + 1, j], grid[i + 1, j + 1], grid[i, j + 1]))
        facing_out(bm)
        half = cells // 2
        self.middle = grid[half, half].co.copy()
        self.right = (grid[cells, half].co - grid[0, half].co).normalized()
        self.up = (grid[half, cells].co - grid[half, 0].co).normalized()
        self.obj = link(name, bm, slot)

    def rounded(self, u, v):
        far = max(abs(u), abs(v))
        k = far / ((abs(u) ** self.ROUND + abs(v) ** self.ROUND) ** (1 / self.ROUND) or 1)
        return u * k, v * k


class Spot:
    """A place on the face for a mark in cells: its middle and which way its right and its top run (before the tilt)."""

    def __init__(self, head, x, z):
        def skin(u, v):
            return head.ray_cast(at(u, -3, v), Vector((0, 1, 0)))[0]
        self.middle = skin(x, z)
        self.right = (skin(x + CELL, z) - skin(x - CELL, z)).normalized()
        self.up = (skin(x, z + CELL) - skin(x, z - CELL)).normalized()


def head(arm, ears, blush, moustache):
    """The head with its eyes and, on her, the blush. The empties face.olho-<side> (with -x and -y one cell to its right and
    up), face.bigode-<side> and face.bigode-lado-<side> (the same), face.palpebra-<side>, face.bochecha-<side> and face.olhos
    place the marks for the character's glb.snap. Returns the places of what is worn in cells (cell_marks): olho-<side>,
    bigode-<side> and, on who wears a moustache, bigode-lado-<side>."""
    ball = skull("cabeca", "cabeca")
    surface = bmesh.new()
    surface.from_mesh(ball.data)
    tree = BVHTree.FromBMesh(surface)
    surface.free()
    places = {}
    for side, sx in SIDES:
        eye = places[f"olho-{side}"] = Mark(tree, f"olho.{side}", (sx * EYE_X, EYE_Z), EYE_SIZE, f"olho-{side}", MARK_LIFT)
        shine = Mark(tree, f"brilho.{side}", (sx * EYE_X, EYE_Z + EYE_SIZE[1] / 3), (SHINE_SIZE, SHINE_SIZE), f"olho-brilho-{side}", SHINE_LIFT, 4)
        places[f"bigode-{side}"] = Spot(tree, sx * LIP_AT[0], LIP_AT[1])
        if moustache:
            places[f"bigode-lado-{side}"] = Spot(tree, sx * LIP_SIDE_AT[0], LIP_SIDE_AT[1])
        for name in [n for n in (f"olho-{side}", f"bigode-{side}", f"bigode-lado-{side}") if n in places]:
            place = places[name]
            empty(f"face.{name}", place.middle, arm)
            empty(f"face.{name}-x", place.middle + place.right * CELL * HEAD_R, arm)
            empty(f"face.{name}-y", place.middle + place.up * CELL * HEAD_R, arm)
        lid = Mark(tree, f"palpebra.{side}", (sx * EYE_X, EYE_Z - LID_DROP), LID_SIZE, f"palpebra-{side}", MARK_LIFT, 4)
        empty(f"face.palpebra-{side}", lid.middle, arm)
        marks = [eye, shine, lid]
        if blush:
            cheek = Mark(tree, f"bochecha.{side}", (sx * BLUSH_AT[0], BLUSH_AT[1]), BLUSH_SIZE, f"bochecha-{side}", MARK_LIFT)
            empty(f"face.bochecha-{side}", cheek.middle, arm)
            marks.append(cheek)
        for mark in marks:
            on_head(mark.obj, arm)
        if ears:
            on_head(ellipsoid(f"orelha.{side}", tuple(HEAD_R * r for r in EAR_SIZE), tuple(at(sx * EAR_AT[0], *EAR_AT[1:])), "cabeca", 10, 8), arm)
    on_head(ball, arm)
    empty("face.mid", MIDDLE, arm)
    empty("face.olhos", at(0, face_y(0, EYE_Z), EYE_Z), arm)
    lip = Spot(tree, 0, LIP_AT[1]).middle
    empty("face.bigode", lip + Vector((0, -LIP_MIDDLE[0], LIP_MIDDLE[1])) * HEAD_R, arm)
    return places


def empty(name, point, arm):
    """A named point of the head, given before its tilt."""
    marker(name, HEAD_TILT @ point, arm, "head")


def cell_marks(place, side, name, rows, first):
    """A mark modelled in cells on the plane that touches the face at a place of head(), for the character's glb.snap to lay
    each cell on one pixel: rows as seen from the front on her left, from the nose outwards (the other side mirrored). A
    letter is a slot, <name>-<letter>-<side>. first: the column and row of the upper inner cell of the 2 x 3 cells round
    the place. Returns the meshes."""
    sx = dict(SIDES)[side]
    out = place.right.cross(place.up)
    out *= -1 if out.y > 0 else 1
    origin = place.middle + out * CELLS_LIFT * HEAD_R
    cell = CELL * HEAD_R
    spots = {}
    for j, row in enumerate(rows):
        for i, letter in enumerate(row):
            if letter != ".":
                # the cell's inner edge and its top, in cells from the place
                spots.setdefault(letter, []).append((i - first[0] - 1, first[1] + 1.5 - j))
    meshes = []
    for letter, cells in spots.items():
        bm = bmesh.new()
        for left, top in cells:
            bm.faces.new([bm.verts.new(origin + place.right * sx * (left + dx) * cell + place.up * (top - dy) * cell) for dx, dy in ((0, 0), (1, 0), (1, 1), (0, 1))])
        facing_out(bm)
        meshes.append(link(f"{name}.{side}.{letter}", bm, f"{name}-{letter}-{side}"))
    return meshes
