"""Guilherme's own pieces (Lucas 2026-12-29: drawn from the real Guilherme), on the man's body: a flannel worn open at the
neck over a black T-shirt with its sleeves down to the wrists, a thin beard along the jaw and a soft smile. He thinks he
is a horse, but looks like anybody (Lucas): nothing of him is a joke. Like the other villagers' wear, reusable by players later. personagem.py builds them with the body.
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

# half a closed mouth, from the middle outwards: its corner is its highest part, a soft smile
SMILE = ("....", "..a.", "aa..")
# a brow low over the eye: its inner end never the higher, which would read as fear
BROW = (".bbb",)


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


def jaw_line(x):
    """The height the short beard starts at: only the edge of the jaw, thinner up to the sideburns."""
    if abs(x) < 0.5:
        return -0.7
    return -0.7 + 0.79 * min(1, (abs(x) - 0.5) / 0.46)


def short_beard(arm, places):
    cut = Cut(arm, "barba-rala")
    shell = skull(cut.id(), cut.slot(), 48, 40)
    middle = Vector((0, 0, HEAD_Z))
    for v in shell.data.vertices:
        v.co = middle + (v.co - middle) * 1.035
    cut.add(cut_where(shell, lambda x, y, z: y < BEARD_BACK_Y - 0.2 and z < jaw_line(x)))
    for side, _ in SIDES:
        for name, place, rows, first in (("barba-rala", "bigode", SMILE, (1, 0)), ("sobrancelhas", "olho", BROW, (1, 2))):
            for mesh in cell_marks(places[f"{place}-{side}"], side, name, rows, first):
                on_head(mesh, arm)


def guilherme(arm, b, bones, places, arm_top, cloth):
    flannel(arm, b, bones, arm_top, cloth)
    short_beard(arm, places)
