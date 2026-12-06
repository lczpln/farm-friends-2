"""Extra item icons: tree fruit, processed goods, animal products, raw materials, tools (16 px cells)."""
from painter import Canvas

R = dict(light=2, dark=1, shadow=1, grad=1)
I = dict(light=1, dark=1, shadow=1)
BALL = ['..###..', '.#####.', '#######', '#######', '#######', '.#####.', '..###..']
BALL_S = ['.###.', '#####', '#####', '#####', '.###.']


def c16():
    return Canvas(16, 16)


def sack(c, fam='capacho', base=0, fill=None, fbase=0):
    """An open cloth sack, its contents heaped at the mouth."""
    if fill: c.stamp(['....####....', '..########..', '.##########.', '############'], 2, 3, fill, base=fbase, light=2,
                     dark=1, shadow=0, grad=1)
    c.stamp(['.############.', '##############', '##############', '##############', '##############',
             '.############.', '..##########..'], 1, 7, fam, base=base, light=1, dark=2, shadow=1, grad=1)
    c.stamp(['.##########.', '############'], 2, 6, fam, base=base + 1, light=1, dark=1, shadow=1)   # the rolled rim
    for x, y in ((4, 9), (9, 10), (6, 12)): c.dot(x, y, fam, base - 2)   # folds
    return c


# ---------- tree fruit ----------
def uva():
    c = c16()
    c.stamp(['..##', '.###', '###.'], 8, 0, 'grama', base=0, **I)
    c.stamp(['#', '#'], 7, 2, 'madeira-escura', base=0, light=0, dark=0, shadow=0)
    for x, y in ((3, 4), (6, 4), (9, 4), (4, 7), (7, 7), (10, 7), (5, 10), (8, 10)):
        c.stamp(['.##.', '####', '####', '.##.'], x - 1, y - 1, 'uva', base=0, light=2, dark=1, shadow=2)
        c.dot(x, y, 'uva', 3)
    return c


def jabuticaba():
    c = c16()
    c.stamp(['############'], 2, 11, 'madeira-escura', base=0, light=1, dark=1, shadow=0)   # on its trunk
    c.stamp(['############', '############'], 2, 12, 'madeira-escura', base=-1, light=0, dark=1, shadow=0)
    for x, y in ((2, 6), (6, 5), (10, 6), (4, 9), (8, 9)):
        c.stamp(['.###.', '#####', '#####', '.###.'], x, y, 'uva', base=-3, light=2, dark=1, shadow=2)
        c.dot(x + 1, y + 1, 'uva', 0)
    return c


def laranja():
    c = c16()
    c.stamp(['..#########..', '.###########.', '#############', '#############', '#############', '#############',
             '.###########.', '..#########..'], 1, 5, 'laranja', base=0, **R)
    for x, y in ((4, 8), (8, 10), (10, 7)): c.dot(x, y, 'laranja', -1)
    c.dot(3, 6, 'laranja', 3); c.dot(4, 6, 'laranja', 2)
    c.stamp(['.####', '####.', '.##..'], 7, 2, 'pinho', base=2, **I)
    c.dot(7, 4, 'madeira-escura', 0)
    return c


def manga():
    c = c16()
    c.stamp(['....######..', '..#########.', '.##########.', '###########.', '###########.', '##########..',
             '.########...', '...####.....'], 2, 4, 'milho', base=-1, light=2, dark=1, shadow=1, grad=1)
    c.stamp(['....###...', '..####....', '.###......'], 3, 4, 'fruta', base=0, light=1, dark=0, shadow=0)   # the blush
    c.stamp(['##', '#.'], 10, 3, 'madeira-escura', base=0, light=0, dark=0, shadow=0)
    c.stamp(['.###', '####', '##..'], 11, 1, 'pinho', base=2, **I)
    return c


# ---------- processed goods ----------
def fuba():
    return sack(c16(), 'capacho', 0, 'milho', 0)


def farinha():
    return sack(c16(), 'capacho', 0, 'palha', 2)


