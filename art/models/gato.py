"""Village tabby. Run mlab blender art/models/gato.py --out art/models/."""
import os
import sys
from math import cos, sin, tau

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import action, armature, bind, marker, capsule, ellipsoid, export_rigged, key_world, out_dir

bpy.ops.wm.read_factory_settings(use_empty=True)
# Vertical bones let the ground contacts and the curled tail be posed in world space.
legs = {"fl": (-.11, -.21), "fr": (.11, -.21), "hl": (-.11, .23), "hr": (.11, .23)}
rest = {"back": (0, .04, .36), "chest": (0, -.2, .36), "head": (0, -.35, .55)}
rest.update({k: (x, y, .32) for k, (x, y) in legs.items()})
rest.update({f"tail{i}": (0, .31 + i * .13, .38) for i in range(5)})
arm = armature({k: (p, (p[0], p[1], p[2]+.1), None) for k, p in rest.items()})


def ball(bone, slot, offset, size):
    bind(ellipsoid(slot, size, Vector(rest[bone])+Vector(offset), slot, 12, 8), arm, bone)


def rod(bone, slot, start, end, r, tip):
    p = Vector(rest[bone])
    bind(capsule(slot, p+Vector(start), p+Vector(end), r, tip, slot), arm, bone)


ball("back", "pelo", (0, 0, 0), (.185, .335, .185))
ball("chest", "creme", (0, -.035, -.015), (.154, .15, .17))
ball("head", "pelo", (0, 0, 0), (.243, .214, .21))
for s in (-1, 1):
    for y in (-.095, .02, .14):
        rod("back", "risca", (s*.065, y, .16), (s*.174, y-.025, .01), .033, .014)
    rod("head", "pelo", (s*.138, -.007, .122), (s*.207, -.032, .335), .094, .013)
    rod("head", "rosa", (s*.15, -.067, .148), (s*.188, -.064, .275), .038, .008)
    rod("head", "risca", (s*.082, -.073, .173), (s*.067, -.168, .096), .026, .013)
    rod("head", "risca", (s*.21, -.065, .024), (s*.19, -.116, .012), .023, .017)
    ball("head", "creme", (s*.054, -.177, -.045), (.083, .058, .065))
    ball("head", "olho-e" if s < 0 else "olho-d", (s*.148, -.168, .041), (.056, .037, .046))
rod("head", "risca", (0, -.064, .186), (0, -.181, .081), .032, .016)
ball("head", "nariz", (0, -.237, .006), (.041, .039, .031))
marker("face.mid", (0, -.463, .615), arm, "head")
for name in legs:
    rod(name, "pelo", (0, 0, 0), (0, 0, -.242), .082, .045)
    ball(name, "creme", (0, -.019, -.264), (.067, .08, .055))
for i, slot in enumerate(("pelo", "risca", "pelo", "risca", "creme")):
    rod(f"tail{i}", slot, (0, 0, 0), (0, .13, 0), .059, .057)


def key(name, frame, position, rotation=(0, 0, 0)):
    key_world(arm, name, rotation, frame)
    x, y, z = Vector(position)-Vector(rest[name])
    pb = arm.pose.bones[name]
    pb.location = (x, z, -y)
    pb.keyframe_insert("location", frame=frame)


def pose(clip, t, f):
    walking = clip == "walk"
    asleep = clip == "dormir"
    jump = clip == "susto"
    wave = sin(tau*t)
    rise = (0, .31, .16, 0)[round(t * 3)] if jump else 0
    bob = .010*abs(wave) if walking else .009*wave
    if asleep:
        key("back", f, (0, .086, .19+.022*cos(tau*t)), (0, 0, 80))
        key("chest", f, (-.17, -.03, .18))
        key("head", f, (-.128, -.113, .227), (8, 12, 47))
    else:
        key("back", f, (0, .04, .36+bob+rise*1.54))
        key("chest", f, (0, -.2, .36+bob+rise))
        key("head", f, (0, -.35, .55+bob+rise*.55), (-4 if jump else -5, 0, 0 if walking else 6*wave))
    for name, (x, y) in legs.items():
        phase = tau*t + {"fl": 0, "fr": .5, "hl": .25, "hr": .75}[name]*tau
        angle = 28*sin(phase) if walking else (y*100 if jump else 0)
        lift = .066*max(0, cos(phase)) if walking else 0
        if asleep:
            key(name, f, (x, 0, .156), (90 if y < 0 else -90, 0, 55))
        else:
            key(name, f, (x, y, .32+rise+lift), (angle, 0, 0))
    tip = Vector((.23, .09, .115) if asleep else (0, .31, .39+rise*1.1))
    for i in range(5):
        pitch = 0 if asleep else [24, 57, 84, 97, 128+19*wave][i]
        yaw = [191, 166, 134, 101, 73][i] if asleep else (35+wave*(9+i*7))
        delta = Vector((0, .13, 0))
        delta.rotate(Euler((pitch*tau/360, 0, yaw*tau/360)))
        key(f"tail{i}", f, tip, (pitch, 0, yaw))
        tip += delta


for clip, count in (("idle", 4), ("walk", 8), ("dormir", 2), ("susto", 4)):
    # Non-looping actions include their endpoint in the exported atlas.
    action(arm, clip, count - 1 if clip == "susto" else count, lambda t, f: pose(clip, t, f))
export_rigged(os.path.join(out_dir(), "gato.glb"))
