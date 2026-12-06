"""Fish and bait icons (16 px cells, drawing 14 px at most; the line goes outside). Fish face left, back dark,
belly light, the project's light from the upper left."""
from painter import Canvas

F = dict(light=1, dark=1, shadow=1)

SLENDER = ['....#####.....', '..#########..#', '.###########.#', '##############', '.###########.#',
           '..#########..#', '.....###......']
SLENDER_BELLY = ['..............', '..............', '..............', '..............', '.###########..',
                 '..#########...', '.....###......']
DEEP = ['....######...', '..#########..', '.##########.#', '############.', '###########.#', '.##########..',
        '..########...', '....####.....']
DEEP_BELLY = ['.............', '.............', '.............', '.............', '###########..', '.##########..',
              '..########...', '....####.....']
LONG = ['......######..', '...##########.', '.############.', '##############', '.############.', '...#########..',
        '..............']
CAT = ['.....#####....', '...#########.#', '.###########.#', '##############', '############.#',
       '.##########..#', '..............']   # a catfish: flat head, the belly level
CAT_BELLY = ['..............', '..............', '..............', '..............', '############..',
             '.##########...', '..............']


def fish(body, belly, back, back_base, belly_fam, belly_base, fins=None, eye=(2, 3), spots=(), bars=(), extra=None):
    c = Canvas(16, 16)
    w, h = len(body[0]), len(body)
    x0, y0 = (16 - w) // 2, (16 - h) // 2
    if fins:   # fins behind the body: (rows, x, y, family, base)
        for rows, fx, fy, fam, base in fins: c.stamp(rows, x0 + fx, y0 + fy, fam, base=base, light=1, dark=1, shadow=0)
    c.stamp(body, x0, y0, back, base=back_base, light=1, dark=1, shadow=1, grad=-1)
    if belly: c.stamp(belly, x0, y0, belly_fam, base=belly_base, light=0, dark=1, shadow=0)
    for x, y in bars:
        for dy in range(-2, 3):
            if c.px[y0 + y + dy][x0 + x]: c.dot(x0 + x, y0 + y + dy, back, back_base - 2)
    for x, y, fam, t in spots: c.dot(x0 + x, y0 + y, fam, t)
    if extra: extra(c, x0, y0)
    ex, ey = eye
    c.dot(x0 + ex, y0 + ey, 'contorno', 0); c.dot(x0 + ex, y0 + ey - 1, 'algodao', 1)
    return c


def lambari():
    body = ['....####....', '..#######..#', '.#########.#', '############', '.#########.#', '..#######..#']
    belly = ['............', '............', '............', '............', '.#########..', '..#######...']
    return fish(body, belly, 'ardosia', 2, 'algodao', 0,
                fins=[(['##'], 5, -1, 'milho', 0), (['#', '#'], 11, 1, 'milho', 0), (['#', '#'], 11, 4, 'milho', 0)],
                eye=(2, 2), spots=[(8, 3, 'contorno', 0), (7, 2, 'ardosia', 3)])


def tilapia():
    return fish(DEEP, DEEP_BELLY, 'ardosia', 0, 'ardosia', 2,
                fins=[(['.#####.', '#######'], 3, -1, 'ardosia', -1), (['##', '#.'], 11, 1, 'fruta', -1)],
                eye=(2, 3), bars=[(5, 3), (7, 4), (9, 3)])


def cara():
    body = ['...#####....', '.########...', '##########.#', '###########.', '##########.#', '.########...',
            '...#####....']
    belly = ['............', '............', '............', '............', '##########..', '.########...',
             '...#####....']
    return fish(body, belly, 'folha', 0, 'palha', 0,
                fins=[(['.########', '#########'], 1, -1, 'folha', -1), (['..#####'], 2, 7, 'folha', -1)],
                eye=(2, 2), spots=[(6, 3, 'contorno', 0), (6, 2, 'pinho', -1)])


def piau():
    return fish(SLENDER, SLENDER_BELLY, 'palha', -1, 'palha', 2,
                fins=[(['##'], 6, -1, 'palha', -2)],
                eye=(2, 3), spots=[(5, 3, 'contorno', 0), (8, 3, 'contorno', 0), (11, 3, 'contorno', 0)])


def cascudo():
    body = ['......####....', '....#######..#', '..##########.#', '##############', '############.#',
            '..##########.#']
    fins = [(['...######', '.########', '#########'], 3, -3, 'cabelo', 0)]
    spots = [(3, 2, 'palha', -1), (6, 3, 'palha', -1), (9, 2, 'palha', -1), (5, 4, 'palha', -1), (10, 4, 'palha', -1),
             (7, 1, 'palha', -1)]
    return fish(body, None, 'cabelo', 1, None, 0, fins=fins, eye=(3, 2), spots=spots,
                extra=lambda c, x, y: c.stamp(['##'], x, y + 5, 'pele-escura', base=0, light=0, dark=0, shadow=0))


