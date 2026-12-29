"""The player's bodies in Blender (run by `mlab blender`, never by the game): `homem` and `mulher`, chibi farmers on
one skeleton, with every item they may wear and every tool they hold as meshes bound to the same bones.

    MLAB blender art/models/personagem.py --out art/models/      -> homem.glb, mulher.glb
    MLAB blender art/models/martelar.py --out art/models/        -> homem.glb with Tio’s hammer

Atelier draws each .glb as a character (characters/<id>.json "glb"): the bare body is the slots no item owns, each item
of wear/<id>.json owns its "slots" and is drawn as a paperdoll layer, each tool shows only in its cycle. Material slots
are named after what they are; the character file maps them to palette colours.
The head, its eyes and what is worn on it but the hats come from cabeca.py and cabelos.py.
Blender axes: +Z up, -Y front (the face), +X the body's left. The origin is the floor between the feet.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import costura  # noqa: E402
from cabeca import at, HEAD_R, HEAD_Z, head, on_head  # noqa: E402
from cabelos import BUN_AT, BUN_R, head_wear, turned  # noqa: E402
from guilherme import guilherme  # noqa: E402
from rig import (LOFT_POWER, action, armature, bind, box, capsule, disc, ellipsoid, export_rigged, key_world, lerp_keys,  # noqa: E402
                 loft, marker, out_dir, point)

# ---- the two builds, in head heights (a head is 1 unit tall: the body is about 2.9 heads, as the approved drawn one)

BUILDS = {
    # homem: broad shoulders over narrow hips (a wedge); mulher: narrow shoulders, wide hips and a slight bust (an hourglass).
    # Both redrawn for the silhouette (Lucas 2026-12-23): the arms hang clear of the waist, the legs part
    # under the crotch without standing astride, on boots and hands big enough to read at farm size
    "homem": dict(shoulder_x=0.4, chest=(0.42, 0.32, 0.43), hips=(0.27, 0.27, 0.24), arm_r=0.135, leg_r=0.15,
                  hand=0.175, foot=(0.175, 0.28, 0.135), bust=None, height_art=48, ears=True, blush=False, moustache=True,
                  # the torso as rings (z, half width, half depth) from the waist to the neck: a wedge with shoulders
                  # sloping into the neck (critic 2026-12-10: an egg torso read as a puffy shirt)
                  torso=[(0.92, 0.3, 0.25), (1.06, 0.32, 0.265), (1.28, 0.386, 0.3), (1.45, 0.44, 0.32), (1.56, 0.423, 0.3),
                         (1.65, 0.36, 0.26), (1.72, 0.267, 0.205), (1.8, 0.17, 0.145)],
                  # the shirt's hem rings, under the torso's (a little flare over the waist)
                  hem=[(0.84, 0.385, 0.335)],
                  arm_out=(0.1, 0.13),
                  # how far down the thigh the shorts end: a line of skin shows over the boots
                  shorts=0.82),
    "mulher": dict(shoulder_x=0.31, chest=(0.32, 0.28, 0.41), hips=(0.37, 0.28, 0.25), arm_r=0.105, leg_r=0.145,
                   hand=0.145, foot=(0.155, 0.24, 0.12), bust=(0.25, 0.11, 0.1), height_art=46, ears=False, blush=True, moustache=False,
                   # a marked hourglass (Lucas 2026-12-11: her silhouette must read apart from his at farm size)
                   torso=[(0.96, 0.31, 0.25), (1.1, 0.225, 0.2), (1.28, 0.28, 0.24), (1.46, 0.32, 0.25), (1.57, 0.315, 0.24),
                          (1.67, 0.27, 0.2), (1.75, 0.2, 0.16), (1.83, 0.14, 0.12)],
                   # a fitted shirt: a straight hem over the hips, wider than they are so no trousers show through it
                   hem=[(0.84, 0.44, 0.335), (0.98, 0.36, 0.285)],
                   # the hands held out from the wide hips at rest (critic 2026-12-11: red over red, they vanished)
                   arm_out=(0.11, 0.2),
                   shorts=0.84),
}

NECK_Z = 1.78
SHOULDER_Z = 1.66
CHEST_Z = 1.28
HIP_Z = 0.78
# wide enough that the trouser legs part from the front (critic 2026-12-11: a single blue block), and no wider: at 0.25
# they stood astride (Lucas 2026-12-23)
HIP_X = 0.212
KNEE_Z = 0.4
ANKLE_Z = 0.08
TROUSERS_TOP_Z = 0.9
WAIST_UNDER_SHIRT = 0.75
SHIRT_TAIL = 0.9
SHIRT_TAIL_BELOW_HEM = 0.04
# how much of a leg of the shorts, from the hem up, gives with the knee
SHORTS_FOLD = 0.1
# how far past the knee they reach on who sits
SHORTS_KNEE = 0.03
# the top of a skirt worn under a shirt: over the shirts' hem it narrows inside them, down to the hips it covers (wider, it
# showed beside their waist)
SKIRT_TOP = [(0.84, 0.455, 0.325), (0.98, 0.372, 0.295), (1.06, 0.28, 0.238), (1.11, 0.18, 0.16)]
# how much of the thighs' swing a skirt to the ankles and a dress take: all of it lifts their back edge in a spike
LONG_SKIRT_SWING = 0.75
DRESS_SWING = 0.8
# how much a skirt opens from the knees to the hem of who sits
LAP_FLARE = 0.03
# a puffed sleeve's half sizes, and how far out of the arm it stands
PUFF = (0.245, 0.23, 0.18)
PUFF_OUT = 0.08
ELBOW_DROP = 0.36
HAND_DROP = 0.72
# The forearm's angle (forward, degrees) while holding the can upright; the pour drops it by about 35 (critic: 32-38).
REGADOR_HOLD = 60
# A worn item lies this far over what it covers (units), so it wins the depth test everywhere it should show.
CLOTH = 0.035
# The bag's strap: how many straight lengths follow the chest, and where it meets the hip
STRAP_LENGTHS = 6
STRAP_HIP_Z = 0.95
# The upper arm's mesh starts this far in from and below the shoulder joint, so its round top sits inside the torso's
# shoulder slope (critic 2026-12-10: a sleeve round at the joint read as a ball on the shoulder)
ARM_TOP_IN = 0.04
ARM_TOP_DROP = 0.17


def grown(rings, by):
    """The torso rings a cloth's thickness further out."""
    return [(z, rx + by, ry + by) for z, rx, ry in rings]


def arm_top(b, sx):
    return (sx * (b["shoulder_x"] - ARM_TOP_IN), 0, SHOULDER_Z - ARM_TOP_DROP)


def arm_end(b, sx):
    """The elbow, where the upper arm ends."""
    return (sx * (b["shoulder_x"] + b["arm_out"][0]), 0, SHOULDER_Z - ELBOW_DROP)


def mitten(name, b, at, sx, slot):
    """A hand: a flat mitten (thinner side to side) and a thumb toward the front, so it reads as a hand, not a ball."""
    h = b["hand"]
    palm = ellipsoid(name, (h * 0.72, h * 0.95, h * 1.12), at, slot, 10, 8)
    thumb = ellipsoid(name + ".polegar", (h * 0.38, h * 0.42, h * 0.5), (at[0] - sx * h * 0.25, at[1] - h * 0.7, at[2] + h * 0.25), slot, 8, 6)
    return merged(palm, thumb)


def keep_above(obj, z):
    """Cut a mesh flat below height z (a fringe above the eyes, a sleeve's hem)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < z], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def merged(obj, *extras):
    """One mesh of several (the others removed): one part for the renderer, so no outline runs between them."""
    bm = bmesh.new()
    for piece in (obj, *extras):
        bm.from_mesh(piece.data)
    bm.to_mesh(obj.data)
    bm.free()
    for extra in extras:
        bpy.data.objects.remove(extra, do_unlink=True)
    return obj


def flat_top(obj, z):
    """Press a mesh flat above height z: a straw crown's flat top (critic 2026-12-11: a domed tip read as a cone)."""
    for v in obj.data.vertices:
        v.co.z = min(v.co.z, z)
    return obj


def flat_boot(obj, toe):
    """Press a boot flat on the floor and across its toe (depth y): a round one ended in a loose pixel under the foot."""
    for v in obj.data.vertices:
        v.co.z = max(v.co.z, 0.0)
        v.co.y = max(v.co.y, toe)
    return obj


def keep_below(obj, z):
    """Cut a mesh flat above height z."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > z], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# ---- skeleton

# Each kind of hat hangs from its own bone in the middle of the head: it rides the head, and slips on it only on who lies
# down (HAT_IN_HAMMOCK, HAT_IN_BED).
HAT_BONES = BRIMMED, SCARF, CAP = "hat.brim", "hat.scarf", "hat.cap"


def bones_of(b):
    sx_ = b["shoulder_x"]
    bones = {
        "hips": ((0, 0, HIP_Z - 0.05), (0, 0, HIP_Z + 0.25), None),
        "spine": ((0, 0, HIP_Z + 0.25), (0, 0, NECK_Z), "hips"),
        "head": ((0, 0, NECK_Z), (0, 0, HEAD_Z + HEAD_R), "spine"),
    }
    for hat in HAT_BONES:
        bones[hat] = ((0, 0, HEAD_Z), (0, 0, HEAD_Z + HEAD_R), "head")
    for side, sx in (("l", 1), ("r", -1)):
        out_elbow, out_hand = b.get("arm_out", (0.05, 0.07))
        elbow = (sx * (sx_ + out_elbow), 0, SHOULDER_Z - ELBOW_DROP)
        bones[f"upperarm.{side}"] = ((sx * sx_, 0, SHOULDER_Z), elbow, "spine")
        bones[f"forearm.{side}"] = (elbow, (sx * (sx_ + out_hand), 0, SHOULDER_Z - HAND_DROP), f"upperarm.{side}")
        bones[f"thigh.{side}"] = ((sx * HIP_X, 0, HIP_Z), (sx * HIP_X, 0, KNEE_Z), "hips")
        bones[f"shin.{side}"] = ((sx * HIP_X, 0, KNEE_Z), (sx * HIP_X, 0, ANKLE_Z), f"thigh.{side}")
    return bones


HAT_TIP = 20
HAT_BRIM_Z = 0.46
HAT_CROWN_H = 0.62
# the crown is pressed flat this high over the brim, so its top is a few px wide at 1x
HAT_CROWN_TOP = 0.52
HAT_CROWN_R = 0.86
HAT_BRIM_R = 1.4


def tip_back(obj):
    """Tip a hat back about the head's middle."""
    obj.data.transform(Matrix.Translation((0, 0, HEAD_Z)) @ Matrix.Rotation(math.radians(HAT_TIP), 4, "X") @ Matrix.Translation((0, 0, -HEAD_Z)))
    return obj


# ---- the bare body (neutral cotton underwear: a family game)

