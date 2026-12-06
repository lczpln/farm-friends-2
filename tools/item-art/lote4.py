from build import seed_stage
from painter import Canvas
from lote1 import stage, mound, stem, L

# ---------- Mandioca (planted as a stem cutting; tall shrub with hand-shaped leaves on red stalks) ----------
PALM = ['#.#.#', '#.#.#', '#####', '.###.', '..#..']        # a hand-shaped leaf (5 lobes)
PALM_S = ['#.#', '###', '.#.']


def stalk(cv, x, y0, y1, fam='madeira', base=0):
    for y in range(y0, y1 + 1):
        cv.dot(x, y, fam, base - (1 if y % 3 == 0 else 0))
    return cv


def mandioca():
    s = Canvas(7, 5)   # the cutting (maniva) in its mound
    stalk(s, 3, 0, 2, 'madeira', 0); s.dot(3, 0, 'algodao', -1)
    mound(s)
    b = Canvas(9, 8)
    stalk(b, 4, 2, 5)
    b.stamp(PALM_S, 1, 0, 'grama', base=1, **L)
    b.stamp(PALM_S, 5, 1, 'grama', base=1, **L)
    mound(b, True)

    def shrub(cv, h, leaves):
        x = cv.w // 2
        stalk(cv, x, cv.h - 2 - h, cv.h - 3)
        stalk(cv, x + 1, cv.h - 2 - h + 2, cv.h - 3, 'madeira', -2)
        for lx, ly, big, base in leaves:
            stamp = PALM if big else PALM_S
            # the leaf's red stalk back to the stem
            cx = lx + len(stamp[0]) // 2
            cv.stamp(stamp, lx, ly, 'folha', base=base, **L)
            cv.dot(cx, ly + len(stamp) - 1, 'fruta', -1)   # the red leaf stalk where it meets the leaf
        return cv

    j = shrub(Canvas(15, 14), 9, [(1, 3, True, 1), (9, 2, True, 1), (5, 0, True, 2)]); mound(j)
    c = shrub(Canvas(19, 22), 16, [(0, 8, True, 1), (13, 7, True, 1), (3, 3, True, 1), (11, 2, True, 2),
                                   (7, 0, True, 2), (2, 12, False, 1), (14, 11, False, 1)])
    mound(c)
    m = shrub(Canvas(21, 28), 22, [(0, 12, True, 0), (15, 11, True, 0), (2, 6, True, 1), (14, 5, True, 1),
                                   (5, 2, True, 2), (11, 1, True, 2), (8, 0, True, 2), (1, 17, False, 1),
                                   (17, 16, False, 1), (6, 8, True, 1), (10, 7, True, 1)])
    m.stamp(['.####.', '######'], 7, 25, 'terra-arada', base=1, shadow=0)   # the soil heaved by the roots
    m.stamp(['#.', '.#'], 6, 25, 'madeira-escura', base=0, light=0, dark=0, shadow=0)
    m.stamp(['.#', '#.'], 13, 25, 'madeira-escura', base=0, light=0, dark=0, shadow=0)
    mound(m)
    return [('semente', 'Maniva', s.rows()[0], s.rows()[1], {'own': True}), stage('broto', 'Broto', b),
            stage('jovem', 'Jovem', j), stage('crescida', 'Crescida', c), stage('madura', 'Madura', m)]


# ---------- Cana (planted as cuttings; clump of jointed stalks, long arching leaves) ----------
ARCH_R = ['..####.', '.#....#', '#......']   # a long blade arching out to the right
ARCH_L = ['.####..', '#....#.', '......#']


