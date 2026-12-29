"""Guilherme's horses (#888) in Blender (run by `mlab blender`, never by the game), ready to ride: saddled, on one rig,
each with its own build, coat pattern and gait. Atelier draws each as a character (characters/<name>.json).

    MLAB blender art/models/cavalo.py --out art/models/      -> robson.glb ...

Same units as the farmers (personagem.py: 2.8 units to the top of the head), so who rides fits the saddle. Blender axes:
+Z up, -Y the horse's front, +X its left; the origin on the floor under the saddle, where the rider's foot point stays.

Two sheets are drawn of each: the whole horse, and the horse as it passes in front of who rides it (its neck, its far
side), cut by the `molde`: a rider a little fatter than any real one, never seen.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import personagem  # noqa: E402
from rig import action, armature, bind, capsule, ellipsoid, export_rigged, key_world, lerp_keys, link, out_dir, point  # noqa: E402

LEGS = ("fl", "fr", "hl", "hr")
TAU = 2 * math.pi

# ---- builds. Sections run from one end to the other: (y, z, half width, half height).

BUILDS = {
    # Robson, the pony: short legs under a barrel, a big head and more mane than horse
    "robson": dict(
        size=1.18,
        body=[(0.86, 1.14, 0.2, 0.24), (0.78, 1.12, 0.38, 0.4), (0.56, 1.09, 0.5, 0.5), (0.2, 1.05, 0.53, 0.51),
              (-0.15, 1.05, 0.52, 0.51), (-0.45, 1.1, 0.47, 0.49), (-0.68, 1.16, 0.38, 0.42), (-0.8, 1.18, 0.2, 0.24)],
        neck=[(-0.4, 1.25, 0.36, 0.42), (-0.62, 1.5, 0.34, 0.38), (-0.78, 1.72, 0.3, 0.34), (-0.86, 1.86, 0.24, 0.26)],
        head=[(-0.68, 1.92, 0.2, 0.24), (-0.82, 1.94, 0.34, 0.37), (-1.05, 1.86, 0.36, 0.38), (-1.28, 1.72, 0.28, 0.29)],
        muzzle=[(-1.22, 1.75, 0.275, 0.28), (-1.4, 1.63, 0.285, 0.26), (-1.54, 1.56, 0.25, 0.21), (-1.62, 1.53, 0.14, 0.11)],
        poll=(-0.8, 2.08), eye=(0.3, -1.2, 1.93), ear=0.3,
        front=dict(x=0.27, y=-0.46, hip=0.98, knee=0.5, r=(0.22, 0.165, 0.145)),
        hind=dict(x=0.28, y=0.54, hip=1.0, knee=0.53, r=(0.28, 0.17, 0.145)),
        hoof=0.17, tuft=True, seat=(0.0, 1.55),
    ),
    # Cleiton, the colt: still all legs, with big joints on them, a head too big for him, a short thick mane that stands on
    # end and falls over his eyes, and a chestnut coat with white over it
    "cleiton": dict(
        size=1.21, mane="colt", nostril=-0.03, bow=30, joints=1.3,
        body=[(0.8, 1.42, 0.18, 0.2), (0.72, 1.41, 0.37, 0.37), (0.5, 1.38, 0.47, 0.45), (0.15, 1.34, 0.46, 0.42),
              (-0.16, 1.33, 0.47, 0.44), (-0.45, 1.36, 0.45, 0.46), (-0.66, 1.41, 0.37, 0.41), (-0.78, 1.44, 0.2, 0.23)],
        neck=[(-0.42, 1.53, 0.35, 0.42), (-0.64, 1.77, 0.31, 0.36), (-0.79, 1.99, 0.27, 0.31), (-0.86, 2.13, 0.23, 0.25)],
        head=[(-0.69, 2.2, 0.2, 0.24), (-0.84, 2.22, 0.35, 0.38), (-1.08, 2.13, 0.36, 0.38), (-1.29, 1.99, 0.27, 0.28)],
        muzzle=[(-1.24, 2.02, 0.26, 0.265), (-1.4, 1.9, 0.265, 0.245), (-1.53, 1.83, 0.235, 0.195), (-1.6, 1.8, 0.13, 0.1)],
        poll=(-0.82, 2.36), eye=(0.3, -1.21, 2.2), ear=0.28,
        front=dict(x=0.25, y=-0.46, hip=1.24, knee=0.68, r=(0.21, 0.13, 0.1)),
        hind=dict(x=0.26, y=0.54, hip=1.26, knee=0.74, r=(0.28, 0.135, 0.1)),
        hoof=0.135, tuft=False, seat=(0.0, 1.74),
        # white over the rump, and down both shoulders, in another shape on each side
        patches=[((0.05, 0.84, 1.62), (0.8, 0.42, 0.56)), ((0.45, -0.5, 1.66), (0.6, 0.26, 0.58)),
                 ((-0.45, -0.62, 1.86), (0.6, 0.24, 0.5))],
    ),
    # Jurandir, the Mangalarga: long in the leg, the neck arched and held high, dapples over the barrel, a tail to the ground
    "jurandir": dict(
        size=1.2, mane="long", star=None, nostril=-0.03, bow=30, dapples=True,
        body=[(0.92, 1.5, 0.2, 0.24), (0.84, 1.49, 0.38, 0.39), (0.6, 1.46, 0.5, 0.47), (0.2, 1.42, 0.51, 0.46),
              (-0.18, 1.42, 0.5, 0.46), (-0.5, 1.47, 0.47, 0.47), (-0.76, 1.53, 0.38, 0.42), (-0.88, 1.56, 0.2, 0.24)],
        neck=[(-0.5, 1.66, 0.35, 0.44), (-0.76, 1.94, 0.31, 0.38), (-0.92, 2.22, 0.26, 0.32), (-0.96, 2.42, 0.22, 0.25)],
        head=[(-0.8, 2.5, 0.18, 0.22), (-0.95, 2.51, 0.3, 0.33), (-1.18, 2.4, 0.32, 0.34), (-1.4, 2.22, 0.25, 0.26)],
        muzzle=[(-1.34, 2.26, 0.245, 0.25), (-1.52, 2.1, 0.245, 0.23), (-1.66, 2.0, 0.215, 0.18), (-1.73, 1.96, 0.12, 0.1)],
        poll=(-0.94, 2.64), eye=(0.27, -1.3, 2.44), ear=0.28,
        front=dict(x=0.27, y=-0.56, hip=1.34, knee=0.7, r=(0.22, 0.155, 0.13)),
        hind=dict(x=0.28, y=0.62, hip=1.36, knee=0.74, r=(0.28, 0.16, 0.13)),
        hoof=0.155, tuft=False, seat=(0.0, 1.87),
    ),
    # Wanderlei, the Quarter Horse: the biggest, all chest and hindquarters over legs made to run
    "wanderlei": dict(
        size=1.3, mane="long", star="star", nostril=0.02, bow=14,
        body=[(0.98, 1.46, 0.24, 0.28), (0.9, 1.45, 0.45, 0.45), (0.64, 1.42, 0.57, 0.53), (0.2, 1.37, 0.51, 0.48),
              (-0.18, 1.37, 0.51, 0.49), (-0.52, 1.41, 0.54, 0.53), (-0.8, 1.46, 0.45, 0.47), (-0.94, 1.49, 0.24, 0.28)],
        neck=[(-0.52, 1.58, 0.4, 0.48), (-0.82, 1.78, 0.35, 0.42), (-1.04, 1.98, 0.29, 0.35), (-1.14, 2.12, 0.24, 0.27)],
        head=[(-0.98, 2.18, 0.2, 0.24), (-1.13, 2.19, 0.32, 0.36), (-1.36, 2.09, 0.34, 0.37), (-1.58, 1.92, 0.27, 0.28)],
        muzzle=[(-1.52, 1.95, 0.265, 0.27), (-1.7, 1.81, 0.265, 0.25), (-1.84, 1.72, 0.235, 0.2), (-1.91, 1.69, 0.13, 0.1)],
        poll=(-1.12, 2.34), eye=(0.29, -1.5, 2.15), ear=0.26,
        front=dict(x=0.29, y=-0.58, hip=1.26, knee=0.64, r=(0.27, 0.18, 0.145)),
        hind=dict(x=0.31, y=0.68, hip=1.28, knee=0.68, r=(0.35, 0.185, 0.145)),
        hoof=0.17, tuft=False, seat=(0.0, 1.84),
    ),
}


def scaled(b):
    """A build at its size: every length of it, so its proportions stay as they were drawn."""
    def grow(v):
        if isinstance(v, dict):
            return {k: grow(q) for k, q in v.items()}
        if isinstance(v, (list, tuple)):
            return type(v)(grow(q) for q in v)
        return v * b["size"] if isinstance(v, float) else v
    return {k: v if k == "size" else grow(v) for k, v in b.items()}


HOOF_Z = 0.09            # the foot of a leg's lower bone: the middle of its hoof

# The gaits: where in the cycle each hoof lands (0..1), the share of it spent on the ground, and how the body goes with it:
# up and down `beats` times a cycle, lowest at `low`, the nose furthest down at `dips`.
GAITS = {
    # a short, quick trot: the legs go in diagonal pairs, both off the ground between one and the other
    "robson": dict(lands=dict(fl=0.0, hr=0.0, fr=0.5, hl=0.5), ground=0.42, reach=0.34, lift=dict(f=0.36, h=0.24),
                   bob=0.085, beats=2, low=0.21, dips=0.125, pitch=2.5, nod=5, tail=16),
    # a canter in three beats and a hop, rocking: one hind leg, the other with the front one across from it, the last front one
    "cleiton": dict(lands=dict(hl=0.0, hr=0.26, fl=0.26, fr=0.5), ground=0.34, reach=0.42, lift=dict(f=0.42, h=0.3),
                    bob=0.13, beats=1, low=0.42, dips=0.6, pitch=7, nod=8, tail=20),
    # the marcha: four even beats, two or three feet always down, so the back hardly moves and the rider's coffee stays in its cup
    "jurandir": dict(lands=dict(hl=0.0, fl=0.22, hr=0.5, fr=0.72), ground=0.58, reach=0.4, lift=dict(f=0.4, h=0.22),
                     bob=0.022, beats=2, low=0.2, dips=0.12, pitch=0.8, nod=4, tail=9),
    # a long, low gallop: the hind legs push, the front ones reach far out, and all four gather under him in the air
    "wanderlei": dict(lands=dict(hl=0.0, hr=0.1, fl=0.34, fr=0.46), ground=0.27, reach=0.74, lift=dict(f=0.44, h=0.34),
                      bob=0.12, beats=1, low=0.34, dips=0.55, pitch=8, nod=9, tail=24),
}


def sweep(name, sections, slot, segments=16):
    """A closed tube through sections across the horse's long line, each an ellipse square to the way it runs."""
    bm = bmesh.new()
    mids = [Vector((0, y, z)) for y, z, _, _ in sections]
    rings = []
    for i, (mid, (_, _, wide, high)) in enumerate(zip(mids, sections)):
        way = (mids[min(i + 1, len(mids) - 1)] - mids[max(i - 1, 0)]).normalized()
        up = Vector((1, 0, 0)).cross(way).normalized()
        rings.append([bm.verts.new(mid + Vector((1, 0, 0)) * (wide * math.cos(a)) + up * (high * math.sin(a)))
                      for a in (TAU * k / segments for k in range(segments))])
    for a, b in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm, slot)


