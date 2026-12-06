"""A tiny pixel painter for small plants and items: stamps (hand-drawn shapes) laid back to front, each shaded as
its own lump by the project's light (upper left), with a contact shadow where a front stamp overlaps a back one.
Output: rows + legend for a drawn part ("pixels") of asset-atelier, toned by hand (shade small or false).

A stamp is rows of characters: '.' empty, '#' body, '|' a line drawn one tone darker (a rib, a crease), '+' a
forced highlight, '-' a forced shadow, '=' body that keeps the base tone (no light), digits 0-7 an absolute tone
step (-4..+3 as 0..7) for hand-toned spots.
"""

import os

LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+/:;<=>?@^_~'
# Art pixels per drawing pixel (ITEM_ART_SCALE, default 1). At 2 (the double-density test) every stamp is laid 2 x 2
# and lit on the finer grid: the lit rim, the dark rim and the contact shadow come out one fine pixel wide.
SCALE = int(os.environ.get('ITEM_ART_SCALE', '1'))
# At a scale above 1, ITEM_ART_DETAIL=1 spends the finer pixels on light: a soft second ring inside the lit and the
# shaded rims (whole tones on strongly lit stamps, a checker on the others) and a hard glint on round lit lumps.
DETAIL = SCALE > 1 and os.environ.get('ITEM_ART_DETAIL') == '1'


def blow(rows, s=SCALE):
    """Rows of a drawing blown up s x s."""
    return [''.join(c * s for c in r) for r in rows for _ in range(s)]


