"""Double-density test: three of the house's drawn materials redrawn at twice the art pixels (same tile on the screen),
spending the new pixels on what the 1x tile could not hold: chipped stone corners, a thin mortar line, specks and a
lit top on each stone; shingles with grain and a rounded foot; planks with long grain strokes and knots.
usage: python3 materiais2x.py <2x project dir>   (writes materials/pedra-base.json, telha.json, tabuas.json there)"""
import json, os, random, sys

proj = sys.argv[1]


def write(mid, legend, rows, variants=None):
    path = os.path.join(proj, 'materials', mid + '.json')
    m = json.load(open(path))
    m['drawn']['legend'] = legend; m['drawn']['rows'] = rows
    if variants is not None: m['drawn']['variants'] = variants
    elif 'variants' in m['drawn']: del m['drawn']['variants']
    json.dump(m, open(path, 'w'), indent=1, ensure_ascii=False)
    print('wrote', path, f'{len(rows[0])}x{len(rows)}')


def grid(w, h, fill): return [[fill] * w for _ in range(h)]


def stones(seed):
    """32 x 16: two courses of stones, joints where the 1x tile had them (x 2), one art px of mortar."""
    rnd = random.Random(seed); W, H = 32, 16; g = grid(W, H, 'j')
    courses = [(0, [(0, 15), (16, 31)]), (8, [(-8, 7), (8, 23), (24, 39)])]   # (top, [(x0, x1 exclusive of joint)])
    for top, spans in courses:
        for x0, x1 in spans:
            for y in range(top, top + 7):
                for x in range(x0, x1):
                    X = x % W; i, j = y - top, x - x0; last = x1 - x0 - 1
                    if (i in (0, 6)) and (j in (0, last)): continue                 # chipped corners
                    if rnd.random() < 0.06 and (i in (0, 6) or j in (0, last)): continue   # a nick in the edge
                    t = 'p'
                    if i == 0: t = 'l'
                    elif i == 1 and rnd.random() < 0.5: t = 'L'
                    elif i == 6: t = 'd'
                    elif j == last: t = 'd'
                    elif j == 0: t = 'L'
                    elif rnd.random() < 0.12: t = 'd'
                    elif rnd.random() < 0.05: t = 'L'
                    g[y][X] = t
    return [''.join(r) for r in g]


def shingles(seed):
    """36 x 28: two courses of shingles, offset; grain streaks, a lit top, a dark rounded foot."""
    rnd = random.Random(seed); W, H = 36, 28; g = grid(W, H, 'j')
    for top, off in ((0, 0), (14, 9)):
        for k in range(2):
            x0 = off + k * 18
            streaks = {rnd.randrange(2, 15) for _ in range(3)}
            for i in range(13):
                for j in range(17):
                    X = (x0 + j) % W; Y = top + i
                    if i >= 11 and j in (0, 16): continue                          # rounded foot
                    t = 'm'
                    if i < 2: t = 'l'
                    elif i >= 11: t = 's'
                    elif i == 10: t = 's' if (j % 2) else 'm'
                    elif j in streaks and 3 <= i <= 9: t = 's'
                    elif j == 16: t = 's'
                    elif j == 0: t = 'l'
                    g[Y][X] = t
    return [''.join(r) for r in g]


def planks(seed):
    """48 x 16: two rows of planks, butt joints, long grain strokes and a knot."""
    rnd = random.Random(seed); W, H = 48, 16; g = grid(W, H, 'j')
    for top, butt in ((0, None), (8, 23)):
        for y in range(top, top + 7):
            for x in range(W):
                i = y - top
                if butt is not None and x == butt: continue
                g[y][x] = 'L' if i == 0 else ('d' if i == 6 else 'm')
        for _ in range(4):                       # grain: long thin strokes along the plank
            y = top + rnd.randrange(2, 6); x0 = rnd.randrange(W); n = rnd.randrange(6, 16)
            for k in range(n):
                x = (x0 + k) % W
                if g[y][x] == 'm': g[y][x] = 'd'
        kx, ky = rnd.randrange(4, W - 4), top + 3   # a knot: a dark eye with a lit rim
        for dx, dy, t in ((0, 0, 'k'), (1, 0, 'k'), (-1, 0, 'd'), (2, 0, 'd'), (0, -1, 'd'), (1, -1, 'L'), (0, 1, 'd'), (1, 1, 'd')):
            if g[ky + dy][(kx + dx) % W] != 'j': g[ky + dy][(kx + dx) % W] = t
    return [''.join(r) for r in g]


write('pedra-base', {'l': '@pedra+3', 'L': '@pedra+2', 'p': '@pedra+1', 'd': '@pedra', 'j': '@pedra-3'}, stones(3))
write('telha', {'l': '@telhado+2', 'm': '@telhado+1', 's': '@telhado', 'j': '@telhado-3'}, shingles(5))
write('tabuas', {'L': '@madeira+1', 'm': '@madeira', 'd': '@madeira-1', 'k': '@madeira-3', 'j': '@madeira-3'}, planks(7), [planks(8)])
