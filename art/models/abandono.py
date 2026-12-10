"""Neglect for the ruined states of the landmarks (capela, torre, coreto): what years without care leave on a
building. Shared so every ruin wears it the same way. Slots: `reboco-caido` (bare stone where the plaster fell),
`encardido` (grime and damp at the foot), `musgo` (moss on ledges), `hera` (a climbing vine), `mato` (weed tufts).
Units and axes as common.art_* (art px at density 1, y up, z toward the eye).
"""
import math

from common import art_box, art_cone, material


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def fallen_plaster_front(prefix, patches, z_face):
    """Bare stone patches (x, y, w, h) standing just proud of a face toward the eye at z_face."""
    stone = slot("reboco-caido")
    for k, (x, y, w, h) in enumerate(patches):
        art_box(f"{prefix}{k}", (w, h, 0.8), (x, y, z_face + 0.4), stone)


def fallen_plaster_side(prefix, patches, x_face):
    """Bare stone patches (z, y, w, h) on the face toward the right at x_face."""
    stone = slot("reboco-caido")
    for k, (z, y, w, h) in enumerate(patches):
        art_box(f"{prefix}{k}", (0.8, h, w), (x_face + 0.4, y, z), stone)


def grime_front(prefix, x0, x1, y0, h, z_face):
    art_box(prefix, (x1 - x0, h, 0.6), ((x0 + x1) / 2, y0 + h / 2, z_face + 0.3), slot("encardido"))


def grime_side(prefix, z0, z1, y0, h, x_face):
    art_box(prefix, (0.6, h, z1 - z0), (x_face + 0.3, y0 + h / 2, (z0 + z1) / 2), slot("encardido"))


def moss(prefix, ledges):
    """Moss on ledges: (x, y, z, w, d) boxes laid on top of a ledge."""
    green = slot("musgo")
    for k, (x, y, z, w, d) in enumerate(ledges):
        art_box(f"{prefix}{k}", (w, 1.2, d), (x, y + 0.6, z), green)


def vine_front(prefix, x, y0, height, z_face, seed=0):
    """A vine climbing a face toward the eye: leaf clumps wandering up from the foot."""
    leaf = slot("hera")
    y = y0
    k = 0
    while y < y0 + height:
        dx = 3 * math.sin(0.9 * k + seed)
        size = 5 - 2 * (y - y0) / height
        art_box(f"{prefix}{k}", (size + 2, size, 1.2), (x + dx, y, z_face + 0.6), leaf)
        y += 4
        k += 1


def vine_side(prefix, z, y0, height, x_face, seed=0):
    leaf = slot("hera")
    y = y0
    k = 0
    while y < y0 + height:
        dz = 3 * math.sin(0.9 * k + seed)
        size = 5 - 2 * (y - y0) / height
        art_box(f"{prefix}{k}", (1.2, size, size + 2), (x_face + 0.6, y, z + dz), leaf)
        y += 4
        k += 1


def weeds(prefix, spots):
    """Weed tufts at the foot: (x, z, size) small leaning cones in a cluster."""
    green = slot("mato")
    for k, (x, z, s) in enumerate(spots):
        for j, (ox, oz, h) in enumerate(((0, 0, 1.0), (1.6, 0.8, 0.7), (-1.4, 1.0, 0.8))):
            art_cone(f"{prefix}{k}-{j}", s * 0.55, s * 0.1, s * 0.9 * h, (x + ox * s / 3, s * 0.45 * h, z + oz * s / 3),
                     green, segments=6)
