"""Shared bits of the repair targets (#278, #272): the state argument every repair model takes, and scattered debris.
Units and axes as common.art_* (art px at density 1, y up, z toward the eye).
"""
import sys

from common import art_box, art_cylinder


def state_arg(script, states):
    """The state named after `--` on the command line (`mlab blender <script> <state> --out <file>`)."""
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in states:
        raise SystemExit(f"{script} needs a state: {', '.join(states)}")
    return names[0]


def loose_boards(prefix, boards, mat):
    """Boards lying on the ground: (x, z, length, angle) each, 4 wide and 1.4 thick."""
    for k, (x, z, length, a) in enumerate(boards):
        art_box(f"{prefix}{k}", (length, 1.4, 4), (x, 0.7, z), mat, rot=(0, a, 0))


def loose_stones(prefix, stones, mat):
    """Stones fallen on the ground: (x, z, radius) each, low eight-sided lumps."""
    for k, (x, z, r) in enumerate(stones):
        art_cylinder(f"{prefix}{k}", r, r * 0.9, (x, r * 0.45, z), mat, segments=8)
