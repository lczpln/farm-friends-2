"""Everything worn on the head but the hats: every haircut, beard and pair of glasses, modelled in 3D on the shared head
(imported by personagem.py, never run alone), so the engine turns them with the face (Lucas 2026-12-23).

A haircut is a cap over the skull and strands combed over it, in slots named after its wear item: `cabelo-longo`,
`cabelo-longo-franja`... Its alternating strands are two slots, so the outline parts them. Points are in head radii from
the head's middle (cabeca.at).
"""
import math
import random

import bmesh
from mathutils import Vector

from cabeca import FACE_DEPTH, FACE_PITCH, HEAD_R, MIDDLE, SIDES, at, cell_marks, face_y, on_head, skull
from rig import ellipsoid, link, material

# the hair's inner shell, over the skull and a little behind its middle
SHELL = (1.06, 1.03, 1.05)
SHELL_AT = Vector((0, 0.04, 0.03))
# a strand is widest this far along
STRAND_WIDEST = 0.35


# ---- directions and points on the head

def turned(around, down):
    """The direction `around` degrees from the face to her left and `down` degrees from the top of the head."""
    around, down = math.radians(around), math.radians(down)
    return Vector((math.sin(down) * math.sin(around), -math.sin(down) * math.cos(around), math.cos(down)))


def level(around, z):
    """The direction `around` degrees from the face that meets height z."""
    return turned(around, math.degrees(math.acos(max(-1, min(1, z)))))


def levels(*spots):
    return [level(around, z) for around, z in spots]


def hang(x, y, z):
    """A point given as the body stands (its face not turned up), so what hangs falls straight down."""
    a = math.radians(FACE_PITCH)
    return (x, y * math.cos(a) - z * math.sin(a), y * math.sin(a) + z * math.cos(a))


def on_shell(direction, radii=SHELL):
    """The point of the hair's inner shell in a direction."""
    d = Vector(direction).normalized()
    return d / math.sqrt((d.x / radii[0]) ** 2 + (d.y / radii[1]) ** 2 + (d.z / radii[2]) ** 2) + SHELL_AT


def combed(pole, end, steps, radii=SHELL):
    """A path over the skull from beside pole to end (directions): how a strand is combed."""
    a, b = Vector(pole).normalized(), Vector(end).normalized()
    turn = a.angle(b)
    return [tuple(on_shell((a * math.sin((1 - t) * turn) + b * math.sin(t * turn)) / math.sin(turn), radii)) for t in steps]


def on_jaw(x, z, out=0.06):
    return (x, -math.sqrt(max(0.02, 1 - x * x - (z / 0.98) ** 2 * 0.72)) * FACE_DEPTH - out, z)


def hairline(front=0.40, temple=0.12, burn=-0.12, nape=-0.44):
    """The height the hair is cut at, by where it is: over the forehead, the temples, the sideburns and the nape."""
    def height(x, y):
        if y < -0.45:
            return front
        if y < -0.2:
            return front + (temple - front) * (y + 0.45) / 0.25
        if y < 0.1:
            return temple + (burn - temple) * min(1, (y + 0.2) / 0.1)
        return burn + (nape - burn) * min(1, (y - 0.1) / 0.5)
    return height


# ---- under a hat

# what a cut's item under a hat is named: the same cut with its top pressed flat, so none of it stands over a crown
UNDER_HAT = "chapeu"
# the hat's edge over the forehead and at the nape (degrees over the head's middle): over it the hair lies on the skull
HAT_EDGE_FRONT, HAT_EDGE_BACK = 27, 23
# how far out hair may stand under the hat (head radii), what is left there of its own thickness, how fast it swells back
# to its shape below the edge (radii a radian), and how round it turns there (higher: a sharper corner)
HAT_ROOM, HAT_THICKNESS, HAT_SWELL = 1.02, 0.03, 2.6
HAT_ROUNDING = 3


def pressed(obj, swell=HAT_SWELL):
    """Press a piece of hair under a hat: each point goes in towards the head's middle to what the hat leaves it."""
    for v in obj.data.vertices:
        p = (v.co - MIDDLE) / HEAD_R
        out, around = p.length, math.hypot(p.x, p.y)
        over = out - HAT_ROOM
        if over <= 0:
            continue
        back = (1 + p.y / max(1e-6, around)) / 2
        edge = math.radians(HAT_EDGE_FRONT + (HAT_EDGE_BACK - HAT_EDGE_FRONT) * back)
        room = HAT_THICKNESS * math.tanh(over) + swell * max(0.0, edge - math.atan2(p.z, around))
        left = (over ** -HAT_ROUNDING + room ** -HAT_ROUNDING) ** (-1 / HAT_ROUNDING)
        v.co = MIDDLE + p * (HEAD_R * (HAT_ROOM + left) / out)
    return obj


