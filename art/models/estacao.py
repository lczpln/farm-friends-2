"""Tio Cedinho's weather station beside the farm house (#307/#308), one picture per level, the same spot:
1 a white louvred wood shelter on legs with a brass barometer dial on its front; 2 adds the rain gauge on a post
(a tube under a funnel); 3 adds the hygrometer (a round wood dial with a blue drop) on a short post.

`mlab blender estacao.py 1 --out estacao-1.glb` (1, 2, 3). Units: art px at density 1 (pieces/estacao.json
"unit": 2), axes like the atelier's (y up, z toward the eye); about 1.3x true size beside the house.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, art_cylinder, export, material, reset  # noqa: E402

LEGS = 13.0                    # the shelter stands on four legs this tall
LEG = 1.8
BOX = (14.0, 13.0, 11.0)       # the louvred shelter (x, y, z)
ROOF = (16.0, 1.6, 13.0)       # its flat cap, a little wider
SLATS = 5                      # louvres across the front
SLAT = 1.2                     # slat height
DIAL_R = 3.2                   # the barometer on the front
DIAL_T = 0.8
GAUGE_AT = (24.0, 8.0)         # rain gauge on its own post about a tile away (x, z)
GAUGE_POST = (2.6, 16.0)
GAUGE = (2.3, 6.0)             # tube radius, height
FUNNEL = (4.2, 2.6)            # funnel radius at the top, height: wide, so it reads from afar
HYGRO_AT = (-22.0, 8.0)        # hygrometer post (x, z)
HYGRO_POST = (3.0, 13.0)
HYGRO_R = 4.4


def level():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in ("1", "2", "3"):
        raise SystemExit("estacao.py needs a level: 1, 2 or 3")
    return int(names[0])


reset()
lvl = level()
paint = material("pintado", (0.9, 0.88, 0.8))
legs = material("madeira-escura", (0.4, 0.25, 0.18))
brass = material("latao", (0.85, 0.65, 0.25))
face = material("mostrador", (0.95, 0.93, 0.86))
needle = material("ponteiro", (0.6, 0.18, 0.15))
metal = material("metal", (0.55, 0.57, 0.6))
glass = material("vidro", (0.8, 0.86, 0.88))
drop = material("gota", (0.25, 0.45, 0.7))
wood = material("madeira", (0.55, 0.36, 0.22))
cold = material("frio", (0.25, 0.45, 0.7))
calm = material("calmo", (0.35, 0.55, 0.3))
hand = material("agulha", (0.2, 0.15, 0.12))

# the shelter: four legs, a closed box, louvres on the front, a cap
for k, (x, z) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
    art_box(f"perna{k}", (LEG, LEGS, LEG), (x * (BOX[0] / 2 - LEG), LEGS / 2, z * (BOX[2] / 2 - LEG)), legs)
art_box("abrigo", BOX, (0, LEGS + BOX[1] / 2, 0), paint)
for k in range(SLATS):
    y = LEGS + 1.6 + k * (BOX[1] - 2.4) / (SLATS - 1)
    art_box(f"veneziana{k}", (BOX[0] - 2.0, SLAT, 1.4), (0, y, BOX[2] / 2 + 0.7), paint, rot=(-35, 0, 0))
    art_box(f"veneziana-lado{k}", (1.4, SLAT, BOX[2] - 2.0), (BOX[0] / 2 + 0.7, y, 0), paint, rot=(0, 0, 35))
art_box("beiral", (ROOF[0], 0.8, ROOF[2]), (0, LEGS + BOX[1] + 0.4, 0), legs)
art_box("telhado", ROOF, (0, LEGS + BOX[1] + 0.8 + ROOF[1] / 2, 0), paint)
# the barometer: a brass ring, a pale face and a red needle on the louvres
front = BOX[2] / 2 + 1.6
art_cylinder("barometro", DIAL_R, DIAL_T, (0, LEGS + BOX[1] / 2, front), brass, rot=(90, 0, 0), segments=16)
art_cylinder("barometro-face", DIAL_R - 0.8, 0.3, (0, LEGS + BOX[1] / 2, front + DIAL_T / 2), face,
             rot=(90, 0, 0), segments=16)
# the scale's arc: blue (low), green, red (high) across the top of the face
dial_y = LEGS + BOX[1] / 2
for k, (arc, ang) in enumerate([(cold, 50), (calm, 0), (needle, -50)]):
    rad = math.radians(ang)
    art_box(f"barometro-arco{k}", (1.6, 0.8, 0.3), (-math.sin(rad) * 1.5, dial_y + math.cos(rad) * 1.5,
            front + DIAL_T / 2 + 0.25), arc, rot=(0, 0, ang))
art_box("barometro-ponteiro", (0.5, DIAL_R - 1.0, 0.3), (0.5, dial_y + 0.7, front + DIAL_T / 2 + 0.4),
        hand, rot=(0, 0, -35))

if lvl >= 2:
    gx, gz = GAUGE_AT
    art_box("pluviometro-poste", (GAUGE_POST[0], GAUGE_POST[1], GAUGE_POST[0]), (gx, GAUGE_POST[1] / 2, gz), legs)
    art_cylinder("pluviometro", GAUGE[0], GAUGE[1], (gx, GAUGE_POST[1] + GAUGE[1] / 2, gz), glass, segments=14)
    art_cylinder("pluviometro-agua", GAUGE[0] * 1.03, GAUGE[1] * 0.6, (gx, GAUGE_POST[1] + GAUGE[1] * 0.3, gz), drop,
                 segments=14)
    art_cone("funil", GAUGE[0] * 0.6, FUNNEL[0], FUNNEL[1],
             (gx, GAUGE_POST[1] + GAUGE[1] + FUNNEL[1] / 2, gz), metal, segments=14)

if lvl >= 3:
    hx, hz = HYGRO_AT
    art_box("higrometro-poste", (HYGRO_POST[0], HYGRO_POST[1], HYGRO_POST[0]), (hx, HYGRO_POST[1] / 2, hz), paint)
    art_cylinder("higrometro", HYGRO_R, 1.6, (hx, HYGRO_POST[1] + HYGRO_R - 0.5, hz + 1.4), wood, rot=(90, 0, 0),
                 segments=16)
    art_cylinder("higrometro-face", HYGRO_R - 0.8, 0.3, (hx, HYGRO_POST[1] + HYGRO_R - 0.5, hz + 2.3), face,
                 rot=(90, 0, 0), segments=16)
    art_cylinder("higrometro-gota", 1.6, 0.3, (hx, HYGRO_POST[1] + HYGRO_R - 0.5, hz + 2.5), drop, rot=(90, 0, 0),
                 segments=10)
export(f"estacao-{lvl}.glb")