def bones_of(b):
    poll_y, poll_z = b["poll"]
    neck_y, neck_z = b["neck"][0][:2]
    tail_y, tail_z = b["body"][0][:2]
    body = Vector((0, 0, b["body"][3][1]))
    bones = {
        "body": (body, body + Vector((0, 0, 0.3)), None),
        "neck": ((0, neck_y, neck_z), (0, poll_y, poll_z), "body"),
        "head": ((0, poll_y, poll_z), (0, poll_y, poll_z + 0.3), "neck"),
        "fringe": ((0, poll_y, poll_z + 0.1), (0, poll_y - 0.2, poll_z - 0.1), "head"),
        "mane": ((0, neck_y, neck_z + 0.25), (0, poll_y, poll_z + 0.1), "neck"),
        "tail": ((0, tail_y, tail_z + 0.12), (0, tail_y + 0.2, tail_z - 0.3), "body"),
        "tail.tip": ((0, tail_y + 0.2, tail_z - 0.3), (0, tail_y + 0.2, tail_z - 0.75), "tail"),
    }
    for side, sx in (("l", 1), ("r", -1)):
        bones[f"ear.{side}"] = ((sx * 0.13, poll_y, poll_z + 0.12), (sx * 0.17, poll_y, poll_z + 0.4), "head")
    for leg in LEGS:
        q, x = quarter(b, leg), side_of(leg)
        bones[f"up.{leg}"] = ((x * q["x"], q["y"], q["hip"]), (x * q["x"], q["y"], q["knee"]), "body")
        bones[f"low.{leg}"] = ((x * q["x"], q["y"], q["knee"]), (x * q["x"], q["y"], HOOF_Z), f"up.{leg}")
    return bones


