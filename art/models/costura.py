"""Sewing: the detail of the clothes that is thinner than a shape on the farm sheets (a collar, a button, a fold, a
seam). Each is a mark, a row of letters per row of pixels laid on the cloth: a letter is a slot, <item>-<mark>-<letter>,
whose tone over the cloth the characters' glb.recipes give ("l" light, "d" dark, "s" soft, "b" button). The characters'
glb.snap lays every letter on one pixel, so a mark is the same in every frame; its "size" there is the rows' width and
height here. Bands of two pixels and more (a cuff, a waistband) are plain shapes, with no letter.
"""
import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from rig import bind, capsule, link, loft, marker, material

# a pixel of the farm sheets, in the bodies' units
CELL = 0.0589
# how far a mark lies over its cloth
LIFT = 0.03
# a button over a bust, which swells between two others and would swallow it
LIFT_ON_BUST = 0.12
OUTWARDS = {"frente": Vector((0, -1, 0)), "costas": Vector((0, 1, 0)), "lado-e": Vector((1, 0, 0)), "lado-d": Vector((-1, 0, 0))}
UP = Vector((0, 0, 1))
# where a ray to the cloth starts: outside every garment
OUTSIDE = 3
# past the cloth's edge (a collar at the neck) a mark lies on the nearest cloth below, looked for in steps this long
EDGE_STEP, EDGE_STEPS = 0.02, 8

# how the camera sees a pixel row on the cloth: art px down for a unit of height, and for a unit of depth
ROWS_PER_HEIGHT, ROWS_PER_DEPTH = 14.7, 8.49
ROW_STEP = 0.002

# the turned edge of a hem and the rib of a neck, up the body
HEM_BAND = 0.09
NECK_BAND = 0.055

# stripes and plaid: how far their bands lie over the cloth, under every mark and hem
WEAVE_LIFT = 0.008
# equal stripes from the hem band to the neck band, the cloth's own colour first and last
STRIPES = 5
# plaid: where a band starts, where its thread ends and where the band ends, in pixels. Up the front and the back, from the
# middle: one whole band on each side of the buttons; up a side and a sleeve, one down their middle; across, in pixel rows
# down from the neck band: one under the collar, one over the waist
PLAID_POST = (2.3, 3.6, 4.5)
PLAID_SIDE_POST = (-1, 0, 1)
PLAID_RUNGS = [(3, 4.1, 5), (8, 9.1, 10)]
# the slot by how many bands cross there and how many of them with their thread, the one pixel of a band that a dark cloth
# has lighter (its other pixel is the cloth's own colour there)
PLAID_SLOTS = {(0, 0): "xadrez-fundo", (1, 0): "xadrez-faixa", (1, 1): "xadrez-faixa-fio",
               (2, 0): "xadrez-cruz", (2, 1): "xadrez-cruz-fio", (2, 2): "xadrez-cruz-no"}

# a skirt's face this much up or down is its open end, with no pleat
FLAT = 0.9

BUTTONS = 4
FIRST_BUTTON_Z = 1.6
BUTTON_ROWS_APART = 3


def right_of(out):
    """The viewer's right when facing a side of the body straight."""
    return UP.cross(out)


def mirrored(rows):
    width = max(map(len, rows))
    return [row.ljust(width, ".")[::-1] for row in rows]


