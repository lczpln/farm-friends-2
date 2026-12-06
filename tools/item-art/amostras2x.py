"""Double-density test (thread "Testar assets em resolução dobrada"): a few icons drawn by hand at 32 px, to show what
the extra pixels buy when a drawing is redrawn (scales, fin rays, wood grain, a metal edge, a leaf's vein), next to
the same icons blown up from 16 px. Run with ITEM_ART_SCALE=1 (these canvases are already in art pixels of the 2x
project) and ITEM_ART_PROJ=<the 2x copy>: python3 icons_build.py amostras2x"""
import math
from painter import Canvas


def ellipse(w, h, cut=None):
    """Rows of a filled ellipse w x h ('#'); cut(i, j) -> True leaves a cell empty."""
    rows = []
    for i in range(h):
        r = ''
        for j in range(w):
            u, v = (j + 0.5 - w / 2) / (w / 2), (i + 0.5 - h / 2) / (h / 2)
            r += '#' if u * u + v * v <= 1 and not (cut and cut(i, j)) else '.'
        rows.append(r)
    return rows


def tilapia():
    c = Canvas(32, 32)
    # dorsal fin (spiny: rays in two tones), behind the body
    for k in range(10):
        x = 9 + k * 1.4
        top = 5 + abs(k - 4) * 0.35
        for y in range(round(top), 11): c.dot(round(x), y, 'ardosia', -1 if k % 2 else -2)
    # tail: a fan with rays, its edge red
    for i in range(12):
        for j in range(6):
            if abs(i - 5.5) <= 1.5 + j * 0.9:
                c.dot(25 + j, 10 + i, 'ardosia', -1 if (i + (j > 2)) % 2 else -2)
        c.dot(30, 10 + i, 'fruta', 0 if i % 3 else -1) if abs(i - 5.5) <= 5 else None
    # the body: a deep oval, lit from the upper left
    body = ellipse(24, 15)
    c.stamp(body, 3, 9, 'ardosia', base=0, light=1, dark=2, shadow=1, grad=1.2)
    # belly: lighter, silvery
    for y in range(17, 24):
        for x in range(4, 26):
            p = c.fpx[y][x]
            if p and p[0] == 'ardosia' and (x - 14) ** 2 / 130 + (y - 25) ** 2 / 40 <= 1:
                c.fpx[y][x] = ('algodao', -2 if y > 21 else -1)
    # scales: small arcs in rows, offset every other row, on the upper body
    for y in range(11, 20, 2):
        for x in range(9 + (y // 2) % 2 * 2, 25, 4):
            for dx in (0, 1, 2):
                X, Y = x + dx, y + (0 if dx == 1 else 1)
                p = c.fpx[Y][X]
                if p and p[0] == 'ardosia': c.fpx[Y][X] = (p[0], max(-4, p[1] - 1))
    # the dark bars of a tilapia, broken into the scales
    for bx in (11, 16, 21):
        for y in range(11, 22):
            for X in (bx, bx + 1):
                p = c.fpx[y][X]
                if p and (y + X) % 3 and p[0] in ('ardosia', 'algodao'): c.fpx[y][X] = ('ardosia', -3)
    # gill cover: an arc behind the eye, lit on its front edge
    for y in range(12, 22):
        x = 8 + round(1.6 * math.sin((y - 12) / 9 * math.pi))
        c.dot(x, y, 'ardosia', -3); c.dot(x - 1, y, 'ardosia', 1)
    # pectoral fin: a small fan of rays over the body
    for k, (dx, dy) in enumerate(((0, 0), (1, 1), (2, 1), (3, 2), (1, 2), (2, 3))):
        c.dot(11 + dx, 17 + dy, 'fruta', -1 if k % 2 else -2)
    # mouth and the eye: dark ring, iris, a glint
    c.dot(3, 16, 'contorno', 0); c.dot(4, 16, 'ardosia', -3)
    for dx in range(-2, 2):
        for dy in range(-2, 2):
            if abs(dx + 0.5) + abs(dy + 0.5) <= 2.5: c.dot(6 + dx, 14 + dy, 'algodao', -1)
    for dx, dy in ((-1, -1), (0, -1), (-1, 0), (0, 0)): c.dot(6 + dx, 14 + dy, 'contorno', 0)
    c.dot(-1 + 6, 13, 'algodao', 3)
    return c


def tomate():
    c = Canvas(32, 32)
    # the fruit: a wide round, flattened, with lobes at the shoulder
    cut = lambda i, j: (i == 0 and j in (6, 7, 14, 15)) or (i == 1 and j in (7, 14))
    c.stamp(ellipse(22, 19, cut), 5, 9, 'fruta', base=0, light=2, dark=2, shadow=1, grad=1)
    # the creases of the lobes, running down from the stem
    for y in range(10, 18):
        for x in (10 + (y - 10) // 4, 21 - (y - 10) // 4):
            p = c.fpx[y][x]
            if p: c.fpx[y][x] = ('fruta', max(-4, p[1] - 1))
    # a hard window glint and a softer reflected light at the bottom
    for x, y in ((10, 13), (11, 13), (10, 14), (11, 12), (12, 12)): c.dot(x, y, 'algodao', 1)
    for x, y in ((9, 15), (12, 14), (13, 12), (9, 16)): c.dot(x, y, 'fruta', 3)
    for x in range(12, 20): c.dot(x, 26, 'laranja', -1) if x % 2 else None
    # the calyx: five pointed sepals laid star-wise, and the stem
    sepals = [(-7, 2), (-5, -2), (0, 3), (5, -2), (7, 2)]
    for sx, sy in sepals:
        n = max(abs(sx), abs(sy), 2)
        for k in range(n + 1):
            x = 16 + round(sx * k / n); y = 10 + round(sy * k / n)
            c.dot(x, y, 'grama', 1 if k < n / 2 else 0)
            if k < n - 1: c.dot(x, y + 1, 'folha', -1); c.dot(x + (1 if sx >= 0 else -1), y + 1, 'folha', -2)
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1): c.dot(16 + dx, 10 + dy, 'folha', 0 if dx + dy < 0 else -1)
    for y in range(5, 10): c.dot(16 + (1 if y < 7 else 0), y, 'folha', 0 if y > 6 else 1)
    c.dot(17, 4, 'folha', -1); c.dot(16, 9, 'folha', -2)
    return c


def enxada():
    c = Canvas(32, 32)
    # the handle: a pole of wood three art px thick on the diagonal, lit on its upper edge, grain and knots
    for k in range(22):
        x, y = 3 + k, 29 - k
        c.dot(x, y, 'madeira', 2); c.dot(x + 1, y, 'madeira', 0 if k % 6 else -2); c.dot(x + 1, y + 1, 'madeira', -1)
        c.dot(x + 2, y + 1, 'madeira', -3)
    # the blade: a wide plate across the handle's end, hanging down, worn bright at its cutting edge
    blade = ['...#########.', '..###########', '.############', '#############', '#############', '#############',
             '############.', '###########..', '##########...', '#########....', '########.....', '#######......']
    c.stamp(blade, 14, 1, 'ferro', base=1, light=1, dark=2, shadow=1, grad=1.5)
    for i, r in enumerate(blade): j = r.index('#'); c.dot(14 + j, 1 + i, 'algodao', -1)
    for x in range(14, 21): c.dot(x, 12, 'algodao', -2 + (x % 2))
    # the collar that holds it, and two rivets with their shadows
    for x, y, t in ((25, 5, 1), (26, 5, 0), (25, 6, -1), (26, 6, -2), (24, 6, 0), (24, 7, -1)): c.dot(x, y, 'madeira-escura', t)
    for x, y in ((20, 4), (23, 7)): c.dot(x, y, 'ferro', 3); c.dot(x + 1, y + 1, 'ferro', -3)
    for x, y in ((17, 6), (19, 9), (24, 3), (16, 9)): c.dot(x, y, 'ferro', 0)   # pitting on the face
    return c


ICONS = [('peixe-tilapia', 'Tilápia', tilapia), ('tomate', 'Tomate', tomate)]
TOOLS = [('ferramenta-enxada', 'Enxada', enxada, {})]