quarter = lambda b, leg: b["front" if leg[0] == "f" else "hind"]  # noqa: E731
side_of = lambda leg: 1 if leg[1] == "l" else -1  # noqa: E731


# ---- the model

def model(arm, b):
    bind(sweep("tronco", b["body"], "pelo", 20), arm, "body")
    bind(sweep("pescoco", b["neck"], "pelo"), arm, "neck")
    bind(sweep("cabeca", b["head"], "pelo"), arm, "head")
    bind(sweep("focinho", b["muzzle"], "focinho"), arm, "head")
    legs(arm, b)
    face(arm, b)
    hair(arm, b)
    if b.get("dapples"):
        dapples(arm, b)
    for i, (at, reach) in enumerate(b.get("patches", ())):
        patch(arm, i, Vector(at), reach)
    tack(arm, b)


def legs(arm, b):
    for leg in LEGS:
        q, sx = quarter(b, leg), side_of(leg)
        x, y = sx * q["x"], q["y"]
        top, knee, foot = q["r"]
        bind(capsule(f"coxa.{leg}", (x, y, q["hip"]), (x, y, q["knee"]), top, knee, "pelo"), arm, f"up.{leg}")
        bind(capsule(f"canela.{leg}", (x, y, q["knee"]), (x, y, 0.3), knee, foot, "meia" if "joints" in b else "pelo"), arm, f"low.{leg}")
        if "joints" in b:
            # a young horse's: the knee and the hock stand out of a thin leg, the hock to the back
            back = 0.0 if leg[0] == "f" else 0.05
            bind(ellipsoid(f"junta.{leg}", (foot * b["joints"], foot * b["joints"] * 1.1, foot * b["joints"] * 1.35),
                           (x, y + back, q["knee"]), "meia", 10, 8), arm, f"low.{leg}")
        bind(capsule(f"meia.{leg}", (x, y, 0.32), (x, y, 0.16), foot + 0.012, foot + (0.045 if b["tuft"] else 0.015), "meia"),
             arm, f"low.{leg}")
        hoof = b["hoof"]
        bind(capsule(f"casco.{leg}", (x, y - 0.02, 0.0), (x, y - 0.01, 0.13), hoof * 1.12, hoof * 0.95, "casco", caps=False),
             arm, f"low.{leg}")


