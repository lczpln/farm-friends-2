"""Crate (the shipping box): the farm crate of caixote_base.py on its own.

Units: art px at density 1 (pieces/caixote.json "unit": 2).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caixote_base import build_crate  # noqa: E402
from common import export, reset  # noqa: E402

reset()
build_crate()
export("caixote.glb")
