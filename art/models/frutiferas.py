"""Fruit trees: laranjeira, mangueira, jabuticabeira. Art units (density 1), Blender axes, the front is -y.

`mlab blender frutiferas.py <tree> --out <tree>.glb` builds the grown tree with its flowers and fruit as their own
slots, so one model gives three stages (the piece's presets hide what a stage has not grown yet): "flor-N" and
"fruta-N" sit on leaf clump N and move with it in the wind (jabuticabeira's grow on the bark: "flor", "fruta").
`<tree>-muda` builds the sapling. The young tree is the grown model drawn smaller with flowers and fruit hidden.
Where a part changes colour (a mango ripening from green to red, a mango panicle pink at the foot, the jabuticaba's
peeling bark) the model carries a small colour picture; the piece draws it with textureMode "albedo" (palette only).
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arvores import clump, roots, trunk_and_limbs, tube, tufts  # noqa: E402
from common import export, material, mesh_object, reset  # noqa: E402

LEAF = (0.25, 0.4, 0.2)
SPACING = 2.6      # fruit and flowers stay this many of their radii apart, so each reads as its own
FRONT_LIMIT = 0.45  # a fruit or flower sits only where the clump faces the camera (direction y below this)
MANGO_TALL = 1.35   # a mango is this much taller than wide (in its radius)
MANGO_GROUP_GAP = 5.0  # mango groups stand this far apart across the screen
MANGO_STALK = (0.3, 0.2, 0.12)
MANGO_CLEAR = 12.0  # mangoes hang at least this far from the trunk across the screen (x + y in the iso view)
RIM_SHARE = 0.5    # this share of the fruit sits on the crown's outline (left and right sides), where it shows best

# colour ramps, bottom to top (sRGB 0..1); the piece quantizes them to its palette roles
MANGO_RAMP = [(0.85, 0.45, 0.15), (0.87, 0.55, 0.16), (0.88, 0.65, 0.18), (0.88, 0.68, 0.2), (0.68, 0.66, 0.22), (0.5, 0.6, 0.25)]  # gold body, orange foot, green fading in at the shoulder
MANGO_BLUSH = (0.75, 0.28, 0.2)  # a red blush only on the lit side
PANICLE_RAMP = [(0.85, 0.62, 0.5), (0.9, 0.8, 0.55), (0.93, 0.88, 0.7)]
BARK_PATCHES = [(0.52, 0.47, 0.4), (0.52, 0.47, 0.4), (0.52, 0.47, 0.4), (0.44, 0.37, 0.32), (0.44, 0.37, 0.32), (0.46, 0.33, 0.25)]  # grey-beige leads; cinnamon least
BARK_SEAM = (0.36, 0.22, 0.16)  # the dark rim along part of the plates  # beige, green-grey, rust

TREES = {
    # a round, dense dome down near the ground on a short trunk
    "laranjeira": {
        "seed": 11,
        "trunk": (4.6, 2.8, 16.0, (0.0, 0.0)),
        "clumps": tufts(14, [(0, 3, 34, "L"), (-10, 2, 30, "L"), (10, 1, 31, "L"),
                             (-17, -1, 25, "M"), (17, -2, 26, "M"), (1, -8, 27, "M"), (-5, 7, 43, "M"), (7, 5, 42, "M"),
                             (-11, -7, 20, "S"), (12, -8, 21, "S"), (0, 4, 48, "S")]),
        "limbs": [(12, 1), (13, 2), (11, 3), (12, 4), (11, 5)],
        "roots": 3,
        "fruit": {"kind": "ball", "count": 30, "size": 2.6},
        "flower": {"kind": "ball", "count": 50, "size": 1.4},
    },
    # broad, dark and heavy: the crown wider than tall, mangoes hanging under it
    "mangueira": {
        "seed": 12, "deco": 108,
        "trunk": (6.4, 3.8, 20.0, (0.0, 0.0)),
        "clumps": tufts(19, [(0, 4, 48, "L"), (-15, 2, 43, "L"), (15, 1, 44, "L"),
                             (-27, -1, 37, "M"), (27, -2, 38, "M"), (0, -10, 40, "M"), (-8, 9, 58, "M"), (9, 7, 57, "M"),
                             (-33, -4, 31, "S"), (33, -5, 32, "S"), (-16, -11, 33, "S"), (17, -12, 34, "S")]),
        "limbs": [(16, 1), (17, 2), (15, 3), (16, 4), (14, 5), (15, 6)],
        "roots": 3,
        "fruit": {"kind": "mango", "count": 24, "size": 2.9},
        "flower": {"kind": "panicle", "count": 40, "size": 1.05},
    },
    # several pale stems from a low fork, a low wide crown; flowers and fruit grow on the bark
    "jabuticabeira": {
        "seed": 13,
        "stems": [(-17, -6, 34), (16, -7, 35), (-4, -10, 34), (6, -9, 33), (-9, 7, 39), (10, 6, 38)],
        "clumps": tufts(14, [(0, 4, 47, "L"), (-13, 2, 44, "L"), (13, 1, 45, "L"),
                             (-24, -1, 39, "M"), (24, -2, 40, "M"), (-6, -8, 41, "M"), (7, -9, 40, "M"),
                             (-8, 9, 55, "S"), (9, 7, 54, "S"), (-30, -4, 34, "S"), (30, -5, 35, "S")]),
        "fruit": {"kind": "berry", "count": 300, "size": 1.2},
        "flower": {"kind": "speck", "count": 40, "size": 0.55},
    },
}

# the sapling: a thin stem with a few small tufts
SAPLING = {"stem": (1.3, 0.7, 12.0), "clumps": tufts(5, [(0, 2, 15, "L"), (-4, 0, 12, "M"), (4, -1, 13, "M"),
                                                        (1, -3, 10, "S")])}


def model_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    known = list(TREES) + [f"{t}-muda" for t in TREES]
    if not names or names[0] not in known:
        raise SystemExit(f"frutiferas.py needs a model name: {', '.join(known)}")
    return names[0]


def picture(name, width, height, colour_at):
    """A small packed colour picture, colour_at(x, y) -> rgb with y from the bottom."""
    img = bpy.data.images.new(name, width, height)
    px = []
    for y in range(height):
        for x in range(width):
            px.extend((*colour_at(x, y), 1.0))
    img.pixels = px
    img.pack()
    return img


def ramp_colours(ramp, rows=1):
    """colour_at(x, y) of a bottom-to-top ramp; with rows > 1 each colour takes that many rows and the row where
    two meet is a checker of both (a 1 px dither between bands)."""
    def colour_at(x, y):
        band, inner = divmod(y, rows)
        if rows > 1 and inner == rows - 1 and band + 1 < len(ramp):
            return ramp[band + (x + y) % 2]
        return ramp[band]
    return colour_at


def ramp_picture(name, ramp, width=1, rows=1):
    return picture(name, width, len(ramp) * rows, ramp_colours(ramp, rows))


def mango_picture(name, width=8, rows=4):
    """The mango ramp (dithered bands) with a red blush on the lit left side of the body."""
    base = ramp_colours(MANGO_RAMP, rows)

    def colour_at(x, y):
        if x == width - 1 and y == len(MANGO_RAMP) * rows - 1:
            return MANGO_STALK
        c = base(x, y)
        band = y // rows
        if x <= 1 and 0 <= band <= 2:
            return MANGO_BLUSH if (x + y) % 2 == 0 or x == 0 else c
        return c
    return picture(name, width, len(MANGO_RAMP) * rows, colour_at)


def bark_picture(name, size=32, seed=3):
    """Peeling bark: irregular plates of three tones (nearest of a few random plate centres, wrapping)."""
    rng = random.Random(seed)
    centres = [(rng.random() * size, rng.random() * size, k % len(BARK_PATCHES)) for k in range(10)]

    def nearest(x, y):
        best, second, tone, which = 1e9, 1e9, 0, 0
        for k, (cx, cy, t) in enumerate(centres):
            dx = min(abs(x - cx), size - abs(x - cx))
            dy = min(abs(y - cy), size - abs(y - cy)) * 0.6  # plates are taller than wide
            d = dx * dx + dy * dy
            if d < best:
                best, second, tone, which = d, best, t, k
            elif d < second:
                second = d
        return best, second, tone, which

    def colour_at(x, y):
        best, second, tone, which = nearest(x, y)
        # the edge between two plates: a dark seam on every other plate (bark peels, not paints)
        if which % 2 == 0 and math.sqrt(second) - math.sqrt(best) < 1.0:
            return BARK_SEAM
        return BARK_PATCHES[tone]
    return picture(name, size, size, colour_at)


def textured(name, img):
    mat = material(name, (0.6, 0.6, 0.6))
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.interpolation = "Closest"
    mat.node_tree.links.new(tex.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    return mat


def ball(bm, at, r, squash=1.0, uv=None):
    """A round fruit; with uv, its picture runs bottom to top (v 0 at its foot, 1 at its top)."""
    geo = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for v in geo["verts"]:
        v.co = Vector((v.co.x, v.co.y, v.co.z * squash)) + at
    if uv is not None:
        faces = {f for v in geo["verts"] for f in v.link_faces}
        for f in faces:
            for loop in f.loops:
                loop[uv].uv = (0.5, min(0.99, max(0.01, (loop.vert.co.z - at.z + r * squash) / (2 * r * squash))))


def mango(bm, at, r, uv, rng, stalk=None, lean=1):
    """A fat bean on a short stalk, a little tilted, ripening from green at the foot to red on top."""
    tilt = lean * rng.uniform(0.15, 0.35)
    geo = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
    for v in geo["verts"]:
        x, y, z = v.co
        bean = (1 + 0.2 * x) * (1 + 0.22 * -z)  # one side fuller and wider below: a bean, not a drop
        p = Vector((x * r * 0.85 * bean, y * r * 0.8 * bean, z * r * MANGO_TALL))
        p = Vector((p.x * math.cos(tilt) - p.z * math.sin(tilt), p.y, p.x * math.sin(tilt) + p.z * math.cos(tilt)))
        v.co = p + at
    faces = {f for v in geo["verts"] for f in v.link_faces}
    up = Vector((-math.sin(tilt), 0, math.cos(tilt)))
    side = Vector((math.cos(tilt), 0, math.sin(tilt)))
    for f in faces:
        for loop in f.loops:
            rel = loop.vert.co - at
            # along the bean and a little across it: the colour line runs diagonal, as on a real mango
            h = (rel.dot(up) + 0.35 * rel.dot(side)) / (2 * MANGO_TALL * r) + 0.5
            loop[uv].uv = (min(0.99, max(0.01, (rel.x - rel.y * 0.5 + r) / (2 * r))), min(0.99, max(0.01, h)))
    length = stalk if stalk is not None else r * 1.4
    stem = bmesh.ops.create_cone(bm, cap_ends=True, segments=5, radius1=0.5, radius2=0.5, depth=length)
    for v in stem["verts"]:
        v.co += at + Vector((0, 0, r * MANGO_TALL + length * 0.5))
    for f in {f for v in stem["verts"] for f in v.link_faces}:
        for loop in f.loops:
            loop[uv].uv = (0.99, 0.99)  # the stalk: the picture's dark top-right pixel


def panicle(bm, at, r, uv):
    """A mango flower panicle: a low cone of five specks, pink at the foot, cream at the tip."""
    specks = [(-1, 0, 0), (1, 0.2, 0), (0, -1, 0.1), (0.1, 0.9, 0), (0, 0, 1.4)]
    for sx, sy, sz in specks:
        geo = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
        centre = at + Vector((sx * r * 1.1, sy * r * 1.1, sz * r * 1.2))
        for v in geo["verts"]:
            v.co += centre
        for f in {f for v in geo["verts"] for f in v.link_faces}:
            for loop in f.loops:
                loop[uv].uv = (0.5, min(0.99, max(0.01, (loop.vert.co.z - at.z + r) / (r * 3.6))))


def screen_x(p):
    """Where a point falls across the screen in the iso view."""
    return (p.x + p.y) * 0.7071


def hang_group(bm, twig, r, uv, rng, spec, feet):
    """A pair or a trio of mangoes hanging from one twig, side by side across the screen with a gap, each on its
    own dark stalk; none on the trunk or low. Returns how many were hung."""
    group = rng.choice((2, 2, 3))
    across = Vector((0.7071, 0.7071, 0))
    hung = 0
    for g in range(group):
        stalk = rng.uniform(1.4, 2.0)
        off = across * ((g - (group - 1) / 2) * r * 2.9) + Vector((0, -0.4, -rng.uniform(0, 0.5) * r))
        foot = twig + off - Vector((0, 0, stalk + r * MANGO_TALL))
        low = foot.z - r * MANGO_TALL < spec["trunk"][2] * 0.5
        on_trunk = abs(screen_x(foot)) < MANGO_CLEAR and foot.z - r * MANGO_TALL < spec["trunk"][2] * 1.05
        if low or on_trunk or any((foot - q).length < r * 2.7 for q in feet):
            continue
        feet.append(foot)
        mango(bm, foot, r * rng.uniform(0.92, 1.05), uv, rng, stalk, lean=1 if g % 2 else -1)
        hung += 1
    return max(hung, 1)


def inside_other(p, k, clumps, margin=0.9):
    for j, (c, rr) in enumerate(clumps):
        if j == k:
            continue
        d = Vector(((p.x - c[0]) / rr[0], (p.y - c[1]) / rr[1], (p.z - c[2]) / (rr[2] * 0.82)))
        if d.length < margin:
            return True
    return False


def outermost(clumps):
    """The clumps whose side makes the crown's outline: the leftmost and rightmost few."""
    left = sorted(range(len(clumps)), key=lambda k: clumps[k][0][0] - clumps[k][1][0])
    right = sorted(range(len(clumps)), key=lambda k: -(clumps[k][0][0] + clumps[k][1][0]))
    return set(left[:3]) | set(right[:3])


