"""The farm's guard dog (#193): a caramel mutt (vira-lata caramelo) in Blender (run by `mlab blender`, never by the
game), rigged with his cycles, drawn by atelier as the character characters/cachorro.json.

    MLAB blender art/models/cachorro.py --out art/models/      -> cachorro.glb

Slots are named after what they are; the character file maps them to palette colours. Units: the dog stands about
0.9 units to the top of his head; glb.height sets his art px. Blender axes: +Z up, -Y his front, +X his left; the
origin on the floor under his middle.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import action, armature, bind, capsule, ellipsoid, export_rigged, key_world, lerp_keys, out_dir  # noqa: E402

# ---- shape. Read at 27 px beside the farmer: a big head low on a short neck (a long neck reads as a calf), a broad
# muzzle with a big nose, ears that fold out to the sides, a red collar that parts head from body, a tail curled up.

HIP = (0, 0.2, 0.34)           # the body turns about the hips: sitting lifts the chest about them
SHOULDER_Y = -0.17
LEG_X = 0.115
HIND_X = 0.135                 # wider behind: a gap between the hind legs from the back
PAW_Z = 0.04
BODY = ((0, -0.13, 0.385), (0, 0.18, 0.37))     # chest to rump
CHEST_AT = (0, -0.225, 0.36)
CHEST_R = (0.14, 0.12, 0.155)
NECK_BASE = (0, -0.18, 0.43)
NECK_TOP = (0, -0.26, 0.52)
COLLAR_AT = (0, -0.25, 0.475)
HEAD_AT = (0, -0.3, 0.625)
HEAD_R = (0.205, 0.185, 0.17)
SNOUT = ((0, -0.41, 0.56), (0, -0.53, 0.545))   # the upper muzzle, base to tip
JAW = ((0, -0.4, 0.515), (0, -0.505, 0.5))      # the lower jaw under it, opened to bark
NOSE_AT = (0, -0.6, 0.595)
EYE = (0.095, -0.44, 0.67)
EAR = ((0.14, -0.24, 0.725), (0.24, -0.25, 0.705), (0.285, -0.3, 0.55))   # root, fold, tip
TAIL = ((0, 0.33, 0.43), (0, 0.45, 0.53), (0, 0.44, 0.66), (0, 0.34, 0.7))   # root to tip, curled over the back

BONES = {
    # body: upright at the hips, so a turn about x tips the chest up (sit) or down, and its local y is the world's z
    # (bobs are keyed as its location)
    "body": (HIP, (HIP[0], HIP[1], HIP[2] + 0.2), None),
    "neck": (NECK_BASE, NECK_TOP, "body"),
    "head": (NECK_TOP, (0, NECK_TOP[1], 0.76), "neck"),
    "jaw": (JAW[0], JAW[1], "head"),
    "tail": (TAIL[0], TAIL[2], "body"),
    "leg.fl": ((LEG_X, SHOULDER_Y, 0.34), (LEG_X, SHOULDER_Y, PAW_Z), "body"),
    "leg.fr": ((-LEG_X, SHOULDER_Y, 0.34), (-LEG_X, SHOULDER_Y, PAW_Z), "body"),
    "leg.hl": ((HIND_X, HIP[1], 0.34), (HIND_X, HIP[1], PAW_Z), "body"),
    "leg.hr": ((-HIND_X, HIP[1], 0.34), (-HIND_X, HIP[1], PAW_Z), "body"),
}


def model(arm):
    bind(capsule("corpo", BODY[0], BODY[1], 0.185, 0.165, "pelo", 18), arm, "body")
    # shoulders wider than the neck, so the back views step in under the head
    bind(ellipsoid("ombros", (0.215, 0.14, 0.15), (0, -0.13, 0.38), "pelo", 16, 10), arm, "body")
    # a pale bib low on the chest, under the collar
    bind(ellipsoid("peito", CHEST_R, CHEST_AT, "peito", 14, 10), arm, "body")
    bind(capsule("pescoco", NECK_BASE, NECK_TOP, 0.14, 0.125, "pelo"), arm, "neck")
    bind(ellipsoid("coleira", (0.16, 0.165, 0.045), COLLAR_AT, "coleira", 16, 8), arm, "neck")
    bind(ellipsoid("cabeca", HEAD_R, HEAD_AT, "pelo", 18, 12), arm, "head")
    bind(capsule("focinho", SNOUT[0], SNOUT[1], 0.1, 0.075, "focinho"), arm, "head")
    bind(ellipsoid("nariz", (0.062, 0.055, 0.055), NOSE_AT, "nariz", 10, 8), arm, "head")
    bind(capsule("queixo", JAW[0], JAW[1], 0.065, 0.05, "focinho"), arm, "jaw")
    # the mouth's dark inside and the tongue: hidden by the snout when shut, shown when the jaw drops to bark
    bind(ellipsoid("boca", (0.06, 0.085, 0.04), (0, -0.46, 0.53), "boca", 8, 6), arm, "jaw")
    bind(ellipsoid("lingua", (0.042, 0.07, 0.024), (0, -0.495, 0.53), "lingua", 8, 6), arm, "jaw")
    # ears folded: out from the top corners of the head, then hanging, a darker brown so they part from the head
    for side, sx in (("l", 1), ("r", -1)):
        root, fold, tip = ((sx * x, y, z) for x, y, z in EAR)
        bind(capsule(f"orelha.raiz.{side}", root, fold, 0.05, 0.055, "orelha"), arm, "head")
        bind(capsule(f"orelha.{side}", fold, tip, 0.06, 0.04, "orelha"), arm, "head")
    for side, sx in (("e", 1), ("d", -1)):
        bind(ellipsoid(f"olho.{side}", (0.026, 0.03, 0.036), (sx * EYE[0], EYE[1], EYE[2]), f"olho-{side}", 8, 6), arm, "head")
    for i, (r0, r1, slot) in enumerate(((0.06, 0.068, "pelo"), (0.068, 0.062, "pelo"), (0.062, 0.04, "peito"))):
        bind(capsule(f"rabo.{i}", TAIL[i], TAIL[i + 1], r0, r1, slot), arm, "tail")
    # legs: a thicker haunch behind; pale paws (socks) so each foot reads as a dot under the line
    for name, y, top_r in (("fl", SHOULDER_Y, 0.075), ("fr", SHOULDER_Y, 0.075), ("hl", HIP[1], 0.095), ("hr", HIP[1], 0.095)):
        x = (HIND_X if name[0] == "h" else LEG_X) * (1 if name[1] == "l" else -1)
        bind(capsule(f"perna.{name}", (x, y, 0.32), (x, y, PAW_Z + 0.04), top_r, 0.064, "pelo"), arm, f"leg.{name}")
        bind(ellipsoid(f"pata.{name}", (0.07, 0.088, 0.048), (x, y - 0.025, PAW_Z), "pata"), arm, f"leg.{name}")


# ---- cycles. Rotations about the world axes (key_world), relative to the parent: about X, positive tips an upright
# bone forward and down and swings a hanging leg back; about Z, the tail sweeps side to side (a wag).

LEGS = ("fl", "fr", "hl", "hr")


def pose(arm, frame, v):
    key_world(arm, "body", (v.get("body", 0), 0, v.get("wiggle", 0)), frame)
    key_world(arm, "neck", (v.get("neck", 0), 0, 0), frame)
    key_world(arm, "head", (v.get("head", 0), v.get("tilt", 0), v.get("turn", 0)), frame)
    key_world(arm, "jaw", (v.get("jaw", 0), 0, 0), frame)
    key_world(arm, "tail", (v.get("tail", 0), 0, v.get("wag", 0)), frame)
    for leg in LEGS:
        key_world(arm, f"leg.{leg}", (v.get(f"leg.{leg}", 0), 0, 0), frame)
    pb = arm.pose.bones["body"]
    pb.location = (0, v.get("lift", 0), v.get("slide", 0))
    pb.keyframe_insert("location", frame=frame)


# sitting: the chest up about the hips, the rump on the floor, the hind legs folded forward under it, the front legs
# kept straight down (turned back against the body's turn)
SIT_TURN = -36
SIT = {"body": SIT_TURN, "lift": -0.17, "slide": 0.0, "leg.fl": -SIT_TURN, "leg.fr": -SIT_TURN,
       "leg.hl": -40, "leg.hr": -40, "neck": 24, "head": 14, "tail": 50}


def sitting(**more):
    return {**SIT, **more}


def walk(arm):
    """A trot-like walk: diagonal pairs together, the body bobbing a pixel, the head nodding, the tail swaying."""
    def at(t, frame):
        s, c = math.sin(2 * math.pi * t), math.cos(2 * math.pi * t)
        pose(arm, frame, {"leg.fl": -s * 26, "leg.hr": -s * 26, "leg.fr": s * 26, "leg.hl": s * 26,
                          "lift": abs(c) * 0.03, "neck": c * 3, "tail": 0, "wag": s * 14})
    action(arm, "walk", 8, at)


def wag(arm):
    """Abanar: sitting, the tail raised and sweeping wide side to side (one wag a loop, 4 quick frames), the rump
    swaying with it so the wag still shows where the body hides the tail."""
    def at(t, frame):
        s = math.sin(2 * math.pi * t + math.pi / 8)
        pose(arm, frame, sitting(tail=45, wag=s * 75, wiggle=s * 12, tilt=10, neck=24, head=14))
    action(arm, "abanar", 4, at)


BRACED = {"tail": 15, "leg.fl": -8, "leg.fr": -8}
WINDUP = {"tail": 8, "neck": 10, "head": 10, "body": 4, "leg.fl": -12, "leg.fr": -12}
BARK = {"tail": 25, "neck": -10, "head": -8, "jaw": 58, "body": -9, "lift": 0.04, "leg.fl": 2, "leg.fr": 2}
AFTER = {"tail": 20, "neck": -3, "head": 0, "jaw": 16, "body": -3, "lift": 0.01, "leg.fl": -5, "leg.fr": -5}

CYCLES = {
    # idle: standing, still, a glance aside and back, the tail low and calm
    "idle": (8, [(0, {"tail": -10}), (0.55, {"tail": -10}), (0.68, {"tail": -10, "turn": 30, "head": -4}),
                 (0.88, {"tail": -10, "turn": 30, "head": -4}), (1, {"tail": -10})]),
    # sentar: sitting, a breath, an ear-flick of a glance
    "sentar": (8, [(0, sitting()), (0.5, sitting()), (0.62, sitting(turn=-28)), (0.85, sitting(turn=-28)), (1, sitting())]),
    # latir: braced, two barks: the head drawn back and down, then thrust up and forward with the jaw open exactly on
    # frames 2 and 5 (events "late"), closing slower than it opened; the tail stiff and high, the front paws hopping
    "latir": (8, [(0, BRACED), (1 / 8, WINDUP), (2 / 8, BARK), (3 / 8, AFTER), (4 / 8, WINDUP), (5 / 8, BARK),
                  (6 / 8, AFTER), (1, BRACED)]),
}


def build():
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    arm = armature(BONES)
    model(arm)
    for name, (frames, keys) in CYCLES.items():
        action(arm, name, frames, lambda t, frame, k=keys: pose(arm, frame, lerp_keys(k, t)))
    walk(arm)
    wag(arm)
    # rig.action keys from frame 1, which leaves one still frame before each clip: start the clips at 0, so frame n of a
    # cycle shows key n (the bark lands on its event) and the walk loops without a hitch
    for track in arm.animation_data.nla_tracks:
        for strip in track.strips:
            strip.frame_start -= 1
            strip.frame_end -= 1
    export_rigged(os.path.join(out_dir(), "cachorro.glb"))


build()
