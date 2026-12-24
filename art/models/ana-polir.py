"""Ana's shop gesture, separate from the shared paperdoll. MLAB blender art/models/ana-polir.py --out art/models/"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from personagem import BUILDS, base_body, bones_of, pose, wardrobe
from mathutils import Vector
from rig import action, armature, bind, capsule, export_rigged, key_world, material, out_dir

# Raise the left elbow to the pins, rub twice, then lower the forearm back to the idle pose.
# Upper arm pitch and yaw, forearm pitch and yaw in world space.
STROKES = [
    (0, 0, -6, 0), (-20, -10, -32, -16), (-44, -24, -72, -49),
    (-65, -30, -100, -72), (-74, -33, -103, -82), (-50, -19, -93, -79),
    (-74, -33, -103, -82), (-50, -19, -93, -79), (-74, -33, -103, -82),
    (-65, -30, -100, -72), (-44, -24, -72, -49), (-20, -10, -32, -16), (0, 0, -6, 0),
]


# what she shows in the gesture, by slot: her body and face, and what characters/ana-polir.json wears
KEPT = ("pele", "cabeca", "olho-", "palpebra-", "bochecha-", "roupa-", "botas", "calca", "camisa", "cabelo-ondas", "oculos-gatinho-")


def polish(arm, t, frame):
    pitch, yaw, bend, turn = STROKES[round(t * (len(STROKES) - 1))]
    pose(arm, frame, {"arm.l": pitch, "armz.l": yaw})
    key_world(arm, "forearm.l", (bend, 0, turn), frame)


bpy.ops.wm.read_factory_settings(use_empty=True)
body = BUILDS["mulher"]
bones = bones_of(body)
rig = armature(bones)
wardrobe(rig, body, bones, base_body(rig, body, bones))
# Give the wiping arm its own layer. A drawn vest on the shared shirt would otherwise mask the forearm.
for obj in list(bpy.context.scene.objects):
    if obj.type != "MESH":
        continue
    if obj.name in ("braco.l", "antebraco.l", "mao.l"):
        obj.data.materials[0] = material("braco-ana")
    elif obj.name in ("camisa.manga.l", "camisa.ombro.l"):
        obj.data.materials[0] = material("manga-ana")
    elif not obj.active_material.name.startswith(KEPT):
        bpy.data.objects.remove(obj, do_unlink=True)

# Rolled cuff on the wiping elbow, in the same cotton as her shirt.
elbow, wrist, _ = bones["forearm.l"]
cuff = Vector(elbow).lerp(Vector(wrist), 0.63)
bind(capsule("punho", elbow, cuff, 0.15, 0.14, "manga-ana"), rig, "forearm.l")

action(rig, "polir", len(STROKES) - 1, lambda t, f: polish(rig, t, f))
export_rigged(os.path.join(out_dir(), "ana-polir.glb"))
