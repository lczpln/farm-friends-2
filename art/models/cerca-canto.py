"""A fence corner: two short runs (3 posts each) sharing the corner post at the origin, one along +x, one along +z.

cerca-canto's presets turn it a quarter at a time.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, fence_run, material, reset  # noqa: E402

reset()
posts = material("madeira-escura", (0.5, 0.27, 0.19))
rails = material("madeira", (0.68, 0.39, 0.19))
fence_run("x-", 3, posts, rails)
fence_run("z-", 3, posts, rails, along_z=True)
export("cerca-canto.glb")
