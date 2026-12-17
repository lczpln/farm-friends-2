"""Mailbox by the house, flag down: every letter read (the plain frame `caixa-correio`). See caixa_correio_base.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caixa_correio_base import build  # noqa: E402
from common import export  # noqa: E402

build(flag_up=False)
export("caixa-correio.glb")