class _Logical:
    """Read-only view of the fine grid at drawing coordinates (cv.px[y][x] as the generators read it)."""
    def __init__(self, cv): self.cv = cv
    def __getitem__(self, y):
        cv = self.cv
        return [cv.fpx[y * SCALE][x * SCALE] for x in range(cv.w)]
    def __len__(self): return self.cv.h


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h                      # drawing pixels (what the generators place things by)
        self.W, self.H = w * SCALE, h * SCALE      # art pixels
        self.fpx = [[None] * self.W for _ in range(self.H)]   # (family, tone)
        self.owner = [[-1] * self.W for _ in range(self.H)]
        self.n = 0

    @property
    def px(self): return _Logical(self)

    def stamp(self, rows, x, y, family, base=0, light=1, dark=1, flip=False, shadow=1, grad=0.0, rim=None):
        """Lay a stamp with its top-left at (x, y). base: tone of the body (-4..3); light/dark: steps on the lit and
        shaded edges; grad: steps from top (+) to bottom (-) over its height; shadow: contact shadow it casts.
        rim: tone step for the lit rim only (default light)."""
        rows = [r[::-1] for r in rows] if flip else rows
        rows, x, y = blow(rows), x * SCALE, y * SCALE
        h, w = len(rows), max(len(r) for r in rows)
        rows = [r.ljust(w, '.') for r in rows]
        inside = lambda i, j: 0 <= i < h and 0 <= j < w and rows[i][j] != '.'
        sid = self.n; self.n += 1
        for i in range(h):
            for j in range(w):
                c = rows[i][j]
                if c == '.': continue
                X, Y = x + j, y + i
                if not (0 <= X < self.W and 0 <= Y < self.H): continue
                if c.isdigit():
                    t = int(c) - 4
                else:
                    t = base
                    if c != '=':
                        lit = not inside(i - 1, j) or not inside(i, j - 1)
                        shade = not inside(i + 1, j) or not inside(i, j + 1)
                        if lit and not shade: t += rim if rim is not None else light
                        elif shade and not lit: t -= dark
                        elif DETAIL and c == '#':
                            lit2 = not inside(i - 2, j) or not inside(i, j - 2)
                            shade2 = not inside(i + 2, j) or not inside(i, j + 2)
                            soft = (X + Y) % 2 == 0
                            if lit2 and not shade2 and light and (light >= 2 or soft): t += 1
                            elif shade2 and not lit2 and dark and (dark >= 2 or soft): t -= 1
                        if grad and h > 1: t += round(grad * (0.5 - i / (h - 1)))
                    if c == '|': t -= 1
                    if c == '+': t += 2
                    if c == '-': t -= 2
                self.fpx[Y][X] = (family, max(-4, min(3, t)))
                self.owner[Y][X] = sid
        if DETAIL and light >= 2 and h >= 6 and w >= 6:   # a glint on a round lit lump (fruit, bead, bottle)
            gi, gj = round(h * 0.28), round(w * 0.3)
            for di, dj in ((0, 0), (0, 1)):
                I, J = gi + di, gj + dj
                if inside(I, J) and rows[I][J] == '#' and 0 <= y + I < self.H and 0 <= x + J < self.W:
                    f, t = self.fpx[y + I][x + J]; self.fpx[y + I][x + J] = (f, min(3, t + 1))
        # contact shadow on what was there before, just below and right of this stamp
        if shadow:
            for i in range(h):
                for j in range(w):
                    if rows[i][j] == '.': continue
                    for di, dj in ((1, 0), (0, 1), (1, 1)):
                        if inside(i + di, j + dj): continue
                        Y, X = y + i + di, x + j + dj
                        if 0 <= X < self.W and 0 <= Y < self.H and self.fpx[Y][X] and self.owner[Y][X] < sid:
                            f, t = self.fpx[Y][X]
                            self.fpx[Y][X] = (f, max(-4, t - shadow))
                            self.owner[Y][X] = -2  # shade once
        return self

    def dot(self, x, y, family, tone):
        for Y in range(y * SCALE, (y + 1) * SCALE):
            for X in range(x * SCALE, (x + 1) * SCALE):
                if 0 <= X < self.W and 0 <= Y < self.H: self.fpx[Y][X] = (family, tone); self.owner[Y][X] = self.n
        self.n += 1
        return self

    def rows(self, keep=None):
        """keep: dict char -> palette name for cells to write with a fixed letter (e.g. the soil)."""
        legend, rev, out = {}, {}, []
        letters = iter(c for c in LETTERS)
        for r in self.fpx:
            s = ''
            for p in r:
                if p is None: s += '.'; continue
                key = f'@{p[0]}' + (f'{p[1]:+d}' if p[1] else '')
                if key not in rev:
                    ch = next(letters)
                    rev[key] = ch; legend[ch] = key
                s += rev[key]
            out.append(s)
        # trim empty columns/rows (keep the bottom row: the foot)
        while out and set(out[0]) == {'.'}: out.pop(0)
        cols = [j for j in range(self.W) if any(r[j] != '.' for r in out)]
        if cols:
            cut = min(cols[0], self.W - 1 - cols[-1])  # same on both sides: the middle column stays the foot
            out = [r[cut:self.W - cut] for r in out]
        return out, legend


def grid(cv):
    """Full rows (no trimming) and a legend: for icons, whose cell is fixed."""
    legend, rev, out = {}, {}, []
    letters = iter(LETTERS)
    for r in cv.fpx:
        s = ''
        for p in r:
            if p is None: s += '.'; continue
            key = f'@{p[0]}' + (f'{p[1]:+d}' if p[1] else '')
            if key not in rev:
                ch = next(letters); rev[key] = ch; legend[ch] = key
            s += rev[key]
        out.append(s)
    return out, legend


def center(cv):
    """Move the drawing to the middle of the canvas (one empty art px kept at the bottom for the line)."""
    ys = [y for y in range(cv.H) if any(cv.fpx[y])]
    xs = [x for x in range(cv.W) if any(cv.fpx[y][x] for y in range(cv.H))]
    if not xs: return cv
    w, h = xs[-1] - xs[0] + 1, ys[-1] - ys[0] + 1
    dx, dy = (cv.W - w) // 2 - xs[0], (cv.H - h) // 2 - ys[0]
    px = [[None] * cv.W for _ in range(cv.H)]
    for y in ys:
        for x in xs:
            if cv.fpx[y][x] and 0 <= y + dy < cv.H and 0 <= x + dx < cv.W: px[y + dy][x + dx] = cv.fpx[y][x]
    cv.fpx = px
    return cv
