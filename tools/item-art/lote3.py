from build import seed_stage
from painter import Canvas
from lote1 import stage, mound, stem, L
from lote2 import vine, BIGVLEAF

# ---------- Abóbora (runner, big leaves, ribbed orange pumpkin) ----------
PUMPKIN = ['....#.#....', '..#######..', '.#########.', '###########', '###########', '###########', '.#########.',
           '..#######..']
RIBS = ['...........', '...|...|...', '..|..|..|..', '..|..|..|..', '..|..|..|..', '..|..|..|..', '...|...|...',
        '...........']
HUGE_LEAF = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...']


def abobora():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3)
    b.stamp(['.##', '###', '##.'], 1, 0, 'grama', base=1, **L)
    b.stamp(['##.', '###', '.##'], 5, 0, 'grama', base=1, **L)
    mound(b, True)

    r = Canvas(23, 10)
    vine(r, 6, 2, 20)
    for x, y, fl in ((1, 3, True), (8, 1, False), (15, 3, False)):
        r.stamp(HUGE_LEAF, x, y, 'folha', base=1, flip=fl, **L)
    mound(r)

    f = Canvas(23, 11)
    vine(f, 7, 1, 21)
    for x, y, fl in ((0, 4, True), (7, 1, False), (15, 3, False)):
        f.stamp(HUGE_LEAF, x, y, 'folha', base=1, flip=fl, **L)
    f.stamp(['#.#.#', '#####', '.###.', '..#..'], 12, 0, 'milho', base=0, light=1, dark=1, shadow=1)  # big flower
    mound(f)

    m = Canvas(25, 13)
    vine(m, 9, 1, 23)
    for x, y, fl in ((0, 4, True), (17, 3, False)):
        m.stamp(HUGE_LEAF, x, y, 'folha', base=1, flip=fl, **L)
    m.stamp(PUMPKIN, 7, 4, 'laranja', base=0, light=2, dark=2, shadow=2, grad=1)
    m.stamp(RIBS, 7, 4, 'laranja', base=-1, light=0, dark=0, shadow=0)
    m.stamp(['#', '#'], 12, 2, 'grama', base=-1, light=0, dark=0, shadow=0)   # the stalk
    m.stamp(HUGE_LEAF, 2, 7, 'folha', base=2, flip=True, **L)
    return [seed_stage(), stage('broto', 'Broto', b), stage('rama', 'Rama', r), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


# ---------- Batata (bushy, white-lilac flowers, dies back; potatoes at the foot) ----------
POTLEAF = ['.##.', '####', '####', '.##.']


def bushy(cv, fam_list, leaf=POTLEAF, top=0):
    w = cv.w
    spots = [(1, top + 4), (w - 5, top + 4), (w // 2 - 2, top), (3, top + 2), (w - 7, top + 2), (0, top + 7),
             (w - 4, top + 7), (w // 2 - 2, top + 4), (w // 2 - 5, top + 6), (w // 2 + 1, top + 6)]
    stem(cv, w // 2, top + 3, cv.h - 3, 'grama', -1)
    for (x, y), (fam, base) in zip(spots, fam_list):
        cv.stamp(leaf, x, y, fam, base=base, **L)
    return cv


def batata():
    b = Canvas(9, 7)
    stem(b, 4, 2, 4)
    b.stamp(['.##.', '####', '.##.'], 1, 0, 'folha', base=1, **L)
    b.stamp(['.##.', '####', '.##.'], 4, 0, 'folha', base=2, **L)
    mound(b, True)

    g = [('folha', 1)] * 2 + [('folha', 2)] * 3 + [('grama', 0)] * 2 + [('grama', 1)] * 3
    j = bushy(Canvas(13, 11), g[:7]); mound(j)
    f = bushy(Canvas(15, 13), g)
    for x, y in ((3, 1), (7, 0), (11, 2), (5, 5)):
        f.stamp(['+#', '#-'], x, y, 'algodao', base=0, light=0, dark=0, shadow=1)
        f.dot(x + 1, y + 1, 'milho', 1)
    mound(f)
    y = [('folha', 0), ('folha', 1), ('palha', 0), ('folha', 1), ('folha', 1), ('palha', -1), ('grama', 0),
         ('folha', 2), ('grama', 0), ('palha', 0)]
    m = bushy(Canvas(17, 15), y, top=0)
    m.stamp(['.666666666666.', '22222222222222'], 1, 12, 'terra-arada', shadow=0)
    for x, yy in ((1, 10), (11, 10), (6, 11)):
        m.stamp(['.###.', '#####', '.###.'], x, yy, 'capacho', base=1, light=2, dark=1, shadow=2)
        m.dot(x + 2, yy + 1, 'capacho', -2)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


# ---------- Morango (low rosette, white flowers, red berries hanging out) ----------
TRIF = ['##.##', '#####', '.###.', '..#..']
BERRY = ['###', '###', '.#.']


def morango():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3)
    b.stamp(['##.##', '#####'], 2, 0, 'folha', base=2, **L)
    mound(b, True)

    def rosette(cv, top=0):
        w = cv.w
        for (x, y), base in zip(((0, top + 3), (w - 5, top + 3), (w // 2 - 2, top), (2, top + 5), (w - 7, top + 5)),
                                (1, 1, 2, 2, 2)):
            cv.stamp(TRIF, x, y, 'folha', base=base, **L)
        return cv

    j = rosette(Canvas(13, 10)); mound(j)
    f = rosette(Canvas(15, 11))
    for x, y in ((1, 2), (12, 4), (7, 6)):
        f.stamp(['.#.', '#+#', '.#.'], x, y, 'algodao', base=0, light=0, dark=0, shadow=1)
        f.dot(x + 1, y + 1, 'milho', 1)
    mound(f)
    m = rosette(Canvas(17, 12))
    for x, y in ((0, 6), (13, 6), (4, 8), (10, 8)):
        m.stamp(['.#', '#.'], x + 1, y - 1, 'grama', base=0, light=0, dark=0, shadow=0)
        m.stamp(BERRY, x, y, 'fruta', base=0, light=2, dark=1, shadow=1)
        m.dot(x + 1, y + 1, 'milho', 1)
    mound(m)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('flor', 'Flor', f),
            stage('maduro', 'Maduro', m)]


# ---------- Batata-doce (sprawling vine, heart leaves with purple stems, purple-pink root) ----------
HEARTLEAF = ['##.##', '#####', '#####', '.###.', '..#..']


def batata_doce():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3, 'uva', 1)
    b.stamp(['##.##', '#####', '.###.'], 2, 0, 'grama', base=1, **L)
    mound(b, True)

    def sprawl(cv, n):
        w = cv.w
        vine(cv, cv.h - 4, 1, w - 2, 'uva')
        spots = ((1, cv.h - 9, True), (w - 7, cv.h - 9, False), (w // 2 - 3, cv.h - 11, False),
                 (4, cv.h - 7, False), (w - 10, cv.h - 7, True), (w // 2 - 2, cv.h - 8, True))
        for (x, y, fl), base in zip(spots[:n], (0, 0, 1, 1, 1, 2)):
            cv.stamp(HEARTLEAF, x, y, 'grama', base=base, flip=fl, **L)
        return cv

    j = sprawl(Canvas(19, 12), 4); mound(j)
    c = sprawl(Canvas(23, 13), 6); mound(c)
    m = sprawl(Canvas(23, 14), 6)
    m.stamp(['..####.', '.######', '#######', '.#####.'], 8, 9, 'rabanete', base=-1, light=2, dark=1, shadow=1)
    m.stamp(['.66666666666.', '2222222222222'], 5, 12, 'terra-arada', shadow=0)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('rama', 'Rama', c),
            stage('maduro', 'Maduro', m)]


CROPS = [
    ('abobora', 'Abóbora', 'Crop: pumpkin by stage (seed mound, sprout, runner vine with big leaves, vine with a yellow flower, ribbed orange pumpkin on the ground). One plant per plot tile.', abobora()),
    ('batata', 'Batata', 'Crop: potato by stage (seed mound, sprout, leafy bush, bush in white flower, yellowing bush with potatoes dug at the foot). One plant per plot tile.', batata()),
    ('morango', 'Morango', 'Crop: strawberry by stage (seed mound, sprout, low rosette, rosette in white flower, rosette with red berries hanging out). One plant per plot tile; picked many times.', morango()),
    ('batata-doce', 'Batata-doce', 'Crop: sweet potato by stage (seed mound, sprout, young vine, sprawling vine with heart leaves on purple stems, vine with the rose-purple root out of the soil). One plant per plot tile.', batata_doce()),
]
