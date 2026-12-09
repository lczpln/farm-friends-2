"""Farm sign: two dark posts and two boards across their front (the farm's name, a notice).

Units: art px at density 1 (pieces/placa.json "unit": 2). Sizes follow the old solid piece.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, reset  # noqa: E402

POST = (2.5, 21.0, 2.5)
POST_X = 7.0
BOARD = (20.0, 4.5, 1.5)
BOARD_Y = (17.2, 12.5)
BOARD_Z = 1.6

reset()
posts = material("madeira-escura", (0.5, 0.27, 0.19))
boards = material("tabuas", (0.68, 0.39, 0.19))
for sx in (-1, 1):
    art_box(f"post{sx}", POST, (sx * POST_X, POST[1] / 2, 0), posts)
for k, y in enumerate(BOARD_Y):
    art_box(f"board{k}", BOARD, (0, y, BOARD_Z), boards)

export("placa.glb")