# ---- the pieces hair is made of

def slot_below(obj, z, slot):
    """The part of a strand under height z (head radii) in a slot of its own: hair whose ends may take another colour."""
    obj.data.materials.append(material(slot))
    low = at(0, 0, z).z
    for face in obj.data.polygons:
        if face.center.z < low:
            face.material_index = 1
    return obj


def smooth(points, count):
    """A curve through points (Catmull-Rom), count + 1 points of it."""
    points = [Vector(p) for p in points]
    ends = [points[0] * 2 - points[1]] + points + [points[-1] * 2 - points[-2]]
    curve = []
    for i in range(count + 1):
        t = i / count * (len(points) - 1)
        k = min(int(t), len(points) - 2)
        u = t - k
        a, b, c, d = ends[k:k + 4]
        curve.append(0.5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return curve


def strand(name, path, width, thick, slot, sides=8, n=12, tip=0.0, root=0.6, flat=None):
    """A strand of hair: a flattened tube along path, widest a third along, closing from its root's share of the width to its
    tip's. It lies on the head, or its width runs along flat."""
    curve = smooth([at(*p) for p in path], n)
    bm, rings = bmesh.new(), []
    for i, p in enumerate(curve):
        along = i / n
        way = (curve[min(n, i + 1)] - curve[max(0, i - 1)]).normalized()
        if flat is None:
            out = p - MIDDLE
            out = out - way * out.dot(way)
            out = out.normalized() if out.length > 1e-4 else Vector((0, 0, 1))
            side = way.cross(out)
        else:
            side = Vector(flat)
            side = (side - way * side.dot(way)).normalized()
            out = side.cross(way)
        if along < STRAND_WIDEST:
            share = root + (1 - root) * along / STRAND_WIDEST
        else:
            share = tip + (1 - tip) * max(0.0, math.cos((along - STRAND_WIDEST) / (1 - STRAND_WIDEST) * math.pi / 2))
        w, h = max(0.004, width * HEAD_R * share), max(0.004, thick * HEAD_R * (0.35 + 0.65 * share))
        turns = [2 * math.pi * k / sides for k in range(sides)]
        rings.append([bm.verts.new(p + side * (w * math.cos(a)) + out * (h * math.sin(a))) for a in turns])
    for low, high in zip(rings, rings[1:]):
        for j in range(sides):
            bm.faces.new((low[j], low[(j + 1) % sides], high[(j + 1) % sides], high[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm, slot)


def cut_where(obj, keep):
    """Leave out the mesh's points where keep(x, y, z) is false."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(*((v.co - MIDDLE) / HEAD_R))], context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()
    return obj


class Cut:
    """One item being modelled: its slots are its name and name-<part>. under_hat: the cut as a hat leaves it."""

    def __init__(self, arm, name, under_hat=False):
        self.arm, self.name, self.count = arm, name, 0
        self.under_hat, self.swell = under_hat, HAT_SWELL

    def slot(self, part=""):
        return f"{self.name}-{part}" if part else self.name

    def id(self):
        self.count += 1
        return f"{self.name}.{self.count}"

    def add(self, obj):
        return on_head(pressed(obj, self.swell) if self.under_hat else obj, self.arm)

    def cap(self, r=1.045, part="lados", line=None):
        """The hair close to the skull, down to its hairline."""
        line = line or hairline()
        radii = r if isinstance(r, tuple) else (r, r - 0.01, r - 0.01)
        ball = ellipsoid(self.id(), tuple(HEAD_R * q for q in radii), tuple(at(*SHELL_AT)), self.slot(part), 56, 36)
        self.add(cut_where(ball, lambda x, y, z: z > line(x, y)))

    def strand(self, path, width, thick, part="", ends=None, **how):
        """ends: (height, part), the slot of what hangs lower than that."""
        obj = strand(self.id(), path, width, thick, self.slot(part), **how)
        self.add(slot_below(obj, ends[0], self.slot(ends[1])) if ends else obj)

    def comb(self, pole, ends, width=0.2, thick=0.16, radii=(1.07, 1.03, 1.05), steps=(0.1, 0.45, 0.75, 1.0), parts=("", "b"), flick=0.0, tip=0.5, root=0.45):
        """Strands combed over the skull from beside pole to each end, in alternating parts; flick: their ends turned out."""
        for i, end in enumerate(ends):
            path = combed(pole, end, steps, radii)
            if flick:
                x, y, z = path[-1]
                path.append((x * (1 + flick), y * (1 + flick), z - 0.04))
            self.strand(path, width, thick, parts[i % len(parts)], tip=tip, root=root)

    def fall(self, pole, around, low, width=0.2, thick=0.15, radii=(1.1, 1.06, 1.06), spread=1.0, tip=0.55, root=0.45, ends=None):
        """Long strands in alternating parts: over the skull from pole to its widest, then straight down to low(around).
        ends: the heights the odd and the even strands' ends (parts pontas, pontas-b) begin at."""
        for i, a in enumerate(around):
            path = combed(pole, level(a, 0.05), (0.12, 0.45, 0.75, 1.0), radii)
            x, y, z = path[-1]
            hem, widest = low(a), 1 + 0.02 * spread
            path += [(x * widest, y * widest, (z + hem) / 2), (x * 0.98 * spread, y * 0.98 * spread, hem)]
            odd = i % 2
            self.strand(path, width, thick, "b" if odd else "", (ends[odd], "pontas-b" if odd else "pontas") if ends else None, tip=tip, root=root, n=18)

    def ball(self, middle, radii, part="", segments=14, rings=10):
        radii = radii if isinstance(radii, tuple) else (radii,) * 3
        self.add(ellipsoid(self.id(), tuple(HEAD_R * q for q in radii), tuple(at(*middle)), self.slot(part), segments, rings))


# ---- the haircuts

def curto(c):
    c.cap()
    c.comb((0.22, 0.30, 1), levels((-160, 0.0), (-128, 0.05), (-98, 0.12), (-70, 0.22), (-44, 0.33), (-18, 0.36), (8, 0.38), (34, 0.36), (60, 0.26),
                                   (88, 0.14), (118, 0.06), (150, 0.0), (180, -0.02)), width=0.23, thick=0.17)


def militar(c):
    """A flat top: the sides close, the top an upright brush cut level."""
    c.cap(1.02, line=hairline(0.42, 0.15, -0.05, -0.36))
    top = ellipsoid(c.id(), (1, 1, 1), (0, 0, 0), c.slot(), 40, 24)
    for v in top.data.vertices:
        d = v.co.normalized()
        d /= (d.x ** 4 + d.y ** 4 + d.z ** 4) ** 0.25  # a ball squared off
        v.co = at(0.74 * d.x, 0.78 * d.y, 0.80 + 0.40 * d.z)
    c.add(top)
    bristles = 20
    for i in range(bristles):
        a = 2 * math.pi * i / bristles
        square = 1 / (math.sin(a) ** 4 + math.cos(a) ** 4) ** 0.25
        x, y = 0.76 * square * math.sin(a), -0.80 * square * math.cos(a)
        c.strand([(x * 0.98, y * 0.98, 0.38), (x * 1.06, y * 1.06, 0.72), (x * 1.04, y * 1.04, 1.05), (x * 0.94, y * 0.94, 1.23)], 0.155, 0.1,
                 "b" if i % 2 else "", tip=0.7, root=0.9)


def raspado(c):
    c.cap(1.022, "", hairline(0.42, 0.14, -0.06, -0.38))


def espetado(c):
    """Thick tufts standing up and out, a jagged fringe."""
    c.cap(1.04)
    up = Vector((0, 0, 1))
    tufts = []  # where it grows, how far it stands, its width and thickness
    for j in range(8):  # the sides and the back, lying out and a little down
        d = turned(74 + 212 * j / 7, 88)
        # under a hat they hang close to the head: out at the eyes' height they read as an animal's ears
        reach = d * 0.06 + Vector((0, 0.04, -0.42)) if c.under_hat else d * 0.36 + Vector((0, 0.05, -0.16))
        tufts.append((d, reach, 0.25, 0.22))
    for j in range(9):
        d = turned(62 + 236 * j / 8, 62)
        tufts.append((d, d * 0.42 + Vector((0, 0.03, 0.12)), 0.27, 0.22))
    for a in (-46, -22, 2, 26, 50):  # the fringe
        d = turned(a, 50)
        tufts.append((d, Vector((d.x * 0.30, -0.26, -0.26 + 0.05 * (a % 4))), 0.2, 0.16))
    for j in range(9):
        d = turned(360 * j / 9 + 12, 38)
        tufts.append((d, d * 0.30 + Vector((0, 0.02, 0.36)), 0.27, 0.22))
    for a in (0, 120, 240):  # the crown
        d = turned(a, 12)
        tufts.append((d, d * 0.12 + Vector((0, 0.05, 0.50)), 0.27, 0.22))
    for i, (d, reach, width, thick) in enumerate(tufts):
        root = on_shell(d, (0.94, 0.92, 0.94))
        across = root.cross(up)
        c.strand([tuple(root), tuple(root + reach * 0.45 + root * 0.05), tuple(root + reach)], width, thick, "b" if i % 2 else "", root=1.0, n=8,
                 flat=across if across.length > 0.2 else (1, 0, 0))


def moicano(c):
    """A tall crest from the forehead to the nape between close sides; under a hat a narrow low strip down to the nape."""
    c.cap(1.02, "lados", hairline(0.42, 0.15, -0.05, -0.36))
    crest = ((-60, 0.44), (-42, 0.56), (-24, 0.62), (-6, 0.66), (13, 0.66), (32, 0.64), (52, 0.60), (72, 0.52), (92, 0.42), (112, 0.30))
    width = 0.34
    if c.under_hat:
        crest, width = [(down, 0.16) for down in range(-60, 145, 17)], 0.22
    for i, (down, height) in enumerate(crest):  # degrees from the top, the forehead's side below zero
        d = turned(180 if down > 0 else 0, abs(down))
        root = on_shell(d, (0.92, 0.90, 0.92))
        tip = root + d * height + Vector((0, 0.20, 0.02))
        c.strand([tuple(root), tuple(root.lerp(tip, 0.5) + d * 0.03), tuple(tip)], width, 0.50, "b" if i % 2 else "", tip=0.28, root=0.95, n=8,
                 flat=d.cross(Vector((1, 0, 0))))


def mullet(c):
    """Short over the ears and forehead, long at the nape."""
    c.cap(line=hairline(0.40, 0.10, -0.2, -0.6))
    c.fall((0, 0.1, 1), (-120, -140, -160, 180, 160, 140, 120), lambda a: -1.22 if abs(a) < 130 else -1.32, width=0.23, thick=0.16, tip=0.6, spread=0.94)
    c.comb((0, 0.1, 1), levels((-104, -0.04), (-82, 0.08), (-60, 0.24), (-36, 0.31), (-12, 0.34), (12, 0.34), (36, 0.31), (60, 0.24), (82, 0.08), (104, -0.04)),
           width=0.21, thick=0.17, radii=(1.10, 1.05, 1.06))


def surfista(c):
    """Wavy, parted off the middle, to the jaw, its ends flicked out."""
    c.cap(1.05, line=hairline(0.52, 0.3, -0.2, -0.5))
    c.comb((0.14, -0.32, 0.95), levels((-50, 0.12), (-74, -0.32), (-96, -0.50), (-122, -0.58), (-150, -0.62), (178, -0.64), (150, -0.62), (122, -0.58),
                                       (96, -0.50), (74, -0.32), (52, 0.10)), width=0.25, thick=0.19, radii=(1.14, 1.07, 1.06), flick=0.20)


def repartido(c):
    """Short, parted in the middle over the forehead."""
    c.cap(line=hairline(0.46, 0.15, -0.1, -0.42))
    c.comb((0, -0.30, 0.98), levels((-32, 0.42), (-56, 0.24), (-80, 0.1), (-106, 0.0), (-132, -0.08), (-158, -0.12), (180, -0.12), (158, -0.12),
                                    (132, -0.08), (106, 0.0), (80, 0.1), (56, 0.24), (32, 0.42)), width=0.22, thick=0.2, radii=(1.09, 1.05, 1.08))


def dreads(c):
    """Thick ropes from the crown to the shoulders, in two layers."""
    c.cap(1.05, "casco", hairline(0.50, 0.25, -0.3, -0.75))
    rope = dict(thick=0.17, radii=(1.12, 1.07, 1.07), tip=0.85, root=0.8)
    c.fall((0, 0.05, 1), [90 + 180 * j / 12 for j in range(13)], lambda a: -0.98, width=0.16, spread=0.90, **rope)
    c.fall((0, 0.05, 1), [82 + 196 * j / 13 for j in range(14)], lambda a: -1.28 if 100 < a < 260 else -1.05, width=0.155, **rope)
    c.comb((0, -0.1, 1), levels((-52, 0.22), (-30, 0.36), (-10, 0.42), (10, 0.42), (30, 0.36), (52, 0.22)), width=0.17, thick=0.15, tip=0.8, root=0.8)


def black_power(c):
    """One round mass of small curls; a hat pushes it down: it opens from the hat's edge and is widest by the cheeks."""
    middle, radii = Vector((0, 0.40, 0.44)), Vector((1.14, 1.02, 0.94)) * 1.06
    if c.under_hat:
        middle.y, middle.z, radii.z, c.swell = 0.58, -0.10, 0.85, 1.1
    c.ball(tuple(middle), tuple(radii), "", 36, 24)
    curls, dice = 120, random.Random(3)
    golden_turn = 2.39996  # radians: spreads the curls evenly over the ball
    for i in range(curls):
        z = 1 - 2 * (i + 0.5) / curls
        around, flat = i * golden_turn, math.sqrt(1 - z * z)
        p = middle + Vector((flat * math.sin(around) * radii.x, flat * math.cos(around) * radii.y, z * radii.z))
        if p.y < -0.35 and p.z < 0.62 and abs(p.x) < 0.95:
            continue  # the face
        c.ball(tuple(p), 0.21 + 0.03 * dice.random(), "b" if dice.random() < 0.3 else "", 10, 7)


# the long cuts' fringe, swept from a parting over her left eye
SWEPT = dict(radii=(1.13, 1.08, 1.08), parts=("franja", "franja-b"))
PARTING = (0.30, -0.42, 0.90)
# where the long cut's ends begin, on its even and its odd strands: a jagged edge
LONG_ENDS = (-0.30, -0.02)


def longo(c):
    """Straight to the shoulder blades, parted to one side over the forehead; its ends (pontas) may be dyed."""
    c.cap(1.07, "casco", hairline(0.55, 0.2, -0.3, -0.7))
    c.fall((0.2, -0.05, 1), [84 + 192 * j / 12 for j in range(13)], lambda a: -1.36 if a < 100 or a > 260 else -1.62, width=0.22, thick=0.16, tip=0.62, spread=0.97,
           ends=LONG_ENDS)
    c.comb(PARTING, levels((-10, 0.40), (-32, 0.24), (-54, 0.0), (-74, -0.35), (52, 0.06), (74, -0.35)), width=0.21, thick=0.15, **SWEPT)


def chanel(c):
    """A bob cut level at the jaw."""
    c.cap(1.06, "casco", hairline(0.55, 0.2, -0.3, -0.6))
    c.fall((0.2, -0.05, 1), [82 + 196 * j / 12 for j in range(13)], lambda a: -0.78, width=0.22, thick=0.18, spread=0.97, tip=0.85)
    c.comb(PARTING, levels((-8, 0.36), (-30, 0.22), (-52, 0.02), (-72, -0.35), (50, 0.08), (72, -0.35)), width=0.21, thick=0.16, **SWEPT)


# the knot's middle and size
BUN_AT = hang(0, 0.24, 1.29)
BUN_R = (0.52, 0.50, 0.40)


def coque(c):
    """Combed up into a round knot on top, a little behind: it stands over the head's outline from every side."""
    c.cap(1.05, "lados", hairline(0.42, 0.1, -0.12, -0.44))
    half = ((12, 0.36), (35, 0.33), (58, 0.2), (82, 0.0), (108, -0.2), (135, -0.34), (165, -0.42))
    c.comb(hang(0, 0.2, 1), levels(*[(-a, z) for a, z in reversed(half)], *half), width=0.21, thick=0.13, tip=0.7)
    c.ball(hang(0, 0.22, 1.05), (0.50, 0.48, 0.16), "sombra", 18, 10)
    c.ball(BUN_AT, BUN_R, "coque", 20, 14)
    c.strand([hang(-0.44, 0.02, 1.30), hang(-0.16, -0.30, 1.42), hang(0.22, -0.20, 1.50), hang(0.40, 0.10, 1.44)], 0.15, 0.06, "coque-b", tip=0.4, root=0.5)


def maria_chiquinha(c):
    """Two full tails tied over the ears, the fringe down."""
    c.cap(1.05, "lados", hairline(0.42, 0.1, -0.16, -0.44))
    for sx in (1, -1):
        parting = [(sx * 0.06, -0.62, 0.80), (sx * 0.05, -0.1, 1), (sx * 0.05, 0.45, 0.9), (sx * 0.05, 0.9, 0.45), (sx * 0.05, 1, -0.05), (sx * 0.12, 0.92, -0.42)]
        c.comb((sx * 0.95, 0.16, 0.40), parting, width=0.22, thick=0.12, steps=(0.12, 0.4, 0.7, 1.0), tip=0.7, parts=("lados", "b"))
        c.comb((0, -0.35, 1), levels((sx * 12, 0.34), (sx * 36, 0.32), (sx * 60, 0.2)), width=0.21, thick=0.15)
        c.ball((sx * 1.06, 0.18, 0.46), (0.18, 0.28, 0.28), "laco")
        for part, dy in (("rabo", -0.13), ("rabo-b", 0.16)):
            c.strand([(sx * 1.08, 0.18 + dy * 0.3, 0.48), (sx * 1.34, 0.18 + dy, 0.50), (sx * 1.50, 0.18 + dy * 1.2, 0.02), (sx * 1.44, 0.16 + dy, -0.55),
                      (sx * 1.22, 0.14, -1.08)], 0.33, 0.33, part, tip=0.15, root=0.6)


def trancas(c):
    """Two braids from behind the ears, hanging straight over the front of the shoulders."""
    c.cap(1.05, "lados", hairline(0.46, 0.1, -0.3, -0.5))
    for sx in (1, -1):
        c.comb((0, -0.15, 1), levels((sx * 30, 0.46), (sx * 56, 0.18), (sx * 80, -0.16), (sx * 104, -0.3), (sx * 130, -0.4), (sx * 158, -0.46)), width=0.23, thick=0.15, tip=0.7)
        fall = ((0.98, 0.20, 0.02), (1.06, 0.12, -0.52), (1.05, -0.06, -1.10), (1.00, -0.24, -1.62), (0.96, -0.32, -2.05))
        for i, p in enumerate(smooth([hang(sx * x, y, z) for x, y, z in fall], 9)):  # its crossings, to one side and the other
            odd = i % 2
            c.ball((p.x + sx * (0.06 if odd else -0.06), p.y, p.z), (0.26 - 0.008 * i, 0.24 - 0.006 * i, 0.19), "tranca-b" if odd else "tranca")
        c.ball(hang(sx * 0.95, -0.37, -2.26), (0.15, 0.15, 0.09), "laco")
        c.ball(hang(sx * 0.95, -0.38, -2.44), (0.17, 0.15, 0.17), "tranca")


def cachos(c):
    """Big round curls to the shoulders."""
    c.cap(1.06, "", hairline(0.46, 0.2, -0.3, -0.6))
    dice, count = random.Random(7), 0
    rows = ((1.0, 0.42, (0, 90, 180, 270), 0.33), (0.72, 0.86, range(0, 360, 40), 0.33), (0.30, 1.12, range(60, 301, 30), 0.34),
            (-0.14, 1.20, range(68, 293, 28), 0.34), (-0.56, 1.16, range(66, 295, 28), 0.34), (-0.94, 1.02, range(74, 287, 30), 0.31))
    for height, out, around, size in rows:
        for degrees in around:
            a = math.radians(degrees + dice.uniform(-5, 5))
            forward = 0.86 if math.cos(a) > 0.5 else 1
            c.ball((out * math.sin(a), -out * forward * math.cos(a) + 0.06, height + dice.uniform(-0.05, 0.05)), size, "b" if count % 2 else "")
            count += 1


def ondas(c):
    """Wavy, gathered low at the nape: a full tail that swings out behind."""
    c.cap(1.06, "", hairline(0.5, 0.2, -0.25, -0.5))
    c.comb((0.1, -0.1, 1), levels((-84, -0.2), (-58, 0.18), (-34, 0.36), (-10, 0.44), (14, 0.44), (38, 0.36), (62, 0.16), (86, -0.2)),
           width=0.22, thick=0.17, flick=0.08, parts=("", "mecha", "b"))
    c.comb((0, -0.2, 1), levels((-112, -0.35), (-138, -0.45), (-163, -0.5), (180, -0.5), (163, -0.5), (138, -0.45), (112, -0.35)),
           width=0.22, thick=0.14, tip=0.8, parts=("", "b", "mecha"))
    c.ball(hang(0, 0.98, -0.62), (0.2, 0.18, 0.2), "laco")
    # an S on its way out and down; the streak lies over it, by `over`
    for part, x, width, over in (("rabo", -0.17, 0.27, 0), ("rabo", 0.17, 0.27, 0), ("rabo-b", 0.0, 0.33, 0), ("mecha", 0.10, 0.12, 1)):
        c.strand([hang(x * 0.3, 1.02, -0.60), hang(x, 1.42, -0.52 + 0.16 * over), hang(x * 1.5, 1.72 + 0.2 * over, -0.86 + 0.1 * over),
                  hang(x * 1.2, 1.76 + 0.24 * over, -1.30), hang(x * 1.4, 2.02 + 0.2 * over, -1.66), hang(x * 0.5, 1.96, -2.10)], width, 0.32, part, tip=0.2, root=0.6, n=16)


def topete(c):
    """Close sides and a tall quiff swept up and back from the forehead."""
    def line(x, y):
        if y < -0.35:
            return 0.38
        return 0.38 - 0.5 * min(1, (y + 0.35) / 0.35) if y < 0 else -0.12 - 0.34 * min(1, y / 0.55)
    c.cap((1.04, 1.03, 1.02), "lados", line)
    locks, lean = 7, 0.07
    for i in range(locks):
        x = -0.72 + 1.44 * i / (locks - 1)
        up = 0.34 * math.cos((x - 0.06) * 1.5) - 0.16
        brow = face_y(x, 0.36)
        c.strand([(x, brow - 0.10, 0.36), (x * 1.04 + lean * 0.4, brow - 0.10, 0.80), (x * 0.98 + lean, brow * 0.78, 1.18 + up), (x * 0.86 + lean, 0.02, 1.14 + up * 0.5),
                  (x * 0.80, 0.55, 0.90), (x * 0.66, 0.84, 0.60)], 0.19, 0.2, "" if i % 2 else "b", tip=0.3, root=0.85, n=16)


def rabo(c):
    """Combed back to a tie behind the crown, a full fringe over the forehead, a lock before each ear; the tail arches up from
    the tie in a wide spray, so its top shows over the head from the front (narrow, it read as a bun or a dot). Under a hat the
    tail is tied low, below the hat's edge."""
    tie = Vector((0, 0.84, 0.72))
    c.cap((1.07, 1.05, 1.05), "lados", lambda x, y: 0.45 if y < -0.25 else -0.16 - 0.30 * min(1, max(0, y - 0.1) / 0.5))
    up = tie.normalized()
    across, over = Vector((1, 0, 0)), Vector((0, -up.z, up.y))
    for i, degrees in enumerate((-152, -120, -90, -60, -30, 0, 30, 60, 90, 120, 152)):
        a = math.radians(degrees)
        c.strand(combed(tie, up * -0.22 + across * math.sin(a) + over * math.cos(a), (0.12, 0.4, 0.7, 1.0)), 0.2, 0.15, "b" if i % 2 else "lados", tip=0.75, root=0.5)
    c.comb((0.10, -0.12, 1), levels((-88, -0.36), (-64, 0.14), (-42, 0.29), (-20, 0.32), (2, 0.30), (23, 0.32), (44, 0.28), (66, 0.12), (90, -0.36)),
           width=0.2, thick=0.17, radii=(1.08, 1.03, 1.05), parts=("b", ""), tip=0.5, root=0.4)
    y, z = (tie.y + 0.16, tie.z + 0.12) if not c.under_hat else (1.06, 0.16)
    c.ball((0, y, z - 0.06), (0.32, 0.2, 0.26), "laco")
    for part, x, width, rise in (("rabo", -0.34, 0.27, 0.17), ("rabo", 0.34, 0.27, 0.17), ("rabo-b", 0.0, 0.32, 0.24)):
        c.strand([(x * 0.2, y + 0.02, z + 0.02), (x * 1.15, y + 0.22, z + rise), (x * 1.15, y + 0.42, z - 0.15), (x * 0.95, y + 0.38, z - 0.95), (x * 0.4, y + 0.34, z - 2.0)],
                 width, 0.36, part, tip=0.08, root=0.6)


# ---- the beards: over the jaw, hanging as the body stands

BEARD_BACK_Y = 0.12


def beard_line(x):
    """The height a full beard starts at: under the cheeks, up to the sideburns."""
    if abs(x) < 0.62:
        return -0.27 - 0.09 * max(0, 1 - abs(abs(x) - 0.40) / 0.2)
    return -0.27 + 0.55 * min(1, (abs(x) - 0.62) / 0.30)


def full_beard(c, chin):
    """The head's own lower half a little out, the mouth just open; chin: how much fuller it is there."""
    ball = skull(c.id(), c.slot(), 48, 40)
    for v in ball.data.vertices:
        d = v.co - MIDDLE
        low = min(1, max(0, -d.z / HEAD_R - 0.35) / 0.6)
        v.co = MIDDLE + d * (1.07 + chin * low)

    def grows(x, y, z):
        mouth = y < 0 and abs(x) < 0.12 and -0.60 < z < -0.48
        return y < BEARD_BACK_Y and z < beard_line(x) and not mouth
    c.add(cut_where(ball, grows))


def barba(c):
    """A full beard: from the ears round the jaw, the moustache over it."""
    full_beard(c, 0.10)
    for i, x in enumerate((-0.60, -0.36, -0.12, 0.12, 0.36, 0.60)):
        c.strand([on_jaw(x, -0.62, 0.05), on_jaw(x * 0.96, -0.86, 0.16), hang(x * 0.86, -0.56, -1.12 + 0.24 * abs(x))], 0.15, 0.10, "b" if i % 2 else "", tip=0.4, n=8)


def barba_longa(c):
    """The full beard grown to the chest, in even strands."""
    full_beard(c, 0.06)
    for i, x in enumerate((-0.70, -0.47, -0.235, 0, 0.235, 0.47, 0.70)):
        c.strand([on_jaw(x, -0.58, 0.03), on_jaw(x, -0.84, 0.16), hang(x * 0.96, -0.74 + 0.3 * abs(x), -1.24), hang(x * 0.80, -0.70 + 0.3 * abs(x), -1.86 + 0.42 * abs(x))],
                 0.19, 0.17, "b" if i % 2 else "", tip=0.55, n=12)


def cavanhaque(c):
    """A thin moustache coming down to a tuft on the chin."""
    for sx in (1, -1):
        c.strand([on_jaw(0, -0.36, 0.06), on_jaw(sx * 0.22, -0.37, 0.07), on_jaw(sx * 0.36, -0.47, 0.07), on_jaw(sx * 0.32, -0.64, 0.07), on_jaw(sx * 0.12, -0.76, 0.08)],
                 0.13, 0.09, tip=0.9, root=0.85, n=10)
    c.strand([on_jaw(0, -0.62, 0.04), on_jaw(0, -0.78, 0.09), hang(0, -0.74, -0.90)], 0.2, 0.10, tip=0.5, root=0.85, n=8)


ITEMS = {
    "cabelo-curto": curto, "cabelo-militar": militar, "cabelo-raspado": raspado, "cabelo-espetado": espetado, "cabelo-topete": topete,
    "cabelo-moicano": moicano, "cabelo-mullet": mullet, "cabelo-surfista": surfista, "cabelo-repartido": repartido, "cabelo-dreads": dreads,
    "cabelo-black-power": black_power, "cabelo-longo": longo, "cabelo-chanel": chanel, "cabelo-coque": coque, "cabelo-rabo-de-cavalo": rabo,
    "cabelo-maria-chiquinha": maria_chiquinha, "cabelo-trancas": trancas, "cabelo-cachos": cachos, "cabelo-ondas": ondas,
    "barba": barba, "barba-longa": barba_longa, "cavanhaque": cavanhaque,
}

# the cuts that stand over some hat: each has an item under a hat too, which the game wears in its place (Lucas 2026-12-25)
TALL_CUTS = [name for name in ITEMS if name.startswith("cabelo-") and name not in ("cabelo-raspado", "cabelo-ondas")]

# ---- what is modelled in cells, one a pixel of the farm sheets (cabeca.cell_marks): rows from the nose outwards, a slot a
# letter

# half a moustache: a and b its light and its shade, p its tip (left out on the far side of a turned face)
MOUSTACHE = ("aa...", "aaaa.", ".bbpp")
# the moustache seen from the side, laid over that half: it stands out before the lip, or the outline of the face swallows it
MOUSTACHE_SIDE = ("aaaa.", "bbbbb", "..bbb")

# half a goatee, round the mouth and down to a tuft on the chin
GOATEE = ("aaa.", "bbaa", "..ab", "abbb", "bbb.", "b...")

# a pair of glasses over each eye: a cell of bridge, the frame round the two cells of the eye, the arm (h) to the temple. f is
# the frame, e its shade, l and m the glass
ROUND = ("..ff.", "ff..fhhh", ".f..f", ".e..e", "..ee.")
CAT = (".....l", "ffffflhh", ".f..f.", ".f..f.", ".e..e.", "..ee..")
GLASSES = {
    "oculos-redondo": ROUND, "oculos-grau": ROUND,
    "oculos-quadrado": (".ffff", "ff..fhhh", ".f..f", ".f..f", ".eeee"),
    "oculos-gatinho": CAT, "oculos-gatinho-vermelho": CAT,
    "oculos-sol": ("fffffhhh", ".lllf", ".mmml", ".emme", "..ee."),
    "oculos": ("fffffhhh", ".llll", ".mmmm", ".mmmm"),
    "oculos-coracao": (".ff.ff", "ffllffhh", ".emmle", "..eme.", "...e.."),
}


def eye_cell(rows):
    """The eye's upper inner cell: a cat's eye has a corner raised over the frame."""
    return (2, 2 if rows is CAT else 1)


def head_wear(arm, places):
    """Every haircut, beard and pair of glasses, bound to the head. places: what cabeca.head returns."""
    for name, model in ITEMS.items():
        model(Cut(arm, name))
        if name in TALL_CUTS:
            model(Cut(arm, f"{name}-{UNDER_HAT}", under_hat=True))
    for side, _ in SIDES:
        marks = [("bigode", "bigode", MOUSTACHE, (1, 0)), ("cavanhaque", "bigode", GOATEE, (1, 0)), *((name, "olho", rows, eye_cell(rows)) for name, rows in GLASSES.items())]
        for name, place, rows, first in marks:
            for mesh in cell_marks(places[f"{place}-{side}"], side, name, rows, first):
                on_head(mesh, arm)
        if f"bigode-lado-{side}" in places:
            for mesh in cell_marks(places[f"bigode-lado-{side}"], side, "bigode-lado", MOUSTACHE_SIDE, (7, 2)):
                on_head(mesh, arm)