def bagre():
    def whiskers(c, x, y):
        for dx, dy in ((0, 4), (0, 5), (1, 6), (2, 6)): c.dot(x + dx, y + dy, 'pele-escura', -1)
    return fish(CAT, CAT_BELLY, 'pedra', 0, 'capacho', 1,
                fins=[(['.##', '###'], 5, -1, 'pedra', -1)], eye=(2, 3), extra=whiskers)


def mandi():
    def whiskers(c, x, y):
        for dx, dy in ((0, 4), (0, 5), (1, 6)): c.dot(x + dx, y + dy, 'madeira-escura', 0)
        c.stamp(['#', '#'], x + 4, y - 2, 'pedra', base=1, light=0, dark=0, shadow=0)   # the spine
    return fish(CAT, CAT_BELLY, 'palha', -1, 'palha', 2, eye=(2, 3), bars=[(5, 2), (9, 2)], extra=whiskers)


def traira():
    spots = [(4, 2, 'pinho', 0), (7, 3, 'pinho', 0), (10, 2, 'pinho', 0), (6, 4, 'pinho', 0), (9, 4, 'pinho', 0)]
    def mouth(c, x, y):
        c.dot(x, y + 3, 'contorno', 0); c.dot(x + 1, y + 3, 'algodao', 1)
    return fish(LONG, SLENDER_BELLY[:-1] + ['..............'], 'folha', -1, 'capacho', 0,
                fins=[(['####'], 7, -1, 'folha', -2)], eye=(3, 2), spots=spots, extra=mouth)


def dourado():
    fins = [(['..####', '######'], 4, -1, 'laranja', 0), (['##', '.#'], 12, 1, 'laranja', -1), (['.#', '##'], 12, 4, 'laranja', -1)]
    return fish(SLENDER, SLENDER_BELLY, 'milho', -1, 'milho', 1, fins=fins, eye=(2, 3),
                spots=[(5, 2, 'milho', 2), (6, 2, 'milho', 2)])


def pacu():
    return fish(DEEP, DEEP_BELLY, 'ardosia', -1, 'laranja', 0,
                fins=[(['..####', '######'], 4, -1, 'ardosia', -2)], eye=(2, 3))


def tucunare():
    fins = [(['..######', '########'], 2, -1, 'grama', -1)]
    def ocellus(c, x, y):
        c.dot(x + 11, y + 3, 'contorno', 0); c.dot(x + 10, y + 3, 'laranja', 0); c.dot(x + 11, y + 2, 'laranja', 0)
    return fish(SLENDER, SLENDER_BELLY, 'grama', 0, 'milho', 0, fins=fins, eye=(2, 3),
                bars=[(4, 3), (7, 3), (9, 3)], extra=ocellus)


def pintado():
    body = ['.....######...', '..##########.#', '#############.', '##############', '#############.',
            '..##########.#']
    belly = ['..............', '..............', '..............', '..............', '#############.',
             '..##########..']
    spots = [(3, 1, 'contorno', 0), (6, 2, 'contorno', 0), (9, 1, 'contorno', 0), (11, 2, 'contorno', 0),
             (5, 3, 'contorno', 0), (8, 3, 'contorno', 0), (10, 3, 'contorno', 0), (12, 3, 'contorno', 0)]
    def whiskers(c, x, y):
        for dx, dy in ((0, 4), (0, 5), (1, 6), (2, 6)): c.dot(x + dx, y + dy, 'pedra', -1)
    return fish(body, belly, 'ardosia', 1, 'algodao', -1, fins=[(['.##', '###'], 6, -1, 'ardosia', 0)],
                eye=(2, 2), spots=spots, extra=whiskers)


