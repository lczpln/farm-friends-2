"""A tiny pixel painter for small plants and items: stamps (hand-drawn shapes) laid back to front, each shaded as
its own lump by the project's light (upper left), with a contact shadow where a front stamp overlaps a back one.
Output: rows + legend for a drawn part ("pixels") of asset-atelier, toned by hand (shade small or false).

A stamp is rows of characters: '.' empty, '#' body, '|' a line drawn one tone darker (a rib, a crease), '+' a
forced highlight, '-' a forced shadow, '=' body that keeps the base tone (no light), digits 0-7 an absolute tone
step (-4..+3 as 0..7) for hand-toned spots.
"""

LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+/:;<=>?@^_~'


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [[None] * w for _ in range(h)]   # (family, tone)
        self.owner = [[-1] * w for _ in range(h)]
        self.n = 0

    def stamp(self, rows, x, y, family, base=0, light=1, dark=1, flip=False, shadow=1, grad=0.0, rim=None):
        """Lay a stamp with its top-left at (x, y). base: tone of the body (-4..3); light/dark: steps on the lit and
        shaded edges; grad: steps from top (+) to bottom (-) over its height; shadow: contact shadow it casts.
        rim: tone step for the lit rim only (default light)."""
        rows = [r[::-1] for r in rows] if flip else rows
        h, w = len(rows), max(len(r) for r in rows)
        rows = [r.ljust(w, '.') for r in rows]
        inside = lambda i, j: 0 <= i < h and 0 <= j < w and rows[i][j] != '.'
        sid = self.n; self.n += 1
        for i in range(h):
            for j in range(w):
                c = rows[i][j]
                if c == '.': continue
                X, Y = x + j, y + i
                if not (0 <= X < self.w and 0 <= Y < self.h): continue
                if c.isdigit():
                    t = int(c) - 4
                else:
                    t = base
                    if c != '=':
                        lit = not inside(i - 1, j) or not inside(i, j - 1)
                        shade = not inside(i + 1, j) or not inside(i, j + 1)
                        if lit and not shade: t += rim if rim is not None else light
                        elif shade and not lit: t -= dark
                        if grad and h > 1: t += round(grad * (0.5 - i / (h - 1)))
                    if c == '|': t -= 1
                    if c == '+': t += 2
                    if c == '-': t -= 2
                self.px[Y][X] = (family, max(-4, min(3, t)))
                self.owner[Y][X] = sid
        # contact shadow on what was there before, just below and right of this stamp
        if shadow:
            for i in range(h):
                for j in range(w):
                    if rows[i][j] == '.': continue
                    for di, dj in ((1, 0), (0, 1), (1, 1)):
                        if inside(i + di, j + dj): continue
                        Y, X = y + i + di, x + j + dj
                        if 0 <= X < self.w and 0 <= Y < self.h and self.px[Y][X] and self.owner[Y][X] < sid:
                            f, t = self.px[Y][X]
                            self.px[Y][X] = (f, max(-4, t - shadow))
                            self.owner[Y][X] = -2  # shade once
        return self

    def dot(self, x, y, family, tone):
        if 0 <= x < self.w and 0 <= y < self.h: self.px[y][x] = (family, tone); self.owner[y][x] = self.n; self.n += 1
        return self

    def rows(self, keep=None):
        """keep: dict char -> palette name for cells to write with a fixed letter (e.g. the soil)."""
        legend, rev, out = {}, {}, []
        letters = iter(c for c in LETTERS)
        for r in self.px:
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
        cols = [j for j in range(self.w) if any(r[j] != '.' for r in out)]
        if cols:
            cut = min(cols[0], self.w - 1 - cols[-1])  # same on both sides: the middle column stays the foot
            out = [r[cut:self.w - cut] for r in out]
        return out, legend


def grid(cv):
    """Full rows (no trimming) and a legend: for icons, whose cell is fixed."""
    legend, rev, out = {}, {}, []
    letters = iter(LETTERS)
    for r in cv.px:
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
    ys = [y for y in range(cv.h) if any(cv.px[y])]
    xs = [x for x in range(cv.w) if any(cv.px[y][x] for y in range(cv.h))]
    if not xs: return cv
    w, h = xs[-1] - xs[0] + 1, ys[-1] - ys[0] + 1
    dx, dy = (cv.w - w) // 2 - xs[0], (cv.h - h) // 2 - ys[0]
    px = [[None] * cv.w for _ in range(cv.h)]
    for y in ys:
        for x in xs:
            if cv.px[y][x] and 0 <= y + dy < cv.h and 0 <= x + dx < cv.w: px[y + dy][x + dx] = cv.px[y][x]
    cv.px = px
    return cv
