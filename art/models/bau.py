"""The farm's chest (Baú, #410) closed, beside the farmhouse door: bau_base.py.

Units: art px at density 1 (pieces/bau.json "unit": 2).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bau_base import build_chest  # noqa: E402
from common import export, reset  # noqa: E402

reset()
build_chest()
export("bau.glb")
