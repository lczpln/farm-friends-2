from build import seed_stage
from painter import Canvas

MOUND = ['.66266.', '2222222']
MOUND_S = ['.626.', '22222']


def stage(key, label, cv):
    rows, legend = cv.rows()
    return (key, label, rows, legend, {'own': True})


def mound(cv, small=False, y=None):
    m = MOUND_S if small else MOUND
    w = len(m[0]); x = cv.w // 2 - w // 2
    return cv.stamp(m, x, cv.h - 2 if y is None else y, 'terra-arada', shadow=0)


def stem(cv, x, y0, y1, family='grama', base=-1):
    for y in range(y0, y1 + 1): cv.dot(x, y, family, base)
    return cv


L = dict(light=1, dark=2, shadow=2)   # the default leaf look: lit top-left rim, dark lower rim, contact shadow

# ---------- Rabanete ----------
KIDNEY = ['.##.', '####', '.##.']
LOBE_R = ['...##.', '..####', '.##||.', '.#|#..', '.|....', '|.....']
UP = ['.##.', '####', '#|##', '#|##', '.|#.', '.|..', '.|..']
ROOT = ['.##.', '####', '####', '.##.']


def rabanete():
    b = Canvas(11, 7)
    stem(b, 5, 2, 4)
    b.stamp(KIDNEY, 1, 0, 'grama', base=1, **L)
    b.stamp(KIDNEY, 6, 0, 'grama', base=1, **L)
    mound(b, True)

    j = Canvas(13, 10)
    j.stamp(LOBE_R, 1, 1, 'folha', base=0, flip=True, **L)
    j.stamp(LOBE_R, 6, 1, 'folha', base=0, **L)
    j.stamp(UP, 5, 0, 'grama', base=0, **L)
    j.stamp(LOBE_R[1:], 0, 3, 'grama', base=1, flip=True, **L)
    j.stamp(LOBE_R[1:], 7, 3, 'grama', base=1, **L)
    mound(j)

    m = Canvas(15, 14)
    m.stamp(LOBE_R, 1, 2, 'folha', base=0, flip=True, **L)
    m.stamp(LOBE_R, 8, 2, 'folha', base=0, **L)
    m.stamp(UP, 5, 0, 'grama', base=0, **L)
    m.stamp(UP, 7, 1, 'folha', base=1, **L)
    m.stamp(LOBE_R, 0, 4, 'grama', base=1, flip=True, **L)
    m.stamp(LOBE_R, 8, 4, 'grama', base=1, **L)
    m.stamp(ROOT, 5, 8, 'rabanete', base=0, light=2, dark=1, grad=1, shadow=1)
    m.stamp(['.666666.', '22222222'], 3, 12, 'terra-arada', shadow=0)
    m.dot(7, 13, 'algodao', 0)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]


# ---------- Alface ----------
ROUND_S = ['.##.', '####', '.##.']
ROUND_M = ['.###.', '#####', '#####', '.###.']
ROUND_L = ['.#.##.', '######', '######', '.####.']
SKIRT = ['..#.##..', '.######.', '########', '.######.']
FRILL = ['.#.#.#.', '#######', '#######', '.#####.']


def alface():
    b = Canvas(9, 7)
    stem(b, 4, 3, 4)
    b.stamp(ROUND_S, 1, 1, 'grama', base=1, **L)
    b.stamp(ROUND_S, 4, 1, 'grama', base=1, **L)
    b.stamp(ROUND_S, 2, 0, 'grama', base=2, **L)
    mound(b, True)

    j = Canvas(13, 9)
    j.stamp(ROUND_M, 1, 2, 'grama', base=0, **L)
    j.stamp(ROUND_M, 7, 2, 'grama', base=0, **L)
    j.stamp(ROUND_M, 4, 0, 'grama', base=1, **L)
    j.stamp(ROUND_M, 2, 4, 'grama', base=1, **L)
    j.stamp(ROUND_M, 6, 4, 'grama', base=1, **L)
    mound(j)

    m = Canvas(17, 11)
    R = dict(light=1, dark=2, shadow=2, rim=2)
    m.stamp(ROUND_L, 1, 3, 'grama', base=-2, **R)
    m.stamp(ROUND_L, 10, 3, 'grama', base=-2, **R)
    m.stamp(FRILL, 5, 0, 'grama', base=-1, **R)
    m.stamp(ROUND_M, 3, 2, 'grama', base=-1, **R)
    m.stamp(ROUND_M, 9, 2, 'grama', base=-1, **R)
    m.stamp(ROUND_M, 6, 2, 'grama', base=1, **R)
    m.stamp(SKIRT, 0, 6, 'grama', base=-1, **R)
    m.stamp(SKIRT, 9, 6, 'grama', base=-1, **R)
    m.stamp(FRILL, 5, 6, 'grama', base=0, **R)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]


# ---------- Feijão ----------
HEART = ['##.', '###', '.#.']
TRI = ['.##.##.', '#######', '.#####.', '..###..', '...#...']
POD = ['#.', '#.', '##', '.-']