def on_clumps(spec, what, rng, pictures):
    """Flowers or fruit spread on the leaf clumps, each clump's in its own slot so the wind carries them along."""
    look = spec[what]
    kind = look["kind"]
    clumps = spec["clumps"]
    rim = sorted(outermost(clumps))
    per, spots, feet = {}, [], []
    tries = placed = rim_placed = 0
    while placed < look["count"] and tries < look["count"] * 300:
        tries += 1
        on_rim = (kind == "ball" and what == "fruit" and rim_placed < look["count"] * RIM_SHARE
                  and rng.random() < RIM_SHARE)
        k = rng.choice(rim) if on_rim else rng.randrange(len(clumps))
        c, rr = clumps[k]
        d = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
        if d.length < 0.2 or d.length > 1:
            continue
        d.normalize()
        if d.y > FRONT_LIMIT:
            continue
        if on_rim and (abs(d.x) < 0.75 or (d.x < 0) != (c[0] < 0)):
            continue  # on the outline: the clump's outer side
        if kind == "mango" and (d.z > -0.15 or d.y > -0.1):
            continue  # mangoes hang from under the crown, on the side the camera sees
        if kind == "panicle" and d.z < 0.2:
            continue  # panicles stand on top
        out = 1.08 if on_rim else 1.02  # rim fruit stands a little out of the crown
        if kind == "panicle":
            out = 0.97
        p = Vector(c) + Vector((d.x * rr[0], d.y * rr[1], d.z * rr[2] * 0.82)) * out
        if inside_other(p, k, clumps):
            continue
        if kind != "mango" and any((p - q).length < look["size"] * SPACING for q in spots):
            continue
        if kind == "mango" and any(abs(screen_x(p) - screen_x(q)) < MANGO_GROUP_GAP for q in spots):
            continue  # groups spread round the crown, a gap between each
        spots.append(p)
        rim_placed += 1 if on_rim else 0
        bm = per.setdefault(k, bmesh.new())
        uv = bm.loops.layers.uv.verify()
        r = look["size"] * rng.uniform(0.9, 1.1)
        if kind == "ball":
            ball(bm, p, r)
        elif kind == "panicle":
            panicle(bm, p, r, uv)
        else:
            placed += hang_group(bm, p, r, uv, rng, spec, feet) - 1
        placed += 1
    slot = "fruta" if what == "fruit" else "flor"
    img = pictures.get(kind)
    for k, bm in sorted(per.items()):
        for f in bm.faces:
            f.smooth = True
        name = f"{slot}-{k + 1}"
        mesh_object(name, bm, textured(name, img) if img else material(name, (0.85, 0.5, 0.2)))