def arraia():
    c = Canvas(16, 16)
    disc = ['....######....', '..##########..', '.############.', '##############', '##############',
            '##############', '.############.', '..##########..', '....######....']
    c.stamp(disc, 1, 1, 'pedra', base=0, light=2, dark=1, shadow=1, grad=1)
    for x, y in ((4, 3), (8, 3), (11, 4), (3, 6), (6, 5), (9, 6), (12, 7), (5, 8), (8, 8)):
        c.dot(x, y, 'milho', -1); c.dot(x + 1, y, 'contorno', 0)
    for i in range(4): c.dot(8 + (i // 2), 10 + i, 'pedra', -1)   # the tail with its sting
    c.dot(9, 14, 'algodao', -1)
    c.dot(6, 2, 'contorno', 0); c.dot(9, 2, 'contorno', 0)
    return c


def pirarucu():
    body = ['......#####...', '..##########..', '.###########.#', '##############', '.############.',
            '..##########.#', '.....####.....']
    belly = ['..............', '..............', '..............', '..............', '.###########..',
             '..##########..', '.....####.....']
    def scales(c, x, y):
        for sx in range(7, 13):
            for sy in range(1, 6):
                if c.px[y + sy][x + sx] and (sx + sy) % 2 == 0: c.dot(x + sx, y + sy, 'fruta', -1)
    return fish(body, belly, 'pinho', 1, 'algodao', -2, fins=[(['###'], 9, -1, 'fruta', -2)], eye=(2, 3),
                extra=scales)


# ---------- Bait ----------
def minhoca():
    c = Canvas(16, 16)
    path = [(3, 10), (4, 9), (5, 9), (6, 10), (7, 11), (8, 11), (9, 10), (10, 9), (10, 8), (9, 7), (8, 6), (8, 5),
            (9, 4), (10, 4), (11, 5)]
    for i, (x, y) in enumerate(path):
        c.dot(x, y, 'rabanete', 1 if i % 3 else 0); c.dot(x, y + 1, 'rabanete', -1)
    c.dot(11, 4, 'contorno', 0)
    return c


def massa():
    c = Canvas(16, 16)
    c.stamp(['..######..', '.########.', '##########', '##########', '.########.', '..######..'], 3, 6, 'milho', base=-1,
            light=2, dark=1, shadow=1, grad=1)
    c.stamp(['.###.', '#####', '.###.'], 4, 3, 'milho', base=0, light=2, dark=1, shadow=1)
    for x, y in ((6, 8), (9, 9), (5, 10), (10, 7)): c.dot(x, y, 'palha', -1)
    return c


def isca_fruta():
    c = Canvas(16, 16)
    c.stamp(['.....#', '....#.', '...#..', '..#...', '.#....', '#.....'], 9, 1, 'ferro', base=1, light=0, dark=0, shadow=0)
    c.stamp(['..####.', '.######', '#######', '######.', '.####..'], 3, 7, 'laranja', base=0, light=2, dark=1, shadow=1, grad=1)
    c.stamp(['..#', '.##'], 3, 6, 'grama', base=0, light=0, dark=0, shadow=0)
    for x, y in ((6, 9), (8, 10)): c.dot(x, y, 'laranja', -2)
    return c


def isca_boa():
    c = Canvas(16, 16)
    body = ['..######..', '.########.', '##########', '.########.', '..######..']
    c.stamp(body, 2, 5, 'fruta', base=0, light=2, dark=1, shadow=1, grad=1)
    c.stamp(['..........', '..........', '##########', '.########.', '..######..'], 2, 5, 'algodao', base=0, light=0, dark=1, shadow=0)
    c.stamp(['##', '.#'], 1, 6, 'ardosia', base=1, light=1, dark=0, shadow=0)   # the lip
    c.dot(4, 6, 'contorno', 0); c.dot(4, 5, 'milho', 1)
    for x, y in ((12, 7), (13, 8), (14, 9), (13, 10), (12, 9)): c.dot(x, y, 'ferro', 1)   # the hook
    c.dot(7, 11, 'ferro', 1); c.dot(7, 12, 'ferro', 1); c.dot(6, 13, 'ferro', 1); c.dot(8, 13, 'ferro', 1)
    return c


ICONS = [
    ('peixe-lambari', 'Lambari', lambari), ('peixe-tilapia', 'Tilápia', tilapia), ('peixe-cara', 'Cará', cara),
    ('peixe-piau', 'Piau', piau), ('peixe-cascudo', 'Cascudo', cascudo), ('peixe-bagre', 'Bagre', bagre),
    ('peixe-mandi', 'Mandi', mandi), ('peixe-traira', 'Traíra', traira), ('peixe-dourado', 'Dourado', dourado),
    ('peixe-pacu', 'Pacu', pacu), ('peixe-tucunare', 'Tucunaré', tucunare), ('peixe-pintado', 'Pintado', pintado),
    ('peixe-arraia', 'Arraia', arraia), ('peixe-pirarucu', 'Pirarucu', pirarucu),
    ('isca-minhoca', 'Minhoca', minhoca), ('isca-massa', 'Massa de fubá', massa),
    ('isca-fruta', 'Isca de fruta', isca_fruta), ('isca-boa', 'Isca boa', isca_boa),
]
