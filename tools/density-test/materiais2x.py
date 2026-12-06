"""Density 2 (thread "Migrar a arte para densidade 2x"): every drawn material of the project redrawn at twice the art
pixels (the same tile on the screen), spending the new pixels on what the 1x tile could not hold: chipped stone
corners, a thin mortar line, specks and a lit top on each stone; shingles with grain and a rounded foot; planks and
staves with long grain strokes and knots; bricks with a lit arris. Joints stay where the 1x tile had them (x 2), so
every piece keeps its courses.
usage: python3 materiais2x.py <project dir of density 2>"""
import json, os, random, sys

proj = sys.argv[1]
WOOD = {'L': '@madeira+1', 'm': '@madeira', 'd': '@madeira-1', 'k': '@madeira-3', 'j': '@madeira-3'}
WOOD_DARK = {'L': '@madeira-escura', 'm': '@madeira-escura-1', 'd': '@madeira-escura-2', 'k': '@madeira-escura-3', 'j': '@madeira-escura-3'}
STONE = {'l': '@pedra+3', 'L': '@pedra+2', 'p': '@pedra+1', 'd': '@pedra', 'j': '@pedra-3'}
ROOF = {'l': '@telhado+2', 'm': '@telhado+1', 's': '@telhado', 'j': '@telhado-3'}
BARK = {'H': '@madeira-escura+2', 'L': '@madeira-escura+1', 'm': '@madeira-escura', 'd': '@madeira-escura-1', 'k': '@madeira-escura-2', 'j': '@madeira-escura-3'}
BRICK = {'l': '@tijolo+2', 'L': '@tijolo+1', 'b': '@tijolo', 'd': '@tijolo-1', 'j': '@tijolo-3'}


NEW = {   # materials the 1x project did not have: made here from this skeleton
    'casca': {'id': 'casca', 'label': 'Casca de árvore', 'size': [128, 256], 'groups': ['intensity', 'base', 'palette'],
              'defaults': {'color': '@madeira-escura', 'amplitude': 0.05}, 'ops': [], 'drawn': {'legend': {}, 'rows': [], 'mix': 0.5},
              'surface': 'bark'},
}


def write(mid, legend, rows, variants=None):
    path = os.path.join(proj, 'materials', mid + '.json')
    m = json.load(open(path)) if os.path.exists(path) else json.loads(json.dumps(NEW[mid]))
    used = set(''.join(rows + [r for v in (variants or []) for r in v]))
    m['drawn']['legend'] = {k: v for k, v in legend.items() if k in used}; m['drawn']['rows'] = rows
    if variants is not None: m['drawn']['variants'] = variants
    elif 'variants' in m['drawn']: del m['drawn']['variants']
    with open(path, 'w') as f: json.dump(m, f, indent=1, ensure_ascii=False); f.write('\n')
    print('wrote', mid, f'{len(rows[0])}x{len(rows)}', f'+{len(variants)} variants' if variants else '')


def grid(w, h, fill): return [[fill] * w for _ in range(h)]
def out(g): return [''.join(r) for r in g]


def stones(seed):
    """32 x 16: two courses of stones, joints where the 1x tile had them (x 2), one art px of mortar."""
    rnd = random.Random(seed); W, H = 32, 16; g = grid(W, H, 'j')
    for top, spans in ((0, [(0, 15), (16, 31)]), (8, [(-8, 7), (8, 23), (24, 39)])):
        for x0, x1 in spans:
            last = x1 - x0 - 1
            for i in range(7):
                for j in range(last + 1):
                    X = (x0 + j) % W
                    if i in (0, 6) and j in (0, last): continue                                 # chipped corners
                    if rnd.random() < 0.03 and i == 6: continue                                # a nick in the foot
                    t = 'p'
                    if i == 0: t = 'l'
                    elif i == 1 and rnd.random() < 0.5: t = 'L'
                    elif i == 6 or j == last: t = 'd'
                    elif j == 0: t = 'L'
                    elif rnd.random() < 0.12: t = 'd'
                    elif rnd.random() < 0.05: t = 'L'
                    g[top + i][X] = t
    return out(g)