def face(arm, b):
    ex, ey, ez = b["eye"]
    poll_y, poll_z = b["poll"]
    (tip_y, tip_z, tip_w, tip_h) = b["muzzle"][2]
    for side, sx, hand in (("l", 1, "e"), ("r", -1, "d")):
        bind(ellipsoid(f"olho.{side}", (0.06, 0.06, 0.085), (sx * ex, ey, ez), f"olho-{hand}", 8, 6), arm, "head")
        bind(ellipsoid(f"narina.{side}", (0.05, 0.05, 0.05), (sx * tip_w * 0.62, tip_y - b.get("nostril", 0.13), tip_z + tip_h * 0.72), f"narina-{hand}", 8, 6),
             arm, "head")
        root, tip = Vector((sx * 0.17, poll_y, poll_z + 0.02)), Vector((sx * 0.25, poll_y - 0.03, poll_z + 0.06 + b["ear"]))
        bind(capsule(f"orelha.{side}", root, tip, 0.15, 0.075, "pelo", 10), arm, f"ear.{side}")
        bind(capsule(f"orelha.dentro.{side}", root + Vector((0, -0.07, 0.05)), root.lerp(tip, 0.8) + Vector((0, -0.06, 0)),
                     0.085, 0.045, "orelha-dentro", 8), arm, f"ear.{side}")
    # a blaze down the middle of the face, a hair over the skull; or only a star on the forehead
    if "star" not in b:
        blaze = [(y - high * 0.32, z + high * 0.86, 0.1, 0.06) for y, z, _, high in b["head"][1:]]
        if b.get("mane") == "colt":
            blaze[0] = tuple((p + q) / 2 for p, q in zip(*blaze[:2]))          # its first half is under the mop
        bind(sweep("estrela", blaze, "estrela", 10), arm, "head")
    elif b["star"]:
        y, z, _, high = b["head"][2]
        bind(ellipsoid("estrela", (0.12, 0.1, 0.13), (0, y - high * 0.42, z + high * 0.8), "estrela", 10, 8), arm, "head")


def hair(arm, b):
    """The mane in locks along the crest, falling to both sides, a forelock between the ears and the tail."""
    if b.get("mane") == "colt":
        return colt_hair(arm, b)
    long = 1.0 if b.get("mane") == "long" else 0.0
    crest = b["neck"]
    locks = 6
    for i in range(locks):
        t = (i + 0.2) / locks * (len(crest) - 1)
        k = min(int(t), len(crest) - 2)
        y, z, wide, high = (p + (q - p) * (t - k) for p, q in zip(crest[k], crest[k + 1]))
        top = Vector((0, y + high * 0.7, z + high * 0.72))
        bind(ellipsoid(f"crina.{i}", (0.19, 0.2, 0.19), top, "crina", 10, 8), arm, "mane")
        for sx in (1, -1):
            # every other lock falls lower, so the edge of the mane is ragged
            low = Vector((sx * (wide + 0.07 + 0.07 * long), y + high * 0.42, z - high * ((0.5 if i % 2 else 0.2) + 0.3 * long)))
            bind(capsule(f"mecha.{i}.{sx}", top + Vector((sx * 0.09, 0, 0)), low, 0.17, 0.09, "crina", 8), arm, "mane")
    poll_y, poll_z = b["poll"]
    bind(ellipsoid("topete.raiz", (0.21, 0.2, 0.15), (0, poll_y + 0.05, poll_z + 0.13), "crina", 10, 8), arm, "head")
    (_, brow_z, _, brow_h) = b["head"][2]
    for x, drop in ((-0.12, 0.08), (0.03, 0.2), (0.14, 0.05)):
        bind(capsule(f"topete.{x}", (x * 0.6, poll_y - 0.02, poll_z + 0.16), (x * 1.3, poll_y - 0.34, brow_z + brow_h - drop + 0.05), 0.13, 0.06, "crina", 8),
             arm, "fringe")
    y, z = b["body"][0][:2]
    if long:
        bind(capsule("cauda.raiz", (0, y - 0.06, z + 0.16), (0, y + 0.22, z - 0.02), 0.11, 0.16, "cauda", 10), arm, "tail")
        bind(capsule("cauda.meio", (0, y + 0.22, z - 0.02), (0, y + 0.3, z - 0.45), 0.16, 0.2, "cauda", 10), arm, "tail")
        bind(capsule("cauda.ponta", (0, y + 0.3, z - 0.45), (0, y + 0.26, z - 1.16), 0.2, 0.08, "cauda", 10), arm, "tail.tip")
        return
    bind(capsule("cauda.raiz", (0, y - 0.06, z + 0.16), (0, y + 0.2, z - 0.05), 0.11, 0.18, "cauda", 10), arm, "tail")
    bind(capsule("cauda.meio", (0, y + 0.2, z - 0.05), (0, y + 0.27, z - 0.4), 0.18, 0.2, "cauda", 10), arm, "tail")
    bind(capsule("cauda.ponta", (0, y + 0.27, z - 0.4), (0, y + 0.22, z - 0.86), 0.2, 0.07, "cauda", 10), arm, "tail.tip")


