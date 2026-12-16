"""The farm crate's geometry, shared by the shipping box (caixote.py) and Tia Lurdinha's seed crate
(caixote-sementes.py): plank sides inside a dark frame on every edge, a bar across the middle of each side.

Units: art px at density 1 (pieces/caixote.json "unit": 2).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import box, marker, material  # noqa: E402

W = 16.0
H = 14.0
D = 14.0
FRAME = 2.0
INSET = 0.4   # the planks sit this far behind the frame
NAIL = 0.6    # a nail marker's side (the piece stamps the nail head)
NAIL_IN = 1.1  # how far in from the post the nail sits: 2 px clear of the outline


def build_crate():
    planks = material("tabuas", (0.68, 0.39, 0.19))
    frame = material("madeira-escura", (0.5, 0.27, 0.19))

    box("planks", (W - 2 * INSET, D - 2 * INSET, H - INSET), (0, 0, (H - INSET) / 2), planks)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(f"post{sx}{sy}", (FRAME, FRAME, H), (sx * (W - FRAME) / 2, sy * (D - FRAME) / 2, H / 2), frame)
    for z in (FRAME / 2, H - FRAME / 2, H / 2):
        for sy in (-1, 1):
            box(f"rail-x{z}{sy}", (W, FRAME, FRAME), (0, sy * (D - FRAME) / 2, z), frame)
        for sx in (-1, 1):
            box(f"rail-y{z}{sx}", (FRAME, D, FRAME), (sx * (W - FRAME) / 2, 0, z), frame)

    # nails: on the middle bar beside each post, on every side (the hidden ones get no stamp)
    n = 0
    for sx in (-1, 1):
        for sy in (-1, 1):
            # on the bar, clear of the post, so the head sits on wood and not on the outline
            x, y = sx * (W / 2 - FRAME - NAIL_IN), sy * (D / 2 - FRAME - NAIL_IN)
            n += 1
            marker(f"prego-{n}", (x, sy * D / 2, H / 2), (NAIL, 0.2, NAIL))
            n += 1
            marker(f"prego-{n}", (sx * W / 2, y, H / 2), (0.2, NAIL, NAIL))