def cafe_torrado():
    c = sack(c16(), 'capacho', 0, 'cabelo', 1)
    for x, y in ((4, 3), (7, 3), (10, 4), (6, 4)): c.dot(x, y, 'cabelo', 3)
    return c


def rapadura():
    c = c16()
    c.stamp(['.##########.', '############', '############', '############', '############', '############'], 2, 5,
            'madeira', base=0, light=2, dark=2, shadow=0, grad=1)
    c.stamp(['..##########', '.##########.', '##########..'], 2, 3, 'madeira', base=1, light=2, dark=1, shadow=1)
    for x, y in ((4, 8), (9, 7), (6, 10), (11, 9)): c.dot(x, y, 'madeira', -2)
    c.stamp(['.....#', '...##.', '.##...', '#.....'], 2, 0, 'capacho', base=1, light=0, dark=0, shadow=0)   # straw tie
    return c


def queijo():
    c = c16()
    c.stamp(['##############', '##############', '##############', '.############.', '..##########..'], 1, 7,
            'algodao', base=-2, light=1, dark=2, shadow=0, grad=1)
    c.stamp(['...########...', '.############.', '##############', '##############', '.############.'], 1, 4,
            'algodao', base=0, light=2, dark=1, shadow=1)
    c.stamp(['....######', '..##......'], 3, 5, 'algodao', base=1, light=0, dark=0, shadow=0)
    for x, y in ((4, 9), (10, 10), (7, 9)): c.dot(x, y, 'algodao', -3)   # the cloth's marks on the rind
    return c


def doce_de_leite():
    c = c16()
    c.stamp(['.##########.', '############', '############', '############', '############', '############',
             '.##########.'], 2, 6, 'janela', base=0, light=2, dark=1, shadow=0, grad=1)   # a glass jar
    c.stamp(['##########', '##########', '##########', '##########', '.########.'], 3, 8, 'madeira', base=1,
            light=1, dark=1, shadow=0)
    c.stamp(['.##########.', '############'], 2, 3, 'fruta', base=0, light=1, dark=1, shadow=1)   # cloth lid
    c.stamp(['.#.#.#.#.#.#'], 2, 5, 'fruta', base=-1, light=0, dark=0, shadow=0)
    c.dot(4, 9, 'madeira', 3); c.dot(4, 10, 'madeira', 3)
    return c


def tabua():
    c = c16()
    for i, (x, y) in enumerate(((1, 8), (1, 5))):
        c.stamp(['....#########', '..###########', '###########..', '#########....'], x, y, 'madeira', base=1 - i,
                light=2, dark=2, shadow=2)
    for x, y in ((6, 7), (10, 6), (5, 10), (9, 9)): c.dot(x, y, 'madeira', -1)
    return c


def carvao():
    c = c16()
    for x, y, b in ((1, 7, 0), (6, 5, 1), (9, 8, 0), (4, 9, 1)):
        c.stamp(['.####.', '######', '######', '.###..'], x, y, 'ferro', base=b - 3, light=3, dark=1, shadow=2)
    return c


def barra_ferro():
    c = c16()
    for i, y in enumerate((9, 5)):
        c.stamp(['...#########', '.###########', '###########.', '#########...'], 1 + i, y, 'ferro', base=1 - i,
                light=3, dark=2, shadow=2)
    return c


def tijolo():
    c = c16()
    c.stamp(['....##########', '..############', '##############', '############..', '##########....'], 1, 4,
            'tijolo', base=1, light=2, dark=1, shadow=0)
    c.stamp(['##########....', '############..', '##############', '..############', '....##########'], 1, 8,
            'tijolo', base=-1, light=1, dark=2, shadow=1)
    return c


def telha():
    c = c16()
    c.stamp(['...########...', '.############.', '##############', '##############', '##############',
             '##.########.##', '#....####....#'], 1, 5, 'telhado', base=1, light=2, dark=2, shadow=1, grad=1)
    for y in range(6, 10): c.dot(7, y, 'telhado', 3)
    return c


