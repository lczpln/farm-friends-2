"""Well: a stone ring with dark water, two wooden posts, a windlass with its rope and a tiled gable roof.

Units: 1 Blender unit = 10 art px (pieces/poco-3d.json "unit": 10).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import box, cylinder, export, gable, lathe, marker, material, reset  # noqa: E402

RING_OUT = 3.6
RING_IN = 2.9
RING_H = 2.4
WATER_DROP = 1.6
POST_W = 1.0
POST_X = 3.1
POST_TOP = 8.0
WINDLASS_Z = 6.2
WINDLASS_R = 0.35
ROPE_W = 0.12
ROOF_SPAN = 4.8      # across the ridge, eave to eave
ROOF_RISE = 3.0
ROOF_LEN = 9.2       # along the ridge
ROOF_T = 0.35
ROOF_EAVE = 0.4
MOSS_AT = (200,)   # degrees round the ring's top: one clump on the front left, where it shows (the piece stamps a moss tuft)
MARK = 0.3

reset()
stone = material("pedra", (0.49, 0.35, 0.3))
stone_inside = material("pedra-dentro", (0.3, 0.2, 0.17))
water = material("agua", (0.15, 0.25, 0.35))
wood = material("madeira", (0.68, 0.39, 0.19))
dark = material("madeira-escura", (0.5, 0.27, 0.19))
roof = material("telhado", (0.43, 0.19, 0.15))

lathe("ring", [(RING_OUT, 0), (RING_OUT, RING_H), (RING_IN, RING_H), (RING_IN, RING_H - WATER_DROP)], stone,
      segments=28, cap_bottom=True)
lathe("water", [(0.0, RING_H - WATER_DROP), (RING_IN, RING_H - WATER_DROP)], water, segments=28)
lathe("ring-inside", [(RING_IN, RING_H - WATER_DROP), (RING_IN, RING_H)], stone_inside, segments=28, facing_in=True)

for side in (-1, 1):
    box(f"post{side}", (POST_W, POST_W, POST_TOP), (side * POST_X, 0, POST_TOP / 2), wood)
cylinder("windlass", WINDLASS_R, 2 * POST_X, (0, 0, WINDLASS_Z), dark, rot=(0, 90, 0))
rope_len = WINDLASS_Z - (RING_H - WATER_DROP) - 0.6
box("rope", (ROPE_W, ROPE_W, rope_len), (0, 0, WINDLASS_Z - rope_len / 2), dark)

half = ROOF_SPAN / 2 + ROOF_EAVE
slope = math.atan2(ROOF_RISE, ROOF_SPAN / 2)
slab = half / math.cos(slope)
for side in (-1, 1):
    y = side * half / 2
    z = POST_TOP + ROOF_RISE - (half / 2) * math.tan(slope)
    box(f"roof{side}", (ROOF_LEN, slab, ROOF_T), (0, y, z), roof, rot=(-side * math.degrees(slope), 0, 0))
gable("gable", ROOF_SPAN, ROOF_RISE, ROOF_LEN - 2 * ROOF_EAVE, POST_TOP, dark)
box("ridge", (ROOF_LEN + 0.2, 0.5, 0.5), (0, 0, POST_TOP + ROOF_RISE + 0.1), dark)

mid = (RING_OUT + RING_IN) / 2
for k, a in enumerate(MOSS_AT):
    marker(f"musgo-{k + 1}", (mid * math.cos(math.radians(a)), mid * math.sin(math.radians(a)), RING_H), (MARK, MARK, 0.04))

export("poco.glb")