def on_bark(spec, what, rng, stems):
    """Jabuticabas in bunches stuck to the stems (bark showing between them); the flowers as small specks."""
    look = spec[what]
    bm = bmesh.new()
    spots = []
    bunches = look["count"] if look["kind"] == "speck" else look["count"] // 8
    per_bunch = 4 if look["kind"] == "speck" else 8
    made = tries = 0
    while made < bunches and tries < bunches * 400:
        tries += 1
        a, b, r0, r1 = stems[rng.randrange(len(stems))]
        t = rng.uniform(0.05, 0.6) if look["kind"] == "berry" else rng.uniform(0.1, 0.78)
        axis = b - a
        side = axis.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-6 else Vector((1, 0, 0))
        up = axis.cross(side).normalized()
        ang = rng.uniform(0, 2 * math.pi)
        placed = 0
        for _ in range(per_bunch * 20):
            if placed >= per_bunch:
                break
            tt = t + rng.uniform(-0.1, 0.1)
            aa = ang + rng.uniform(-1.0, 1.0)
            out = (side * math.cos(aa) + up * math.sin(aa)).normalized()
            if out.y > -0.25:
                continue  # only on the face the camera sees
            rad = r0 + (r1 - r0) * tt
            p = a + axis * tt + out * (rad + look["size"] * 0.45)
            if any((p - q).length < look["size"] * 2.25 for q in spots):  # a bunch: close, a pixel of bark between
                continue
            spots.append(p)
            ball(bm, p, look["size"] * rng.uniform(0.9, 1.1))
            placed += 1
        made += 1 if placed else 0
    for f in bm.faces:
        f.smooth = True
    slot = "fruta" if what == "fruit" else "flor"
    mesh_object(slot, bm, material(slot, (0.3, 0.15, 0.3)))


