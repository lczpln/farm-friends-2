"""Mailbox by the house, flag up: a letter waits (preset "Carta", frame `caixa-correio_carta`). See
caixa_correio_base.py."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from caixa_correio_base import build  # noqa: E402
from common import export  # noqa: E402

build(flag_up=True)
export("caixa-correio-carta.glb")