def cal():
    return sack(c16(), 'sombra', -1, 'algodao', 1)


def vidro():
    c = c16()
    c.stamp(['..##########', '.##########.', '##########..', '#########...', '########....'], 2, 4, 'agua', base=1,
            light=3, dark=1, shadow=0)
    for x, y in ((5, 5), (6, 5), (4, 6), (10, 4)): c.dot(x, y, 'agua', 3)
    c.stamp(['..##########', '.##########.'], 2, 10, 'agua', base=-1, light=1, dark=1, shadow=0)
    return c


# ---------- animal products ----------
def ovo():
    c = c16()
    c.stamp(['..###..', '.#####.', '#######', '#######', '#######', '#######', '.#####.', '..###..'], 2, 5, 'algodao',
            base=0, **R)
    c.stamp(['..###..', '.#####.', '#######', '#######', '#######', '#######', '.#####.', '..###..'], 7, 3, 'capacho',
            base=2, **R)
    return c


def bottle(c, fill, fbase):
    c.stamp(['.##.', '.##.', '####'], 6, 1, 'capacho', base=1, light=1, dark=1, shadow=0)   # cork
    c.stamp(['..####..', '.######.', '########', '########', '########', '########', '########', '.######.'], 4, 4,
            fill, base=fbase, light=2, dark=1, shadow=0, grad=1)
    c.stamp(['...##...', '...##...'], 4, 3, 'agua', base=2, light=0, dark=0, shadow=0)
    c.dot(5, 6, 'algodao', 1); c.dot(5, 7, 'algodao', 1)
    return c


def leite():
    c = c16()
    c.stamp(['.######.', '########', '########', '########', '########', '########', '########', '.######.'], 4, 5,
            'ferro', base=2, light=2, dark=1, shadow=0, grad=1)   # a tin milk can
    c.stamp(['.####.', '######'], 5, 3, 'ferro', base=1, light=1, dark=1, shadow=1)
    c.stamp(['.##.'], 5, 2, 'ferro', base=0, light=0, dark=0, shadow=0)
    c.stamp(['########'], 4, 7, 'ferro', base=0, light=0, dark=0, shadow=0)
    return c


def leite_cabra():
    return bottle(c16(), 'algodao', 0)


def mel():
    c = c16()
    c.stamp(['.########.', '##########', '##########', '##########', '##########', '##########', '.########.'], 3, 6,
            'milho', base=-2, light=2, dark=1, shadow=0, grad=1)   # a jar of honey
    c.stamp(['.########.', '##########'], 3, 4, 'capacho', base=0, light=1, dark=1, shadow=1)
    c.stamp(['....##', '...##.', '..##..', '.###..', '####..'], 9, 0, 'madeira', base=1, light=1, dark=1, shadow=1)  # dipper
    c.dot(5, 8, 'milho', 2); c.dot(5, 9, 'milho', 1)
    return c


def la():
    c = c16()
    c.stamp(['...######...', '.##########.', '############', '############', '############', '############',
             '.##########.', '...######...'], 2, 4, 'algodao', base=0, light=2, dark=2, shadow=1, grad=1)
    for k in range(5): c.dot(4 + 2 * k, 6 + (k % 2), 'algodao', -2); c.dot(3 + 2 * k, 8 + (k % 2), 'algodao', -2)
    c.stamp(['...##', '..#..', '.#...', '#....'], 11, 9, 'algodao', base=-1, light=0, dark=0, shadow=0)   # a loose end
    return c


# ---------- raw materials ----------
def madeira():
    c = c16()
    for x, y in ((1, 8), (7, 8), (4, 3)):   # three logs seen end-on, a little pyramid
        c.stamp(['..####..', '.######.', '########', '########', '########', '.######.', '..####..'], x - 1, y - 1,
                'madeira', base=0, light=1, dark=2, shadow=2)
        c.stamp(['.###.', '#####', '#####', '.###.'], x, y, 'capacho', base=1, light=1, dark=1, shadow=0)
        c.dot(x + 2, y + 1, 'capacho', -1); c.dot(x + 1, y + 2, 'capacho', -1); c.dot(x + 3, y + 2, 'capacho', -1)
    return c