def colt_hair(arm, b):
    """A colt's hair: short and thick, on end along the crest and tipping over to both sides, a mop over the brow and a
    tail like a duster."""
    crest = b["neck"] + [(b["poll"][0] - 0.06, b["poll"][1], 0.2, 0.1)]
    tufts = 8
    for i in range(tufts):
        t = i / (tufts - 1) * (len(crest) - 1)
        k = min(int(t), len(crest) - 2)
        y, z, wide, high = (p + (q - p) * (t - k) for p, q in zip(crest[k], crest[k + 1]))
        root = Vector((0, y + high * 0.6, z + high * 0.64))
        tall = 0.3 if i % 2 else 0.2
        bind(capsule(f"crina.{i}", root, root + Vector((0, tall * 0.55, tall * 0.85)), 0.2, 0.11, "crina", 8), arm, "mane")
        for sx in (1, -1):
            side = Vector((sx * (wide * 0.95 + 0.04), y + high * 0.5, z + high * (0.12 if i % 2 else 0.34)))
            bind(capsule(f"mecha.{i}.{sx}", root + Vector((sx * 0.08, 0.02, 0.06)), side, 0.17, 0.08, "crina", 8), arm, "mane")
    poll_y, poll_z = b["poll"]
    (_, brow_z, _, brow_h) = b["head"][2]
    bind(ellipsoid("topete.raiz", (0.2, 0.2, 0.17), (0, poll_y, poll_z + 0.14), "crina", 10, 8), arm, "head")
    for x, drop in ((-0.13, 0.0), (0.02, 0.1), (0.15, -0.02)):
        bind(capsule(f"topete.{x}", (x * 0.6, poll_y - 0.04, poll_z + 0.18), (x * 1.3, poll_y - 0.27, brow_z + brow_h - drop + 0.1), 0.14, 0.08, "crina", 8),
             arm, "fringe")
    y, z = b["body"][0][:2]
    bind(capsule("cauda.raiz", (0, y - 0.05, z + 0.12), (0, y + 0.18, z + 0.02), 0.09, 0.15, "cauda", 10), arm, "tail")
    bind(capsule("cauda.meio", (0, y + 0.18, z + 0.02), (0, y + 0.25, z - 0.25), 0.15, 0.18, "cauda", 10), arm, "tail")
    bind(capsule("cauda.ponta", (0, y + 0.25, z - 0.25), (0, y + 0.2, z - 0.62), 0.18, 0.07, "cauda", 10), arm, "tail.tip")


# Where a grey's dapples lie on each side: along the barrel (y, before its size) and how far up round it (degrees)
DAPPLES = [(0.72, 24), (0.64, -4), (0.55, 34), (0.5, 12), (0.42, -14), (-0.42, 28), (-0.5, 2), (-0.62, 18), (-0.4, -18), (0.72, -18)]


def dapples(arm, b):
    for side, sx in (("l", 1), ("r", -1)):
        for i, (along, round_) in enumerate(DAPPLES):
            y = along * b["size"]
            s = next((p, q) for p, q in zip(b["body"], b["body"][1:]) if q[0] <= y <= p[0])
            t = (y - s[0][0]) / (s[1][0] - s[0][0])
            z, wide, high = (s[0][k] + (s[1][k] - s[0][k]) * t for k in (1, 2, 3))
            a = math.radians(round_)
            at = Vector((sx * math.cos(a) * wide, y, z + math.sin(a) * high))
            r = 0.1 if i % 3 else 0.13
            bind(ellipsoid(f"malha.{side}.{i}", (0.035, r, r), at, "malha", 8, 6), arm, "body")