def base_body(arm, b, bones):
    """The bare body. Returns the places on the face its wear is laid on."""
    places = head(arm, b["ears"], b["blush"], b["moustache"])
    bind(capsule("pescoco", (0, 0, NECK_Z - 0.1), (0, 0, HEAD_Z - 0.3), 0.14, 0.13, "pele"), arm, "spine")
    bind(loft("tronco", b["torso"], "pele"), arm, "spine")
    bind(ellipsoid("quadril", b["hips"], (0, 0, HIP_Z + 0.08), "pele", 16, 8), arm, "hips")
    if b["bust"]:
        bind(ellipsoid("busto", b["bust"], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "pele", 12, 8), arm, "spine")
    # underwear in two small pieces of a plain neutral: a short vest over the chest (cut lower than any collar, or it
    # shows round the neck), shorts over the hips
    bind(loft("roupa.cima", grown([r for r in b["torso"][:-2] if r[0] >= CHEST_Z - 0.12], CLOTH * 0.5), "roupa-cima"), arm, "spine")
    if b["bust"]:
        bind(ellipsoid("roupa.busto", [q + CLOTH * 0.5 for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "roupa-cima", 12, 8), arm, "spine")
    bind(ellipsoid("roupa.baixo", [q + CLOTH * 0.5 for q in b["hips"]], (0, 0, HIP_Z + 0.08), "roupa-baixo", 16, 8), arm, "hips")
    # the arms and hands their own skin slot, so they can be drawn in flat tones apart from the face (critic 2026-12-11)
    for side, sx in (("l", 1), ("r", -1)):
        ua, fa = bones[f"upperarm.{side}"], bones[f"forearm.{side}"]
        bind(capsule(f"braco.{side}", arm_top(b, sx), ua[1], b["arm_r"] * 1.1, b["arm_r"], "pele-braco"), arm, f"upperarm.{side}")
        bind(capsule(f"antebraco.{side}", fa[0], fa[1], b["arm_r"], b["arm_r"] * 0.9, "pele-braco"), arm, f"forearm.{side}")
        bind(mitten(f"mao.{side}", b, fa[1], sx, "pele-braco"), arm, f"forearm.{side}")
        th, sh = bones[f"thigh.{side}"], bones[f"shin.{side}"]
        bind(capsule(f"coxa.{side}", th[0], th[1], b["leg_r"] * 1.15, b["leg_r"], "pele"), arm, f"thigh.{side}")
        bind(capsule(f"canela.{side}", sh[0], sh[1], b["leg_r"], b["leg_r"] * 0.85, "pele"), arm, f"shin.{side}")
        f = b["foot"]
        bind(ellipsoid(f"pe.{side}", f, (sx * HIP_X, -0.07, f[2] * 0.85), "pele", 10, 6), arm, f"shin.{side}")
    return places


# ---- what it may wear: each item its own slot, a shell a little over what it covers

def shirt_ring(b, z):
    """The shirt's half width and half depth at height z, between the rings it is built on."""
    rings = b["hem"] + [r for r in b["torso"] if r[0] > b["hem"][-1][0]]
    low, high = next(((q, r) for q, r in zip(rings, rings[1:]) if q[0] <= z <= r[0]), (rings[0], rings[0]))
    share = (z - low[0]) / (high[0] - low[0] or 1)
    return [low[i] + (high[i] - low[i]) * share for i in (1, 2)]


def on_chest(b, x, z):
    """The point of the shirt's front at x and height z."""
    rx, ry = shirt_ring(b, z)
    return Vector((x, -ry * (1 - min(1.0, abs(x) / rx) ** LOFT_POWER) ** (1 / LOFT_POWER) - CLOTH * 1.5, z))


def follow_legs(skirt, arm, share=1.0):
    """A skirt rides the hips and, from there down, each half of it the nearer thigh, up to share of its swing."""
    bind(skirt, arm, "hips")
    left, right = [skirt.vertex_groups.new(name=f"thigh.{side}") for side in ("l", "r")]
    for vertex in skirt.data.vertices:
        weight = share * min(1, max(0, (HIP_Z - vertex.co.z) / 0.31))
        half = min(1, max(0, 0.5 + vertex.co.x * 2))
        skirt.vertex_groups["hips"].add([vertex.index], 1 - weight, "REPLACE")
        left.add([vertex.index], weight * half, "REPLACE")
        right.add([vertex.index], weight * (1 - half), "REPLACE")
    return skirt


def banded(name, rings, height):
    """A skirt's turned hem: a ring of cloth just over its lowest height units."""
    (low, *wide), (top, *narrow) = rings[:2]
    share = height / (top - low)
    edge = [w + (n - w) * share + 0.014 for w, n in zip(wide, narrow)]
    return loft(name, [(low - 0.004, *(w + 0.014 for w in wide)), (low + height, *edge)], name, 32)


def lap(item, arm, b, bones, hem):
    """A skirt over the legs of who sits, down to the hem's height: the skirt itself opens there and the bare legs came through.
    Only the cycles that sit show it (the characters' `tools`)."""
    for side in ("l", "r"):
        top, knee = [Vector(at) for at in bones[f"thigh.{side}"][:2]]
        thigh, shin = b["leg_r"] * 1.15 + CLOTH, b["leg_r"] + CLOTH
        bind(capsule(f"{item}.colo.{side}", top, knee, thigh, shin, f"{item}-colo-{side}"), arm, f"thigh.{side}")
        bind(capsule(f"{item}.queda.{side}", knee, Vector((knee.x, 0, hem)), shin, shin + LAP_FLARE, f"{item}-colo-{side}", caps=False), arm, f"shin.{side}")


def shorts(arm, b, bones):
    """Shorts for both bodies: the trousers' hips, waistband and pockets with short legs of their own, wider than the
    thigh and turned up at the hem, over bare knees."""
    for side in ("l", "r"):
        top, knee = [Vector(at) for at in bones[f"thigh.{side}"][:2]]
        hem = top.lerp(knee, b["shorts"])
        up = Vector((0, 0, SHORTS_FOLD))
        wide = b["leg_r"] * 1.15 + CLOTH
        slot = f"shorts-perna-{side}"
        joints = [top, hem + up, hem + up / 2, hem]
        leg = merged(ellipsoid(f"shorts.topo.{side}", [wide] * 3, top, slot, 12, 8),
                     *(capsule(f"shorts.perna.{side}", a, z, wide, wide, slot, caps=False) for a, z in zip(joints, joints[1:])))
        cuffs = [hem + up * share for share in (0.8, 0.4, 0)]
        cuff = merged(*(capsule(f"shorts.barra.{side}", a, z, wide + 0.016, wide + 0.016, f"shorts-barra-{side}", caps=False) for a, z in zip(cuffs, cuffs[1:])))
        for piece in (leg, cuff):
            over_knee(bind(piece, arm, f"thigh.{side}"), side, hem.z, wide)
        # the knee of who sits: under a shirt the hem alone is a strip. Only the cycles that sit show it (the characters' `tools`):
        # in a walk it would make the leg that bends longer than the other.
        wide = b["leg_r"] + CLOTH / 2
        bind(capsule(f"shorts.joelho.{side}", knee, knee - Vector((0, 0, SHORTS_KNEE)), wide, wide, f"shorts-joelho-{side}"), arm, f"thigh.{side}")


def over_knee(piece, side, hem, wide):
    """The front of the last SHORTS_FOLD of a leg passes from the thigh to the shin: sitting, it lies over the bent knee and the
    hem hangs before it (on the thigh alone it pointed at the camera, all under the shirt)."""
    shin, thigh = piece.vertex_groups.new(name=f"shin.{side}"), piece.vertex_groups[f"thigh.{side}"]
    for vertex in piece.data.vertices:
        low, front = 1 - (vertex.co.z - hem) / SHORTS_FOLD, 0.5 - vertex.co.y / wide / 2
        share = min(1, max(0, low)) * min(1, max(0, front))
        if share:
            shin.add([vertex.index], share, "REPLACE")
            thigh.add([vertex.index], 1 - share, "REPLACE")


def long_skirt(arm, b, bones):
    """A skirt down to the boots, with a turned band at the hem."""
    rings = [(0.17, 0.52, 0.42), (0.42, 0.485, 0.375), (0.7, 0.46, 0.335)] + SKIRT_TOP
    skirt = follow_legs(loft("longa", rings, "longa", 32), arm, LONG_SKIRT_SWING)
    follow_legs(banded("longa-barra", rings, 0.13), arm, LONG_SKIRT_SWING)
    costura.pleats(skirt, "longa-prega", (0.12, 0.33), 0.76)
    lap("longa", arm, b, bones, rings[0][0])


def dress(arm, b, bones):
    """A dress to the knees: a fitted top with cap sleeves, a sash at the waist and a skirt that opens from it."""
    waist = 1.12
    top = [(waist - 0.04, 0.262, 0.232)] + [r for r in b["torso"][:-1] if r[0] > waist]
    bind(loft("vestido.corpo", grown(top, CLOTH), "vestido"), arm, "spine")
    bind(ellipsoid("vestido.busto", [q + CLOTH for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "vestido", 12, 8), arm, "spine")
    rings = [(0.33, 0.6, 0.45), (0.5, 0.56, 0.41), (0.74, 0.485, 0.365), (0.92, 0.4, 0.33), (1.06, 0.3, 0.27), (waist + 0.02, 0.255, 0.235)]
    skirt = follow_legs(loft("vestido.saia", rings, "vestido", 32), arm, DRESS_SWING)
    follow_legs(banded("vestido-barra", rings, 0.13), arm, DRESS_SWING)
    bind(loft("vestido.faixa", [(waist - 0.1, 0.335, 0.305), (waist + 0.055, 0.3, 0.28)], "vestido-faixa"), arm, "spine")
    for side, sx in (("l", 1), ("r", -1)):
        shoulder = arm_top(b, sx)
        r = b["arm_r"] * 1.1 + CLOTH * 1.7
        bind(ellipsoid(f"vestido.manga.{side}", (r, r, r * 1.05), shoulder, "vestido", 12, 8), arm, f"upperarm.{side}")
    costura.pleats(skirt, "vestido-prega", (0.12, 0.33), 0.9)
    lap("vestido", arm, b, bones, rings[0][0])
    costura.dress(arm)


def puffed_sleeves(arm, b):
    """The plain shirt's body with sleeves gathered in a round puff, wider than the shoulder, over a tight band."""
    for side, sx in (("l", 1), ("r", -1)):
        shoulder, elbow = Vector(arm_top(b, sx)), Vector(arm_end(b, sx))
        radius = b["arm_r"] * 1.1 + CLOTH
        bind(ellipsoid(f"bufante.manga.{side}", PUFF, shoulder.lerp(elbow, 0.2) + Vector((sx * PUFF_OUT, 0, 0)), "bufante", 16, 12), arm, f"upperarm.{side}")
        bind(capsule(f"bufante.punho.{side}", shoulder.lerp(elbow, 0.6), shoulder.lerp(elbow, 1.0), radius, radius, "bufante-punho", caps=False), arm, f"upperarm.{side}")
    costura.puffed_blouse(arm)


def starter_clothes(arm, b, bones):
    """What only the women's starter wardrobe has: a sleeveless top and a skirt."""
    if not b["bust"]:
        return
    # A second shell follows the shoulders of the undershirt, leaving both arms free.
    form = b["hem"] + [r for r in b["torso"] if b["hem"][-1][0] < r[0] <= 1.6] + [(1.69, 0.275, 0.216)] + [(1.69, 0.275, 0.216)]
    bind(loft("blusa", grown(form, CLOTH), "blusa"), arm, "spine")
    bind(ellipsoid("blusa.busto", [q + CLOTH for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "blusa", 12, 8), arm, "spine")
    for side in (-1, 1):
        bind(ellipsoid(f"alca.{side}", (0.064, 0.271, 0.19), (0.235 * side, 0, 1.59), "blusa", 14, 12), arm, "spine")
    # A flared skirt. The waistband follows the hips, each half of the hem follows the nearer thigh.
    skirt = follow_legs(loft("saia", [(0.37, 0.565, 0.415), (0.45, 0.55, 0.395), (0.7, 0.495, 0.325)] + SKIRT_TOP, "saia", 32), arm)
    costura.sleeveless(arm)
    costura.pleats(skirt, "saia-prega", (0.12, 0.35), 0.76)
    lap("saia", arm, b, bones, 0.37)
    long_skirt(arm, b, bones)
    dress(arm, b, bones)
    puffed_sleeves(arm, b)


def wardrobe(arm, b, bones, places):
    head_wear(arm, places)
    # camisa: the chest and short sleeves
    # the torso's shape a cloth out, its hem flaring a little over the waist, open at the neck
    above_hem = [r for r in b["torso"][:-1] if r[0] > b["hem"][-1][0]]
    bind(loft("camisa.tronco", grown(b["hem"] + above_hem, CLOTH), "camisa"), arm, "spine")
    # its tail, just inside it and moving with the hips: where a bend or a stride brings them through the shirt, cloth shows
    tail = ellipsoid("camisa.fralda", [r + CLOTH * SHIRT_TAIL for r in b["hips"]], (0, 0, HIP_Z + 0.08), "camisa", 16, 16)
    bind(keep_above(tail, b["hem"][0][0] - SHIRT_TAIL_BELOW_HEM), arm, "hips")
    costura.neck_band(arm, grown(above_hem[-2:], CLOTH))
    costura.hem_band(arm, grown((b["hem"] + above_hem)[:2], CLOTH))
    if b["bust"]:
        # over the bust too, a shade further out than the underwear's, so the vest never shows through
        bind(ellipsoid("camisa.busto", [q + CLOTH for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "camisa", 12, 8), arm, "spine")
    # calca: the hips and both legs to the ankle
    # (thinner under the shirt: a stride never lifts them through it, and bending never bares the underwear)
    bind(keep_below(ellipsoid("calca.quadril", [r + CLOTH for r in b["hips"]], (0, 0, HIP_Z + 0.08), "calca", 16, 8), TROUSERS_TOP_Z), arm, "hips")
    bind(ellipsoid("calca.cintura", [r + CLOTH * WAIST_UNDER_SHIRT for r in b["hips"]], (0, 0, HIP_Z + 0.08), "calca", 16, 8), arm, "hips")
    # the seam over the seat in the trousers' shadow tone, up to the shirt's hem: a thin slab through the hips. Below it
    # the legs stand apart, so nothing fills the gap between them
    seat = max(r[0] for r in b["hem"])
    hz, hr = HIP_Z + 0.08, b["hips"]
    seam = keep_below(ellipsoid("calca.vinco", (0.018, hr[1] + CLOTH + 0.004, hr[2] + CLOTH - 0.005), (0, 0, hz), "calca-vinco", 8, 12), seat)
    bind(seam, arm, "hips")
    for side, sx in (("l", 1), ("r", -1)):
        ua = bones[f"upperarm.{side}"]
        top = arm_top(b, sx)
        sleeve_end = Vector(top).lerp(Vector(ua[1]), 0.62)
        # a straight open hem: one that widens stuck out as a spike on the shoulder's outline
        bind(capsule(f"camisa.manga.{side}", top, sleeve_end, b["arm_r"] * 1.1 + CLOTH * 1.4, b["arm_r"] * 1.1 + CLOTH * 1.4, "camisa", caps=False), arm, f"upperarm.{side}")
        bind(ellipsoid(f"camisa.ombro.{side}", [b["arm_r"] * 1.1 + CLOTH * 1.6] * 3, top, "camisa", 12, 8), arm, f"upperarm.{side}")
        costura.cuff(arm, side, top, ua[1], b["arm_r"] * 1.1 + CLOTH * 1.46)
        th, sh = bones[f"thigh.{side}"], bones[f"shin.{side}"]
        bind(capsule(f"calca.coxa.{side}", th[0], th[1], b["leg_r"] * 1.15 + CLOTH, b["leg_r"] + CLOTH, f"calca-perna-{side}"), arm, f"thigh.{side}")
        bind(capsule(f"calca.canela.{side}", sh[0], (sx * HIP_X, 0, ANKLE_Z + 0.12), b["leg_r"] + CLOTH, b["leg_r"] * 0.95 + CLOTH, f"calca-perna-{side}"), arm, f"shin.{side}")
        costura.rolled_hem(arm, side, (sx * HIP_X, 0, ANKLE_Z + 0.12), b["leg_r"] * 0.95 + CLOTH * 1.1)
        # each trouser leg and each boot its own slot (one colour): the line between them parts the legs and the feet,
        # which one slot drew as a single block from the front (critic 2026-12-11)
        # botas: a bigger foot and a cuff over the trousers' hem
        f = b["foot"]
        toe = -0.08 - (f[1] + CLOTH) * 0.9
        boot = ellipsoid(f"botas.pe.{side}", (f[0] + CLOTH, f[1] + CLOTH, f[2] + CLOTH), (sx * HIP_X, -0.08, f[2] * 0.85), f"botas-{side}", 12, 8)
        bind(flat_boot(boot, toe), arm, f"shin.{side}")
        # a darker sole a little wider than the boot, so the foot reads as a boot and not a bare blob
        bind(flat_boot(ellipsoid(f"botas.sola.{side}", (f[0] + CLOTH, f[1] + CLOTH * 1.6, 0.035), (sx * HIP_X, -0.08, 0.035), "botas-sola", 12, 6), toe - CLOTH * 0.6), arm, f"shin.{side}")
        bind(capsule(f"botas.cano.{side}", (sx * HIP_X, 0, ANKLE_Z), (sx * HIP_X, 0, ANKLE_Z + 0.16), b["leg_r"] * 0.95 + CLOTH * 1.5, b["leg_r"] * 0.95 + CLOTH * 1.5, f"botas-{side}"), arm, f"shin.{side}")
        costura.boot_top(arm, side, sx * (HIP_X + 0.016), ANKLE_Z + 0.11, b["leg_r"] * 0.95 + CLOTH * 1.5 + 0.004)
    costura.shirts(arm, bool(b["bust"]))
    costura.weaves(arm, b["hem"][0][0] + costura.HEM_BAND, above_hem[-1][0] - costura.NECK_BAND, arm_top(b, 1)[0])
    costura.trousers(arm, b["hem"][0][0], HIP_X + b["leg_r"] * 1.15 + CLOTH + 0.01, b["hips"][1] + CLOTH + 0.004)
    shorts(arm, b, bones)
    # chapeu: a straw hat, tipped back so the eyes show under its brim from the iso camera: a flat brim, a domed
    # crown rising above it (its own slot, a tone darker) and a thin band between them
    brim_z = HEAD_Z + HAT_BRIM_Z
    on_head(tip_back(disc("chapeu.aba", HEAD_R * HAT_BRIM_R, 0.04, (0, 0.1, brim_z), "chapeu")), arm, BRIMMED)
    crown = ellipsoid("chapeu.copa", (HEAD_R * HAT_CROWN_R, HEAD_R * HAT_CROWN_R, HAT_CROWN_H), (0, 0.1, brim_z), "chapeu-copa", 16, 12)
    on_head(tip_back(flat_top(keep_above(crown, brim_z), brim_z + HAT_CROWN_TOP)), arm, BRIMMED)
    on_head(tip_back(capsule("chapeu.fita", (0, 0.1, brim_z + 0.02), (0, 0.1, brim_z + 0.12), HEAD_R * (HAT_CROWN_R + 0.04), HEAD_R * (HAT_CROWN_R + 0.01), "chapeu-fita", 16, caps=False)), arm, BRIMMED)
    villager_wear(arm, b)
    carter_wear(arm, b, bones)
    starter_clothes(arm, b, bones)


# ---- the villagers' own pieces (Lucas 2026-12-11): new wear for the village's people, built as ordinary items so a
# player can wear them once the wardrobe and the loom unlock

LENCO_FRONT_Z = 0.22  # over HEAD_Z: the scarf's edge across the forehead, above the eyes
LENCO_NAPE_DROP = 0.5  # head radii lower at the back: it covers the head down to the nape
LENCO_FOLD = 0.07  # height of the folded edge band over the forehead
LENCO_DOT_R = 0.05
LENCO_DOT_SEAT = 0.045  # its middle over the skull: sunk in the cloth, so none stands out of the scarf's outline
# the polka dots, as (x, z) on the unit sphere of the scarf, each placed on its front and back side
LENCO_DOTS = [(0.0, 0.95), (0.45, 0.8), (-0.45, 0.8), (0.75, 0.5), (-0.75, 0.5), (0.25, 0.55), (-0.25, 0.55),
              (0.9, 0.15), (-0.9, 0.15), (0.55, 0.25), (-0.55, 0.25)]
LENCO_BUN_OUT = 0.07  # head radii over the bun it wraps
LENCO_BUN_DOTS = [(0, 72), (75, 55), (-75, 55), (130, 80), (-130, 80), (180, 50)]  # degrees around from the face, down from the top
PESCADOR_BRIM_Z = 0.52  # over HEAD_Z
APRON_TOP = 1.5  # the bib's top (just under the collar)
APRON_HEM = 0.42  # the skirt's hem, about the knee
APRON_WAIST = 1.02


def keep_above_sloped(obj, z_front, drop_back):
    """Cut a head cover flat at z_front over the forehead, its edge falling drop_back lower toward the nape."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    def floor_at(v):
        back = min(1.0, max(0.0, (v.co.y / HEAD_R + 0.3) / 1.1))
        return z_front - drop_back * back
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < floor_at(v)], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def keep_below_sloped(obj, z_front, drop_back):
    """keep_above_sloped's other side: cut a head cover flat above z_front, the cut falling drop_back toward the nape."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    def top_at(v):
        back = min(1.0, max(0.0, (v.co.y / HEAD_R + 0.3) / 1.1))
        return z_front - drop_back * back
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > top_at(v)], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


def keep_front(obj, y):
    """Keep only what is in front of depth y (an apron: the front half of a shell)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.y > y], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# The dark line round a cap's edge (units): how far it stands out of the cloth and how far down it goes.
CAP_RIM_OUT = 0.02
CAP_RIM_DROP = 0.11


def cap_rim(name, middle, width, depth, arm):
    """The line between a cap and the hair under it, a slot of its own shown only lying down (the characters' `tools`):
    seen from above, a grey cap on brown hair reads as a paler patch of hair without it."""
    x, y, z = middle
    rim = capsule(f"{name}.borda", (0, 0, z - CAP_RIM_DROP), (0, 0, z), width + CAP_RIM_OUT, width + CAP_RIM_OUT, f"{name}-borda", 22, caps=False)
    rim.data.transform(Matrix.Translation((x, y, 0)) @ Matrix.Diagonal((1, depth / width, 1, 1)))
    on_head(rim, arm, CAP)


def villager_wear(arm, b):
    # lenco: a head scarf over the hair, its edge across the forehead and lower round the back, the bun bulging under
    # it, knotted at the nape with two short tails (Lucas 2026-12-11: on the head, with the bun)
    scarf = ellipsoid("lenco", (HEAD_R + 0.07, HEAD_R * 0.95 + 0.07, HEAD_R * 0.96 + 0.06), (0, 0.03, HEAD_Z + 0.03), "lenco", 32, 28)
    scarf = keep_above_sloped(scarf, HEAD_Z + LENCO_FRONT_Z, HEAD_R * LENCO_NAPE_DROP)
    bun = ellipsoid("lenco.coque", (HEAD_R * 0.42, HEAD_R * 0.42, HEAD_R * 0.34), (0, HEAD_R * 0.36, HEAD_Z + HEAD_R * 1.02), "lenco", 14, 10)
    on_head(merged(scarf, bun), arm, SCARF)
    knot_z = HEAD_Z - HEAD_R * 0.1
    on_head(ellipsoid("lenco.no", (HEAD_R * 0.24, HEAD_R * 0.18, HEAD_R * 0.18), (0, HEAD_R * 1.1, knot_z), "lenco-no", 10, 8), arm, SCARF)
    for sx in (1, -1):
        # the tails flare out to the sides, so they show past the head in the three-quarter views too (critic r1)
        on_head(capsule(f"lenco.ponta.{sx}", (sx * HEAD_R * 0.1, HEAD_R * 1.1, knot_z), (sx * HEAD_R * 0.85, HEAD_R * 0.7, knot_z - HEAD_R * 0.75), HEAD_R * 0.14, HEAD_R * 0.08, "lenco-no", 8), arm, SCARF)
    # the folded edge across the forehead: a lighter band, the first thing that says "scarf" and not hair (critic r1)
    fold = ellipsoid("lenco.borda", (HEAD_R + 0.085, HEAD_R * 0.95 + 0.085, HEAD_R * 0.96 + 0.075), (0, 0.03, HEAD_Z + 0.03), "lenco-borda", 32, 28)
    fold = keep_above_sloped(fold, HEAD_Z + LENCO_FRONT_Z, HEAD_R * LENCO_NAPE_DROP)
    on_head(keep_front(keep_below_sloped(fold, HEAD_Z + LENCO_FRONT_Z + LENCO_FOLD, HEAD_R * LENCO_NAPE_DROP), -HEAD_R * 0.2), arm, SCARF)
    # white polka dots, the classic headscarf (critic r1): small flush marks spread over the crown and the sides
    for i, (dx, dz) in enumerate(LENCO_DOTS):
        dot = Vector((dx, 0, dz))
        surface = (dot.x * (HEAD_R + LENCO_DOT_SEAT), 0.03 + dot.y * (HEAD_R * 0.95 + LENCO_DOT_SEAT), HEAD_Z + 0.03 + dot.z * (HEAD_R * 0.96 + LENCO_DOT_SEAT))
        for sy in (-1, 1):
            p = (surface[0], 0.03 + sy * math.sqrt(max(0.0, (HEAD_R * 0.95 + LENCO_DOT_SEAT) ** 2 * (1 - (dx * dx + dz * dz)))), surface[2])
            back = min(1.0, max(0.0, (p[1] / HEAD_R + 0.3) / 1.1))
            if p[2] < HEAD_Z + LENCO_FRONT_Z + LENCO_FOLD + 2 * LENCO_DOT_R - HEAD_R * LENCO_NAPE_DROP * back:
                continue  # on or under the scarf's edge: it would float on the hair or the face
            on_head(ellipsoid(f"lenco.bolinha.{i}.{sy}", (LENCO_DOT_R,) * 3, p, "lenco-bolinha", 6, 4), arm, SCARF)
    # lenco-coque: the same scarf wrapped round a bun (over cabelo-coque's own), an item of its own: Tia Lurdinha's
    middle, radii = at(*BUN_AT), [HEAD_R * (r + LENCO_BUN_OUT) for r in BUN_R]
    on_head(ellipsoid("lenco.coque.pano", radii, middle, "lenco-coque", 20, 14), arm, SCARF)
    for i, (around, down) in enumerate(LENCO_BUN_DOTS):
        d = turned(around, down)
        p = middle + Vector([d[k] * (radii[k] - LENCO_DOT_R / 2) for k in range(3)])
        on_head(ellipsoid(f"lenco.coque.bolinha.{i}", (LENCO_DOT_R,) * 3, p, "lenco-coque-bolinha", 6, 4), arm, SCARF)
    # avental: a bib over the chest and a skirt to the knee, the front half of shells a cloth over the shirt and the
    # trousers, tied with a band round the waist (one item: pano for the venda, couro for the forge, as variants)
    out = CLOTH * 2.4
    bib_rings = [r for r in grown(b["torso"], out) if APRON_WAIST - 0.02 <= r[0] <= APRON_TOP]
    bind(keep_front(loft("avental.peito", bib_rings, "avental"), -0.04), arm, "spine")
    hx, hy = b["hips"][0] + out, b["hips"][1] + out
    skirt = [(APRON_WAIST, hx * 0.98, hy), (HIP_Z, hx * 1.06, hy * 1.08), (APRON_HEM, hx * 1.12, hy * 1.12)]
    bind(keep_front(loft("avental.saia", skirt, "avental"), -0.02), arm, "hips")
    waist = [r for r in grown(b["torso"], out + 0.012) if r[0] <= APRON_WAIST + 0.06][-1]
    bind(loft("avental.cordao", [(APRON_WAIST - 0.03, waist[1], waist[2]), (APRON_WAIST + 0.03, waist[1], waist[2])], "avental-cordao", 20, 2.4), arm, "spine")
    # the bib's straps up round the neck and a bow at the back of the waist, in the tie's colour (critic r1: show the
    # waist and the straps, or the apron reads as overalls)
    top = bib_rings[-1]
    for sx in (1, -1):
        corner = (sx * top[1] * 0.55, -top[2] * 0.9, APRON_TOP)
        bind(capsule(f"avental.alca.{sx}", corner, (sx * 0.17, -0.19, NECK_Z - 0.03), 0.045, 0.04, "avental-cordao", 8), arm, "spine")
        bind(ellipsoid(f"avental.laco.{sx}", (0.09, 0.04, 0.06), (sx * 0.08, waist[2] + 0.04, APRON_WAIST), "avental-cordao", 8, 6), arm, "spine")
        bind(capsule(f"avental.laco.ponta.{sx}", (sx * 0.03, waist[2] + 0.03, APRON_WAIST - 0.02), (sx * 0.08, waist[2] + 0.05, APRON_WAIST - 0.22), 0.03, 0.025, "avental-cordao", 8), arm, "spine")
    # chapeu-pescador: a bucket hat, a soft rounded crown and a short brim sloping down all round
    pz = HEAD_Z + PESCADOR_BRIM_Z
    crown = ellipsoid("pescador.copa", (HEAD_R * 0.8, HEAD_R * 0.8, HEAD_R * 0.62), (0, 0.06, pz), "pescador", 18, 12)
    on_head(tip_back(keep_above(crown, pz - 0.02)), arm, BRIMMED)
    on_head(tip_back(capsule("pescador.aba", (0, 0.06, pz), (0, 0.06, pz - 0.13), HEAD_R * 0.8, HEAD_R * 1.18, "pescador-aba", 20, caps=False)), arm, BRIMMED)
    # boina: a flat cap, a full soft top leaning forward over a short stiff peak above the brow
    cap_z = HEAD_Z + HEAD_R * 0.62
    top = ellipsoid("boina", (HEAD_R * 1.08, HEAD_R * 1.12, HEAD_R * 0.5), (0, -HEAD_R * 0.06, cap_z), "boina", 20, 12)
    on_head(keep_above(top, cap_z - HEAD_R * 0.22), arm, CAP)
    peak = keep_front(disc("boina.pala", HEAD_R * 0.9, 0.035, (0, -HEAD_R * 0.38, cap_z - HEAD_R * 0.2), "boina-pala", 20), -HEAD_R * 0.62)
    on_head(peak, arm, CAP)
    cap_rim("boina", (0, -HEAD_R * 0.06, cap_z), HEAD_R * 1.08, HEAD_R * 1.12, arm)



# Danilo's lantern: its cap sits this far under the hand that grips the bail's top (units), the wire this thick.
LANTERN_BAIL_RISE = 0.24
LANTERN_WIRE = 0.045
# The cap's bill dips at its tip (degrees about the body's side axis).
BONE_BILL_DIP = 4
LANTERN_GLASS = (0.22, 0.32)


def carter_wear(arm, b, bones):
    """Danilo's own pieces (Lucas 2026-12-11: drawn from the real Danilo; the critic asked for a lantern and a sack so
    he reads at night as someone coming for the box). Like the villagers' wear, reusable by players later."""
    # bone: a baseball cap, a snug round crown over the head and a long stiff bill straight out over the brow
    crown_z = HEAD_Z + HEAD_R * 0.47
    crown = ellipsoid("bone", (HEAD_R * 1.05, HEAD_R * 1.02, HEAD_R * 0.78), (0, HEAD_R * 0.02, crown_z), "bone", 22, 14)
    on_head(keep_above(crown, crown_z - HEAD_R * 0.1), arm, CAP)
    # above the brow: the drawn eyes (and the glasses) must stay clear under it
    bill_z = crown_z + HEAD_R * 0.02
    # a flat ellipsoid, not a disc: cutting a disc's back off would drop its cap faces and leave only its rim
    bill = ellipsoid("bone.aba", (HEAD_R * 0.62, HEAD_R * 0.55, 0.04), (0, -HEAD_R * 1.0, bill_z), "bone-aba", 20, 8)
    # the bill dips a little at its tip, as a worn cap's does
    bill.data.transform(Matrix.Translation((0, -HEAD_R * 0.6, bill_z)) @ Matrix.Rotation(math.radians(BONE_BILL_DIP), 4, "X") @ Matrix.Translation((0, HEAD_R * 0.6, -bill_z)))
    on_head(bill, arm, CAP)
    cap_rim("bone", (0, HEAD_R * 0.02, crown_z), HEAD_R * 1.05, HEAD_R * 1.02, arm)
    # lampiao: a small hurricane lantern carried low by its bail beside the dark trousers (critic r2-r3: a grey box at the foot, then white on the white shirt):
    # the hand grips the top of a wire arch that stands well clear of the iron cap, the lit glass under it, an iron
    # base; the game draws the flame's core at the `lampiao.chama` point (the glass's middle)
    hand = Vector(bones["forearm.l"][1])
    top = hand.z - LANTERN_BAIL_RISE
    gw, gh = LANTERN_GLASS
    arch_x = gw * 0.95
    arch = [
        capsule("lampiao.alca", (hand.x - arch_x, hand.y, hand.z), (hand.x + arch_x, hand.y, hand.z), LANTERN_WIRE, LANTERN_WIRE, "lampiao", 6),
        capsule("lampiao.alca.l", (hand.x - arch_x, hand.y, hand.z), (hand.x - arch_x, hand.y, top), LANTERN_WIRE, LANTERN_WIRE, "lampiao", 6),
        capsule("lampiao.alca.r", (hand.x + arch_x, hand.y, hand.z), (hand.x + arch_x, hand.y, top), LANTERN_WIRE, LANTERN_WIRE, "lampiao", 6),
    ]
    cap = ellipsoid("lampiao.tampa", (gw * 1.15, gw * 1.15, 0.07), (hand.x, hand.y, top), "lampiao", 12, 6)
    glass_z = top - 0.04 - gh / 2
    glass = ellipsoid("lampiao.vidro", (gw, gw, gh / 2), (hand.x, hand.y, glass_z), "lampiao-vidro", 12, 8)
    base = disc("lampiao.base", gw * 1.2, 0.06, (hand.x, hand.y, glass_z - gh / 2 - 0.03), "lampiao", 12)
    for part in (*arch, cap, glass, base):
        bind(part, arm, "forearm.l")
    point("lampiao.chama", (hand.x, hand.y, glass_z), arm, "forearm.l")
    # saco: a burlap sack slung on the back, its strap across the chest from the right shoulder to the left hip
    back = b["chest"][1] + 0.14
    bind(ellipsoid("saco", (0.3, 0.17, 0.36), (0.04, back, CHEST_Z + 0.06), "saco", 16, 10), arm, "spine")
    bind(ellipsoid("saco.boca", (0.17, 0.1, 0.07), (0.04, back, CHEST_Z + 0.42), "saco-boca", 10, 6), arm, "spine")
    # laid over the chest in short lengths: one straight bar sank into the shirt between its ends
    shoulder, hip = (-b["shoulder_x"] * 0.7, SHOULDER_Z), (shirt_ring(b, STRAP_HIP_Z)[0] * 0.92, STRAP_HIP_Z)
    path = [on_chest(b, *(p + (q - p) * i / STRAP_LENGTHS for p, q in zip(shoulder, hip))) for i in range(STRAP_LENGTHS + 1)]
    for i, (start, end) in enumerate(zip(path, path[1:])):
        bind(capsule(f"saco.alca.{i}", start, end, 0.04, 0.04, "saco-alca", 8), arm, "spine")

# ---- tools: the approved tool models (art/models/enxada|regador|semente-mao.glb, built in art units by their own
# scripts) mounted in the right hand; shown only in their cycle (character "tools"). Their anchors become points.

# The tools' pieces give anchors in density-2 art px, twice their meshes' units: they are halved here.
HERE = os.path.dirname(os.path.abspath(__file__))
# art px per unit of this model: the body is drawn this many art px tall (characters/<id>.json glb.height)
BODY_TOP = HEAD_Z + HEAD_R


def art_vec(p):
    """An atelier point (x, y up, z toward the eye) in Blender axes."""
    return Vector((p[0], -p[2], p[1]))


def mount(arm, file, grip, turn, scale, hand, points=(), markers=()):
    """Import a tool .glb, put its grip anchor in the hand turned by `turn` (a 3x3), bind it to the right forearm.
    `points` become atelier points, `markers` plain empties (a spin's centre), both given in the tool's units."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(HERE, file))
    place = Matrix.Translation(hand) @ turn.to_4x4() @ Matrix.Scale(scale, 4) @ Matrix.Translation(-art_vec(grip))
    for obj in set(bpy.data.objects) - before:
        if obj.type != "MESH":
            bpy.data.objects.remove(obj)
            continue
        obj.data.transform(place @ obj.matrix_world)
        obj.parent = None
        obj.matrix_world = Matrix.Identity(4)
        bind(obj, arm, "forearm.r")
    for name, at in points:
        point(name, place @ art_vec(at), arm, "forearm.r")
    for name, at in markers:
        marker(name, place @ art_vec(at), arm, "forearm.r")


def basis(z_to, x_to):
    """The turn that sends +z to z_to and +x toward x_to (made square to it)."""
    z = Vector(z_to).normalized()
    x = (Vector(x_to) - z * Vector(x_to).dot(z)).normalized()
    return Matrix((x, z.cross(x), z)).transposed()


# The axe is held turned on its side (Lucas 2026-12-11: "virado de lado com a lâmina voltada para a árvore"): its
# edge faces across, toward the body's right, the way the level swing travels at the hit, not down as for an
# overhead chop (its small z rolls it back level once the right arm comes in to meet the left hand)
AXE_EDGE = (-1, 0, 0.5)


def tools(arm, bones, art_per_unit):
    hand = Vector(bones["forearm.r"][1])
    unit = 1 / art_per_unit
    # enxada: the handle (its +y, Blender +z) forward and out to the right side so it reads from the front too,
    # the blade (its +x) toward the ground; giro.enxada is the socket, where the blade turns in the down view (the
    # character's "spin") so its face shows instead of a dark lump
    mount(arm, "enxada.glb", (0, 4, 0), basis((-0.55, -1.2, 0.1), (0, 0, -1)), unit * 1.15, hand,
          [("enxada.lamina", (10.0, 28.5, 0))], [("giro.enxada", (2.2, 33.0, 0))])
    # regador: upright, its spout (+x) pointing where the farmer faces; mounted tipped back REGADOR_HOLD so the can
    # stands upright while the forearm is held forward at that angle, and pours (spout down) when the forearm drops.
    # In the straight down and up views atelier turns it a quarter about the empty giro.regador (the hand), out to the
    # side (the character's "spin"), so the spout never points at the camera
    spout_front = Matrix.Rotation(math.radians(-90), 3, "Z")
    mount(arm, "regador.glb", (0, 19, 0), Matrix.Rotation(math.radians(REGADOR_HOLD), 3, "X") @ spout_front, unit * 1.05, hand,
          [("regador.bico", (15.5, 10.5, 0))])
    marker("giro.regador", hand, arm, "forearm.r")
    # machado: held like the hoe (handle forward and out to the right), turned on its side (AXE_EDGE), gripped a third
    # up the handle (the left hand takes the knob) and a little larger than the hoe so the bit is the biggest light
    # mass in hand (critic r10: a long thin handle read as a spear)
    mount(arm, "machado.glb", (0, 8, 0), basis((-0.55, -1.2, 0.1), AXE_EDGE), unit * 1.45, hand,
          [("machado.fio", (8, 28.5, 0))])
    # picareta: held like the axe, its pick (+x) toward the ground at the blow and its head across the handle
    mount(arm, "picareta.glb", (0, 4, 0), basis((-0.55, -1.2, 0.1), (0, 0, -1)), unit * 1.25, hand,
          [("picareta.ponta", (13.4, 24.0, 0))])
    # foice: the long brush hook, held the same way, its hook opening forward and down
    mount(arm, "foice.glb", (0, 4, 0), basis((-0.55, -1.2, 0.1), (0, 0, -1)), unit * 1.0, hand,
          [("foice.lamina", (13, 44, 0))])
    # vara (#420): the rod held out from the hand. Mounted pointing forward and a little down by ROD_TILT so that in the
    # fishing hold (forearm raised forward, PESCAR_HOLD) it points forward and up over the water (a negative tilt tipped
    # it back over the shoulder, away from the water), and well out to the right so the down-right view still shows it
    rod_dir = (-0.7, -math.cos(math.radians(ROD_TILT)), -math.sin(math.radians(ROD_TILT)))
    mount(arm, "vara.glb", (0, 4, 0), basis(rod_dir, (1, 0, 0)), unit * 1.1, hand, [("vara.ponta", (0, 48, 0))])
    # semente-mao: a pinch of seeds in the hand
    mount(arm, "semente-mao.glb", (0, 0, 0), Matrix.Identity(3), unit * 1.2, hand, [("semente-mao", (0, 0, 0))])


# ---- cycles (NLA tracks, one action each). Rotations are about the world axes (key_world), relative to the parent:
# about X, negative swings a hanging limb forward (toward -Y), positive leans the spine forward.

def key_lift(arm, z, frame, forward=0.0):
    pb = arm.pose.bones["hips"]
    pb.location = (0, z, -forward)  # the hips bone points up: its local y is the world's z, its local z the world's -y
    pb.keyframe_insert("location", frame=frame)


def legs_for(drop):
    """Thigh and knee angles that lower the hips by `drop` with the feet still under them on the floor."""
    a, b = HIP_Z - KNEE_Z, KNEE_Z - ANKLE_Z
    reach = max(abs(a - b) + 1e-3, a + b - drop)
    hip = math.acos(max(-1, min(1, (a * a + reach * reach - b * b) / (2 * a * reach))))
    knee = math.asin(max(-1, min(1, a * math.sin(hip) / b)))
    return -math.degrees(hip), math.degrees(hip + knee)


def pose(arm, frame, v):
    """One frame from named values: spine/head lean, each arm and forearm, hips drop (legs bend to keep the feet).

    Lying down and getting up (#214) also turn the whole body: `roll` tips it onto its side about the hips (degrees
    about the body's front-back axis), `tilt` leans it back about the hips, and `free` (0..1) hands the legs over from
    the feet-on-the-floor solve to their own `thigh.*`/`shin.*` values (sitting on the mat, legs swung up). `hat.*` slips
    a hat forward on the head and `hat.*.side` to a side.
    """
    thigh, knee = legs_for(v.get("drop", 0))
    keep = 1 - v.get("free", 0)
    thigh, knee = thigh * keep, knee * keep
    key_world(arm, "hips", (v.get("tilt", 0), v.get("roll", 0), 0), frame)
    key_world(arm, "spine", (v.get("spine", 0), 0, v.get("twist", 0)), frame)
    key_world(arm, "head", (v.get("head", 0), 0, 0), frame)
    for hat in HAT_BONES:
        key_world(arm, hat, (v.get(hat, 0), v.get(f"{hat}.side", 0), 0), frame)
    for side in ("l", "r"):
        key_world(arm, f"thigh.{side}", (thigh + v.get(f"thigh.{side}", 0), 0, 0), frame)
        key_world(arm, f"shin.{side}", (knee + v.get(f"shin.{side}", 0), 0, 0), frame)
        key_world(arm, f"upperarm.{side}", (v.get(f"arm.{side}", 0), v.get(f"army.{side}", 0), v.get(f"armz.{side}", 0)),
                  frame)
        key_world(arm, f"forearm.{side}", (v.get(f"fore.{side}", -6), 0, v.get(f"forez.{side}", 0)), frame)
    key_lift(arm, v.get("lift", 0) - v.get("drop", 0), frame)


def cycle(arm, name, frames, keys):
    action(arm, name, frames, lambda t, frame: pose(arm, frame, lerp_keys(keys, t)))


# Lying on the mat (#214): seated on the floor with the legs out in front (hips down to the mat), then rolled onto
# the side, the legs a little drawn up, the arms resting before the chest
LIE_DROP = HIP_Z - 0.16
LIE_ROLL = 88
LYING_SIT = {"free": 1, "lift": -LIE_DROP, "thigh.l": -88, "thigh.r": -88, "shin.l": 10, "shin.r": 10, "spine": 6,
             "arm.r": 25, "arm.l": 25, "fore.r": -20, "fore.l": -20}
# How a hat lies on who lies down (degrees). On the head as when standing, a straw hat was seen from under its brim, a thin
# board, and a scarf was hardly seen at all (Lucas 2026-12-25). In the hammock, seen from the face's side, it slips over the
# brow; in bed, seen from behind, over the back of the head and the side that is up.
HAT_IN_HAMMOCK = {BRIMMED: 20, SCARF: 22, CAP: 12}
HAT_IN_BED = {BRIMMED: -30, f"{BRIMMED}.side": -60, SCARF: -35, f"{SCARF}.side": -20, CAP: -20, f"{CAP}.side": -55}
LYING = {**HAT_IN_BED, "free": 1, "lift": -(HIP_Z - 0.28), "roll": LIE_ROLL, "tilt": 0, "thigh.l": -22, "thigh.r": -30, "shin.l": 30,
         "shin.r": 36, "spine": 8, "head": 6, "arm.r": -70, "fore.r": -70, "arm.l": -80, "fore.l": -60}


# The walk: each foot is planted for half the cycle and slides back under the body at an even pace (the stance), so the
# game can play the cycle at the pace where that slide matches the ground going by and the feet hold the ground; then it
# swings forward with the knee bent. The planted leg is straight, so the hips ride lowest at a foot's landing.
WALK_STRIDE_DEG = 40  # the planted thigh's swing either side of straight down, at a foot's landing and lift-off
WALK_KNEE_SWING = 55  # the swinging knee's bend at mid-swing (the foot clears the ground)
WALK_ARM_SHARE = 0.8  # each arm swings this share of the opposite leg's thigh
WALK_LEAN = 5  # a brisk walker leans a little forward
LEG_LENGTH = HIP_Z - ANKLE_Z
# The foot's reach ahead of the hip at landing (and behind it at lift-off), in model units: a step is twice it
WALK_REACH = LEG_LENGTH * math.sin(math.radians(WALK_STRIDE_DEG))


def walk_leg(phase):
    """Thigh, knee (degrees) and the hips' drop for one leg at a phase of the cycle (0 = its foot lands)."""
    if phase < 0.5:  # stance: the foot slides back at an even pace, the leg straight
        reach = WALK_REACH * (1 - 4 * phase)
        return -math.degrees(math.asin(reach / LEG_LENGTH)), 0.0, LEG_LENGTH - math.sqrt(LEG_LENGTH ** 2 - reach ** 2)
    swing = (phase - 0.5) / 0.5  # swing: the foot comes forward from behind, the knee bending up and back down
    reach = -WALK_REACH * math.cos(math.pi * swing)
    knee = WALK_KNEE_SWING * math.sin(math.pi * swing)
    return -math.degrees(math.asin(reach / LEG_LENGTH)) - knee * 0.5, knee, 0.0


def walk(arm):
    def at(t, frame):
        v = {"spine": WALK_LEAN}
        drop = 0.0
        legs = {}
        for side, offset in (("r", 0.0), ("l", 0.5)):
            thigh, knee, leg_drop = walk_leg((t + offset) % 1)
            legs[side] = thigh
            v[f"thigh.{side}"], v[f"shin.{side}"] = thigh, knee
            drop = max(drop, leg_drop)
        for side, other in (("l", "r"), ("r", "l")):
            v[f"arm.{side}"] = WALK_ARM_SHARE * legs[other]
            v[f"fore.{side}"] = -14
        v["lift"] = -drop
        pose(arm, frame, v)
    action(arm, "walk", 8, at)


# The rocar rest: the foice hangs low, its handle sloping down and a little to the side, so in the back views (where
# a tool held forward points away from the camera and climbs the screen) it never stands over the hat (critic r7)
ROCAR_REST = {"arm.r": -12, "arm.l": -12, "armz.l": -15, "fore.r": 20, "fore.l": 20, "twist": -18}

# The rod arm swung this far out to the side in every fishing key, so the rod clears the body and the hat in the
# down-right and up views (critic r3) without turning the rod itself sideways (that flattened the cast)
ROD_OUT = -25
# The fishing hold (#420): the right forearm raised forward, the rod over the water; the left hand by the hip
PESCAR_HOLD = {"arm.r": -42, "armz.r": ROD_OUT, "fore.r": -25, "arm.l": -15, "armz.l": -12, "fore.l": -30}
# The rod is mounted this many degrees below the forearm's forward line, so the hold's ~80 deg raise points it up ~75 deg
ROD_TILT = 5

# The cortar rest: the axe held in both hands, the left on the knob below the right
CORTAR_REST = {"arm.r": -20, "army.r": -29, "arm.l": 0, "army.l": 22, "armz.l": -23, "fore.l": -6}

# the portrait (character screen, Lucas 2026-12-10): drawn at PORTRAIT_ART px tall, the torso, arms and head rise one
# whole art pixel on the in-breath (the legs stay), so the breath shows and never shuffles shading below a pixel
PORTRAIT_ART = 144
BREATH_PX = (0, 0, 1, 1, 1, 1, 0, 0)


def breathe(arm):
    def at(t, frame):
        pose(arm, frame, {})
        pb = arm.pose.bones["spine"]
        step = BREATH_PX[min(len(BREATH_PX) - 1, int(round(t * len(BREATH_PX))) % len(BREATH_PX))]
        pb.location = (0, step * BODY_TOP / PORTRAIT_ART, 0)  # the spine points up: its local y is the world's z
        pb.keyframe_insert("location", frame=frame)
    action(arm, "respirar", len(BREATH_PX), at)


CYCLES = {
    # idle holds still: a breath smaller than an art pixel only reshuffles shading and edge pixels (reads as flicker)
    "idle": (4, [(0, {}), (1, {})]),
    # arar: the hoe up over the head, down into the soil in front (the hit on frame 3), back
    "arar": (6, [(0, {"arm.r": -20, "arm.l": -20, "armz.l": -15}),
                 (0.18, {"arm.r": -165, "arm.l": -160, "armz.l": -20, "fore.r": -20, "fore.l": -20, "spine": -10, "lift": 0.01}),
                 (0.5, {"arm.r": -45, "arm.l": -50, "armz.l": -18, "fore.r": -10, "spine": 22, "drop": 0.08}),
                 (0.62, {"arm.r": -40, "arm.l": -45, "armz.l": -18, "fore.r": -10, "spine": 24, "drop": 0.1}),
                 (0.82, {"arm.r": -35, "arm.l": -35, "armz.l": -16, "spine": 10, "drop": 0.03}),
                 (1, {"arm.r": -20, "arm.l": -20, "armz.l": -15})]),
    # regar: the can forward and tipped (the pour on frame 2)
    # regar: the can held forward upright (forearm at -REGADOR_HOLD), tipped to pour (the pour on frame 2) by
    # letting the forearm drop 35 degrees
    "regar": (6, [(0, {"arm.r": -30, "fore.r": -30}), (0.3, {"arm.r": -12, "fore.r": -13, "spine": 6}),
                  (0.75, {"arm.r": -10, "fore.r": -12, "spine": 8}), (1, {"arm.r": -30, "fore.r": -30})]),
    # plantar: a crouch, the hand down to the soil (the drop on frame 3)
    "plantar": (6, [(0, {"arm.r": -10}), (0.35, {"drop": 0.26, "spine": 20, "arm.r": -45, "fore.r": -10}),
                    (0.55, {"drop": 0.28, "spine": 22, "arm.r": -50, "fore.r": -5}),
                    (0.75, {"drop": 0.22, "spine": 16, "arm.r": -40}), (1, {"arm.r": -10})]),
    # cortar (Lucas 2026-12-11: like the rocar stroke, the axe turned on its side, its edge toward the tree, held in both
    # hands): the right hand a third up the handle, the left on the knob below it, two fists apart (the left arm's
    # angles are solved so the hand meets the knob on both builds; the right arm comes in, army.r, to meet it). The
    # torso winds round and the axe is drawn back behind the body, the bit up over the shoulder at hat height so the
    # stroke comes down on a diagonal (Lucas 2026-12-11: "um pouco mais na diagonal"; critic r11: never hidden), swung into the trunk straight in front at chest
    # height, the handle tipped up about 27 degrees: in the iso front views a level handle runs toward the camera and
    # draws the bit at the feet, tipped up it bites at the hands' screen height (critic r11) (the hit on frame 3, t=0.33, the game holds it), a yank to pull the bit out, then back
    "cortar": (6, [(0, CORTAR_REST),
                   (0.16, {"arm.r": -60, "army.r": -26, "armz.r": 70, "arm.l": 41, "army.l": 33, "armz.l": -24,
                           "fore.r": -20, "fore.l": -76, "spine": -6, "twist": 130, "drop": 0.08, "head": -4}),
                   (0.33, {"arm.r": -66, "army.r": -35, "arm.l": -1, "army.l": 49, "armz.l": 42, "fore.r": 10,
                           "fore.l": -27, "spine": 10, "twist": 36, "drop": 0.1}),
                   (0.5, {"arm.r": -56, "army.r": -29, "arm.l": 11, "army.l": 39, "armz.l": 52, "fore.r": 12,
                          "fore.l": -18, "spine": 6, "twist": 42, "drop": 0.08}),
                   (0.7, {"arm.r": -46, "army.r": -29, "arm.l": 9, "army.l": 33, "armz.l": 46, "fore.r": 6,
                          "fore.l": -13, "spine": 3, "twist": 40, "drop": 0.03}),
                   (1, CORTAR_REST)]),
    # minerar (Lucas 2026-12-11: like the axe, the blow stops on impact): the pickaxe raised high over the head with a
    # lean back, brought down hard onto the rock in front, the body sinking into it (the hit on frame 3, t=0.33), held on
    # the bite, then levered free and back to rest
    # (critic r1: the high frame over the head, a steep fall into the rock, a follow-through and a held bite)
    "minerar": (6, [(0, {"arm.r": -20, "arm.l": -20, "armz.l": -15}),
                    (0.16, {"arm.r": -175, "arm.l": -170, "armz.l": -20, "fore.r": -35, "fore.l": -35, "spine": -14,
                            "lift": 0.03, "head": -8}),
                    (0.33, {"arm.r": -38, "arm.l": -42, "armz.l": -18, "fore.r": 4, "fore.l": 4, "spine": 32,
                            "drop": 0.16}),
                    (0.45, {"arm.r": -32, "arm.l": -36, "armz.l": -18, "fore.r": 8, "fore.l": 8, "spine": 36,
                            "drop": 0.18}),
                    (0.7, {"arm.r": -62, "arm.l": -62, "armz.l": -17, "fore.r": -24, "fore.l": -24, "spine": 12,
                           "drop": 0.05}),
                    (1, {"arm.r": -20, "arm.l": -20, "armz.l": -15})]),
    # lancar (#420): the cast. The rod swung back over the shoulder with a lean back, held, then whipped forward over
    # the head into the hold (the line flies on frame 3, t=0.5), the body following through
    "lancar": (6, [(0, PESCAR_HOLD),
                   (0.17, {"arm.r": -100, "armz.r": ROD_OUT, "fore.r": -25, "arm.l": -25, "armz.l": -14, "spine": -10, "twist": 12,
                           "head": -6}),
                   (0.33, {"arm.r": -118, "armz.r": ROD_OUT, "fore.r": -28, "arm.l": -28, "armz.l": -14, "spine": -14, "twist": 18,
                           "head": -8}),
                   (0.5, {"arm.r": -62, "armz.r": ROD_OUT, "fore.r": -12, "arm.l": -20, "armz.l": -12, "spine": 10, "twist": -6,
                          "drop": 0.04}),
                   (0.67, {"arm.r": -14, "armz.r": ROD_OUT, "fore.r": 0, "arm.l": -15, "armz.l": -12, "spine": 16, "twist": -10,
                           "drop": 0.06}),
                   (0.83, {"arm.r": -40, "armz.r": ROD_OUT, "fore.r": -15, "arm.l": -15, "armz.l": -12, "spine": 6, "drop": 0.02}),
                   (1, PESCAR_HOLD)]),
    # pescar (#420): the line in the water, the rod held still but alive: a slow breath of the arm and the spine
    "pescar": (4, [(0, PESCAR_HOLD),
                   (0.5, {**PESCAR_HOLD, "arm.r": -46, "fore.r": -27, "spine": 2, "drop": 0.01}),
                   (1, PESCAR_HOLD)]),
    # puxar (#420): the fight, the rod hauled up and back past upright and let forward again, the weight on the back
    # foot (critic r3: the haul must read apart from the still hold)
    "puxar": (4, [(0, {**PESCAR_HOLD, "spine": -4}),
                  (0.5, {"arm.r": -95, "armz.r": ROD_OUT, "fore.r": -32, "arm.l": -30, "armz.l": -10, "fore.l": -40, "spine": -16,
                         "drop": 0.05, "head": -6}),
                  (1, {**PESCAR_HOLD, "spine": -4})]),
    # rocar (Lucas 2026-12-10: "corte como de espada", not stiff): a sword stroke in 8 frames. Weight sinks onto the
    # back foot while the torso winds round and the foice is drawn back at shoulder height to the side away from the
    # cut (critic r5: back and to the side, not raised overhead), held; one fast sweep low across the front through the
    # weeds (the cut on frame 4, t=0.375 shows there), carried on round low to the far hip (critic r7: after the cut the
    # tip never rises over the shoulder), then back to rest low
    "rocar": (8, [(0, ROCAR_REST),
                  (0.125, {"arm.r": -28, "arm.l": -26, "armz.l": -18, "fore.r": 8, "fore.l": 8, "spine": -2,
                           "twist": 38, "drop": 0.07}),
                  (0.25, {"arm.r": -22, "arm.l": -20, "armz.l": -22, "fore.r": 22, "fore.l": 22, "spine": -4,
                          "twist": 72, "drop": 0.12, "head": -4}),
                  (0.375, {"arm.r": -26, "arm.l": -22, "armz.l": -20, "fore.r": -6, "fore.l": -6, "spine": 26,
                           "twist": 4, "drop": 0.16}),
                  (0.5, {"arm.r": -20, "arm.l": -18, "armz.l": -18, "fore.r": 8, "fore.l": 8, "spine": 22, "twist": -45,
                         "drop": 0.14}),
                  (0.625, {"arm.r": -12, "arm.l": -10, "armz.l": -16, "fore.r": 16, "fore.l": 16, "spine": 16,
                           "twist": -60, "drop": 0.1}),
                  (0.75, {"arm.r": -14, "arm.l": -12, "armz.l": -16, "fore.r": 10, "fore.l": 10, "spine": 8,
                          "twist": -38, "drop": 0.05}),
                  (0.875, {"arm.r": -14, "arm.l": -12, "armz.l": -15, "fore.r": 16, "fore.l": 16, "spine": 3,
                           "twist": -22, "drop": 0.02}),
                  (1, ROCAR_REST)]),
    # catar: a deep stoop, both hands to the twigs on the ground, held while they are gathered (the pick on frame 3,
    # critic r1: show the stoop), then up with the bundle at the chest
    "catar": (6, [(0, {}),
                  (0.16, {"drop": 0.14, "spine": 24, "arm.r": -30, "arm.l": -30}),
                  (0.33, {"drop": 0.24, "spine": 38, "arm.r": -48, "arm.l": -44, "fore.r": -10, "fore.l": -10}),
                  (0.5, {"drop": 0.24, "spine": 38, "arm.r": -46, "arm.l": -42, "fore.r": -14, "fore.l": -14}),
                  (0.7, {"drop": 0.06, "spine": 8, "arm.r": -40, "arm.l": -40, "fore.r": -80, "fore.l": -80}),
                  (1, {})]),
    # colher: down, both hands on the plant, a pull up (the pull on frame 3)
    "colher": (6, [(0, {}), (0.35, {"drop": 0.2, "spine": 30, "arm.r": -40, "arm.l": -40}),
                   (0.55, {"drop": 0.06, "spine": -8, "arm.r": -70, "arm.l": -70, "fore.r": -40, "fore.l": -40}),
                   (0.8, {"lift": 0.03, "spine": -6, "arm.r": -8, "arm.l": -8, "fore.r": -120, "fore.l": -120}), (1, {})]),
    # falar (Lucas 2026-12-10, the farm-creation talk): a loop while a line types out. The left arm (the one nearest the
    # camera when the speaker faces down-right) swings out of the body's outline (side.l raises it sideways), opens and
    # holds (the long frames in the character's durations) while the head tips; then the right hand answers with a
    # smaller beat. At game size (~35 px) only moves several art px outside the silhouette read (critic r1).
    "falar": (8, [(0, {"arm.l": -20, "fore.l": -40, "arm.r": -8, "fore.r": -20}),
                  (0.25, {"arm.l": -45, "army.l": -70, "fore.l": -25, "armz.l": 30, "head": 10, "spine": -4}),
                  (0.375, {"arm.l": -50, "army.l": -78, "fore.l": -20, "armz.l": 35, "head": 10, "spine": -4}),
                  (0.55, {"arm.l": -25, "fore.l": -45, "head": -2, "arm.r": -20, "fore.r": -40}),
                  (0.75, {"arm.l": -15, "fore.l": -30, "arm.r": -40, "army.r": 35, "fore.r": -45, "head": -8}),
                  (1, {"arm.l": -20, "fore.l": -40, "arm.r": -8, "fore.r": -20})]),
    # concordar: played once by the one listening when a line ends: a nod that bobs the whole body a little (it must
    # read from behind too, where the face is hidden), both hands opening low at the sides, back to rest
    # bater (#214): facing a door, the right fist raised to head height and two knocks (the forearm snaps forward on
    # frames 2 and 4, events "toc"), quick and friendly, then back to rest
    # (the sheet shows frame k at t = (k - 1) / frames, frames 0 and 1 both at t = 0: keys below sit on those times)
    "bater": (6, [(0, {"arm.r": -82, "fore.r": -100, "armz.r": 8, "spine": 2, "head": -4}),
                  (0.167, {"arm.r": -94, "fore.r": -42, "armz.r": 8, "spine": -4}),
                  (0.333, {"arm.r": -82, "fore.r": -100, "armz.r": 8, "spine": 2}),
                  (0.5, {"arm.r": -94, "fore.r": -42, "armz.r": 8, "spine": -4}),
                  (0.667, {"arm.r": -50, "fore.r": -70, "armz.r": 6}),
                  (1, {})]),
    # deitar (#214, #210): crouches, sits on the mat's edge, leans back onto an elbow and rolls onto the side, reaches
    # down and pulls the blanket up (event "coberta" on frame 6); the last frame is the lying pose, held while asleep.
    # The client plays it facing along the mat (#218), where the body lies along a screen diagonal.
    "deitar": (8, [(0, {}),
                   (0.125, {"drop": 0.3, "spine": 22, "arm.r": -30, "arm.l": -30}),
                   (0.25, LYING_SIT),
                   (0.375, {**LYING_SIT, "roll": 30, "tilt": -30, "thigh.l": -60, "thigh.r": -60, "shin.l": 20,
                            "shin.r": 20, "arm.l": 30, "armz.l": -45, "fore.l": -60}),
                   (0.5, {**LYING, "roll": 75, "arm.l": -20, "fore.l": -60, "arm.r": -20, "fore.r": -10}),
                   (0.625, {**LYING, "arm.r": -110, "fore.r": -60}),
                   (0.75, LYING),
                   (1, LYING)]),
    # acordar (#214, #210): from the lying pose the blanket is thrown back (event "descoberta" on frame 1), the farmer
    # sits up, stretches both arms up and out with the chest open and the chin up, yawning (frames 3 to 5, event
    # "bocejo" on frame 3), then steps down beside the mat and stands at rest
    "acordar": (8, [(0, LYING),
                    (0.125, {**LYING_SIT, "roll": 40, "tilt": -20, "arm.r": -160, "fore.r": -20, "spine": -4}),
                    (0.25, {**LYING_SIT, "spine": -14, "head": -22, "arm.r": -140, "arm.l": -140, "fore.r": -25,
                            "fore.l": -25}),
                    (0.375, {**LYING_SIT, "spine": -18, "head": -28, "arm.r": -168, "arm.l": -168, "fore.r": -15,
                             "fore.l": -15}),
                    (0.5, {**LYING_SIT, "spine": -18, "head": -28, "arm.r": -168, "arm.l": -168, "fore.r": -15,
                           "fore.l": -15}),
                    (0.625, {"drop": 0.3, "spine": 20, "arm.r": -30, "arm.l": -30}),
                    (0.75, {}),
                    (1, {})]),
    "concordar": (6, [(0, {}), (0.3, {"head": 38, "spine": 12, "drop": 0.1, "arm.r": -25, "arm.l": -25, "army.r": 25,
                                      "army.l": -25, "fore.r": -35, "fore.l": -35}),
                      (0.55, {"head": -6, "lift": 0.02, "arm.r": -15, "arm.l": -15, "army.r": 15, "army.l": -15}),
                      (0.8, {"head": 26, "spine": 6, "drop": 0.05, "arm.r": -10, "arm.l": -10}), (1, {})]),
}


def sit(arm):
    """Match the seat angle of movimento-cadeira-de-balanco. Hold frame zero on a fixed bench."""
    angles = [0, 4, 6, 7, 6, 4, 0, -4, -6, -7, -6, -4]

    def at(t, frame):
        tilt = angles[round(len(angles) * t) % len(angles)]
        v = {"free": 1, "tilt": tilt, "spine": 3, "head": -3, "lift": -0.31}
        for side in ("l", "r"):
            v[f"thigh.{side}"] = -89
            v[f"shin.{side}"] = 83
            v[f"arm.{side}"] = -23
            v[f"fore.{side}"] = -20
        pose(arm, frame, v)

    action(arm, "sentar", len(angles), at)


def relax(arm):
    """Rock around the long axis of the hammock. The two ends lift head and feet."""
    angles = [0, 6, 10, 11, 10, 6, 0, -6, -10, -11, -10, -6]

    def at(t, frame):
        sway = angles[round(t * len(angles)) % len(angles)]
        v = dict(HAT_IN_HAMMOCK, free=1, tilt=-67, spine=8, head=24, roll=sway, lift=-0.19)
        for side in ("l", "r"):
            v[f"thigh.{side}"] = -42
            v[f"shin.{side}"] = 15
            v[f"arm.{side}"] = -9
            v[f"fore.{side}"] = -38
        pose(arm, frame, v)
    action(arm, "deitar-rede", len(angles), at)


def swing(arm):
    """Straddle the tyre and hold the rope, kicking on the forward arc."""
    angles = [0, 4, 7, 8, 7, 4, 0, -4, -7, -8, -7, -4]

    def at(t, frame):
        angle = angles[round(t * len(angles)) % len(angles)]
        v = dict(free=1, tilt=angle * 0.65, spine=-5, head=-6, lift=-0.26)
        for side in ("l", "r"):
            v[f"thigh.{side}"] = -86 - angle
            v[f"shin.{side}"] = 55 - 3 * angle
            v[f"arm.{side}"] = -78
            v[f"fore.{side}"] = -38
            v[f"armz.{side}"] = -37 if side == "l" else 37
        pose(arm, frame, v)
    action(arm, "balançar", len(angles), at)


def climb(arm):
    """Repeat frames 0..7 along the ladder, then switch to the outward direction and wave."""
    def at(t, frame):
        i = round(t * 20)
        v = dict(free=1, spine=-10, head=18)
        if i < 8:
            for side, sign in (("l", 1), ("r", -1)):
                phase = math.cos(i * math.pi / 4) * sign
                v[f"thigh.{side}"] = -39 - 34 * phase
                v[f"shin.{side}"] = 48 + 40 * phase
                v[f"arm.{side}"] = -119 + 34 * phase
                v[f"fore.{side}"] = -31
        else:
            progress = min(1, (i - 8) / 4)
            v = {"free": 1, "arm.r": -12 * progress, "army.r": 111 * progress,
                 "fore.r": -20 * progress, "head": -6 * progress}
        pose(arm, frame, v)
        if i >= 8:
            key_world(arm, "forearm.r", (0, (55 + 34 * math.sin((i - 12) * math.pi / 2)) * progress, 0), frame)
    action(arm, "subir", 20, at)


def patricia(arm, bones):
    # The checked oversleeves are separate so every existing shirt keeps its short cut.
    bind(box("bib", (0.48, 0.09, 0.47), (0, -0.34, 1.18), "jeans"), arm, "spine")
    bind(box("pocket", (0.27, 0.04, 0.15), (0, -0.397, 1.22), "bolso"), arm, "spine")
    bind(ellipsoid("seat", (0.49, 0.34, 0.34), (0, 0, 0.87), "jeans", 16, 10), arm, "hips")
    for side, sx in (("l", 1), ("r", -1)):
        upper, lower = f"upperarm.{side}", f"forearm.{side}"
        elbow, hand = map(Vector, bones[lower][:2])
        cuff = elbow.lerp(hand, 0.68)
        bind(capsule("sleeve", bones[upper][0], elbow, 0.19, 0.18, "flanela"), arm, upper)
        bind(capsule("forearm", elbow, cuff, 0.18, 0.15, "flanela", caps=False), arm, lower)
        # Keep the two-pixel check legible on curved arms where the texture foreshortens.
        checks = None
        for row in range(4):
            for col in range(row % 2, 10, 2):
                angle = col * math.tau / 10
                centre = Vector(bones[upper][0]).lerp(elbow, (row + 0.5) * 0.125 / ELBOW_DROP)
                centre += Vector((math.sin(angle) * 0.188, -math.cos(angle) * 0.188, 0.10))
                check = box("check", (0.121, 0.036, 0.125), centre, "xadrez")
                check.data.transform(Matrix.Translation(centre) @ Matrix.Rotation(angle, 4, "Z") @ Matrix.Translation(-centre))
                checks = check if checks is None else merged(checks, check)
        bind(checks, arm, upper)
        bind(capsule("roll", elbow.lerp(hand, 0.45), cuff, 0.193, 0.193, "punho"), arm, lower)
        x = sx * HIP_X
        bind(box("strap", (0.105, 0.08, 0.39), (x, -0.339, 1.53), "jeans"), arm, "spine")
        bind(box("button", (0.08, 0.04, 0.08), (x, -0.4, 1.38), "rebite"), arm, "spine")
        thigh, shin = f"thigh.{side}", f"shin.{side}"
        hip, knee = bones[thigh][:2]
        denim = f"jeans-{side}"
        bind(capsule("thigh", hip, knee, 0.22, 0.204, denim), arm, thigh)
        bind(capsule("shin", knee, (x, 0, ANKLE_Z + 0.15), 0.205, 0.196, denim, caps=False), arm, shin)
        bind(box("rip", (0.18, 0.04, 0.06), (x, -0.205, KNEE_Z + 0.08), "fiapo"), arm, thigh)
        bind(box("thread", (0.06, 0.035, 0.055), (x + sx * 0.05, -0.202, KNEE_Z + 0.03), "fiapo"), arm, thigh)

    # Intake, hold, double over into the raised sleeve, step back and settle.
    poses = [{}, {"spine": -7, "head": -11, "arm.r": -34, "fore.r": -50},
             {"spine": -16, "head": -17, "arm.r": -49, "fore.r": -66, "arm.l": 20},
             {"spine": 36, "head": 15, "drop": 0.17, "arm.r": -72, "fore.r": -68, "arm.l": -36},
             {"spine": 10, "head": 6, "thigh.l": 24, "shin.l": 8, "arm.r": -58, "fore.r": -38},
             {"spine": -3, "arm.r": -10}, {}]
    action(arm, "espirrar", 6, lambda t, frame: pose(arm, frame, poses[frame - 1]))



# The low seat and the wooden milk pail are tools for this cycle only. Both stay
# on the floor while the hands alternate. The hips have a fixed drop throughout.
def milking(arm):
    drop = 0.34

    def prop(obj):
        obj.data.transform(Matrix.Translation((0, 0, drop)))
        bind(obj, arm, "hips")

    wood = "banco-ordenha"
    prop(disc("assento-ordenha", 0.41, 0.09, (0, 0.12, 0.30), wood))
    for x in (-0.23, 0.23):
        for y in (-0.10, 0.34):
            prop(capsule("pe-ordenha", (x * 1.18, y * 1.18, 0.035), (x, y, 0.29), 0.046, 0.057, wood))
    centre = -0.89
    prop(capsule("balde", (0, centre, 0.01), (0, centre, 0.40), 0.20, 0.25, "balde", caps=False))
    for z, radius in [(0.065, 0.218), (0.346, 0.255)]:
        prop(disc("aro", radius, 0.047, (0, centre, z), "balde-aro"))
    prop(disc("leite", 0.213, 0.025, (0, centre, 0.397), "balde-leite"))

    def at(t, frame):
        i = (frame - 1) % 6
        pull = [0, 0.25, 1, 0, 0.25, 1][i]
        v = {"free": 1, "lift": -drop, "spine": 19 + 4 * pull, "head": -5,
             "twist": (1 if i < 3 else -1) * 5 * pull}
        for side in ("l", "r"):
            active = (side == "r") == (i < 3)
            v[f"thigh.{side}"] = -88
            v[f"shin.{side}"] = 83
            v[f"arm.{side}"] = -67 + (23 * pull if active else 0)
            v[f"fore.{side}"] = -32 + (12 * pull if active else 0)
            v[f"army.{side}"] = 15 if side == "l" else -15
        pose(arm, frame, v)

    action(arm, "ordenhar", 6, at)


# ---- on horseback (#888). The horse is a sheet of its own (cavalo.py): the game lays the rider's `assento` as they sit still
# (`montado`) on the horse's `sela`, frame by frame, so the horse carries the bounce and these cycles only what the rider's body
# does over it.

# Where the thigh and the shin of who sits astride point: out from the body, ahead, up
ASTRIDE_THIGH = (0.74, 0.42, -0.52)
ASTRIDE_SHIN = (0.16, -0.14, -1.0)
# The hands together over the withers, holding the reins
REINS = {"arm.r": -30, "arm.l": -30, "army.r": -14, "army.l": 14, "fore.r": -36, "fore.l": -36}


def leg_way(side, out, ahead, up):
    return Vector(((1 if side == "l" else -1) * out, -ahead, up)).normalized()


def key_leg(arm, side, frame, thigh, shin):
    """Point a leg's two bones along `thigh` and `shin` (out, ahead, up), the foot still turned the way the body faces."""
    down = Vector((0, 0, -1))
    turn = down.rotation_difference(leg_way(side, *thigh))
    knee = turn.inverted() @ down.rotation_difference(leg_way(side, *shin))
    for bone, rot in ((f"thigh.{side}", turn), (f"shin.{side}", knee)):
        rest = arm.data.bones[bone].matrix_local.to_quaternion()
        pb = arm.pose.bones[bone]
        pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = rest.inverted() @ rot @ rest
        pb.keyframe_insert("rotation_quaternion", frame=frame)


def astride(arm, frame, v, rise=0.0):
    """Sitting astride, risen `rise` off the saddle: the knees and feet stay where they hold the horse."""
    pose(arm, frame, {**REINS, "free": 1, **v, "lift": v.get("lift", 0) + rise})
    out, ahead, up = ASTRIDE_THIGH
    for side in ("l", "r"):
        key_leg(arm, side, frame, (out, ahead, up - rise / (HIP_Z - KNEE_Z)), ASTRIDE_SHIN)


# One beat of the horse in each frame's fall and rise: (off the saddle, spine, head, arms)
TROT = [(0.0, 9, 2, 4), (0.05, 6, -2, 0), (0.09, 3, -3, -5), (0.04, 6, 1, 0)]
GALLOP = [(0.05, 20, -8, -4), (0.1, 24, -12, -10), (0.09, 28, -14, -14), (0.04, 23, -9, -6)]


# Getting on: hands to the saddle, down, a leap, the legs over it, sat down hard, settled. The poses only: the game
# carries the farmer from the ground to the saddle, so the leap fits a pony and a tall horse alike. The legs open to both
# sides, so it reads from whichever side one gets on; backwards it is getting off.
LEAP = [({"arm.r": -72, "arm.l": -72, "fore.r": -24, "fore.l": -24, "drop": 0.05, "spine": 5}, None),
        ({"arm.r": -58, "arm.l": -58, "fore.r": -40, "fore.l": -40, "drop": 0.24, "spine": 20, "head": -10}, None),
        ({"arm.r": -104, "arm.l": -104, "fore.r": -8, "fore.l": -8, "spine": -6, "head": -12}, ((0.12, -0.3, -1.0), (0.05, -0.55, -1.0))),
        ({"arm.r": -34, "arm.l": -34, "fore.r": -14, "fore.l": -14, "spine": 16, "head": 2}, ((1.0, 0.2, -0.18), (0.62, -0.1, -0.8))),
        ({"arm.r": -14, "arm.l": -14, "fore.r": -46, "fore.l": -46, "spine": 17, "head": 9, "lift": -0.05}, (ASTRIDE_THIGH, ASTRIDE_SHIN)),
        ({**REINS, "spine": -4, "head": -4}, (ASTRIDE_THIGH, ASTRIDE_SHIN))]


# Blowing the whistle that calls the horse: the hand to the mouth, chest full, blown with the whole body, twice
AT_MOUTH = {"arm.r": -84, "army.r": 40, "fore.r": -96, "arm.l": 6}
WHISTLE = [{"arm.r": -40, "army.r": 10, "fore.r": -50}, {**AT_MOUTH, "spine": -9, "head": -10}, {**AT_MOUTH, "spine": 7, "head": 2, "arm.l": 18, "drop": 0.05},
           {**AT_MOUTH, "spine": -7, "head": -8}, {**AT_MOUTH, "spine": 8, "head": 3, "arm.l": 20, "drop": 0.05}, {"arm.r": -44, "army.r": 10, "fore.r": -54}]


# Eating a dish (Lucas 2026-12-29): held at the chest, a dip, tossed up, watched as it turns in the air, caught, one bite with the
# whole head, chewed with the eyes shut. Both hands do the same, so facing the viewer the game holds the dish between them.
def both(arm_v, fore, out=0, side=0, **v):
    """The two arms alike: `arm_v` and `fore` forward, `out` away from the body, `side` in toward the middle."""
    hands = {"arm.r": arm_v, "arm.l": arm_v, "fore.r": fore, "fore.l": fore, "army.r": -out, "army.l": out, "armz.r": side, "armz.l": -side}
    return {**hands, **v}


EAT = [both(-34, -66, side=12, head=14, spine=3),
       both(-14, -44, side=10, head=18, spine=12, drop=0.13),
       both(-128, -22, side=6, head=-20, spine=-9, lift=0.04),
       both(-72, -46, out=16, head=-24, spine=-6, drop=0.03),
       both(-54, -72, side=12, head=-6, spine=4, drop=0.1),
       both(-52, -74, side=13, head=17, spine=9, drop=0.05),
       both(-24, -92, side=20, head=-6, spine=-3),
       both(-22, -88, side=20, head=8, spine=2, drop=0.05),
       both(-24, -92, side=20, head=-6, spine=-3)]


def cupped(arm_v, fore, side, **v):
    """The two arms alike with the forearms turned in by `side`, so the hands meet in front of the body."""
    return {**both(arm_v, fore, side=side), "forez.r": side, "forez.l": -side, **v}


# Throwing the good luck powder on a friend's plant (#359): a wish over the hands joined under the chin, the head bowed and
# the eyes shut, a dip, then both hands thrown out over the plant, watched as the powder falls. The hands never pass over
# the face: from the side they read as a long nose.
BLESS = [cupped(-26, -100, 24, head=6, spine=2),
         cupped(-30, -114, 27, head=20, spine=6, drop=0.03),
         cupped(-10, -84, 25, head=22, spine=16, drop=0.16),
         cupped(-54, -62, 20, head=-4, spine=0, lift=0.03),
         cupped(-64, -28, 24, head=-8, spine=-1, lift=0.05),
         cupped(-60, -36, 18, head=-2, spine=6, drop=0.02),
         cupped(-40, -30, 6, head=8, spine=5, drop=0.02),
         both(-14, -16, out=8)]


def leap(arm, frame):
    v, legs = LEAP[frame - 1]
    pose(arm, frame, {**v, "free": 1 if legs else 0})
    for side in ("l", "r"):
        if legs:
            key_leg(arm, side, frame, *legs)


def riding(arm):
    """`montar` onto it, `montado` still in the saddle, `trotar` up and down with each beat, `galopar` leaning over the neck.
    And the other cycles played once from their first pose to their last."""
    # played once, first pose to last: one frame shorter than its poses
    action(arm, "montar", len(LEAP) - 1, lambda t, frame: leap(arm, frame))
    action(arm, "apitar", len(WHISTLE) - 1, lambda t, frame: pose(arm, frame, WHISTLE[frame - 1]))
    action(arm, "comer", len(EAT) - 1, lambda t, frame: pose(arm, frame, EAT[frame - 1]))
    action(arm, "jogar-pozinho", len(BLESS) - 1, lambda t, frame: pose(arm, frame, BLESS[frame - 1]))
    action(arm, "montado", 1, lambda t, frame: astride(arm, frame, {}))
    for name, beat in (("trotar", TROT), ("galopar", GALLOP)):
        def at(t, frame, keys=beat):
            rise, spine, head, arms = keys[(frame - 1) % len(keys)]
            astride(arm, frame, {"spine": spine, "head": head, "arm.r": REINS["arm.r"] + arms, "arm.l": REINS["arm.l"] + arms}, rise)
        action(arm, name, len(beat), at)
    start_at_zero(arm, ("montar", "apitar", "comer", "jogar-pozinho", "montado", "trotar", "galopar"))


def start_at_zero(arm, names):
    """rig.action keys from frame 1, which leaves one still frame before a clip: these start at 0, so frame n shows key n."""
    for name in names:
        for strip in arm.animation_data.nla_tracks[name].strips:
            strip.frame_start -= 1
            strip.frame_end -= 1


def build(name, b):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bones = bones_of(b)
    arm = armature(bones)
    places = base_body(arm, b, bones)
    wardrobe(arm, b, bones, places)
    if name == "mulher":
        patricia(arm, bones)
    else:
        guilherme(arm, b, bones, places, arm_top, CLOTH)
    tools(arm, bones, b["height_art"] / BODY_TOP)
    point("assento", (0, 0, HIP_Z - 0.19), arm, "hips")
    sit(arm)
    relax(arm)
    swing(arm)
    point("escada", (0, 0, 0), arm, "hips")
    climb(arm)
    for cname, (frames, keys) in CYCLES.items():
        cycle(arm, cname, frames, keys)
    walk(arm)
    breathe(arm)
    milking(arm)
    riding(arm)
    export_rigged(os.path.join(out_dir(), f"{name}.glb"))


if __name__ == "__main__":
    for body_name, build_values in BUILDS.items():
        build(body_name, build_values)
