"""The farm fence, a straight run of 3 posts (cerca-lado turns this model by preset)."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import export, fence_run, material, reset  # noqa: E402

POSTS = 3
FENCE_HALF = 6.5  # half a gap: the run is centred on the origin

reset()
posts = material("madeira-escura", (0.5, 0.27, 0.19))
rails = material("madeira", (0.68, 0.39, 0.19))
fence_run("", POSTS, posts, rails, x0=-FENCE_HALF * (POSTS - 1))
export("cerca-curta.glb")
