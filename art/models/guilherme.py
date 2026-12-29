"""Guilherme's own pieces (Lucas 2026-12-29: drawn from the real Guilherme), on the man's body: a flannel worn open at the
neck over a black T-shirt with its sleeves down to the wrists, a straw hat with a frayed brim, a short beard and thick
brows. Like the other villagers' wear, reusable by players later. personagem.py builds them with the body.
"""
import math

import bmesh
import bpy
from mathutils import Vector

import costura
from cabeca import HEAD_R, HEAD_Z, SIDES, cell_marks, on_head
from cabelos import BEARD_BACK_Y, Cut, cut_where, skull
from rig import bind, capsule, ellipsoid, link

# the plaid of a sleeve: how far apart its bands go round the arm (units), and how high a band and its white thread are
SLEEVE_RUNG_STEP = 0.236
SLEEVE_RUNG = (0.0, 0.062, 0.12)
# the T-shirt in the open neck: how low the opening comes, and how wide it is at the collar
OPEN_LOW_Z = 1.5
OPEN_HALF_WIDTH = 0.125

# the frayed hat, over the plain one's size: its brim turned up at the edge, and the loose straws round it
BRIM_R = 1.36
BRIM_LIFT = 0.05
BRIM_POINTS = 30
# worn this much higher (units) than the plain hat, so his brows and his hair show under it, as he wears it
PUSHED_BACK = 0.13
# degrees round from the face, how far past the brim it comes, how high its tip is, how much it bends to the side
STRAWS = [(12, 0.24, 0.05, 9), (38, 0.36, 0.16, -8), (63, 0.2, 0.0, 12), (88, 0.38, 0.2, 10), (112, 0.26, 0.05, -14), (140, 0.36, 0.22, 8), (166, 0.24, 0.08, -8),
          (194, 0.36, 0.18, 12), (219, 0.24, 0.04, -9), (247, 0.38, 0.24, 10), (270, 0.25, 0.04, 9), (296, 0.4, 0.2, -12), (322, 0.22, 0.02, 8), (347, 0.34, 0.12, -9)]
STRAW_R = 0.04

# half a moustache joined to the beard of the chin round a wide grin, from the nose outwards: a its light, b its shade,
# c teeth. The corners of the mouth are its highest part.
SHORT_BEARD = ("aaab", "aacb", "ccab", "aab.")
# a brow arched over the eye: its inner end never the higher, which would read as fear
BROW = (".bb.", ".bbb")


def flannel(arm, b, bones, arm_top, cloth):
    """Whole sleeves over the plaid shirt's short ones, and the T-shirt in its open neck."""
    wide = b["arm_r"] * 1.1 + cloth * 1.6
    for side, sx in (("l", 1), ("r", -1)):
        upper, lower = f"upperarm.{side}", f"forearm.{side}"
        top = Vector(arm_top(b, sx))
        elbow, hand = map(Vector, bones[lower][:2])
        wrist = elbow.lerp(hand, 0.72)
        bind(ellipsoid(f"flanela.ombro.{side}", [wide] * 3, top, "flanela", 14, 10), arm, upper)
        bind(capsule(f"flanela.braco.{side}", top, elbow, wide, wide * 0.97, "flanela", 16, caps=False), arm, upper)
        bind(capsule(f"flanela.antebraco.{side}", elbow, wrist, wide * 0.98, wide * 0.86, "flanela", 16), arm, lower)
        bind(capsule(f"flanela.punho.{side}", elbow.lerp(hand, 0.6), elbow.lerp(hand, 0.78), wide * 0.95, wide * 0.92, "flanela-punho", 16, caps=False), arm, lower)
        rungs = [[top.z - 0.07 - SLEEVE_RUNG_STEP * n - at for at in SLEEVE_RUNG] for n in range(4)]
        post = [costura.CELL * place for place in costura.PLAID_SIDE_POST]

        def checked(x, y, z, normal):
            up = costura.crossed(post, y if abs(normal.x) > abs(normal.y) else x)
            over = [up, max(costura.crossed([-cut for cut in rung], -z) for rung in rungs)]
            slot = costura.PLAID_SLOTS[sum(n > 0 for n in over), over.count(2)]
            return None if slot == "xadrez-fundo" else slot.replace("xadrez", "flanela")

        cuts = {0: [s * p for p in post for s in (1, -1)], 1: [s * p for p in post for s in (1, -1)], 2: [cut for rung in rungs for cut in rung]}
        for part, bone in (("braco", upper), ("antebraco", lower)):
            costura.woven(f"{part}.{side}", f"flanela.{part}.{side}", arm, bone, top.x, cuts, checked)
    neck_z = max(v.co.z for v in bpy.data.objects["camisa.tronco"].data.vertices)
    opening = bmesh.new()
    opening.from_mesh(bpy.data.objects["camisa.tronco"].data)
    for sx in (1, -1):
        # the open V: the shirt's cloth between two slanted planes, a hair out of it
        side = Vector((sx * (neck_z - OPEN_LOW_Z), 0, -OPEN_HALF_WIDTH)).normalized()
        bmesh.ops.bisect_plane(opening, geom=opening.verts[:] + opening.edges[:] + opening.faces[:], plane_co=(0, 0, OPEN_LOW_Z), plane_no=side, clear_outer=True)
    bmesh.ops.bisect_plane(opening, geom=opening.verts[:] + opening.edges[:] + opening.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_outer=True)
    opening.normal_update()
    for v in opening.verts:
        v.co += v.normal * costura.WEAVE_LIFT * 1.5
    bind(link("flanela.camiseta", opening, "flanela-camiseta"), arm, "spine")