def rock(fam, base, flecks=None, fbase=0):
    c = c16()
    c.stamp(['....#####.....', '..#########...', '.###########..', '#############.', '##############', '##############',
             '.############.', '...########...'], 1, 4, fam, base=base, light=2, dark=2, shadow=1, grad=1)
    c.stamp(['....###', '..####.', '.###...'], 3, 5, fam, base=base + 1, light=1, dark=0, shadow=0)   # a facet
    if flecks:
        for x, y in ((4, 8), (8, 7), (10, 9), (6, 10), (11, 6)): c.dot(x, y, flecks, fbase)
    return c


def pedra():
    return rock('pedra', 0)


def calcario():
    return rock('sombra', 0)


def minerio_ferro():
    return rock('pedra', -1, 'fruta', -2)


def quartzo():
    c = c16()
    for x, y, h, b in ((3, 5, 8, 1), (6, 2, 11, 2), (9, 4, 9, 1), (11, 7, 6, 0)):
        rows = ['.#.', '###'] + ['###'] * (h - 2)
        c.stamp(rows, x, y, 'algodao', base=b, light=2, dark=2, shadow=1)
    c.stamp(['..##########..', '##############'], 1, 12, 'pedra', base=0, light=1, dark=1, shadow=1)
    return c


def ouro():
    c = c16()
    c.stamp(['...####...', '.#######..', '#########.', '##########', '.########.', '...####...'], 3, 5, 'milho', base=-1,
            light=3, dark=2, shadow=1, grad=1)
    c.dot(5, 6, 'milho', 3); c.dot(6, 6, 'milho', 3); c.dot(10, 9, 'milho', -3)
    return c


def argila():
    c = c16()
    c.stamp(['....######....', '..##########..', '.############.', '##############', '##############',
             '.############.'], 1, 6, 'tijolo', base=0, light=2, dark=2, shadow=1, grad=1)
    for x, y in ((4, 8), (9, 7)): c.dot(x, y, 'tijolo', -2)
    return c


def areia():
    c = c16()
    c.stamp(['......##......', '....######....', '..##########..', '.############.', '##############'], 1, 7, 'terra',
            base=2, light=2, dark=1, shadow=1, grad=1)
    for x, y in ((5, 9), (8, 10), (10, 9), (3, 11), (7, 8)): c.dot(x, y, 'terra', 0)
    return c