class Sewing:
    """The marks of one garment: on the surface of its meshes, riding one bone."""

    def __init__(self, item, arm, bone, meshes):
        self.item, self.arm, self.bone = item, arm, bone
        cloth = bmesh.new()
        for name in meshes:
            if name in bpy.data.objects:
                cloth.from_mesh(bpy.data.objects[name].data)
        self.cloth = BVHTree.FromBMesh(cloth)
        cloth.free()

    def on_cloth(self, x, z, out):
        start = right_of(out) * x + UP * z + out * OUTSIDE
        for step in range(EDGE_STEPS):
            hit = self.cloth.ray_cast(start - UP * step * EDGE_STEP, -out)[0]
            if hit is not None:
                return Vector((hit.x, hit.y, z))
        raise SystemExit(f"{self.item}: no cloth at {x}, {z}")

    def mark(self, name, rows, x, z, face="frente", lift=LIFT):
        """Rows with their middle at x (the viewer's right, that side seen straight) and height z."""
        out = OUTWARDS[face]
        right = right_of(out)
        middle = self.on_cloth(x, z, out) + out * lift
        full = f"{self.item}-{name}"
        # the empties glb.snap reads: the middle, a cell to the right, a cell up, and the body's axis the mark faces out from
        for part, at in (("", middle), ("-x", middle + right * CELL), ("-y", middle + UP * CELL), ("-m", UP * z)):
            marker(f"costura.{full}{part}", at, self.arm, self.bone)
        width, height = max(map(len, rows)), len(rows)
        cells = {}
        for down, row in enumerate(rows):
            for along, letter in enumerate(row):
                if letter != ".":
                    cells.setdefault(letter, []).append((along - width / 2, height / 2 - down))
        for letter, spots in cells.items():
            mesh = bmesh.new()
            for left, top in spots:
                corners = [(left, top), (left, top - 1), (left + 1, top - 1), (left + 1, top)]
                mesh.faces.new([mesh.verts.new(middle + (right * across + UP * up) * CELL) for across, up in corners])
            bind(link(f"{full}.{letter}", mesh, f"{full}-{letter}"), self.arm, self.bone)

    def pair(self, name, rows, x, z, **how):
        """A mark on the viewer's left and its mirror on the right."""
        self.mark(f"{name}-d", rows, -x, z, **how)
        self.mark(f"{name}-e", mirrored(rows), x, z, **how)

    def row(self, z):
        """The pixel row where the camera sees the front at height z, counted down: a chest that swells shifts it."""
        return ROWS_PER_DEPTH * abs(self.on_cloth(0, z, OUTWARDS["frente"]).y) - ROWS_PER_HEIGHT * z

    def rows_below(self, z, rows):
        """The height that many pixel rows under z down the front."""
        low = z
        while self.row(low) - self.row(z) < rows:
            low -= ROW_STEP
        return low


def cuff(arm, side, shoulder, elbow, radius):
    """The turned edge of a short sleeve."""
    start, end = Vector(shoulder), Vector(elbow)
    bind(capsule(f"camisa.punho.{side}", start.lerp(end, 0.47), start.lerp(end, 0.63), radius, radius, "camisa-punho", caps=False), arm, f"upperarm.{side}")


def neck_band(arm, slope):
    """The rib round the open neck and the line under it, on the two rings where the shirt slopes into the neck."""
    (low, *wide), (top, *narrow) = slope
    def ring(z):
        share = (z - low) / (top - low)
        return (z, *(w + (n - w) * share + 0.006 for w, n in zip(wide, narrow)))
    bind(loft("camisa.aro", [ring(top - NECK_BAND), ring(top + 0.012)], "camisa-aro"), arm, "spine")


def hem_band(arm, rise):
    """The turned edge of a shirt's hem, on the two rings the shirt rises from there."""
    (low, *wide), (top, *narrow) = rise
    share = HEM_BAND / (top - low)
    ends = [[w + (n - w) * at + 0.006 for w, n in zip(wide, narrow)] for at in (0, share)]
    bind(loft("camisa.barra", [(low - 0.004, *ends[0]), (low + HEM_BAND, *ends[1])], "camisa-barra"), arm, "spine")


def woven(name, cloth, arm, bone, middle, cuts, slot_of):
    """Bands of colour on a piece of cloth, as shapes over it, so they ride the body: the cloth cut along the planes of
    cuts (a list of places for each axis, x and y from the middle of the limb) and each piece given the slot slot_of says
    for where it lies and faces, or left out."""
    by_slot = {}
    pieces = bmesh.new()
    pieces.from_mesh(bpy.data.objects[cloth].data)
    for axis, places in cuts.items():
        for place in places:
            at = Vector((0, 0, 0))
            at[axis] = place + (middle if axis == 0 else 0)
            bmesh.ops.bisect_plane(pieces, geom=pieces.verts[:] + pieces.edges[:] + pieces.faces[:], plane_co=at, plane_no=[int(i == axis) for i in range(3)])
    pieces.normal_update()
    for face in pieces.faces:
        at = face.calc_center_median()
        slot = slot_of(at.x - middle, at.y, at.z, face.normal)
        if slot:
            by_slot.setdefault(slot, []).append([v.co + v.normal * WEAVE_LIFT for v in face.verts])
    pieces.free()
    for slot, faces in by_slot.items():
        mesh = bmesh.new()
        for corners in faces:
            mesh.faces.new([mesh.verts.new(co) for co in corners])
        bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=1e-5)
        bind(link(f"{slot}.{name}", mesh, slot), arm, bone)