def frayed_hat(arm, hat, brimmed):
    """The straw hat's shape (hat: its sizes and how it is tipped back) with its brim turned up and coming apart in loose straws."""
    z = HEAD_Z + hat["brim_z"] + PUSHED_BACK
    middle = Vector((0, 0.1, z))

    def out(degrees, r, up):
        turn = math.radians(degrees)
        return middle + Vector((math.sin(turn) * r, -math.cos(turn) * r, up))

    brim = bmesh.new()
    rings = [(hat["crown_r"] * 0.9, 0.0), ((hat["crown_r"] + BRIM_R) / 2, 0.01), (BRIM_R, BRIM_LIFT)]
    sheets = []
    for thick in (0.02, -0.02):
        sheets.append([[brim.verts.new(out(360 * i / BRIM_POINTS, HEAD_R * (r + (0.05 * (-1) ** i if n == 2 else 0)), up + thick)) for i in range(BRIM_POINTS)] for n, (r, up) in enumerate(rings)])
    for sheet, turned in zip(sheets, (False, True)):
        for inner, outer in zip(sheet, sheet[1:]):
            for i in range(BRIM_POINTS):
                face = [inner[i], outer[i], outer[(i + 1) % BRIM_POINTS], inner[(i + 1) % BRIM_POINTS]]
                brim.faces.new(face[::-1] if turned else face)
    for i in range(BRIM_POINTS):
        k = (i + 1) % BRIM_POINTS
        brim.faces.new([sheets[0][2][i], sheets[1][2][i], sheets[1][2][k], sheets[0][2][k]])
    bmesh.ops.recalc_face_normals(brim, faces=brim.faces[:])
    on_head(hat["tip"](link("desfiado.aba", brim, "chapeu-desfiado")), arm, brimmed)
    crown = ellipsoid("desfiado.copa", (HEAD_R * hat["crown_r"], HEAD_R * hat["crown_r"], hat["crown_h"]), middle, "chapeu-desfiado-copa", 16, 12)
    on_head(hat["tip"](hat["flat_top"](hat["keep_above"](crown, z), z + hat["crown_top"])), arm, brimmed)
    # two plaits round the crown, all the band it has
    for n, up in enumerate((0.05, 0.26)):
        wide = hat["crown_r"] * math.sqrt(1 - (up / hat["crown_h"]) ** 2)
        on_head(hat["tip"](capsule(f"desfiado.tranca.{n}", middle + Vector((0, 0, up - 0.035)), middle + Vector((0, 0, up + 0.035)), HEAD_R * (wide + 0.03), HEAD_R * (wide + 0.02), "chapeu-desfiado-tranca", 16, caps=False)), arm, brimmed)
    for n, (degrees, far, high, bend) in enumerate(STRAWS):
        root, mid, end = out(degrees, HEAD_R * (BRIM_R - 0.12), BRIM_LIFT * 0.8), out(degrees + bend * 0.4, HEAD_R * (BRIM_R + far * 0.5), BRIM_LIFT + high * 0.75), out(degrees + bend, HEAD_R * (BRIM_R + far), BRIM_LIFT + high)
        slot = "chapeu-desfiado-fio-b" if n % 3 == 1 else "chapeu-desfiado-fio"
        on_head(hat["tip"](capsule(f"desfiado.fio.{n}", root, mid, STRAW_R, STRAW_R, slot, 6)), arm, brimmed)
        on_head(hat["tip"](capsule(f"desfiado.fio.{n}.ponta", mid, end, STRAW_R, STRAW_R * 0.7, slot, 6)), arm, brimmed)


def jaw_line(x):
    """The height the short beard starts at: only the edge of the jaw, thinner up to the sideburns."""
    if abs(x) < 0.5:
        return -0.79
    return -0.79 + 0.88 * min(1, (abs(x) - 0.5) / 0.46)


def short_beard(arm, places):
    cut = Cut(arm, "barba-rala")
    shell = skull(cut.id(), cut.slot(), 48, 40)
    middle = Vector((0, 0, HEAD_Z))
    for v in shell.data.vertices:
        v.co = middle + (v.co - middle) * 1.035
    cut.add(cut_where(shell, lambda x, y, z: y < BEARD_BACK_Y - 0.2 and z < jaw_line(x)))
    for side, _ in SIDES:
        for name, place, rows, first in (("barba-rala", "bigode", SHORT_BEARD, (1, 0)), ("sobrancelhas", "olho", BROW, (1, 2))):
            for mesh in cell_marks(places[f"{place}-{side}"], side, name, rows, first):
                on_head(mesh, arm)


def guilherme(arm, b, bones, places, arm_top, cloth, hat, brimmed):
    flannel(arm, b, bones, arm_top, cloth)
    frayed_hat(arm, hat, brimmed)
    short_beard(arm, places)
