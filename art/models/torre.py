"""The village bell tower (pieces/torre.json): the tallest thing in the Vila do Sino, beside the chapel's facade.

One model, two states: `mlab blender torre.py restaurada --out torre.glb` or `... ruina --out torre-ruina.glb`.
Restored: a whitewashed shaft, an open belfry on four piers with the bell, a tiled pyramid roof and a cross. Ruin:
the roof is gone, two piers broke off, the bell lies cracked at the foot among rubble. Units: art px at density 1
("unit": 2), atelier axes (y up, z toward the eye).
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from abandono import (fallen_plaster_front, fallen_plaster_side, grime_front, grime_side, moss,  # noqa: E402
                      vine_side, weeds)
from common import art_box, export, material, mesh_object, reset  # noqa: E402

STATES = ("restaurada", "ruina")


def state_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in STATES:
        raise SystemExit(f"torre.py needs a state: {', '.join(STATES)}")
    return names[0]


RUIN = state_name() == "ruina"
S = 41.0          # shaft side
BASE = 8.0        # stone plinth
SHAFT_H = 128.0   # top of the shaft (the belfry floor)
BELFRY_H = 30.0   # open belfry
PIER = 8.0        # belfry corner piers
ROOF_H = 34.0     # pyramid roof
EAVE = 4.0


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def at(x, y, z):
    return (x, -z, y)


def pyramid(name, side, h, base_y, mat):
    """A square pyramid standing on base_y, its sides square to the walls."""
    bm = bmesh.new()
    r = side / math.sqrt(2)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=r, radius2=0.01, depth=h)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=__import__("mathutils").Matrix.Rotation(math.pi / 4, 3, "Z"))
    obj = mesh_object(name, bm, mat)
    obj.location = at(0, base_y + h / 2, 0)
    return obj


def lathe_at(name, profile, base, mat, segments=16):
    bm = bmesh.new()
    rings = [[bm.verts.new(at(base[0] + r * math.cos(2 * math.pi * k / segments), base[1] + y,
                              base[2] + r * math.sin(2 * math.pi * k / segments))) for k in range(segments)]
             for r, y in profile]
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(segments):
            j = (k + 1) % segments
            bm.faces.new((r0[k], r0[j], r1[j], r1[k]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        f.smooth = True
    return mesh_object(name, bm, mat)


BELL = [(0.5, 0), (11, 0), (10.5, 2.5), (7.5, 9), (6, 15), (4.5, 18), (0.5, 19)]
LIP = [(10.4, 0), (11.6, 0), (11.6, 1.6), (10.4, 1.6)]
# The restored bell: a wide flared mouth, a waist, rounded shoulders (the classic bell outline at game size, #177)
HUNG_BELL = [(0.5, 0), (12, 0), (11.6, 1.5), (9.2, 4), (7.6, 9), (7.2, 13.5), (6.6, 16.5), (5, 18.6), (2.5, 19.4), (0.5, 19.6)]
HUNG_LIP = [(11, 0), (12.8, 0), (12.8, 1.8), (11, 1.8)]
BELL_SCALE = 0.75
BELL_SHIFT = (5.0, -13.0)   # toward the middle of the left opening, clear of the front pier
BELL_DROP = 27.5           # from the belfry top to the bell mouth: it hangs clear of the floor


# Blender axes of the light from the upper left of the screen (art -x and +z), a little from above
TOWARD_LIGHT = (-0.62, -0.62, 0.48)


def tone_by_light(obj, lit, shade, lit_above=0.45, shade_below=-0.15):
    """Three value steps on a small round thing the project light alone leaves flat at game size: the faces turned to
    the light take `lit`, those turned away `shade`, the rest keep the object's own material (critic, #177)."""
    obj.data.materials.append(lit)
    obj.data.materials.append(shade)
    for poly in obj.data.polygons:
        facing = sum(n * l for n, l in zip(poly.normal, TOWARD_LIGHT))
        poly.material_index = 1 if facing > lit_above else 2 if facing < shade_below else 0