def weaves(arm, low, high, arm_x):
    """The striped and the plaid shirt: their bands over the plain shirt's cloth, from its neck band (high) to its hem band
    (low), as even as the camera sees them down the front."""
    shirt = Sewing("camisa", arm, "spine", ["camisa.tronco", "camisa.busto"])
    rows = shirt.row(low) - shirt.row(high)
    stripes = [shirt.rows_below(high, rows * n / STRIPES) for n in range(1, STRIPES)]
    rungs = [[shirt.rows_below(high, row) for row in band] for band in PLAID_RUNGS]
    post, side_post = [[CELL * place for place in band] for band in (PLAID_POST, PLAID_SIDE_POST)]

    def striped(x, y, z, normal):
        return "listra" if sum(z < cut for cut in stripes) % 2 else None

    def crossed(band, place):
        """0 off the band, 1 on it, 2 on its thread."""
        start, thread, end = band
        return 0 if not start < place < end else 2 if place < thread else 1

    def checked(x, y, z, normal):
        # a bust is all front, however it swells
        sideways = name != "busto" and abs(normal.x) > abs(normal.y)
        if sideways or bone != "spine":
            up = crossed(side_post, y if sideways else x)
        else:
            up = crossed(post, abs(x))
        over = [up, max(crossed([-cut for cut in rung], -z) for rung in rungs)]
        return PLAID_SLOTS[sum(n > 0 for n in over), over.count(2)]

    across = [sign * place for place in (*post, *side_post) for sign in (1, -1)]
    down = [cut for rung in rungs for cut in rung]
    pieces = [("tronco", "spine", 0), ("busto", "spine", 0)]
    pieces += [(f"{part}.{side}", f"upperarm.{side}", sign * arm_x) for side, sign in (("l", 1), ("r", -1)) for part in ("manga", "ombro")]
    for name, bone, middle in pieces:
        if f"camisa.{name}" in bpy.data.objects:
            woven(name, f"camisa.{name}", arm, bone, middle, {2: stripes}, striped)
            woven(name, f"camisa.{name}", arm, bone, middle, {0: across, 1: across, 2: down}, checked)


def shirts(arm, bust):
    """What tells the shirts apart, each wear item owning its marks: a collar and buttons, folds, a yoke."""
    marker("costura.peito", (0, -0.35, 1.4), arm, "spine")
    marker("costura.eixo", (0, 0, 1.4), arm, "spine")
    shirt = Sewing("camisa", arm, "spine", ["camisa.tronco", "camisa.busto"])
    # a collar: two flaps with the dark line of their fall; in three quarters the far one is only a tip
    shirt.pair("gola", ["ll..", "lll.", "llll", "dlld", ".dd."], 0.177, 1.7)
    shirt.pair("gola-longe", ["ll", "ll", "dd"], 0.08, 1.7)
    shirt.mark("gola-lado-e", ["lll..", "dllll", "..ddd"], 0, 1.74, face="lado-e")
    shirt.mark("gola-lado-d", ["..lll", "lllld", "ddd.."], 0, 1.74, face="lado-d")
    # the placket, a stretch of its line with each button
    z = FIRST_BUTTON_Z
    for n in range(BUTTONS):
        last = n == BUTTONS - 1
        shirt.mark(f"botao{n}", ["bd", ".s", ".." if last else ".s", ".."], 0, z, lift=LIFT_ON_BUST if bust and n == 2 else LIFT)
        z = z if last else shirt.rows_below(z, BUTTON_ROWS_APART)
    # the back: the collar, the yoke's seam and its pleat
    shirt.mark("costas-gola", ["llllllll", ".dddddd."], 0, 1.76, face="costas")
    shirt.mark("costas-pala", ["d........d", ".dddddddd.", "....d.....", "....d....."], 0, 1.52, face="costas")
    # the folds over the waist
    shirt.pair("prega", ["d..", ".d.", ".dd"], 0.24, 1.13)
    shirt.pair("costas-prega", ["d..", ".d.", ".dd"], 0.2, 1.1, face="costas")


