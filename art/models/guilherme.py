"""Guilherme's own pieces (Lucas 2026-12-29: drawn from the real Guilherme), on the man's body: a flannel worn open at the
neck over a black T-shirt with its sleeves down to the wrists, full wavy hair swept to the side, a thin moustache and a
goatee. He thinks he is a horse, but looks like anybody (Lucas): nothing of him is a joke. Like the other villagers' wear,
reusable by players later. personagem.py builds them with the body.
"""
import math

import bmesh
import bpy
from mathutils import Vector

import costura
from cabeca import SIDES, cell_marks, face_y, on_head
from cabelos import Cut, combed, hairline, hang, level, on_jaw
from rig import bind, capsule, ellipsoid, link

# the plaid of a sleeve: how far apart its bands go round the arm (units), and how high a band and its white thread are
SLEEVE_RUNG_STEP = 0.236
SLEEVE_RUNG = (0.0, 0.062, 0.12)
# the T-shirt in the open neck: how low the opening comes, and how wide it is at the collar
OPEN_LOW_Z = 1.5
OPEN_HALF_WIDTH = 0.125

# half a goatee in cells, from the nose outwards: a thin moustache (a) a little wider than the mouth (m), the tuft under the lip
# and the chin (b); and what is left of the moustache and the mouth on the far side of a face in three quarters (f, g). More
# of it would lie past the edge of the face with no outline, so the snap of characters/homem.json shows each only where it
# belongs, and nothing in cells in a profile (Lucas 2026-12-29: it looked broken from some sides)
GOATEE = ("aaa", "mm.", "b..", "bbb", "bb.")
GOATEE_FAR = ("f", "g")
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


def goatee(arm, places):
    """A thin moustache and a goatee, the cheeks and the jaw clean; and the brows."""
    cut = Cut(arm, "barbicha")
    # in three quarters the tuft is a body too, so its far side has an outline
    cut.strand([on_jaw(0, -0.55, 0.0), on_jaw(0, -0.65, 0.04), on_jaw(0, -0.74, 0.02)], 0.34, 0.12, tip=0.8, root=0.5, n=8)
    # in profile all of it is: the moustache and the mouth keep to the line of the face, only the tuft stands out
    cut.strand([on_jaw(-0.36, -0.36, 0.05), on_jaw(-0.16, -0.31, 0.07), on_jaw(0.16, -0.31, 0.07), on_jaw(0.36, -0.36, 0.05)], 0.14, 0.08, "lado", tip=0.8, root=0.8, n=12)
    cut.strand([on_jaw(-0.22, -0.43, 0.03), on_jaw(0, -0.44, 0.04), on_jaw(0.22, -0.43, 0.03)], 0.12, 0.05, "lado-boca", tip=0.9, root=0.9, n=8)
    cut.strand([on_jaw(0, -0.55, 0.0), on_jaw(0, -0.72, 0.05), hang(0, -0.70, -0.88)], 0.44, 0.14, "lado", tip=0.8, root=0.4, n=8)
    for side, _ in SIDES:
        for name, place, rows, first in (("barbicha", "bigode", GOATEE, (1, 0)), ("barbicha", "bigode", GOATEE_FAR, (1, 0)), ("sobrancelhas", "olho", BROW, (1, 2))):
            for mesh in cell_marks(places[f"{place}-{side}"], side, name, rows, first):
                on_head(mesh, arm)


def wavy_hair(arm):
    """Full and wavy, over the ears: swept up off the forehead and over to his left, highest where it turns."""
    c = Cut(arm, "cabelo-ondulado")
    c.cap(1.05, line=hairline(0.62, 0.16, -0.14, -0.46))
    # the sides and the nape: short waves lying over the ears, in two rows. Each: its part, how far down the skull it starts,
    # and its ends (degrees from the face, height)
    rows = (("b", 0.45, ((78, -0.12), (104, -0.26), (130, -0.40), (156, -0.48), (180, -0.50))),
            ("", 0.2, ((66, 0.22), (90, 0.10), (118, 0.0), (148, -0.06), (180, -0.08))))
    for part, start, ends in rows:
        for around, low in ends:
            for side in (1, -1) if around < 180 else (1,):
                path = combed((0, 0.05, 1), level(side * around, low), (start, (start + 1) / 2, 1.0), (1.10, 1.07, 1.04))
                x, y, z = path[1]
                path[1] = (x * 1.08, y * 1.08, z)
                c.strand(path, 0.24, 0.2, part, tip=0.55, root=0.6)
    # the top: locks from the hairline (x, z) up by rise, turning over to his left and back
    for i, (x, z, rise) in enumerate(((-0.62, 0.50, 0.08), (-0.38, 0.62, 0.17), (-0.12, 0.66, 0.19), (0.14, 0.64, 0.16), (0.40, 0.54, 0.06))):
        brow = face_y(x, z)
        c.strand([(x, brow - 0.02, z), (x - 0.04, brow - 0.18, z + 0.24), (x + 0.12, brow * 0.72, 1.06 + rise), (x + 0.24, -0.20, 1.00 + rise), (x + 0.38, 0.14, 1.18 + rise * 0.4),
                  (min(0.85, x + 0.48), 0.46, 0.98), (min(0.80, x + 0.55), 0.78, 0.86), (min(0.80, x + 0.60), 0.92, 0.50)], 0.22, 0.17, "mecha" if i % 2 else "", tip=0.5, root=0.75, n=28)
    # the crown: locks combed back
    for i, x in enumerate((-0.60, -0.22, 0.16, 0.54)):
        c.strand([(x * 0.8, -0.05, 1.1), (x, 0.42, 1.1 - 0.12 * abs(x)), (x * 1.1, 0.84, 0.84), (x * 1.1, 1.03, 0.36)], 0.25, 0.17, "" if i % 2 else "mecha", tip=0.5, root=0.6, n=16)
    # the front lock falls over to his left temple
    c.strand([(-0.30, face_y(-0.30, 0.66) - 0.06, 0.70), (0.10, face_y(0.1, 0.72) - 0.18, 0.92), (0.52, face_y(0.52, 0.6) - 0.16, 0.82), (0.86, -0.42, 0.42), (0.98, -0.18, 0.10)],
             0.19, 0.17, "", tip=0.3, root=0.5, n=16)


def guilherme(arm, b, bones, places, arm_top, cloth):
    flannel(arm, b, bones, arm_top, cloth)
    goatee(arm, places)
    wavy_hair(arm)
