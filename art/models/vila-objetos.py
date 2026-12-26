"""Street furniture of the Vila do Sino, one model per argument:

- "banca": Tia Lurdinha's fair stall (by the venda's door): a plank counter under a striped cloth awning over the whole
  stall (Lucas, 2026-12-10: half an awning read as a missing roof), crates of the day's goods on it.
- "mural": the notice board (requests, gossip): two posts, a small roof, a board for the papers (drawn).
- "banco": a plank bench for the square.
- "chafariz": the square's fountain: a round stone basin with water and a spout pillar.
- "placa-fazenda" / "placa-vila": signposts whose board carries the place name, painted on in the piece's drawn
  part (critic, 2026-12-09): one board wide enough for "FAZENDA", one tall enough for "VILA DO" over "SINO".
- "placa-vila-trilha": the arrow to the village, seen on the other diagonal on the trail.
- "placa-morro": the arrow to the Morro de todos, at the end of the village's forest road.
- "poste": a rural street lamp for the squares (critic, 2026-12-10): a wooden post with a short arm and a hanging
  lantern whose glass is lit (the game adds its light pool at night, PIECE_LIGHTS).

Run: `mlab blender vila-objetos.py banca --out banca-feira.glb`.
Units: art px at density 1 ("unit": 2), atelier axes through common (y up, z toward the eye).
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import art_box, art_cone, art_sphere, export, lathe, lathe_at, material, prism, reset  # noqa: E402

OUT = {"animais": "banca-animais.glb", "banca": "banca-feira.glb", "mural": "mural.glb", "banco": "banco.glb", "chafariz": "chafariz.glb",
       "placa-fazenda": "placa-fazenda.glb", "placa-vila": "placa-vila.glb",
       "placa-vila-trilha": "placa-vila-trilha.glb",
       "placa-morro": "placa-morro.glb", "poste": "poste.glb"}

# The street lamp (art px at density 1): post height above its stone foot, arm length, lantern glass size.
LAMP_POST_H = 30.0
LAMP_ARM = 10.0
LAMP_GLASS = (4.4, 5.6)

# Fair stall awning (art px at density 1): its height at the back and over the street, the valance's drop.
AWNING_BACK_Y = 44.0
AWNING_FRONT_Y = 36.0
AWNING_VALANCE = 3.0

# Name boards: (width, height, bottom) in art px at density 1. The drawn letters in the pieces fit these.
NAME_BOARDS = {"placa-fazenda": (58.0, 11.0, 9.0), "placa-vila": (56.0, 25.0, 8.0),
               "placa-vila-trilha": (56.0, 25.0, 8.0), "placa-morro": (58.0, 25.0, 8.0)}
# The arrow boards and the way each points along the board: -1 left, 1 right.
ARROW_SIDE = {"placa-vila-trilha": -1, "placa-morro": 1}


def object_name():
    rest = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    names = [a for i, a in enumerate(rest) if not a.startswith("--") and (i == 0 or rest[i - 1] != "--out")]
    if not names or names[0] not in OUT:
        raise SystemExit(f"vila-objetos.py needs an object: {', '.join(OUT)}")
    return names[0]


def slot(name):
    return material(name, (0.6, 0.45, 0.35))


def banca(animals=False):
    w, d, top = 46.0, 18.0, 16.0
    wood = slot("madeira")
    art_box("counter", (w, 3, d), (0, top - 1.5, 0), slot("balcao"))
    art_box("front", (w, top - 3, 2), (0, (top - 3) / 2, d / 2 - 1), slot("frente"))
    # The awning covers the whole stall, high at the back and low over the street, on four posts that reach it
    back_y, front_y = AWNING_BACK_Y, AWNING_FRONT_Y
    back_z, front_z = -d / 2 - 2, d / 2 + 4
    def cloth_y(z):
        return back_y + (front_y - back_y) * (z - back_z) / (front_z - back_z)

    # Posts stop just under the cloth (a post through it reads as a stain on top)
    for x in (-w / 2 + 2, w / 2 - 2):
        for z in (-d / 2 + 2, d / 2 - 2):
            h = cloth_y(z) - 0.9
            art_box(f"post{x}{z}", (2.4, h, 2.4), (x, h / 2, z), wood)
    if animals:
        # A thick thatch with a ragged edge, over the same frame as the fair stall.
        for i in range(26):
            x = -25 + 2 * i
            z = front_z + (i * 7 % 5) * 0.42
            y = cloth_y(z)
            prism(f"thatch{i}", [(back_z, back_y+1), (z, y+1), (z, y-1.5), (back_z, back_y-1.5)],
                  2, slot("palha"), along="x", centre=(x, 0, 0))
        art_box("edge", (52, 1.1, 1), (0, front_y-1.7, front_z-1), wood)
        # Egg basket on the counter, hens peeking out beside it.
        lathe_at("basket", [(0, 0), (5, 0), (6, 4), (5, 4)], (-9, top, 2), wood, segments=12)
        for i in range(3):
            art_sphere("egg", 1.55, (-12 + i*3, top+4, 2), slot("pena"))
        art_box("crate", (24, 11, 15), (36, 5.5, 2), slot("caixotes"))
        for x in (25, 47):
            art_box("corner", (2, 12, 2), (x, 6, 10), wood)
        for h in (1, 6, 11):
            art_box("slat", (24, 1, 1), (36, h, 10), wood)
        for x, h in ((30, 16), (41, 15)):
            art_sphere("hen", 4.65, (x, h-3, 4), slot("pena"))
            art_sphere("head", 3.8, (x, h, 5), slot("pena"))
            for j in range(3):
                art_sphere("comb", 1.3, (x, h+3.6, 3+j*1.6), slot("crista"))
            art_sphere("eye", 0.83, (x+2.6, h+0.75, 7.8), slot("olho"))
            art_box("beak", (2, 1.6, 2.7), (x, h-0.4, 9), slot("bico"))
            art_sphere("wattle", 1, (x, h-2, 8.4), slot("crista"))
        return
    # Striped cloth: stripes alternate two slots; a darker hem under the street edge and a scalloped valance
    stripes = 6
    sw = (w + 6) / stripes
    for i in range(stripes):
        cloth = slot("pano-a" if i % 2 == 0 else "pano-b")
        cx = -w / 2 - 3 + sw * (i + 0.5)
        prism(f"cloth{i}", [(back_z, back_y), (front_z, front_y), (front_z, front_y - 0.8), (back_z, back_y - 0.8)],
              sw, cloth, along="x", centre=(cx, 0, 0))
        for t in range(2):
            drop = AWNING_VALANCE if t == 0 else AWNING_VALANCE - 1.5
            tx = cx - sw / 4 + t * sw / 2
            art_box(f"valance{i}-{t}", (sw / 2, drop, 0.8), (tx, front_y - drop / 2, front_z), cloth)
    art_box("hem", (w + 6, 0.8, 1.2), (0, front_y - 1.2, front_z - 1.0), slot("bainha"))
    # Goods on the counter: three crates, fruit heaps in them
    crates = slot("caixotes")
    for i, x in enumerate((-14, 0, 14)):
        art_box(f"crate{i}", (11, 4, 9), (x, top + 2, 3), crates)
        lathe_at(f"heap{i}", [(0, 0), (4.4, 0), (3.6, 1.6), (2, 2.8), (0, 3.2)], (x, top + 4, 3),
                 slot(("fruta-a", "fruta-b", "fruta-c")[i]), segments=10)
    # A small board on the front post for the price of the day (letters are drawn by the game)
    art_box("price-board", (12, 7, 1.2), (-w / 2 + 9, 9, d / 2 + 0.4), slot("quadro"))


def mural():
    w = 30.0
    wood = slot("madeira")
    for x in (-w / 2, w / 2):
        art_box(f"post{x}", (3, 38, 3), (x, 19, 0), wood)
    art_box("board", (w - 1, 22, 2), (0, 22, 0.5), slot("quadro"))
    art_box("frame-top", (w + 2, 2, 3), (0, 34, 0.6), wood)
    art_box("frame-low", (w + 2, 2, 3), (0, 10, 0.6), wood)
    prism("roof", [(-6, 0), (0, 5), (6, 0), (6, -1.5), (0, 3.5), (-6, -1.5)], w + 8, slot("telhado"), along="x",
          centre=(0, 39, 0))


def banco():
    wood = slot("madeira")
    art_box("seat", (30, 2, 8), (0, 9, 0), slot("assento"))
    for x in (-11, 11):
        art_box(f"leg{x}", (3, 8, 7), (x, 4, 0), wood)
    art_box("back", (30, 6, 1.6), (0, 16, -3.6), slot("assento"))
    for x in (-11, 11):
        art_box(f"back-post{x}", (2, 9, 1.6), (x, 13.5, -3.6), wood)


def chafariz():
    stone = slot("pedra")
    # Basin: an outer wall, a low inner floor, water a little under the rim
    lathe("basin", [(0, 0), (24, 0), (24, 9), (25, 9.5), (25, 11), (21.5, 11), (21.5, 3), (0, 3)], stone,
          segments=32, smooth=False)
    lathe("water", [(0, 0), (21.6, 0), (21.6, 7.6), (0, 7.6)], slot("agua"), segments=32, cap_top=True)
    lathe("pillar", [(0, 0), (5, 0), (5, 3), (4, 4), (4, 22), (6.5, 24), (6.5, 26), (3, 27), (2, 31), (0, 32)],
          slot("pedra-clara"), segments=16)
    spout = slot("bica")
    for a in (0, 120, 240):
        r = math.radians(a)
        art_box(f"spout{a}", (1.6, 1.6, 5), (math.cos(r) * 5.5, 21, math.sin(r) * 5.5), spout, rot=(0, -a + 90, 0))


def placa_nome(name):
    """Two posts and one board named "placa", the face the drawn letters sit on."""
    w, h, bottom = NAME_BOARDS[name]
    post_h = bottom + h + 2
    for sx in (-w / 2 + 4, w / 2 - 4):
        art_box(f"post{sx}", (2.5, post_h, 2.5), (sx, post_h / 2, 0), slot("madeira-escura"))
    centre = (0, bottom + h / 2, 1.6)
    if name in ARROW_SIDE:
        x, y = w / 2, h / 2
        profile = [(-x, -y), (x, -y), (x, y), (-x, y), (-x, 20), (-x - 19, 0), (-x, -20)]
        if ARROW_SIDE[name] > 0:
            profile = [(-px, py) for px, py in reversed(profile)]
        prism("placa", profile, 1.5, slot("tabuas"), centre=centre)
    else:
        art_box("placa", (w, h, 1.5), centre, slot("tabuas"))


def poste():
    """A wooden post about 1.3x the farmer's height with a short arm; the lantern hangs from the arm's end."""
    wood = slot("madeira")
    iron = slot("ferro")
    art_box("foot", (6, 3, 6), (0, 1.5, 0), slot("pedra"))
    art_box("post", (3, LAMP_POST_H, 3), (0, 3 + LAMP_POST_H / 2, 0), wood)
    top = 3 + LAMP_POST_H
    art_box("arm", (LAMP_ARM, 2, 2), (LAMP_ARM / 2, top - 2, 0), wood)
    art_box("brace", (5, 1.4, 1.4), (2.2, top - 5, 0), wood, rot=(0, 0, 40))
    w, h = LAMP_GLASS
    x = LAMP_ARM - 2
    art_box("hook", (0.8, 2.4, 0.8), (x, top - 4.2, 0), iron)
    cap_y = top - 5.4
    art_cone("cap", w / 2 + 1.4, 0.6, 2.6, (x, cap_y - 1.3 + 2.6 / 2, 0), iron, segments=4)
    glass_mid = cap_y - 1.3 - h / 2
    art_box("glass", (w, h, w), (x, glass_mid, 0), slot("vidro"))
    for sx in (-1, 1):
        for sz in (-1, 1):
            art_box(f"bar{sx}{sz}", (0.9, h, 0.9), (x + sx * w / 2, glass_mid, sz * w / 2), iron)
    art_box("lamp-floor", (w + 1.6, 1.2, w + 1.6), (x, glass_mid - h / 2 - 0.6, 0), iron)


reset()
NAME = object_name()
if NAME in NAME_BOARDS:
    placa_nome(NAME)
else:
    {"animais": lambda: banca(True), "banca": banca, "mural": mural, "banco": banco, "chafariz": chafariz, "poste": poste}[NAME]()
export(OUT[NAME])