def patch(arm, i, at, reach):
    """White over the coat: what of the body, neck and thighs lies within `reach` (x, y, z) of `at`, a hair further out."""
    for source in [o for o in bpy.data.objects if o.name.split(".")[0] in ("tronco", "pescoco", "coxa")]:
        bm = bmesh.new()
        bm.from_mesh(source.data)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=4, use_grid_fill=True)
        bm.normal_update()
        for v in bm.verts:
            v.co += v.normal * 0.014
        off = [f for f in bm.faces if sum(((c - a) / r) ** 2 for c, a, r in zip(f.calc_center_median(), at, reach)) > 1]
        bmesh.ops.delete(bm, geom=off, context="FACES")
        if bm.faces:
            bind(link(f"mancha.{i}.{source.name}", bm, "mancha"), arm, BONE_OF[source.name.split(".")[0]](source.name))
        else:
            bm.free()


BONE_OF = {"tronco": lambda _: "body", "pescoco": lambda _: "neck", "coxa": lambda name: f"up.{name.split('.')[1]}"}


def shell(name, sections, slot, y0, y1, low, out, segments=24):
    """What lies over the back: the barrel's own shape `out` further out, from y0 to y1 and down to `low` of its half height."""
    bm = bmesh.new()
    rows = []
    steps = 5
    for i in range(steps):
        y = y0 + (y1 - y0) * i / (steps - 1)
        s = next((p, q) for p, q in zip(sections, sections[1:]) if q[0] <= y <= p[0])
        t = (y - s[0][0]) / (s[1][0] - s[0][0])
        z, wide, high = (s[0][k] + (s[1][k] - s[0][k]) * t for k in (1, 2, 3))
        a0 = math.asin(low)
        rows.append([bm.verts.new((math.cos(a) * (wide + out), y, z + math.sin(a) * (high + out)))
                     for a in (a0 + (math.pi - 2 * a0) * k / segments for k in range(segments + 1))])
    for a, c in zip(rows, rows[1:]):
        for k in range(segments):
            bm.faces.new((a[k], a[k + 1], c[k + 1], c[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.05)
    return link(name, bm, slot)


def tack(arm, b):
    seat_y, seat_z = b["seat"]
    body = b["body"]
    bind(shell("manta", body, "manta", seat_y + 0.36, seat_y - 0.36, -0.28, 0.03), arm, "body")
    bind(shell("manta.barra", body, "manta-barra", seat_y + 0.36, seat_y - 0.36, -0.44, 0.022), arm, "body")
    bind(shell("sela", body, "sela", seat_y + 0.27, seat_y - 0.27, 0.25, 0.075), arm, "body")
    top = next(z + high for y, z, _, high in body if y <= seat_y)
    bind(capsule("sela.tras", (-0.2, seat_y + 0.27, top + 0.09), (0.2, seat_y + 0.27, top + 0.09), 0.075, 0.075, "sela", 8), arm, "body")
    bind(capsule("sela.frente", (-0.1, seat_y - 0.27, top + 0.1), (0.1, seat_y - 0.27, top + 0.1), 0.07, 0.07, "sela", 8), arm, "body")
    # the bridle: a band round the nose and one behind the jaw
    (y0, z0, w0, h0) = b["head"][3]
    (y1, z1, w1, h1) = b["muzzle"][0]
    bind(sweep("cabresto.nariz", [(y0 + 0.02, z0 + 0.02, w0 + 0.035, h0 + 0.035), (y1 - 0.04, z1 - 0.03, w1 + 0.04, h1 + 0.035)], "cabresto"), arm, "head")
    point("sela", (0, seat_y, seat_z), arm, "body")


def rider(arm, b):
    """The `molde`: who rides, as they sit (personagem.py `montado`) and fatter than any of them is dressed, hat, long
    hair and skirt in. What of the horse stands before it is drawn over the real one."""
    seat = Vector((0, *b["seat"])) - Vector((0, 0, personagem.HIP_Z - 0.19))
    parts = [ellipsoid("molde.tronco", (0.5, 0.42, 0.62), (0, -0.06, 1.3), "molde", 16, 10),
             ellipsoid("molde.cabeca", (0.62, 0.62, 0.6), (0, -0.12, 2.3), "molde", 16, 10),
             ellipsoid("molde.chapeu", (0.8, 0.8, 0.3), (0, -0.1, 2.52), "molde", 16, 8),
             capsule("molde.cabelo", (0, 0.32, 2.1), (0, 0.38, 1.25), 0.34, 0.26, "molde")]
    for side, sx in (("l", 1), ("r", -1)):
        hip = Vector((sx * personagem.HIP_X, 0, personagem.HIP_Z))
        knee = hip + personagem.leg_way(side, *personagem.ASTRIDE_THIGH) * (personagem.HIP_Z - personagem.KNEE_Z)
        ankle = knee + personagem.leg_way(side, *personagem.ASTRIDE_SHIN) * (personagem.KNEE_Z - personagem.ANKLE_Z)
        shoulder, hands = Vector((sx * 0.42, 0, 1.58)), Vector((sx * 0.2, -0.72, 1.32))
        elbow = Vector((sx * 0.5, -0.26, 1.3))
        parts += [capsule(f"molde.coxa.{side}", hip, knee, 0.27, 0.25, "molde"), capsule(f"molde.canela.{side}", knee, ankle, 0.25, 0.23, "molde"),
                  ellipsoid(f"molde.bota.{side}", (0.21, 0.33, 0.18), ankle + Vector((0, -0.08, 0)), "molde", 10, 8),
                  capsule(f"molde.braco.{side}", shoulder, elbow, 0.2, 0.19, "molde"), capsule(f"molde.mao.{side}", elbow, hands, 0.19, 0.22, "molde")]
    for part in parts:
        part.data.transform(Matrix.Translation(seat))
        bind(part, arm, "body")


# ---- movement

def hinge(dy, dz):
    """The angle (degrees about x) that turns a hanging leg to point along (dy, dz)."""
    return math.degrees(math.atan2(dy, -dz))


def bent_leg(top, foot, upper, lower, forward):
    """The angles of a two-bone leg from `top` to `foot` ((y, z) each), its joint bending forward (a knee) or back (a hock)."""
    dy, dz = foot[0] - top[0], foot[1] - top[1]
    far = max(abs(upper - lower) + 1e-3, min(upper + lower - 1e-3, math.hypot(dy, dz)))
    line = hinge(dy, dz)
    at_top = math.degrees(math.acos((upper ** 2 + far ** 2 - lower ** 2) / (2 * upper * far)))
    at_foot = math.degrees(math.acos((lower ** 2 + far ** 2 - upper ** 2) / (2 * lower * far)))
    way = -1 if forward else 1
    return line + way * at_top, line - way * at_foot


def pose(arm, b, frame, v):
    """One frame: the body's lift and pitch, neck, head, ears, hair and tail by name, and each hoof `foot.<leg>` as how
    far ahead and up it is from where it stands at rest (the leg follows, so a hoof on the ground stays on it)."""
    pitch, lift = v.get("pitch", 0), v.get("lift", 0)
    key_world(arm, "body", (pitch, v.get("roll", 0), 0), frame)
    pb = arm.pose.bones["body"]
    pb.location = (0, lift, 0)
    pb.keyframe_insert("location", frame=frame)
    key_world(arm, "neck", (v.get("neck", 0), 0, v.get("turn", 0) * 0.5), frame)
    key_world(arm, "head", (v.get("head", 0), v.get("tilt", 0), v.get("turn", 0) * 0.5), frame)
    key_world(arm, "fringe", (v.get("fringe", 0), 0, 0), frame)
    key_world(arm, "mane", (v.get("mane", 0), 0, 0), frame)
    key_world(arm, "tail", (v.get("tail", 0), 0, v.get("swish", 0)), frame)
    key_world(arm, "tail.tip", (v.get("tip", 0), 0, v.get("swish.tip", 0)), frame)
    for side in ("l", "r"):
        key_world(arm, f"ear.{side}", (v.get(f"ear.{side}", 0), 0, 0), frame)
    middle = arm.data.bones["body"].head_local
    turn = Matrix.Rotation(math.radians(pitch), 3, "X")
    for leg in LEGS:
        q = quarter(b, leg)
        hip = middle + turn @ (Vector((0, q["y"], q["hip"])) - middle) + Vector((0, 0, lift))
        ahead, up = v.get(f"ahead.{leg}", 0), v.get(f"up.{leg}", 0)
        a, c = bent_leg((hip.y, hip.z), (q["y"] - ahead, HOOF_Z + up), q["hip"] - q["knee"], q["knee"] - HOOF_Z, leg[0] == "f")
        key_world(arm, f"up.{leg}", (a - pitch, 0, 0), frame)
        key_world(arm, f"low.{leg}", (c - a, 0, 0), frame)


def step(phase, ground, reach, high):
    """A hoof at a moment of its own step (0: it lands): how far ahead and how high."""
    if phase < ground:
        return reach * (1 - 2 * phase / ground), 0.0
    t = (phase - ground) / (1 - ground)
    ease = t * t * (3 - 2 * t)
    return reach * (2 * ease - 1), high * math.sin(math.pi * t) ** 0.8


def ride(arm, b, g):
    def at(t, frame):
        v = {}
        for leg in LEGS:
            v[f"ahead.{leg}"], v[f"up.{leg}"] = step((t - g["lands"][leg]) % 1, g["ground"], g["reach"], g["lift"][leg[0]])
        beat = TAU * g["beats"] * (t - g["low"])
        v["lift"] = -g["bob"] * math.cos(beat)
        v["pitch"] = g["pitch"] * math.cos(TAU * g["beats"] * (t - g["dips"]))
        late = beat - TAU * 0.22
        v["neck"] = g["nod"] * math.cos(beat)
        v["head"] = -g["nod"] * 0.8 * math.cos(late)
        v["fringe"] = 12 * math.cos(late)
        v["mane"] = 7 * math.cos(late)
        v["ear.l"] = v["ear.r"] = 14 * math.cos(late)
        v["tail"] = 18 + g["tail"] * math.cos(late)
        v["tip"] = g["tail"] * math.cos(late - TAU * 0.15)
        pose(arm, b, frame, v)
    action(arm, "walk", 8, at)


IDLE = {"tail": -4}
# Grazing: the front feet apart, the nose to the grass, pulling at it
GRAZE = {"neck": 78, "head": -46, "pitch": 7, "lift": -0.05, "ahead.fl": 0.16, "ahead.fr": -0.1, "mane": 10, "fringe": 24, "tail": 4}
PULL = {**GRAZE, "neck": 72, "head": -30, "turn": 10}
CHEW = {**GRAZE, "head": -53, "ear.l": 22}


def bowed(v, b):
    """Grazing on taller legs: the neck goes further down by up to `bow` degrees, the head still turned to the grass."""
    more = b.get("bow", 0) * v.get("neck", 0) / GRAZE["neck"]
    return {**v, "neck": v.get("neck", 0) + more, "head": v.get("head", 0) - more}


# A neigh, up on its hind legs for a moment
GATHER = {"pitch": 6, "lift": -0.1, "neck": 16, "head": 10, "tail": -6}
REAR = {"pitch": -24, "lift": 0.16, "neck": -14, "head": -20, "ahead.fl": 0.3, "up.fl": 0.75, "ahead.fr": 0.12, "up.fr": 0.55, "tail": 26,
        "tip": 14, "fringe": -20, "mane": -12, "ear.l": 30, "ear.r": 30}
PAW = {**REAR, "ahead.fl": 0.1, "up.fl": 0.5, "ahead.fr": 0.34, "up.fr": 0.8, "head": -30, "fringe": 14, "tail": 14}
CYCLES = {
    # idle: weight on three legs, an ear, a swish of the tail
    "idle": (8, [(0, IDLE), (0.25, {"tail": 4, "swish": 24, "swish.tip": 18}), (0.4, {"tail": 0, "swish": -16, "swish.tip": -24}),
                 (0.55, IDLE), (0.7, {**IDLE, "ear.l": 34, "head": 4}), (0.8, {**IDLE, "ear.l": 0, "head": 5}),
                 (0.9, {**IDLE, "ear.r": 30, "head": 3}), (1, IDLE)]),
    "pastar": (12, [(0, IDLE), (2 / 12, GRAZE), (3 / 12, GRAZE), (4 / 12, PULL), (5 / 12, CHEW), (6 / 12, GRAZE), (7 / 12, CHEW),
                    (8 / 12, GRAZE), (9 / 12, {**PULL, "turn": -10}), (10 / 12, CHEW), (11 / 12, {**GRAZE, "neck": 44, "head": -20}), (1, IDLE)]),
    # played once, first pose to last
    "relinchar": (8, [(0, IDLE), (1 / 7, GATHER), (2 / 7, {**REAR, "pitch": -12, "lift": 0.06}), (3 / 7, REAR), (4 / 7, PAW), (5 / 7, REAR),
                      (6 / 7, {"pitch": 5, "lift": -0.08, "neck": 14, "head": -6, "mane": 12, "fringe": 20}),
                      (1, IDLE)]),
}


def build(name, b):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm = armature(bones_of(b))
    model(arm, b)
    rider(arm, b)
    for cycle, (frames, keys) in CYCLES.items():
        if cycle == "pastar":
            keys = [(t, bowed(v, b)) for t, v in keys]
        action(arm, cycle, frames, lambda t, frame, k=keys: pose(arm, b, frame, lerp_keys(k, t)))
    ride(arm, b, GAITS[name])
    # rig.action keys from frame 1, which leaves one still frame before each clip: start the clips at 0 (as cachorro.py)
    for track in arm.animation_data.nla_tracks:
        for strip in track.strips:
            strip.frame_start -= 1
            strip.frame_end -= 1
    export_rigged(os.path.join(out_dir(), f"{name}.glb"))


if __name__ == "__main__":
    for horse, build_values in BUILDS.items():
        build(horse, scaled(build_values))