def jabuticaba_stems(spec, bark, rng):
    """A short foot that forks low into several stems, each up into the crown; bark picture laid around them."""
    tube("tronco", [(6.4, (0, 0, 0)), (5.2, (0, 0, 1.2)), (4.6, (0, 0, 4))], bark, rng)
    stems = []
    for k, top in enumerate(spec["stems"]):
        a = Vector((top[0] * 0.1, top[1] * 0.1, 3))
        b = Vector(top)
        mid = a.lerp(b, 0.5) + Vector((top[0] * 0.08, top[1] * 0.08, 0))
        tube(f"haste{k}", [(3.0, tuple(a)), (2.4, tuple(mid)), (1.8, tuple(b))], bark, rng)
        stems.append((a, b, 3.0, 1.8))
    for obj in bpy.data.objects:
        if obj.type != "MESH" or not (obj.name == "tronco" or obj.name.startswith("haste")):
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        uv = bm.loops.layers.uv.verify()
        for f in bm.faces:
            for loop in f.loops:
                co = loop.vert.co
                # plates across the stem and up it; a little noise so the picture's repeat does not line up
                loop[uv].uv = ((co.x * 0.7 - co.y * 0.4) / 11 + 0.08 * noise.noise(co * 0.3), co.z / 15)
        bm.to_mesh(obj.data)
        bm.free()
    return stems


