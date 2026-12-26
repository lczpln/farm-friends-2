"""The little stall before every farm gate on the trail (#756), a smaller sister of Tia Lurdinha's (vila-objetos.py
"banca"), and the things the game hangs on it by itself. One model per argument:

- "banca": a plank counter, bare, under a striped awning on four posts. The awning ends over the counter's back half,
  so the goods laid along its front stay in sight.
- "placa": the board nailed on the counter's front; the piece paints ABERTO or FECHADO on it.
- "lampiao": the small oil lamp hung under the awning; the game lights it at night while the stall is open.
- "caixote": the little crate that holds one of the four goods. The game draws the goods behind its front board.

Run: `mlab blender banca-porteira.py banca --out banca-porteira.glb`.
Units: art px at density 1 ("unit": 2), atelier axes through common (y up, z toward the eye).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, export, material, prism, reset  # noqa: E402

OUT = {"banca": "banca-porteira.glb", "placa": "placa-banca.glb", "caixote": "caixote-banca.glb",
       "lampiao": "lampiao-banca.glb"}

WIDTH, DEPTH, TOP = 40.0, 15.0, 14.0     # the counter: along the fence, toward the lane, its height
BOARD = 2.5                              # the counter top's thickness
POST = 2.4
FRONT_POSTS = 0.0                        # their z: behind the crates, which stand along the counter's front edge
AWNING_BACK = (39.0, -DEPTH / 2 - 2)     # (height, z) of the cloth's back and front edges
AWNING_FRONT = (32.5, DEPTH / 2 - 1.5)
CLOTH = 0.9
VALANCE = 2.8
STRIPES = 6
OVERHANG = 2.5                           # the cloth past the counter at each end

SIGN = (33.0, 9.5, 1.0)
CRATE = (8.4, 3.6, 6.0)
CRATE_WALL = 0.9


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def banca():
    wood = slot("madeira")
    art_box("counter", (WIDTH + 1.5, BOARD, DEPTH + 1.5), (0, TOP - BOARD / 2, 0), slot("balcao"))
    art_box("front", (WIDTH, TOP - BOARD, 1.6), (0, (TOP - BOARD) / 2, DEPTH / 2 - 1), slot("frente"))
    art_box("side", (1.6, TOP - BOARD, DEPTH - 2), (WIDTH / 2 - 1, (TOP - BOARD) / 2, -0.6), slot("frente"))
    (back_y, back_z), (front_y, front_z) = AWNING_BACK, AWNING_FRONT

    def cloth_y(z):
        return back_y + (front_y - back_y) * (z - back_z) / (front_z - back_z)

    # Posts stop just under the cloth: one through it reads as a stain on top.
    for x in (-WIDTH / 2 + POST / 2, WIDTH / 2 - POST / 2):
        for z in (-DEPTH / 2 + POST / 2, FRONT_POSTS):
            height = cloth_y(z) - CLOTH
            art_box(f"post{x}{z}", (POST, height, POST), (x, height / 2, z), wood)
    stripe = (WIDTH + 2 * OVERHANG) / STRIPES
    for i in range(STRIPES):
        cloth = slot("pano-a" if i % 2 == 0 else "pano-b")
        x = -WIDTH / 2 - OVERHANG + stripe * (i + 0.5)
        prism(f"cloth{i}", [(back_z, back_y), (front_z, front_y), (front_z, front_y - CLOTH), (back_z, back_y - CLOTH)],
              stripe, cloth, along="x", centre=(x, 0, 0))
        art_box(f"valance{i}", (stripe - 0.6, VALANCE, 0.8), (x, front_y - VALANCE / 2, front_z), cloth)


def placa():
    w, h, d = SIGN
    art_box("board", SIGN, (0, h / 2, 0), slot("tabua"))
    art_box("rim-top", (w + 1, 0.8, d + 0.4), (0, h, 0), slot("moldura"))
    art_box("rim-low", (w + 1, 0.8, d + 0.4), (0, 0.4, 0), slot("moldura"))


def caixote():
    w, h, d = CRATE
    wall = slot("caixote")
    art_box("front", (w, h, CRATE_WALL), (0, h / 2, d / 2), wall)
    art_box("side", (CRATE_WALL, h, d), (w / 2, h / 2, 0), wall)


def lampiao():
    """Hangs from its ring: the foot of the drawing is the lamp's base."""
    iron, glass = slot("ferro"), slot("vidro")
    art_box("base", (6.0, 1.4, 6.0), (0, 0.7, 0), iron)
    art_box("glass", (4.6, 4.6, 4.6), (0, 3.7, 0), glass)
    art_box("cap", (6.4, 1.2, 6.4), (0, 6.6, 0), iron)
    art_box("crown", (3.4, 1.2, 3.4), (0, 7.8, 0), iron)
    art_box("hook", (0.9, 3.0, 0.9), (0, 9.9, 0), iron)


NAME = sys.argv[sys.argv.index("--") + 1]
reset()
{"banca": banca, "placa": placa, "caixote": caixote, "lampiao": lampiao}[NAME]()
export(OUT[NAME])
