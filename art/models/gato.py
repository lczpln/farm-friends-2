"""Village tabby. Run mlab blender art/models/gato.py --out art/models/."""
import os
import sys
from math import cos, hypot, radians, sin, tau

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import action, armature, bind, marker, capsule, ellipsoid, export_rigged, key_world, out_dir

bpy.ops.wm.read_factory_settings(use_empty=True)
# Vertical bones let the ground contacts and the curled tail be posed in world space.
legs = {"fl": (-.098, -.155), "fr": (.098, -.155), "hl": (-.098, .155), "hr": (.098, .155)}
rest = {"back": (0, .025, .26), "chest": (0, -.135, .26), "head": (0, -.23, .433)}
leg_height = .225
paw_radius = .06
paw_length = .095
paw_offset = .022
paw_drop = leg_height - paw_radius
tail_step = .122
tail_slots = ("pelo", "risca", "pelo", "risca", "creme")
tail_root = (-.084, .194, .247)
rest.update({k: (x, y, leg_height) for k, (x, y) in legs.items()})
rest.update({f"tail{i}": (tail_root[0], tail_root[1] + i * tail_step, tail_root[2]) for i in range(len(tail_slots))})
arm = armature({k: (p, (p[0], p[1], p[2]+.1), None) for k, p in rest.items()})


def ball(bone, slot, offset, size):
    bind(ellipsoid(slot, size, Vector(rest[bone])+Vector(offset), slot, 12, 8), arm, bone)


def rod(bone, slot, start, end, r, tip):
    p = Vector(rest[bone])
    bind(capsule(slot, p+Vector(start), p+Vector(end), r, tip, slot), arm, bone)


ball("back", "pelo", (0, 0, 0), (.18, .262, .166))
ball("chest", "creme", (0, -.035, -.014), (.133, .135, .13))
ball("head", "pelo", (0, 0, 0), (.287, .233, .227))
for s in (-1, 1):
    for y in (-.02, .085):
        rod("back", "risca", (s*.055, y, .15), (s*.171, y-.022, .039), .036, .014)
    rod("head", "pelo", (s*.149, .022, .134), (s*.216, .014, .31), .105, .018)
    rod("head", "rosa", (s*.159, -.085, .16), (s*.202, -.032, .263), .052, .01)
    rod("head", "risca", (s*.092, -.068, .2), (s*.082, -.16, .131), .027, .016)
    ball("head", "pelo", (s*.164, -.075, -.054), (.122, .109, .109))
    rod("head", "risca", (s*.271, .035, -.019), (s*.273, -.061, -.039), .024, .014)
    ball("head", "creme", (s*.068, -.192, -.068), (.103, .067, .072))
rod("head", "risca", (0, -.064, .21), (0, -.18, .124), .035, .018)
# The eyes are a single drawing so both highlights stay in register as the kitten moves.
marker("face.mid", Vector(rest["head"])+Vector((0, -.124, .019)), arm, "head")
for name in legs:
    rod(name, "pelo", (0, 0, 0), (0, 0, -.112), .081, .058)
    ball(name, "creme", (0, -paw_offset, -paw_drop), (.084, paw_length, paw_radius))
for i, slot in enumerate(tail_slots):
    rod(f"tail{i}", slot, (0, 0, 0), (0, tail_step, 0), .067, .069)


def key(name, frame, position, rotation=(0, 0, 0)):
    key_world(arm, name, rotation, frame)
    x, y, z = Vector(position)-Vector(rest[name])
    pb = arm.pose.bones[name]
    pb.location = (x, z, -y)
    pb.keyframe_insert("location", frame=frame)


def raised(bone, height):
    x, y, z = rest[bone]
    return (x, y, z+height)


def pose(clip, t, f):
    walking = clip == "walk"
    asleep = clip == "dormir"
    jump = clip == "susto"
    wave = sin(tau*t)
    arch = (0, 1, .5, 0)[round(t * 3)] if jump else 0
    rise = .24*arch
    bob = .003*wave if clip == "idle" else 0
    if asleep:
        key("back", f, (.093, .087, .185+.018*cos(tau*t)), (0, 0, 80))
        key("chest", f, (-.128, -.03, .16))
        key("head", f, (-.121, -.125, .244), (-14, 6, 11))
    else:
        key("back", f, raised("back", bob+rise*1.36))
        key("chest", f, raised("chest", bob+rise))
        key("head", f, raised("head", bob+rise*.85), (-12, 0, 2*wave if clip == "idle" else 0))
    for name, (x, y) in legs.items():
        phase = tau*t + {"fl": 0, "fr": .5, "hl": .25, "hr": .75}[name]*tau
        if asleep:
            key(name, f, (x, 0, paw_length+paw_offset), (90 if y < 0 else -90, 0, 30))
        else:
            angle = 35*sin(phase) if walking else (-26 if y < 0 else 26)*arch
            # The paw swings forward while airborne. Cancel its arc on the ground stroke.
            lift = .076*max(0, -cos(phase)) if walking else 0
            c, s = cos(radians(angle)), sin(radians(angle))
            contact = hypot(paw_radius*c, paw_length*s)
            hip = contact + paw_drop*c + paw_offset*s
            key(name, f, (x, y, hip+rise+lift), (angle, 0, 0))
    tip = Vector((.285, .096, .084) if asleep else raised("tail0", bob+rise*1.36))
    # Wrap the rings around the tucked paws at rest, or curl the tip above the rump.
    pitches = [0]*len(tail_slots) if asleep else [-13, 3, 35, 69, 124+19*wave]
    yaws = [202, 174, 129, 105, 85] if asleep else [68, 72, 58, 33, -5]
    for i, (pitch, yaw) in enumerate(zip(pitches, yaws)):
        if not asleep:
            yaw += wave*(4+i*2)
        delta = Vector((0, tail_step, 0))
        delta.rotate(Euler((radians(pitch), 0, radians(yaw))))
        key(f"tail{i}", f, tip, (pitch, 0, yaw))
        tip += delta


for clip, count in (("idle", 4), ("walk", 8), ("dormir", 2), ("susto", 4)):
    # Non-looping actions include their endpoint in the exported atlas.
    action(arm, clip, count - 1 if clip == "susto" else count, lambda t, f: pose(clip, t, f))

# Atelier samples from zero. The shared rig starts NLA strips at one, which
# would hold the first step and skip the last key of the walk on every loop.
bpy.context.scene.frame_start = 0
for track in arm.animation_data.nla_tracks:
    track.strips[0].frame_start_ui = 0
export_rigged(os.path.join(out_dir(), "gato.glb"))