def sapling(bark, rng):
    foot, top, h = SAPLING["stem"]
    tube("tronco", [(foot * 1.3, (0, 0, 0)), (foot, (0, 0, 1)), (top, (0.4, 0, h))], bark, rng)
    for k, (centre, radii) in enumerate(SAPLING["clumps"]):
        clump(f"copa-{k + 1}", centre, radii, rng, material(f"copa-{k + 1}", LEAF))


if __name__ == "__main__":
    reset()
    name = model_name()
    bark = material("casca", (0.3, 0.17, 0.12))
    if name.endswith("-muda"):
        sapling(bark, random.Random(TREES[name[:-5]]["seed"]))
    else:
        spec = TREES[name]
        rng = random.Random(spec["seed"])
        if name == "jabuticabeira":
            bark = textured("casca", bark_picture("casca-placas"))
            stems = jabuticaba_stems(spec, bark, rng)
        else:
            trunk_and_limbs(spec, bark, rng)
            roots(spec["roots"], spec["trunk"][0], bark, rng)
        for k, (centre, radii) in enumerate(spec["clumps"]):
            clump(f"copa-{k + 1}", centre, radii, rng, material(f"copa-{k + 1}", LEAF))
        deco = random.Random(spec.get("deco", spec["seed"] + 100))
        pictures = {"mango": mango_picture("manga"), "panicle": ramp_picture("panicula", PANICLE_RAMP)}
        if name == "jabuticabeira":
            on_bark(spec, "flower", deco, stems)
            on_bark(spec, "fruit", deco, stems)
        else:
            on_clumps(spec, "flower", deco, pictures)
            on_clumps(spec, "fruit", deco, pictures)
    export(f"{name}.glb")
