"""The village houses (Vila do Sino): one model for both, each with its own size and things around it.

- "zeca": Seu Zeca's brick house, ridge across the front (eave side to the street), a closed-up look: a short
  porch with one chair, a woodpile, a tall fence post by the door.
- "cedinho": Tio Cedinho's low, wide stone cottage, gable to the street, a deck under a pergola (a fern hanging)
  with his rocking chair and the coffee table where the daily coffee happens, a flower bed.

Pick one with an argument: `mlab blender casa-vila.py cedinho --out casa-cedinho.glb`.
Units: art px at density 1 ("unit": 2), atelier axes through common (y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, at, cylinder, export, gable_roof, lathe_at, material, reset  # noqa: E402

HOUSES = {
    "zeca": {"W": 74, "D": 58, "H": 46, "BASE": 8, "RISE": 26, "RIDGE": "x", "PORCH_D": 12, "DECK": 6,
             "CHIM": (24, -12, 86)},
    "cedinho": {"W": 78, "D": 52, "H": 36, "BASE": 10, "RISE": 26, "RIDGE": "z", "PORCH_D": 24, "DECK": 7,
                "CHIM": (-20, -10, 78)},
}


def house_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in HOUSES:
        raise SystemExit(f"casa-vila.py needs a house name: {', '.join(HOUSES)}")
    return names[0]


NAME = house_name()
S = HOUSES[NAME]
W, D, H, BASE, RISE = (float(S[k]) for k in ("W", "D", "H", "BASE", "RISE"))
PORCH_D, DECK = float(S["PORCH_D"]), float(S["DECK"])
FRONT = D / 2


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def body():
    walls = slot("paredes")
    art_box("base", (W, BASE, D), (0, BASE / 2, 0), slot("base"))
    art_box("walls", (W, H - BASE, D), (0, (H + BASE) / 2, 0), walls)
    corners = slot("cantos")
    for cx, cz in ((W / 2 - 1, FRONT - 1), (1 - W / 2, FRONT - 1), (W / 2 - 1, 1 - FRONT)):
        art_box(f"corner{cx}{cz}", (3, H - BASE, 3), (cx, (H + BASE) / 2, cz), corners)
    gable_roof("", W, D, H, RISE, {"walls": walls, "roof": slot("telhado"), "fascia": slot("beiral")},
               ridge=S["RIDGE"])
    cx, cz, top = S["CHIM"]
    art_box("chimney", (10, top - H + 4, 10), (cx, (top + H - 4) / 2, cz), slot("chamine"))
    art_box("chimney-cap", (11.5, 2, 11.5), (cx, top + 1, cz), slot("chamine-topo"))
    art_box("chimney-mouth", (6, 0.5, 6), (cx, top + 2.1, cz), slot("chamine-boca"))


def porch(width, x0=0.0):
    art_box("deck", (width, 3, PORCH_D), (x0, DECK - 1.5, FRONT + PORCH_D / 2), slot("deque"))
    legs = slot("pernas")
    for lx in (x0 - width / 2 + 2, x0 + width / 2 - 2):
        art_box(f"leg{lx}", (3, DECK - 3, 3), (lx, (DECK - 3) / 2, FRONT + PORCH_D - 2), legs)
    art_box("step", (18, DECK / 2, 6), (x0 - width / 4, DECK / 4, FRONT + PORCH_D + 3), slot("degraus"))


def chair(x, z, rocking=False):
    wood = slot("cadeira")
    art_box("chair-seat", (8, 1.5, 7), (x, DECK + 6, z), wood)
    art_box("chair-back", (8, 10, 1.5), (x, DECK + 11, z - 3.5), wood, rot=(-8, 0, 0))
    for dx in (-3.2, 3.2):
        art_box(f"chair-leg{dx}a", (1.2, 6, 1.2), (x + dx, DECK + 3, z + 3), wood)
        art_box(f"chair-leg{dx}b", (1.2, 6, 1.2), (x + dx, DECK + 3, z - 3), wood)
        if rocking:
            art_box(f"rocker{dx}", (1.2, 1.2, 11), (x + dx, DECK + 0.6, z), wood, rot=(0, 0, 0))


reset()
body()
if NAME == "cedinho":
    porch(W + 4)
    chair(16, FRONT + 9, rocking=True)
    table = slot("mesa")
    art_box("table-top", (9, 1.5, 9), (4, DECK + 7, FRONT + 10), table)
    art_box("table-leg", (2, 6, 2), (4, DECK + 3.5, FRONT + 10), table)
    lathe_at("coffee-pot", [(0, 0), (2.2, 0), (2.4, 3), (1.6, 5), (1.0, 6), (0, 6)], (2.5, DECK + 7.75, FRONT + 9),
             slot("bule"), segments=12)
    lathe_at("cup", [(0, 0), (1.2, 0), (1.4, 2), (0, 2)], (6, DECK + 7.75, FRONT + 11), slot("xicara"), segments=10)
    # Pergola over the deck: two posts, beams back to the wall, slats across, a hanging fern
    wood = slot("pergola")
    top = H - 4
    for px in (-W / 2 + 3, W / 2 - 3):
        art_box(f"pergola-post{px}", (2.6, top - DECK, 2.6), (px, (top + DECK) / 2, FRONT + PORCH_D - 3), wood)
        art_box(f"pergola-beam{px}", (2.4, 2.4, PORCH_D + 2), (px, top + 1.2, FRONT + PORCH_D / 2 - 1), wood)
    art_box("pergola-front", (W, 2.4, 2.4), (0, top + 1.2, FRONT + PORCH_D - 3), wood)
    for i in range(7):
        art_box(f"slat{i}", (1.6, 1.6, PORCH_D + 4), (-W / 2 + 6 + i * (W - 12) / 6, top + 3.2, FRONT + PORCH_D / 2),
                wood)
    art_box("hanger", (0.6, 5, 0.6), (W / 2 - 10, top - 2.5, FRONT + PORCH_D - 3), slot("corda"))
    lathe_at("fern-pot", [(0, 0), (2, 0), (3, 3), (0, 3)], (W / 2 - 10, top - 8, FRONT + PORCH_D - 3), slot("vaso"),
             segments=10)
    lathe_at("fern", [(0, 0), (4.5, 0), (5.5, 1.5), (3.5, 3.5), (0, 4)], (W / 2 - 10, top - 9.5, FRONT + PORCH_D - 3),
             slot("folhas"), segments=12)
    # Flower bed along the side wall: stems, leaves and small blooms
    art_box("flower-bed", (8, 2.5, D - 14), (W / 2 + 5, 1.25, -2), slot("canteiro"))
    stems, leaves, blooms = slot("caules"), slot("folhas"), slot("flores")
    for i in range(7):
        fz = -FRONT + 9 + i * 5.6
        fx = W / 2 + 3.5 + (i % 2) * 3
        h = 6 + (i % 3)
        art_box(f"stem{i}", (0.8, h, 0.8), (fx, 2.5 + h / 2, fz), stems)
        art_box(f"leaf{i}", (3.2, 0.8, 1.6), (fx, 2.5 + h * 0.45, fz), leaves, rot=(0, 30 * (i % 3), 15))
        lathe_at(f"bloom{i}", [(0, 0), (1.5, 0), (1.7, 0.8), (0, 1.4)], (fx, 2.5 + h, fz), blooms, segments=8)
else:
    porch(W * 0.55, x0=-W * 0.18)
    chair(-26, FRONT + 6)
    wood = slot("lenha")
    for i in range(4):
        for k in range(3 - (i // 2)):
            cylinder(f"log{i}{k}", 2.6, 16, at(W / 2 + 6 + k * 5.4 + (i % 2) * 2.7, 2.6 + i * 4.6, -6), wood,
                     rot=(90, 0, 0), segments=8)
    art_box("woodpile-roof", (20, 1.5, 20), (W / 2 + 10, 20, -6), slot("telhado-alpendre"), rot=(0, 0, -12))
    lathe_at("water-jar", [(0, 0), (3, 0), (4.4, 4), (4, 8), (2.4, 10), (2.8, 11), (0, 11)], (W / 2 - 6, 0, FRONT + 8),
             slot("pote"), segments=14)

export(f"casa-{NAME}.glb")