reset()
walls = slot("paredes-velhas" if RUIN else "paredes")
trim = slot("cornija")
art_box("plinth", (S + 3, BASE, S + 3), (0, BASE / 2, 0), slot("base"))
art_box("shaft", (S, SHAFT_H - BASE, S), (0, (SHAFT_H + BASE) / 2, 0), walls)
for y in (SHAFT_H / 3, SHAFT_H * 2 / 3, SHAFT_H):
    art_box(f"band{y}", (S + 4, 3, S + 4), (0, y, 0), trim)
# A slit window on each face to the eye, a clock-like oculus high up
art_box("slit-front-frame", (8, 22, 1.2), (0, SHAFT_H * 0.5, S / 2 + 0.5), slot("moldura"))
art_box("slit-front", (4, 18, 1.2), (0, SHAFT_H * 0.5, S / 2 + 1.0), slot("vitral"))
art_box("slit-side-frame", (1.2, 22, 8), (S / 2 + 0.5, SHAFT_H * 0.82, 0), slot("moldura"))
art_box("slit-side", (1.2, 18, 4), (S / 2 + 1.0, SHAFT_H * 0.82, 0), slot("vitral"))
art_box("door-frame", (16, 26, 1.2), (0, BASE + 13, S / 2 + 0.5), slot("moldura"))
art_box("door", (12, 23, 1.2), (0, BASE + 11.5, S / 2 + 1.0), slot("porta"))

# Belfry: four piers on the corners, a dark hollow between them, a cornice on top
# The belfry's floor and its back and left walls in deep shade, open toward the eye so the bell shows
dark = slot("oco")
INNER = S - 2 * PIER + 1
art_box("belfry-floor", (S - 1, 1, S - 1), (0, SHAFT_H + 0.5, 0), dark)
if not RUIN:
    art_box("belfry-back", (INNER, BELFRY_H, 1), (0, SHAFT_H + BELFRY_H / 2, -INNER / 2), dark)
    art_box("belfry-left", (1, BELFRY_H, INNER), (-INNER / 2, SHAFT_H + BELFRY_H / 2, 0), dark)
pier_tops = (BELFRY_H, 21.0, 12.0, 6.0) if RUIN else (BELFRY_H,) * 4
corners = ((-1, -1), (1, -1), (-1, 1), (1, 1))
for (cx, cz), top in zip(corners, pier_tops):
    px, pz = cx * (S - PIER) / 2, cz * (S - PIER) / 2
    art_box(f"pier{cx}{cz}", (PIER, top, PIER), (px, SHAFT_H + top / 2, pz), walls)
    if RUIN and top < BELFRY_H:
        # A jagged break: two smaller chunks at different heights on the snapped pier
        art_box(f"pier-jag{cx}{cz}a", (PIER * 0.5, 5, PIER * 0.6), (px - cx * PIER * 0.2, SHAFT_H + top + 2.5, pz), walls)
        art_box(f"pier-jag{cx}{cz}b", (PIER * 0.35, 3, PIER * 0.4), (px + cx * PIER * 0.25, SHAFT_H + top + 1.5,
                                                                     pz - cz * PIER * 0.2), walls)