def tri(cv, x, y, family='grama', base=0, flip=False):
    return cv.stamp(TRI, x, y, family, base=base, flip=flip, **L)


def feijao():
    b = Canvas(9, 8)
    stem(b, 4, 2, 5)
    b.stamp(['##..', '###.', '.###'], 1, 0, 'grama', base=1, **L)
    b.stamp(['..##', '.###', '###.'], 4, 0, 'grama', base=1, **L)
    mound(b, True)

    j = Canvas(15, 12)
    stem(j, 7, 4, 9)
    tri(j, 1, 2, 'folha'); tri(j, 7, 1, 'folha', flip=True)
    tri(j, 4, 0, 'grama', 1)
    tri(j, 0, 5, 'grama', 0); tri(j, 8, 5, 'grama', 0, flip=True)
    mound(j)

    def bush(cv, top=0, under=None):
        stem(cv, 8, top + 5, cv.h - 3)
        tri(cv, 1, top + 3, 'folha'); tri(cv, 9, top + 2, 'folha', flip=True)
        tri(cv, 5, top + 0, 'grama', 1)
        if under: under(cv)
        tri(cv, 0, top + 6, 'grama', 0); tri(cv, 10, top + 6, 'grama', 0, flip=True)
        tri(cv, 5, top + 5, 'grama', 1)
        return cv

    f = bush(Canvas(17, 14))
    for x, y in ((3, 2), (12, 4), (7, 9), (14, 9), (1, 9)):
        f.stamp(['+#', '#-'], x, y, 'flor', base=0, light=0, dark=0, shadow=1)
    mound(f)

    def pods(cv):
        for x, y in ((3, 8), (6, 9), (11, 8), (14, 9), (9, 10)):
            cv.stamp(POD, x, y, 'palha', base=0, light=1, dark=1, shadow=1)
    m = bush(Canvas(17, 15), under=pods)
    m.stamp(['##', '#.'], 9, 1, 'palha', base=0)   # a yellowing leaf: the plant is drying
    m.stamp(['.#', '##'], 2, 4, 'palha', base=-1)
    mound(m)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j),
            stage('flor', 'Flor', f), stage('maduro', 'Maduro', m)]


# ---------- Couve ----------
OVAL_R = ['..#.##', '.####+', '###++#', '#++##.', '+###..']   # a big leaf rising to the right
PADDLE = ['.###.', '#####', '#####', '#####', '.###.', '..#..']


def couve():
    b = Canvas(9, 6)
    stem(b, 4, 2, 3, 'couve')
    b.stamp(['.##', '###', '##.'], 1, 0, 'couve', base=1, **L)
    b.stamp(['##.', '###', '.##'], 5, 0, 'couve', base=1, **L)
    mound(b, True)

    j = Canvas(15, 10)
    j.stamp(OVAL_R, 0, 2, 'couve', base=0, flip=True, **L)
    j.stamp(OVAL_R, 8, 2, 'couve', base=0, **L)
    j.stamp(PADDLE, 5, 0, 'couve', base=1, **L)
    stem(j, 7, 6, 7, 'couve', -1)
    mound(j)

    m = Canvas(19, 18)
    rib = lambda rows: [r.replace('#', '#') for r in rows]
    m.stamp(OVAL_R, 0, 3, 'couve', base=-1, flip=True, **L)
    m.stamp(OVAL_R, 13, 3, 'couve', base=-1, **L)
    m.stamp(PADDLE, 7, 0, 'couve', base=0, **L)
    side = ['..##.##', '.####+#', '###++##', '#++###.', '+####..']
    m.stamp(side, 1, 6, 'couve', base=1, flip=True, **L)
    m.stamp(side, 11, 6, 'couve', base=1, **L)
    m.stamp(['.###.', '#####', '##+##', '#+#+#', '.#+#.', '..+..'], 7, 4, 'couve', base=1, **L)
    for y in range(11, 16):   # the stem with the scars of picked leaves
        m.dot(9, y, 'couve', -2 if y % 2 else -1)
        m.dot(10, y, 'couve', -3)
    mound(m)
    return [seed_stage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]


CROPS = [
    ('rabanete', 'Rabanete', 'Crop: radish by stage (seed mound, kidney-leaf sprout, rosette, rosette with the pink root out of the soil). One plant per plot tile.', rabanete()),
    ('alface', 'Alface', 'Crop: lettuce by stage (seed mound, three-leaf sprout, loose rosette, full head). One plant per plot tile.', alface()),
    ('feijao', 'Feijão', 'Crop: bean by stage (seed mound, two heart leaves, trifoliate bush, bush in lilac flower, drying bush with pods). One plant per plot tile.', feijao()),
    ('couve', 'Couve', 'Crop: kale by stage (seed mound, round blue-green sprout, young fan, stem with a crown of big leaves to pick). One plant per plot tile; picked many times.', couve()),
]
