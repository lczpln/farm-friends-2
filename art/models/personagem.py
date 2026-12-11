"""The player's bodies in Blender (run by `mlab blender`, never by the game): `homem` and `mulher`, chibi farmers on
one skeleton, with every item they may wear and every tool they hold as meshes bound to the same bones.

    MLAB blender art/models/personagem.py --out art/models/      -> homem.glb, mulher.glb

Atelier draws each .glb as a character (characters/<id>.json "glb"): the bare body is the slots no item owns, each item
of wear/<id>.json owns its "slots" and is drawn as a paperdoll layer, each tool shows only in its cycle. Material slots
are named after what they are; the character file maps them to palette colours.
Blender axes: +Z up, -Y front (the face), +X the body's left. The origin is the floor between the feet.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import (action, armature, bind, capsule, disc, ellipsoid, export_rigged, key_world, lerp_keys,  # noqa: E402
                 marker, out_dir, point)

# ---- the two builds, in head heights (a head is 1 unit tall: the body is about 2.9 heads, as the approved drawn one)

BUILDS = {
    # homem: broad shoulders over narrow hips (a wedge); mulher: narrow shoulders, wide hips and a slight bust (an hourglass)
    "homem": dict(shoulder_x=0.47, chest=(0.46, 0.31, 0.43), hips=(0.33, 0.27, 0.25), arm_r=0.13, leg_r=0.16,
                  hand=0.15, foot=(0.14, 0.22, 0.09), bust=None, height_art=48),
    "mulher": dict(shoulder_x=0.35, chest=(0.35, 0.27, 0.41), hips=(0.42, 0.31, 0.28), arm_r=0.11, leg_r=0.155,
                   hand=0.14, foot=(0.13, 0.2, 0.085), bust=(0.25, 0.11, 0.1), height_art=46),
}

HEAD_R = 0.5
HEAD_Z = 2.3
NECK_Z = 1.78
SHOULDER_Z = 1.66
CHEST_Z = 1.28
HIP_Z = 0.78
HIP_X = 0.17
KNEE_Z = 0.4
ANKLE_Z = 0.08
ELBOW_DROP = 0.36
HAND_DROP = 0.72
# The forearm's angle (forward, degrees) while holding the can upright; the pour drops it by about 35 (critic: 32-38).
REGADOR_HOLD = 60
# The face turns up toward the iso camera (30 deg down), as the drawn body's pitch 20: otherwise the brow hides the eyes.
FACE_PITCH = 22
# A worn item lies this far over what it covers (units), so it wins the depth test everywhere it should show.
CLOTH = 0.035


def keep_above(obj, z):
    """Cut a mesh flat below height z (a fringe above the eyes, a sleeve's hem)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < z], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


# ---- skeleton

def bones_of(b):
    sx_ = b["shoulder_x"]
    bones = {
        "hips": ((0, 0, HIP_Z - 0.05), (0, 0, HIP_Z + 0.25), None),
        "spine": ((0, 0, HIP_Z + 0.25), (0, 0, NECK_Z), "hips"),
        "head": ((0, 0, NECK_Z), (0, 0, HEAD_Z + HEAD_R), "spine"),
    }
    for side, sx in (("l", 1), ("r", -1)):
        elbow = (sx * (sx_ + 0.05), 0, SHOULDER_Z - ELBOW_DROP)
        bones[f"upperarm.{side}"] = ((sx * sx_, 0, SHOULDER_Z), elbow, "spine")
        bones[f"forearm.{side}"] = (elbow, (sx * (sx_ + 0.07), 0, SHOULDER_Z - HAND_DROP), f"upperarm.{side}")
        bones[f"thigh.{side}"] = ((sx * HIP_X, 0, HIP_Z), (sx * HIP_X, 0, KNEE_Z), "hips")
        bones[f"shin.{side}"] = ((sx * HIP_X, 0, KNEE_Z), (sx * HIP_X, 0, ANKLE_Z), f"thigh.{side}")
    return bones


HEAD_TILT = Matrix.Translation((0, 0, HEAD_Z)) @ Matrix.Rotation(math.radians(-FACE_PITCH), 4, "X") @ Matrix.Translation((0, 0, -HEAD_Z))


HAT_TIP = 20
EYE_X = 0.1
EYE_Z = -0.13
EYE_R = (0.085, 0.09, 0.12)
HAT_BRIM_Z = 0.47
HAT_CROWN_H = 0.5


def tip_back(obj):
    """Tip a hat back about the head's middle."""
    obj.data.transform(Matrix.Translation((0, 0, HEAD_Z)) @ Matrix.Rotation(math.radians(HAT_TIP), 4, "X") @ Matrix.Translation((0, 0, -HEAD_Z)))
    return obj


def on_head(obj, arm):
    obj.data.transform(HEAD_TILT)
    return bind(obj, arm, "head")


# ---- the bare body (neutral cotton underwear: a family game)

def base_body(arm, b, bones):
    # the head is its own slot: the character's drawn face (approved option A) is laid on its pixels per direction,
    # placed by the empties face.mid and face.front
    on_head(ellipsoid("cabeca", (HEAD_R, HEAD_R * 0.95, HEAD_R * 0.96), (0, 0, HEAD_Z), "cabeca", 20, 14), arm)
    for sx in (1, -1):
        on_head(ellipsoid(f"orelha.{sx}", (0.06, 0.08, 0.11), (sx * HEAD_R * 0.97, 0.02, HEAD_Z - 0.06), "cabeca", 8, 6), arm)
    marker("face.mid", HEAD_TILT @ Vector((0, 0, HEAD_Z)), arm, "head")
    marker("face.front", HEAD_TILT @ Vector((0, -HEAD_R * 0.95, HEAD_Z)), arm, "head")
    # the eyes in 3D (Lucas 2026-12-09), one slot each: the model places and hides them, atelier's glb.stamps draws each
    # as a crisp pixel eye over the pixels it covers (the character's glb.stamps)
    for side, sx in (("e", 1), ("d", -1)):
        on_head(ellipsoid(f"olho.{side}", EYE_R, (sx * EYE_X, -HEAD_R * 0.9, HEAD_Z + EYE_Z), f"olho-{side}", 10, 8), arm)
    on_head(ellipsoid("nariz", (0.06, 0.06, 0.06), (0, -HEAD_R * 0.97, HEAD_Z - 0.2), "cabeca", 8, 6), arm)
    bind(capsule("pescoco", (0, 0, NECK_Z - 0.1), (0, 0, HEAD_Z - 0.3), 0.14, 0.13, "pele"), arm, "spine")
    bind(ellipsoid("tronco", b["chest"], (0, 0, CHEST_Z), "pele", 16, 10), arm, "spine")
    bind(ellipsoid("quadril", b["hips"], (0, 0, HIP_Z + 0.08), "pele", 16, 8), arm, "hips")
    if b["bust"]:
        bind(ellipsoid("busto", b["bust"], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "pele", 12, 8), arm, "spine")
    # underwear in two small pieces of a plain neutral: a short vest over the chest, shorts over the hips
    vest = keep_above(ellipsoid("roupa.cima", [q + CLOTH * 0.5 for q in b["chest"]], (0, 0, CHEST_Z), "roupa-cima", 16, 12), CHEST_Z - 0.12)
    bind(vest, arm, "spine")
    if b["bust"]:
        bind(ellipsoid("roupa.busto", [q + CLOTH * 0.5 for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "roupa-cima", 12, 8), arm, "spine")
    bind(ellipsoid("roupa.baixo", [q + CLOTH * 0.5 for q in b["hips"]], (0, 0, HIP_Z + 0.08), "roupa-baixo", 16, 8), arm, "hips")
    for side, sx in (("l", 1), ("r", -1)):
        ua, fa = bones[f"upperarm.{side}"], bones[f"forearm.{side}"]
        bind(capsule(f"braco.{side}", ua[0], ua[1], b["arm_r"] * 1.15, b["arm_r"], "pele"), arm, f"upperarm.{side}")
        bind(capsule(f"antebraco.{side}", fa[0], fa[1], b["arm_r"], b["arm_r"] * 0.9, "pele"), arm, f"forearm.{side}")
        bind(ellipsoid(f"mao.{side}", (b["hand"], b["hand"] * 0.95, b["hand"] * 1.1), fa[1], "pele", 10, 8), arm, f"forearm.{side}")
        th, sh = bones[f"thigh.{side}"], bones[f"shin.{side}"]
        bind(capsule(f"coxa.{side}", th[0], th[1], b["leg_r"] * 1.15, b["leg_r"], "pele"), arm, f"thigh.{side}")
        bind(capsule(f"canela.{side}", sh[0], sh[1], b["leg_r"], b["leg_r"] * 0.85, "pele"), arm, f"shin.{side}")
        f = b["foot"]
        bind(ellipsoid(f"pe.{side}", f, (sx * HIP_X, -0.07, f[2] * 0.85), "pele", 10, 6), arm, f"shin.{side}")


# ---- what it may wear: each item its own slot, a shell a little over what it covers

def wardrobe(arm, b, bones):
    # camisa: the chest and short sleeves
    bind(ellipsoid("camisa.tronco", [r + CLOTH for r in b["chest"]], (0, 0, CHEST_Z + 0.01), "camisa", 16, 10), arm, "spine")
    if b["bust"]:
        # over the bust too, a shade further out than the underwear's, so the vest never shows through
        bind(ellipsoid("camisa.busto", [q + CLOTH for q in b["bust"]], (0, -b["chest"][1] * 0.72, CHEST_Z + 0.12), "camisa", 12, 8), arm, "spine")
    # calca: the hips and both legs to the ankle
    bind(ellipsoid("calca.quadril", [r + CLOTH for r in b["hips"]], (0, 0, HIP_Z + 0.08), "calca", 16, 8), arm, "hips")
    for side, sx in (("l", 1), ("r", -1)):
        ua = bones[f"upperarm.{side}"]
        sleeve_end = Vector(ua[0]).lerp(Vector(ua[1]), 0.6)
        bind(capsule(f"camisa.manga.{side}", ua[0], sleeve_end, b["arm_r"] * 1.15 + CLOTH * 1.6, b["arm_r"] + CLOTH * 1.6, "camisa"), arm, f"upperarm.{side}")
        th, sh = bones[f"thigh.{side}"], bones[f"shin.{side}"]
        bind(capsule(f"calca.coxa.{side}", th[0], th[1], b["leg_r"] * 1.15 + CLOTH, b["leg_r"] + CLOTH, "calca"), arm, f"thigh.{side}")
        bind(capsule(f"calca.canela.{side}", sh[0], (sx * HIP_X, 0, ANKLE_Z + 0.12), b["leg_r"] + CLOTH, b["leg_r"] * 0.95 + CLOTH, "calca"), arm, f"shin.{side}")
        # botas: a bigger foot and a cuff over the trousers' hem
        f = b["foot"]
        bind(ellipsoid(f"botas.pe.{side}", (f[0] + CLOTH, f[1] + CLOTH, f[2] + CLOTH), (sx * HIP_X, -0.08, f[2] * 0.85), "botas", 10, 6), arm, f"shin.{side}")
        bind(capsule(f"botas.cano.{side}", (sx * HIP_X, 0, ANKLE_Z), (sx * HIP_X, 0, ANKLE_Z + 0.16), b["leg_r"] * 0.9 + CLOTH * 2.2, b["leg_r"] * 0.95 + CLOTH * 2.2, "botas"), arm, f"shin.{side}")
    # cabelo-curto: a cap over the skull, its fringe cut above the eyes
    short = ellipsoid("cabelo-curto", (HEAD_R + 0.05, HEAD_R * 0.95 + 0.06, HEAD_R * 0.96 + 0.05), (0, 0.03, HEAD_Z + 0.04), "cabelo-curto", 20, 14)
    on_head(keep_above(short, HEAD_Z + 0.04), arm)
    # cabelo-longo: the cap and the hair down the back to the shoulders
    long_cap = keep_above(ellipsoid("cabelo-longo", (HEAD_R + 0.06, HEAD_R * 0.95 + 0.07, HEAD_R * 0.96 + 0.06), (0, 0.03, HEAD_Z + 0.03), "cabelo-longo", 20, 14), HEAD_Z + 0.02)
    on_head(long_cap, arm)
    on_head(ellipsoid("cabelo-longo.costas", (HEAD_R * 0.95, HEAD_R * 0.45, HEAD_R * 0.9), (0, HEAD_R * 0.62, HEAD_Z - 0.3), "cabelo-longo", 16, 10), arm)
    # barba: around the jaw, under the eyes
    # low on the jaw: the drawn eyes keep off any pixel an item covers, so a beard up the cheeks pushes them away
    beard = ellipsoid("barba", (HEAD_R * 0.62, HEAD_R * 0.45, HEAD_R * 0.22), (0, -HEAD_R * 0.55, HEAD_Z - 0.4), "barba", 16, 10)
    on_head(keep_above(beard, HEAD_Z - 0.55), arm)
    # chapeu: a straw hat, tipped back so the eyes show under its brim from the iso camera: a flat brim, a domed
    # crown rising above it (its own slot, a tone darker) and a thin band between them
    brim_z = HEAD_Z + HAT_BRIM_Z
    on_head(tip_back(disc("chapeu.aba", HEAD_R * 1.38, 0.04, (0, 0.1, brim_z), "chapeu")), arm)
    crown = ellipsoid("chapeu.copa", (HEAD_R * 0.72, HEAD_R * 0.72, HAT_CROWN_H), (0, 0.1, brim_z), "chapeu-copa", 16, 12)
    on_head(tip_back(keep_above(crown, brim_z)), arm)
    on_head(tip_back(capsule("chapeu.fita", (0, 0.1, brim_z + 0.02), (0, 0.1, brim_z + 0.07), HEAD_R * 0.73, HEAD_R * 0.715, "chapeu-fita", 16, caps=False)), arm)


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
    mount(arm, "regador.glb", (0, 19, 0), Matrix.Rotation(math.radians(REGADOR_HOLD), 3, "X") @ spout_front, unit * 0.85, hand,
          [("regador.bico", (15.5, 10.5, 0))])
    marker("giro.regador", hand, arm, "forearm.r")
    # machado: held like the hoe (handle forward and out to the right), turned on its side (AXE_EDGE), gripped a third
    # up the handle (the left hand takes the knob) and a little larger than the hoe so the bit is the biggest light
    # mass in hand (critic r10: a long thin handle read as a spear)
    mount(arm, "machado.glb", (0, 8, 0), basis((-0.55, -1.2, 0.1), AXE_EDGE), unit * 1.3, hand,
          [("machado.fio", (8, 28.5, 0))])
    # foice: the long brush hook, held the same way, its hook opening forward and down
    mount(arm, "foice.glb", (0, 4, 0), basis((-0.55, -1.2, 0.1), (0, 0, -1)), unit * 1.0, hand,
          [("foice.lamina", (13, 44, 0))])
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
    """One frame from named values: spine/head lean, each arm and forearm, hips drop (legs bend to keep the feet)."""
    thigh, knee = legs_for(v.get("drop", 0))
    key_world(arm, "spine", (v.get("spine", 0), 0, v.get("twist", 0)), frame)
    key_world(arm, "head", (v.get("head", 0), 0, 0), frame)
    for side in ("l", "r"):
        key_world(arm, f"thigh.{side}", (thigh + v.get(f"thigh.{side}", 0), 0, 0), frame)
        key_world(arm, f"shin.{side}", (knee + v.get(f"shin.{side}", 0), 0, 0), frame)
        key_world(arm, f"upperarm.{side}", (v.get(f"arm.{side}", 0), v.get(f"army.{side}", 0), v.get(f"armz.{side}", 0)),
                  frame)
        key_world(arm, f"forearm.{side}", (v.get(f"fore.{side}", -6), 0, 0), frame)
    key_lift(arm, v.get("lift", 0) - v.get("drop", 0), frame)


def cycle(arm, name, frames, keys):
    action(arm, name, frames, lambda t, frame: pose(arm, frame, lerp_keys(keys, t)))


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

# The cortar rest: the axe held in both hands, the left on the knob below the right
CORTAR_REST = {"arm.r": -20, "army.r": -29, "arm.l": 0, "army.l": 22, "armz.l": -23, "fore.l": -6}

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
    # torso winds round and the axe is drawn back behind the body, its bit up at the shoulder so it shows past the back
    # (critic r10/r11: never raised beside the head, never hidden), then swung into the trunk straight in front at chest
    # height, the handle tipped up about 27 degrees: in the iso front views a level handle runs toward the camera and
    # draws the bit at the feet, tipped up it bites at the hands' screen height (critic r11) (the hit on frame 3, t=0.33, the game holds it), a yank to pull the bit out, then back
    "cortar": (6, [(0, CORTAR_REST),
                   (0.16, {"arm.r": -26, "army.r": -42, "armz.r": 50, "arm.l": 29, "army.l": 38, "armz.l": -11,
                           "fore.r": -10, "fore.l": 2, "spine": -6, "twist": 115, "drop": 0.08, "head": -4}),
                   (0.33, {"arm.r": -66, "army.r": -35, "arm.l": -1, "army.l": 49, "armz.l": 42, "fore.r": 10,
                           "fore.l": -27, "spine": 10, "twist": 36, "drop": 0.1}),
                   (0.5, {"arm.r": -56, "army.r": -29, "arm.l": 11, "army.l": 39, "armz.l": 52, "fore.r": 12,
                          "fore.l": -18, "spine": 6, "twist": 42, "drop": 0.08}),
                   (0.7, {"arm.r": -46, "army.r": -29, "arm.l": 9, "army.l": 33, "armz.l": 46, "fore.r": 6,
                          "fore.l": -13, "spine": 3, "twist": 40, "drop": 0.03}),
                   (1, CORTAR_REST)]),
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
}


def build(name, b):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bones = bones_of(b)
    arm = armature(bones)
    base_body(arm, b, bones)
    wardrobe(arm, b, bones)
    tools(arm, bones, b["height_art"] / BODY_TOP)
    for cname, (frames, keys) in CYCLES.items():
        cycle(arm, cname, frames, keys)
    walk(arm)
    export_rigged(os.path.join(out_dir(), f"{name}.glb"))


for body_name, build_values in BUILDS.items():
    build(body_name, build_values)