if RUIN:
    # The back piers carry a broken lintel; the front ones snapped; the bell fell to the foot
    # The bell on its side, its dark mouth toward the eye, half buried in rubble
    MOUTH = [(0, 0.6), (10.2, 0.6), (10.2, 1.2), (0, 1.2)]
    for name, prof, mat in (("bell", BELL, slot("sino-velho")), ("bell-lip", LIP, slot("sino-boca")),
                            ("bell-mouth", MOUTH, slot("oco"))):
        obj = lathe_at(name, prof, (0, 0, 0), mat, segments=14)
        obj.rotation_euler = (math.radians(-80), 0, math.radians(40))
        obj.location = at(S / 2 + 12, 8, 16)
    for k, (dx, dz, s) in enumerate(((-6, 8, 6), (4, 10, 5), (-9, 0, 5), (8, 2, 4), (0, 12, 4))):
        art_box(f"bell-rubble{k}", (s, s * 0.8, s * 0.9), (S / 2 + 12 + dx, s * 0.4, 16 + dz), slot("entulho"),
                rot=(0, 35 * k, 12 * k))
    rubble = slot("entulho")
    for k, (x, z, s) in enumerate(((S / 2 + 6, -6, 6), (S / 2 + 3, 12, 5), (-S / 2 - 5, 10, 4), (6, S / 2 + 8, 5),
                                   (S / 2 + 14, 22, 5), (S / 2 + 20, 12, 4), (S / 2 + 6, 20, 6))):
        art_box(f"rubble{k}", (s, s * 0.7, s * 0.9), (x, s * 0.35, z), rubble, rot=(0, 25 * k, 9 * k))
else:
    # The bell hangs off the centre toward the left opening (the front pier would hide it) and low enough to clear
    # the eaves, a little larger than true scale, so it reads as the tower's bell at game size (#177)
    bell_x, bell_z = BELL_SHIFT
    bell_at = (bell_x, SHAFT_H + BELFRY_H - BELL_DROP, bell_z)
    bell = lathe_at("bell", [(r * BELL_SCALE, y * BELL_SCALE) for r, y in HUNG_BELL], bell_at, slot("sino"))
    tone_by_light(bell, slot("sino-luz"), slot("sino-sombra"))
    lathe_at("bell-lip", [(r * BELL_SCALE, y * BELL_SCALE) for r, y in HUNG_LIP], bell_at, slot("sino-boca"))
    art_box("bell-clapper", (2.5, 3, 2.5), (bell_x, bell_at[1] - 1.5, bell_z), slot("sino-luz"))
    yoke = BELL_DROP - 3 - 19.6 * BELL_SCALE
    art_box("bell-yoke", (2, yoke, 2), (bell_x, SHAFT_H + BELFRY_H - 3 - yoke / 2, bell_z), slot("cornija"))
    art_box("bell-beam", (S - 2, 2.5, 2.5), (0, SHAFT_H + BELFRY_H - 3, 0), slot("cornija"))
    art_box("cornice", (S + 6, 4, S + 6), (0, SHAFT_H + BELFRY_H + 2, 0), trim)
    pyramid("roof", S + 2 * EAVE, ROOF_H, SHAFT_H + BELFRY_H + 4, slot("telhado"))
    top = SHAFT_H + BELFRY_H + 4 + ROOF_H
    cross = slot("cruz")
    art_box("cross-post", (2.5, 16, 2.5), (0, top + 6, 0), cross)
    art_box("cross-arm", (10, 2.5, 2.5), (0, top + 9, 0), cross)

if RUIN:
    FACE = S / 2
    fallen_plaster_front("plaster-front", ((-8, 70, 10, 12), (9, 104, 8, 9), (6, 30, 9, 7)), FACE)
    fallen_plaster_side("plaster-side", ((-6, 56, 12, 10), (8, 96, 9, 8), (2, 24, 10, 6)), FACE)
    grime_front("grime-front", -FACE - 1, FACE + 1, BASE, 6, FACE)
    grime_side("grime-side", -FACE - 1, FACE + 1, BASE, 6, FACE)
    moss("moss", ((-6, SHAFT_H / 3 + 1.5, FACE + 1.5, 16, 3), (10, SHAFT_H * 2 / 3 + 1.5, FACE + 1.5, 10, 3),
                  (0, SHAFT_H + 1.5, FACE + 1.5, 20, 3)))
    vine_side("vine", FACE - 8, BASE, 60, FACE, seed=0.8)
    weeds("weeds", ((-FACE - 3, FACE + 2, 5), (FACE + 3, -8, 5), (-2, FACE + 4, 4)))

export(f"torre-{state_name()}.glb")