def shingles(seed):
    """36 x 28: two courses of shingles, offset; grain streaks, a lit top, a dark rounded foot."""
    rnd = random.Random(seed); W, H = 36, 28; g = grid(W, H, 'j')
    for top, off in ((0, 0), (14, 9)):
        for k in range(2):
            x0 = off + k * 18; streaks = {rnd.randrange(3, 14) for _ in range(2)}
            for i in range(13):
                for j in range(17):
                    if i >= 11 and j in (0, 16): continue                                          # rounded foot
                    t = 'm'
                    if i < 2: t = 'l'
                    elif i >= 11: t = 's'
                    elif i == 10: t = 's' if j % 2 else 'm'
                    elif j in streaks and 3 <= i <= 9: t = 's'
                    elif j == 16: t = 's'
                    elif j == 0: t = 'l'
                    g[top + i][(x0 + j) % W] = t
    return out(g)


def grain(g, rnd, top, h, W, n=4, lo=6, hi=16):
    """Long thin grain strokes along a board (rows top+1 .. top+h-2)."""
    for _ in range(n):
        y = top + rnd.randrange(1, h - 1); x0 = rnd.randrange(W); length = rnd.randrange(lo, hi)
        for k in range(length):
            x = (x0 + k) % W
            if g[y][x] == 'm': g[y][x] = 'd'


def knot(g, rnd, top, h, W, avoid=()):
    """A knot: a dark eye with a lit rim, somewhere on the board."""
    for _ in range(20):
        kx = rnd.randrange(3, W - 4)
        if all(abs(kx - a) > 3 for a in avoid): break
    ky = top + h // 2
    for dx, dy, t in ((0, 0, 'k'), (1, 0, 'k'), (-1, 0, 'd'), (2, 0, 'd'), (0, -1, 'd'), (1, -1, 'L'), (0, 1, 'd'), (1, 1, 'd')):
        y, x = ky + dy, (kx + dx) % W
        if top <= y < top + h and g[y][x] != 'j': g[y][x] = t


def planks(seed, butts=(None, 23), knots=True):
    """48 x 16: two rows of planks 7 art px tall and a joint, butt joints where the 1x tile had them (x 2)."""
    rnd = random.Random(seed); W, H = 48, 16; g = grid(W, H, 'j')
    for top, butt in zip((0, 8), butts):
        for i in range(7):
            for x in range(W):
                if butt is not None and x == butt: continue
                g[top + i][x] = 'L' if i == 0 else ('d' if i == 6 else 'm')
        grain(g, rnd, top, 7, W)
        if knots and rnd.random() < 0.7: knot(g, rnd, top, 7, W, avoid=[butt] if butt else [])
    return out(g)


def boards(seed):
    """48 x 12: floor boards 5 art px and a joint, a butt joint on the second (the 1x tile's, x 2)."""
    rnd = random.Random(seed); W, H = 48, 12; g = grid(W, H, 'j')
    for top, butt in ((0, None), (6, 27)):
        for i in range(5):
            for x in range(W):
                if butt is not None and x == butt: continue
                g[top + i][x] = 'L' if i == 0 else ('d' if i == 4 else 'm')
        grain(g, rnd, top, 5, W, n=3)
    return out(g)


def staves(seed):
    """10 x 24: one barrel stave: lit left edge, grain running down, a dark right edge and the joint."""
    rnd = random.Random(seed); W, H = 10, 24; g = grid(W, H, 'm')
    for y in range(H):
        g[y][0] = 'L'; g[y][1] = 'L' if y % 5 else 'm'; g[y][7] = 'd'; g[y][8] = 'j'; g[y][9] = 'j'
    for _ in range(3):
        x = rnd.randrange(2, 7); y0 = rnd.randrange(H); n = rnd.randrange(5, 12)
        for k in range(n): g[(y0 + k) % H][x] = 'd'
    return out(g)


