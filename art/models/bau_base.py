"""The farm's chest (Baú, #410): a plank box inside a dark frame like the farm crate, a rounded lid, two iron straps
over the lid and down the front, a brass hasp in the middle of the front. Its front faces +z (the face the camera sees
on the left), the way the house door looks, since it stands beside that door. `open_lid` swings the lid back on its
hinge at the top back edge and shows the dark inside.

Units: art px at density 1 (pieces/bau.json "unit": 2). 1.3x a true chest, like the crate beside the house.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, material, prism  # noqa: E402

W = 20.0      # x, across
D = 13.0      # z, toward the eye
H = 11.0      # the body's height
FRAME = 2.0
INSET = 0.4   # planks sit this far behind the frame
LID_RISE = 4.0
LID_OVER = 0.6  # the lid hangs this far past the body on the front, back and sides
LID_STEPS = 6   # segments of the lid's curve
STRAP_W = 1.6
STRAP_T = 0.5
STRAP_X = 6.0   # each strap's centre from the middle
HASP = (3.0, 4.2, 0.6)
LOCK = (2.2, 2.0, 0.8)
OPEN_DEG = 105.0   # how far back the open lid swings
DEPTH_IN = 3.0     # how deep the open hollow shows under the rim
WALL = 0.8         # the hollow's wall boards
LINER_T = 0.4      # the lid's inner board
KEYHOLE = (0.8, 1.6, 0.3)


def arch(back_z, front_z, base_y, rise):
    """The arch's points from the front edge to the back edge, on top of the lid."""
    pts = []
    for i in range(LID_STEPS + 1):
        t = i / LID_STEPS
        z = front_z + (back_z - front_z) * t
        pts.append((z, base_y + rise * math.sin(math.pi * t) ** 0.6))
    return pts


def swung(points, hinge, deg):
    """Side-plane points (z, y) turned `deg` back (towards -z, up and over) round `hinge`."""
    a = math.radians(deg)
    hz, hy = hinge
    out = []
    for z, y in points:
        dz, dy = z - hz, y - hy
        # positive deg lifts the front edge up and back over the hinge
        out.append((hz + dz * math.cos(a) - dy * math.sin(a), hy + dz * math.sin(a) + dy * math.cos(a)))
    return out


def build_chest(open_lid=False):
    planks = material("tabuas", (0.68, 0.39, 0.19))
    frame = material("madeira-escura", (0.5, 0.27, 0.19))
    iron = material("ferro", (0.35, 0.3, 0.3))
    inside = material("fundo", (0.16, 0.08, 0.05))
    brass = material("latao", (0.8, 0.6, 0.25))
    lining = material("forro", (0.75, 0.5, 0.3))
    hole = material("fechadura", (0.1, 0.05, 0.03))

    # the body: planks inside a dark frame on every edge (the farm crate's build)
    # open, the planks stop DEPTH_IN under the rim and four boards make the walls of the hollow above the dark floor
    body_h = H - DEPTH_IN if open_lid else H - INSET
    art_box("planks", (W - 2 * INSET, body_h, D - 2 * INSET), (0, body_h / 2, 0), planks)
    if open_lid:
        wall_h = DEPTH_IN
        wall_y = H - DEPTH_IN / 2
        for sz in (-1, 1):
            art_box(f"wall-z{sz}", (W - 2 * INSET, wall_h, WALL), (0, wall_y, sz * (D / 2 - INSET - WALL / 2)), planks)
        for sx in (-1, 1):
            art_box(f"wall-x{sx}", (WALL, wall_h, D - 2 * INSET), (sx * (W / 2 - INSET - WALL / 2), wall_y, 0), planks)
        art_box("inside", (W - 2 * INSET - 2 * WALL, 0.3, D - 2 * INSET - 2 * WALL), (0, H - DEPTH_IN + 0.15, 0), inside)
    for sx in (-1, 1):
        for sz in (-1, 1):
            art_box(f"post{sx}{sz}", (FRAME, H, FRAME), (sx * (W - FRAME) / 2, H / 2, sz * (D - FRAME) / 2), frame)
    for y in (FRAME / 2, H - FRAME / 2):
        for sz in (-1, 1):
            art_box(f"rail-x{y}{sz}", (W, FRAME, FRAME), (0, y, sz * (D - FRAME) / 2), frame)
        for sx in (-1, 1):
            art_box(f"rail-z{y}{sx}", (FRAME, FRAME, D), (sx * (W - FRAME) / 2, y, 0), frame)

    # the straps down the front, from the lid to the foot
    front = D / 2 + STRAP_T / 2
    for sx in (-1, 1):
        art_box(f"strap-front{sx}", (STRAP_W, H, STRAP_T), (sx * STRAP_X, H / 2, front), iron)

    back_z, front_z = -D / 2 - LID_OVER, D / 2 + LID_OVER
    hinge = (back_z, H)
    turn = OPEN_DEG if open_lid else 0.0
    shell = [(front_z, H)] + arch(back_z, front_z, H, LID_RISE)[1:-1] + [(back_z, H)]
    prism("lid", swung(shell, hinge, turn), W + 2 * LID_OVER, planks, along="x")
    # dark boards along the lid's two ends, as the body's frame
    for sx in (-1, 1):
        end = [(front_z, H)] + arch(back_z, front_z, H, LID_RISE)[1:-1] + [(back_z, H)]
        prism(f"lid-end{sx}", swung(end, hinge, turn), FRAME, frame, along="x",
              centre=(sx * (W / 2 + LID_OVER - FRAME / 2 + 0.05), 0, 0))
    for sx in (-1, 1):
        outer = [(front_z + STRAP_T, H)] + arch(back_z - STRAP_T, front_z + STRAP_T, H, LID_RISE + STRAP_T)[1:-1] + [
            (back_z - STRAP_T, H)]
        prism(f"strap-lid{sx}", swung(outer, hinge, turn), STRAP_W, iron, along="x", centre=(sx * STRAP_X, 0, 0))

    if open_lid:
        # the lid's inner face, lined with a lighter board so the open lid never reads as a table top
        liner = [(front_z - 1.0, H), (back_z + 1.0, H), (back_z + 1.0, H - LINER_T), (front_z - 1.0, H - LINER_T)]
        prism("liner", swung(liner, hinge, turn), W - 2 * FRAME, lining, along="x")
    else:
        # the hasp hangs from the lid's front edge over the body, a small lock plate on the body under it
        art_box("hasp", HASP, (0, H - HASP[1] / 2 + 1.0, front_z + HASP[2] / 2), brass)
        art_box("lock", LOCK, (0, H - HASP[1] - LOCK[1] / 2 + 1.6, D / 2 + LOCK[2] / 2), brass)
        # the keyhole: a dark slot through the hasp's face
        art_box("keyhole", KEYHOLE, (0, H - HASP[1] / 2 + 0.6, front_z + HASP[2] + KEYHOLE[2] / 2 - 0.1), hole)