def trousers(arm, hem_z, half_width, half_depth):
    """The waistband in the shirt's shadow, all the way round, and the pockets."""
    bind(loft("calca.cos", [(hem_z - 0.11, half_width, half_depth), (hem_z + 0.02, half_width, half_depth - 0.01)], "calca-cos", 24, 2.3), arm, "hips")
    waist = Sewing("calca", arm, "hips", ["calca.quadril", "calca.coxa.l", "calca.coxa.r"])
    waist.pair("bolso", ["dd.", "..d"], 0.215, 0.6)
    waist.pair("costas-bolso", ["ddd", "l.l"], 0.17, 0.7, face="costas")


def rolled_hem(arm, side, ankle, radius):
    """The turned end of a trouser leg, over the boot."""
    x, y, z = ankle
    bind(capsule(f"calca.barra.{side}", (x, y, z - 0.01), (x, y, z + 0.13), radius, radius, f"calca-barra-{side}", caps=False), arm, f"shin.{side}")


def boot_top(arm, side, x, z, radius):
    """The turned edge of a boot's leg."""
    bind(capsule(f"botas.borda.{side}", (x, 0, z), (x, 0, z + 0.072), radius, radius, f"botas-borda-{side}", caps=False), arm, f"shin.{side}")


def sleeveless(arm):
    """The women's sleeveless top: the edge of its neck and the folds over the waist."""
    top = Sewing("blusa", arm, "spine", ["blusa", "blusa.busto"])
    top.mark("decote", ["ll....ll", ".llllll."], 0, 1.6)
    top.mark("decote-tres", ["l...l", ".lll."], 0, 1.62)
    top.pair("prega", ["d..", ".d.", ".dd"], 0.22, 1.13)


def pleats(skirt, slot, places, top):
    """A skirt's pleats, front and back: strips a pixel wide cut from its own cloth at these places on both sides of the
    middle, from the hem up to height top, in a slot of their own. They are cloth and not marks, for a mark rides one
    bone, and a hem that swings with both thighs or sits left it hanging in the air."""
    fold = skirt.copy()
    fold.data = skirt.data.copy()
    fold.name = slot
    bpy.context.collection.objects.link(fold)
    fold.data.materials.clear()
    fold.data.materials.append(material(slot))
    cloth = bmesh.new()
    cloth.from_mesh(fold.data)
    cloth.normal_update()
    for vert in cloth.verts:
        vert.co += vert.normal * WEAVE_LIFT
    middles = [sign * place for place in places for sign in (-1, 1)]
    for at, across in [((0, 0, top), UP)] + [((x + edge * CELL / 2, 0, 0), Vector((1, 0, 0))) for x in middles for edge in (-1, 1)]:
        bmesh.ops.bisect_plane(cloth, geom=cloth.verts[:] + cloth.edges[:] + cloth.faces[:], plane_co=at, plane_no=across)

    def folded(face):
        at = face.calc_center_median()
        return at.z < top and abs(face.normal.z) < FLAT and any(abs(at.x - x) < CELL / 2 for x in middles)

    bmesh.ops.delete(cloth, geom=[face for face in cloth.faces if not folded(face)], context="FACES")
    cloth.to_mesh(fold.data)
    cloth.free()


def dress(arm):
    """The edge of the dress's neck."""
    top = Sewing("vestido", arm, "spine", ["vestido.corpo", "vestido.busto"])
    top.mark("decote", ["ll....ll", ".llllll."], 0, 1.66)
    top.mark("decote-tres", ["l...l", ".lll."], 0, 1.68)


def puffed_blouse(arm):
    """The puffed blouse's bow, two full loops and a knot, right under the neck."""
    top = Sewing("bufante", arm, "spine", ["camisa.tronco", "camisa.busto"])
    top.mark("laco", ["bb...bb", "bbbkbbb", "bb...bb"], 0, 1.66)
    top.mark("laco-tres", ["b.k.b", "bbkbb", "b.k.b"], 0, 1.66)
