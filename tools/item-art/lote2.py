from build import seed_stage
from painter import Canvas
from lote1 import stage, mound, stem, L, tri, TRI

# ---------- Melancia (runner on the ground) ----------
VLEAF = ['#.#.', '####', '.###', '.#..']           # a lobed vine leaf
MELON = ['..######..', '.########.', '##########', '##########', '.########.', '...####...']
STRIPES = ['..|..|....', '.|..|..|..', '|..|..|..|', '.|..|..|..', '..|..|..|.', '....|.....']


def vine(cv, y, x0, x1, family='grama'):
    for x in range(x0, x1 + 1): cv.dot(x, y + (1 if (x // 3) % 2 else 0), family, -1)


BIGVLEAF = ['.#.##.', '######', '.#####', '..###.', '...#..']


def melancia():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3)
    b.stamp(['###', '###'], 1, 0, 'grama', base=1, **L)
    b.stamp(['###', '###'], 5, 0, 'grama', base=1, **L)
    mound(b, True)

    r = Canvas(21, 9)
    vine(r, 5, 2, 18)
    for x, y, fl in ((2, 2, True), (8, 1, False), (14, 3, False)):
        r.stamp(BIGVLEAF, x, y, 'grama', base=0, flip=fl, **L)
    mound(r)

    f = Canvas(23, 10)
    vine(f, 6, 1, 21)
    for x, y, fl in ((1, 3, True), (7, 1, False), (14, 2, False), (17, 4, True)):
        f.stamp(BIGVLEAF, x, y, 'grama', base=0, flip=fl, **L)
    for x, y in ((6, 1), (13, 2)):
        f.stamp(['#+#', '.#.'], x, y, 'milho', base=0, light=0, dark=0, shadow=1)
    mound(f)

    m = Canvas(25, 12)
    vine(m, 8, 1, 23)
    for x, y, fl in ((0, 4, True), (18, 3, False), (3, 2, False)):
        m.stamp(BIGVLEAF, x, y, 'grama', base=0, flip=fl, **L)
    melon = ['...#######...', '.###########.', '#############', '#############', '#############',
             '.###########.', '...#######...']
    m.stamp(melon, 6, 4, 'grama', base=-1, light=2, dark=2, shadow=2, grad=1)
    stripes = ['....####.....', '.###....####.', '....#####...#', '###.....####.', '...#####....#',
               '.####....###.', '.............']
    m.stamp(stripes, 6, 4, 'pinho', base=0, light=0, dark=0, shadow=0)
    for x, y in ((8, 5), (9, 5), (7, 6)): m.dot(x, y, 'grama', 2)   # gloss
    m.stamp(BIGVLEAF, 1, 7, 'grama', base=1, flip=True, **L)
    return [seed_stage(), stage('broto', 'Broto', b), stage('rama', 'Rama', r), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


def _stripes_only(rows):
    return rows


# ---------- Cenoura (feathery fronds, orange shoulder) ----------
FROND = ['.#.#', '#.#.', '.#.#', '#.#.', '.#..', '#...']


def fern(cv, x, y, h, lean, family='grama', base=0):
    """A feathery frond: a thin stalk with tiny leaflets, leaning -1 left / 1 right / 0 up."""
    for i in range(h):
        sx = x + (lean * i) // 2
        cv.dot(sx, y - i, family, base - 1)
        if i > 1 and i % 2 == 0:
            cv.dot(sx - 1, y - i, family, base + 1)
            cv.dot(sx + 1, y - i, family, base)
    cv.dot(x + (lean * (h - 1)) // 2, y - h, family, base + 2)
    return cv


FEATHER_UP = ['.#.', '###', '#|#', '.|.', '#|#', '.|.', '.|.', '.|.']
FEATHER_R = ['...##', '..###', '.#|#.', '##|..', '.|#..', '.|...', '|....', '|....']


def cenoura():
    b = Canvas(9, 7)
    b.stamp(FEATHER_R[3:], 4, 0, 'grama', base=1, **L)
    b.stamp(FEATHER_R[3:], 0, 0, 'grama', base=0, flip=True, **L)
    mound(b, True)

    j = Canvas(13, 11)
    j.stamp(FEATHER_R, 1, 1, 'grama', base=0, flip=True, **L)
    j.stamp(FEATHER_R, 7, 1, 'grama', base=0, **L)
    j.stamp(FEATHER_UP, 5, 0, 'grama', base=1, **L)
    mound(j)

    m = Canvas(17, 16)
    m.stamp(FEATHER_R, 2, 2, 'folha', base=1, flip=True, **L)
    m.stamp(FEATHER_R, 10, 2, 'folha', base=1, **L)
    m.stamp(FEATHER_UP + ['.|.'], 7, 0, 'grama', base=1, **L)
    m.stamp(FEATHER_R, 3, 4, 'grama', base=1, flip=True, **L)
    m.stamp(FEATHER_R, 9, 4, 'grama', base=1, **L)
    m.stamp(['.#####.', '#######', '.#####.', '..###..'], 5, 11, 'laranja', base=0, light=2, dark=1, shadow=1)
    m.stamp(['.666.666.', '222222222'], 4, 14, 'terra-arada', shadow=0)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]


# ---------- Amendoim (low clover bush, yellow flowers, yellowing when ripe) ----------
QUAD = ['##.##', '#####', '.###.', '..#..']   # four leaflets


def amendoim():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3)
    b.stamp(['##.##', '#####'], 2, 0, 'grama', base=1, **L)
    mound(b, True)

    def bush(cv, fams, top=0):
        stem(cv, cv.w // 2, top + 4, cv.h - 3)
        spots = ((1, top + 3), (cv.w - 6, top + 3), (cv.w // 2 - 2, top), (3, top + 5), (cv.w - 8, top + 5),
                 (cv.w // 2 - 2, top + 4))
        for (x, y), fam in zip(spots, fams):
            cv.stamp(QUAD, x, y, fam[0], base=fam[1], **L)
        return cv

    g = [('grama', 0), ('grama', 0), ('grama', 1), ('grama', 1), ('grama', 1), ('grama', 2)]
    j = bush(Canvas(13, 11), g[:5]); mound(j)
    f = bush(Canvas(15, 12), g)
    for x, y in ((2, 3), (11, 4), (7, 2), (4, 8), (10, 8)):
        f.stamp(['+'], x, y, 'milho', base=0, light=0, dark=0, shadow=1)
    mound(f)
    y = [('palha', -1), ('grama', 0), ('palha', 0), ('grama', 1), ('palha', 0), ('grama', 1)]
    m = bush(Canvas(15, 13), y)
    for x, yy in ((3, 10), (10, 10)):
        m.stamp(['##', '-#'], x, yy, 'palha', base=1, light=1, dark=1, shadow=1)   # pods dug at the foot
    mound(m)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


# ---------- Girassol (tall stalk, big head facing the light) ----------
BIGLEAF = ['.###.', '#####', '#####', '.##..', '..#..']
HEAD_PETALS = ['...#.#.#...', '..#######..', '.#########.', '###########', '.#########.', '###########',
               '.#########.', '..#######..', '...#.#.#...']
DISC = ['.###.', '#####', '#####', '#####', '.###.']


def girassol():
    b = Canvas(9, 7)
    stem(b, 4, 2, 4)
    b.stamp(['.##', '###', '##.'], 1, 0, 'grama', base=1, **L)
    b.stamp(['##.', '###', '.##'], 5, 0, 'grama', base=1, **L)
    mound(b, True)

    def plant(cv, h, leaves):
        x = cv.w // 2
        for y in range(cv.h - 2 - h, cv.h - 2):
            cv.dot(x, y, 'grama', -1); cv.dot(x + 1, y, 'folha', -1)
        for yy, side in leaves:
            cv.stamp(BIGLEAF, x - 5 if side < 0 else x + 2, cv.h - 2 - yy, 'grama', base=0, flip=side < 0, **L)
        return cv

    j = plant(Canvas(15, 16), 11, [(10, -1), (11, 1), (6, -1), (7, 1)])
    j.stamp(['.###.', '#####', '.###.'], 5, 0, 'grama', base=1, **L)
    mound(j)

    bt = plant(Canvas(15, 24), 18, [(9, -1), (11, 1), (14, -1), (16, 1)])
    bt.stamp(['.###.', '#####', '#####', '.###.'], 5, 1, 'grama', base=0, **L)
    bt.stamp(['#.#.#'], 5, 0, 'milho', base=0, light=0, dark=0, shadow=0)
    mound(bt)

    m = plant(Canvas(17, 30), 20, [(9, -1), (11, 1), (15, -1), (17, 1)])
    m.stamp(HEAD_PETALS, 3, 0, 'milho', base=0, light=1, dark=1, shadow=2)
    m.stamp(DISC, 6, 2, 'madeira-escura', base=-1, light=1, dark=1, shadow=1)
    for x, y in ((7, 3), (9, 4), (8, 5)): m.dot(x, y, 'madeira-escura', 1)
    mound(m)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('botao', 'Botão', bt),
            stage('maduro', 'Maduro', m)]


CROPS = [
    ('melancia', 'Melancia', 'Crop: watermelon by stage (seed mound, sprout, runner vine, vine in yellow flower, striped melon on the ground). One plant per plot tile.', melancia()),
    ('cenoura', 'Cenoura', 'Crop: carrot by stage (seed mound, two fronds, feathery tuft, full tuft with the orange shoulder out of the soil). One plant per plot tile.', cenoura()),
    ('amendoim', 'Amendoim', 'Crop: peanut by stage (seed mound, sprout, low clover bush, bush with small yellow flowers, yellowing bush with pods at the foot). One plant per plot tile.', amendoim()),
    ('girassol', 'Girassol', 'Crop: sunflower by stage (seed mound, sprout, leafy stalk, tall stalk with a closed bud, big open head). One plant per plot tile.', girassol()),
]