def capim():
    c = c16()
    for x in range(3, 13):   # a bundle of hay, fanning out at the top
        top = 2 + abs(x - 8) // 2 + (x % 3 == 0)
        lean = -1 if x < 7 else (1 if x > 9 else 0)
        for y in range(top, 14):
            xx = x + (lean if y < 6 else 0)
            c.dot(xx, y, 'palha', (1 if (x + y // 3) % 2 else -1) - (1 if y > 11 else 0))
    c.stamp(['##########'], 3, 8, 'madeira', base=-1, light=0, dark=0, shadow=0)   # the tie
    c.stamp(['##########'], 3, 9, 'madeira', base=-2, light=0, dark=0, shadow=0)
    return c


# ---------- tools (one drawing each; the tiers are linked variants that swap the head's metal) ----------
def handle(c, n=11):
    for i in range(n): c.dot(2 + i, 14 - i, 'madeira', 1); c.dot(3 + i, 14 - i, 'madeira', -1)
    return c


def enxada():
    c = handle(c16(), 10)
    c.stamp(['.####', '#####', '#####', '####.', '###..'], 9, 1, 'ferro', base=1, light=2, dark=1, shadow=1)
    return c


def regador():
    c = c16()
    c.stamp(['.########.', '##########', '##########', '##########', '##########', '.########.'], 2, 6, 'ferro',
            base=1, light=2, dark=1, shadow=0, grad=1)
    c.stamp(['.######.', '#......#', '#......#'], 3, 3, 'ferro', base=0, light=0, dark=0, shadow=0)   # the handle
    for i in range(4): c.dot(12 + i // 2, 8 - i, 'ferro', 0)
    c.stamp(['###', '###'], 13, 3, 'ferro', base=2, light=1, dark=1, shadow=0)   # the rose
    return c


def machado():
    c = handle(c16(), 10)
    c.stamp(['###..', '####.', '#####', '#####', '####.', '###..'], 9, 1, 'ferro', base=1, light=2, dark=1, shadow=1)
    return c


def picareta():
    c = handle(c16(), 9)
    head = ['.##.........',
            '####........',
            '.#####......',
            '...#####....',
            '.....#####..',
            '.......####.',
            '.........###',
            '..........##',
            '...........#']
    c.stamp(head, 3, 1, 'ferro', base=1, light=2, dark=1, shadow=1)
    return c


def vara():
    c = c16()
    for i in range(13):
        x, y = 1 + i, 14 - i
        c.dot(x, y, 'ferro', 1 if i % 4 else -1)   # the rod: its shaft swaps with the tier (bamboo first)
    c.stamp(['.##.', '####', '####', '.##.'], 2, 9, 'ardosia', base=0, light=2, dark=1, shadow=1)   # the reel
    c.stamp(['#', '#', '#', '#', '#', '#', '#'], 14, 2, 'algodao', base=0, light=0, dark=0, shadow=0)   # the line
    c.dot(14, 9, 'fruta', 0)   # bobber
    return c


TIERS = {   # (label suffix, swap of the head's metal)
    'madeira': ('de madeira', {'ferro': 'madeira-escura'}),
    'ferro': ('de ferro', {}),
    'aco': ('de aço', {'ferro': 'ardosia'}),
    'temperado': ('de aço temperado', {'ferro': 'agua'}),
}
ROD_TIERS = {
    'bambu': ('de bambu', {'ferro': 'palha'}),
    'ferro': ('de ferro', {}),
    'aco': ('de aço', {'ferro': 'ardosia'}),
    'temperado': ('de aço temperado', {'ferro': 'agua'}),
}

ICONS = [
    ('fruta-uva', 'Uva', uva), ('fruta-jabuticaba', 'Jabuticaba', jabuticaba), ('fruta-laranja', 'Laranja', laranja),
    ('fruta-manga', 'Manga', manga),
    ('fuba', 'Fubá', fuba), ('farinha', 'Farinha', farinha), ('cafe-torrado', 'Café torrado', cafe_torrado),
    ('rapadura', 'Rapadura', rapadura), ('queijo-minas', 'Queijo minas', queijo), ('doce-de-leite', 'Doce de leite', doce_de_leite),
    ('tabua', 'Tábua', tabua), ('carvao', 'Carvão', carvao), ('barra-de-ferro', 'Barra de ferro', barra_ferro),
    ('tijolo', 'Tijolo', tijolo), ('telha', 'Telha', telha), ('cal', 'Cal', cal), ('vidro', 'Vidro', vidro),
    ('ovo', 'Ovo', ovo), ('leite', 'Leite', leite), ('leite-de-cabra', 'Leite de cabra', leite_cabra), ('mel', 'Mel', mel),
    ('la', 'Lã', la),
    ('madeira', 'Madeira', madeira), ('pedra', 'Pedra', pedra), ('argila', 'Argila', argila), ('areia', 'Areia', areia),
    ('calcario', 'Calcário', calcario), ('minerio-de-ferro', 'Minério de ferro', minerio_ferro),
    ('quartzo', 'Quartzo', quartzo), ('ouro', 'Ouro', ouro), ('capim', 'Capim', capim),
]
TOOLS = [('ferramenta-enxada', 'Enxada', enxada, TIERS), ('ferramenta-regador', 'Regador', regador, TIERS),
         ('ferramenta-machado', 'Machado', machado, TIERS), ('ferramenta-picareta', 'Picareta', picareta, TIERS),
         ('ferramenta-vara', 'Vara de pescar', vara, ROD_TIERS)]