def bark(seed):
    """16 x 32: a trunk's bark in vertical plates between dark furrows that wander a pixel left and right; each plate
    lit on its left edge (the light's side), dark on its right, broken across here and there by a crack whose lower
    lip catches the light (the ladder of an oak's bark)."""
    rnd = random.Random(seed); W, H = 16, 32; g = grid(W, H, 'm')
    furrows = []
    for x0 in (0, 8):   # each furrow's column per row, wandering by one pixel at most, back where it began at the seam
        xs, x = [], x0
        for y in range(H):
            if y < H - 4 and rnd.random() < 0.25: x = max(x0 - 1, min(x0 + 1, x + rnd.choice((-1, 1))))
            elif y >= H - 4 and x != x0: x += 1 if x < x0 else -1
            xs.append(x % W)
        furrows.append(xs)
    for y in range(H):
        a, b = furrows[0][y], furrows[1][y]
        for x in (a, b):
            g[y][x] = 'j'; g[y][(x - 1) % W] = 'k' if g[y][(x - 1) % W] != 'j' else 'j'; g[y][(x + 1) % W] = 'H'; g[y][(x + 2) % W] = 'L'
            g[y][(x - 2) % W] = 'd' if g[y][(x - 2) % W] == 'm' else g[y][(x - 2) % W]
        for x in (a, b):   # mid-plate grain: a darker stroke now and then
            if rnd.random() < 0.3 and g[y][(x + 4) % W] == 'm': g[y][(x + 4) % W] = 'd'
    for left in (0, 1):   # cracks across each plate, two per plate per tile, a lit lip under each
        for _ in range(2):
            y = rnd.randrange(1, H - 2)
            xs = furrows[left]; x0 = xs[y] + 1; x1 = furrows[1 - left][y] - 1 if left == 0 else furrows[0][y] - 1 + W
            for x in range(x0, x1):
                X = x % W
                if g[y][X] != 'j': g[y][X] = 'k'
                if g[(y + 1) % H][X] not in 'jk': g[(y + 1) % H][X] = 'H' if x < (x0 + x1) // 2 else 'L'
    return out(g)


def bricks(seed):
    """24 x 12: two courses of bricks 5 art px tall and a joint, head joints where the 1x tile had them (x 2)."""
    rnd = random.Random(seed); W, H = 24, 12; g = grid(W, H, 'j')
    for top, heads in ((0, (10, 22)), (6, (4, 16))):
        joint = {h for hx in heads for h in (hx, hx + 1)}
        for i in range(5):
            for x in range(W):
                if x in joint: continue
                t = 'b'
                if i == 0: t = 'l'
                elif i == 1: t = 'L' if rnd.random() < 0.6 else 'b'
                elif i == 4: t = 'd'
                elif rnd.random() < 0.1: t = 'd'
                g[top + i][x] = t
        for hx in heads:   # the arris beside each head joint: lit on the left of a brick, dark on its right
            for i in range(1, 5):
                g[top + i][(hx + 2) % W] = 'L' if i < 4 else 'b'
                g[top + i][(hx - 1) % W] = 'd'
    return out(g)


write('pedra-base', STONE, stones(3))
write('pedra-kit', STONE, stones(4))
write('telha', ROOF, shingles(5))
write('telha-kit', ROOF, shingles(6))
write('tabuas', WOOD, planks(7, (None, 23)), [planks(8, (None, None))])
write('tabuas-kit', WOOD, planks(9, (None, 23)), [planks(10, (None, None))])
write('painel-tabua', WOOD, planks(11, (None, 23)), [planks(12, (None, None))])
write('encaixe', WOOD_DARK, planks(13, (None, 23), knots=False), [planks(14, (None, None), knots=False)])
write('assoalho', {**WOOD, 'j': '@madeira-1'}, boards(15))
write('madeira-kit', {**WOOD, 'j': '@madeira-1'}, boards(16))
write('aduelas', WOOD, staves(17))
write('tijolo-chamine', BRICK, bricks(18))
write('casca', BARK, bark(19), [bark(20)])
