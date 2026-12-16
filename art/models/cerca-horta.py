"""The garden fence: one tile-long run of 3 posts (the end posts shared with the next run), centred on the origin.

A tile's side is 16 * sqrt(2) art units at density 1, so the fenced garden's sides are whole runs and each run can
move one cell when the garden grows (#139). cerca-horta's presets turn it a quarter for the other direction.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, fence_run, material, reset  # noqa: E402

POSTS = 3
TILE_SIDE = 16 * math.sqrt(2)
GAP = TILE_SIDE / (POSTS - 1)

reset()
posts = material("madeira-escura", (0.5, 0.27, 0.19))
rails = material("madeira", (0.68, 0.39, 0.19))
fence_run("", POSTS, posts, rails, x0=-TILE_SIDE / 2, gap=GAP)
export("cerca-horta.glb")