def cana():
    s = Canvas(9, 3)
    s.stamp(['######'], 1, 0, 'grama', base=-1, light=1, dark=1, shadow=0)
    s.dot(3, 0, 'palha', 0); s.dot(5, 0, 'palha', 0)
    mound(s)
    b = Canvas(9, 8)
    for x, h in ((3, 4), (5, 5)):
        for y in range(6 - h, 6): b.dot(x, y, 'grama', 1 if x == 3 else 0)
    b.stamp(['#...', '.#..'], 1, 1, 'grama', base=1, light=0, dark=0, shadow=0)
    mound(b, True)

    def clump(cv, canes, ripe=False):
        bottom = cv.h - 3
        for x, h in canes:   # canes two pixels wide, a pixel apart (the line between reads as their edge)
            for y in range(bottom - h, bottom + 1):
                joint = (bottom - y) % 4 == 0 and y < bottom - 1
                lit, shd = ('palha', 1) if joint else (('palha', -1) if ripe else ('grama', -1)), \
                    ('palha', -2) if joint else (('uva', 1) if ripe else ('folha', 0))
                cv.dot(x, y, *lit); cv.dot(x + 1, y, *shd)
        for i, (x, h) in enumerate(canes):   # a fountain of long blades from each top, and some lower down
            top = bottom - h
            for dy in (0, 3) if h > 12 else (0,):
                if i % 2 == 0 or dy == 0: cv.stamp(ARCH_L, x - 6, top + dy, 'folha' if dy else 'grama', base=1, light=1, dark=1, shadow=0)
                if i % 2 == 1 or dy == 0: cv.stamp(ARCH_R, x + 1, top + dy, 'grama', base=1 if dy else 2, light=1, dark=1, shadow=0)
        return cv

    j = clump(Canvas(19, 14), [(6, 7), (9, 9), (12, 6)]); mound(j)
    c = clump(Canvas(23, 24), [(5, 13), (8, 18), (11, 16), (14, 14), (17, 11)]); mound(c)
    m = clump(Canvas(25, 34), [(5, 20), (8, 27), (11, 24), (14, 28), (17, 22), (20, 17)], ripe=True)
    mound(m)
    return [('semente', 'Tolete', s.rows()[0], s.rows()[1], {'own': True}), stage('broto', 'Broto', b),
            stage('jovem', 'Jovem', j), stage('crescida', 'Crescida', c), stage('madura', 'Madura', m)]


# ---------- Café (glossy shrub; white flowers; red cherries along the branches) ----------
GLOSSY = ['.##.', '####', '.##.']


def cafe():
    b = Canvas(9, 7)
    stem(b, 4, 2, 4, 'madeira', 0)
    b.stamp(['##.', '###'], 1, 0, 'pinho', base=2, **L)
    b.stamp(['.##', '###'], 5, 0, 'pinho', base=2, **L)
    mound(b, True)

    def shrub(cv, layers):
        x = cv.w // 2
        top = cv.h - 2 - len(layers) * 3 - 2
        stalk(cv, x, top + 2, cv.h - 3, 'madeira-escura', 1)
        for i, n in enumerate(layers):  # tiers of branches, wider at the bottom
            y = top + i * 3
            for k in range(n):
                lx = x - n * 2 + k * 4
                cv.stamp(GLOSSY, lx, y + (k % 2), 'pinho', base=2 if i < 2 else 1, light=2, dark=1, shadow=1)
        return cv

    j = shrub(Canvas(13, 12), [1, 2, 2]); mound(j)
    c = shrub(Canvas(17, 18), [1, 2, 3, 3, 4]); mound(c)
    f = shrub(Canvas(17, 18), [1, 2, 3, 3, 4])
    for x, y in ((5, 6), (10, 5), (3, 10), (12, 9), (8, 12), (6, 2)):
        f.stamp(['+#'], x, y, 'algodao', base=0, light=0, dark=0, shadow=1)
    mound(f)
    m = shrub(Canvas(17, 20), [1, 2, 3, 4, 4, 4])
    for x, y in ((5, 6), (10, 5), (3, 10), (12, 9), (8, 12), (6, 3), (2, 14), (13, 13), (9, 8), (5, 15), (11, 16)):
        m.stamp(['##', '#-'], x, y, 'fruta', base=0, light=2, dark=0, shadow=1)
    mound(m)
    return [seed_stage(), stage('muda', 'Muda', b), stage('jovem', 'Jovem', j), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


CROPS = [
    ('mandioca', 'Mandioca', 'Crop: cassava by stage (stem cutting in its mound, sprout, young shrub, tall shrub with hand-shaped leaves on red stalks, ripe with the soil heaved by its roots). One plant per plot tile.', mandioca()),
    ('cana', 'Cana', 'Crop: sugarcane by stage (cutting laid in its mound, two shoots, young clump, tall clump of jointed canes, ripe canes with purple bands). One plant per plot tile.', cana()),
    ('cafe', 'Café', 'Crop: coffee by stage (seed mound, seedling, young shrub, shrub in white flower, shrub with red cherries along the branches). One plant per plot tile.', cafe()),
]
