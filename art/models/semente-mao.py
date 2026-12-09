"""A seed pinched in the farmer's hand while planting; its origin is the hand point (grip) the seed is thrown from.

Units: atelier art units ("$art", pieces/semente-mao.json "unit": 1).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_sphere, export, material, reset  # noqa: E402

reset()
art_sphere("seed", 1.6, (0, 1, 0), material("grao", (0.89, 0.71, 0.24)))
export("semente-mao.glb")
