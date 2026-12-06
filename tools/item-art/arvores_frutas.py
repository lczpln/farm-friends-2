from arvores import tree, scatter, dots, on_crown

GREEN = {"leaf": "folha", "shade": "pinho", "tip": "grama", "bark": "madeira-escura", "ridge": "madeira"}
DARK = {"leaf": "pinho", "shade": "pinho", "tip": "folha", "bark": "madeira-escura", "ridge": "madeira"}
PALE_BARK = {"leaf": "pinho", "shade": "pinho", "tip": "folha", "bark": "pedra", "ridge": "algodao"}

ORANGE = ['.oo.', 'oOoo', 'oooo', '.oo.']
MANGO = ['.s', 'mm.', 'mMm', 'mmr', '.rr']
BERRY = ['jj', 'jJ']


def grown(adult, sapling, young):
    """Growth stages: sapling, young, adult; the adult's size for flower and fruit."""
    return [('muda', 'Muda', sapling), ('jovem', 'Jovem', young), ('adulta', 'Adulta', adult),
            ('flor', 'Flor', adult), ('fruta', 'Com fruta', adult)]


def laranjeira():
    a = dict(crownW=40, crownH=36, trunkH=14, trunkW=6)
    st = grown(a, dict(crownW=16, crownH=16, trunkH=6, trunkW=3, roots=0), dict(crownW=28, crownH=26, trunkH=10, trunkW=4))
    w, h = a['crownW'] - 4, a['crownH'] - 4
    flores = dots(w, h, scatter(w, h, 22, 3, size=2), ['f', 'fF'])
    frutas = dots(w, h, scatter(w, h, 10, 7, size=4, low=0.15), ORANGE)
    ov = [('flores', [3], on_crown(a, flores, {"f": "@algodao+1", "F": "@algodao+3"}, line=False)),
          ('frutas', [4], on_crown(a, frutas, {"o": "@laranja", "O": "@laranja+2"}))]
    tree('laranjeira', 'Laranjeira', 'Fruit tree: orange tree by stage (sapling, young, adult, white blossom, oranges '
         'on the crown).', GREEN, st, ov)


def mangueira():
    a = dict(crownW=50, crownH=40, trunkH=14, trunkW=8)
    st = grown(a, dict(crownW=16, crownH=18, trunkH=6, trunkW=3, roots=0), dict(crownW=32, crownH=28, trunkH=10, trunkW=5))
    w, h = a['crownW'] - 4, a['crownH'] - 4
    flores = dots(w, h, scatter(w, h, 16, 11, size=3, low=0.0), ['.p.', 'pPp', '.p.'])
    frutas = dots(w, h, scatter(w, h, 9, 5, size=4, low=0.35), MANGO)
    ov = [('flores', [3], on_crown(a, flores, {"p": "@milho-1", "P": "@milho+1"}, line=False)),
          ('frutas', [4], on_crown(a, frutas, {"m": "@milho", "M": "@milho+2", "r": "@laranja", "s": "@madeira-escura"}))]
    tree('mangueira', 'Mangueira', 'Fruit tree: mango tree by stage (sapling, young, adult with a broad dark crown, '
         'yellow flower spikes, mangoes hanging low on the crown).', DARK, st, ov)


def jabuticabeira():
    # jabuticaba fruits grow straight on the trunk and limbs: a short, wide trunk shows under a low crown
    a = dict(crownW=40, crownH=28, trunkH=18, trunkW=9, branches=3, fork=8)
    st = grown(a, dict(crownW=16, crownH=14, trunkH=6, trunkW=3, roots=0), dict(crownW=28, crownH=22, trunkH=12, trunkW=6))
    tw, th = a['trunkW'] + 4, a['trunkH'] + 2
    on_trunk = lambda rows, legend, line: {"at": [0, 0, 0], "on": {"part": "tronco", "face": "view", "cell": 1, "line": line},
                                           "legend": legend, "rows": rows}
    flor_tr = dots(tw, th, scatter(tw, th, 16, 2, size=1), ['f'])
    frut_tr = dots(tw, th, scatter(tw, th, 18, 4, size=2, gap=1), BERRY)
    w, h = a['crownW'] - 4, a['crownH'] - 4
    frut_cr = dots(w, h, [p for p in scatter(w, h, 4, 9, size=2, low=0.6)], BERRY)
    ov = [('flores', [3], on_trunk(flor_tr, {"f": "@algodao+2"}, False)),
          ('frutas', [4], on_trunk(frut_tr, {"j": "@uva-2", "J": "@uva+1"}, True)),
          ('frutas-copa', [4], on_crown(a, frut_cr, {"j": "@uva-2", "J": "@uva+1"}))]
    tree('jabuticabeira', 'Jabuticabeira', 'Fruit tree: jabuticaba tree by stage (sapling, young, adult with a pale '
         'trunk and a low crown, white flowers on the trunk, dark berries straight on the trunk and limbs).',
         PALE_BARK, st, ov)


# ---- parreira: a grape vine trained on a two-post trellis (the project's kit fence) with a wire between the post tops
from painter import Canvas
import json, os
from arvores import PROJ

VW, VH = 32, 34          # the vine's drawing; its bottom middle is the trellis' foot (pivot)
POST_L, POST_R = (7, 7), (23, 14)   # tops of the two posts in the drawing (left back, right front)
LEAF = ['.##.', '####', '####', '.##.']
LEAF_S = ['##', '##']
BUNCH = ['.##.', '####', '####', '.###', '.##.', '..#.']


def wire(cv):
    (x0, y0), (x1, y1) = POST_L, POST_R
    for x in range(x0, x1 + 1):
        cv.dot(x, round(y0 + (y1 - y0) * (x - x0) / (x1 - x0)), 'ferro', -1)


def trunk(cv, top):
    """The vine's woody stem winding up the front of the left post (a lighter, greyer wood than the post)."""
    for y in range(top, VH - 1):
        x = POST_L[0] + 1 + (1 if (y // 3) % 2 else 0)
        cv.dot(x, y, 'madeira', -1); cv.dot(x + 1, y, 'madeira', -3)


def canopy(cv, upto, hang=4, seed=1):
    """Leaves along the wire from the left post up to the share `upto` of its length, a few hanging below."""
    import random
    rnd = random.Random(seed); (x0, y0), (x1, y1) = POST_L, POST_R
    n = int(8 * upto)
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / 8; y = y0 + (y1 - y0) * k / 8
        cv.stamp(LEAF, round(x) - 2, round(y) - 4, 'folha', base=0, light=1, dark=1, shadow=1)
        cv.stamp(LEAF, round(x) - 1, round(y) - 1, 'folha', base=-1, light=1, dark=1, shadow=1)
        if hang and k % 2 == 0:
            cv.stamp(LEAF, round(x) - 2 + rnd.choice((-1, 1)), round(y) + rnd.randint(1, hang), 'folha', base=-1, light=1, dark=1, shadow=1)
        if k % 2 == 1:
            cv.stamp(LEAF_S, round(x) + 1, round(y) - 5, 'grama', base=0, light=1, dark=0, shadow=0)


def vine_stages():
    m = Canvas(VW, VH); trunk(m, VH - 7)
    m.stamp(LEAF, POST_L[0] - 2, VH - 11, 'folha', base=0); m.stamp(LEAF, POST_L[0] + 2, VH - 9, 'folha', base=-1)
    m.stamp(LEAF_S, POST_L[0] + 1, VH - 13, 'grama', base=0)
    j = Canvas(VW, VH); wire(j); trunk(j, POST_L[1] + 2)
    for y in range(POST_L[1] + 5, VH - 6, 5): j.stamp(LEAF, POST_L[0] - 1 + (y % 3), y, 'folha', base=0)
    canopy(j, 0.4, hang=0)
    a = Canvas(VW, VH); wire(a); trunk(a, POST_L[1] + 2); canopy(a, 1.0)
    u = Canvas(VW, VH); wire(u); trunk(u, POST_L[1] + 2); canopy(u, 1.0)
    (x0, y0), (x1, y1) = POST_L, POST_R
    for k, d in ((1.2, 3), (4, 4), (6.8, 3)):
        x = x0 + (x1 - x0) * k / 8; y = y0 + (y1 - y0) * k / 8
        u.stamp(BUNCH, round(x) - 1, round(y) + d, 'uva', base=0, light=1, dark=1, shadow=1)
    return [('muda', 'Muda', m), ('jovem', 'Jovem', j), ('adulta', 'Adulta', a), ('fruta', 'Com uva', u)]


def parreira():
    stages = vine_stages()
    add = []
    for i, (key, lab, cv) in enumerate(stages):
        rows, legend = full_rows(cv)
        add.append({"id": f"vinha-{i}", "if": f"$fase == {i}", "relief": False,
                    "pixels": {"at": ["12 * $art", "9.8 * $art", "12 * $art"], "shade": 0.2, "legend": legend, "rows": rows}})
    piece = {"id": "parreira", "label": "Parreira", "note": "Fruit vine: grape vine on a two-post trellis by stage "
             "(cutting at the post's foot, young vine up the post, leafy vine along the wire, bunches of grapes). "
             "The vine is drawn in front of the trellis (a kit fence), moved toward the eye so the posts never cut it.",
             "kit": "fence", "colors": {"wood": "madeira", "post": "madeira-escura", "nail": "ferro"},
             "values": {"posts": 2, "gap": 22, "h": 26, "postW": 4, "rails": 1, "railH": 1, "nails": 0, "point": 1},
             "addGroups": [{"id": "crescimento", "label": "Crescimento", "params": [
                 {"id": "fase", "label": "Fase", "type": "select", "default": len(stages) - 1,
                  "options": [[i, lab] for i, (k, lab, cv) in enumerate(stages)]}]}],
             "presets": {lab: {"fase": i} for i, (k, lab, cv) in enumerate(stages)}, "addParts": add}
    with open(os.path.join(PROJ, 'pieces', 'parreira.json'), 'w') as f: json.dump(piece, f, indent=1, ensure_ascii=False)
    print('parreira', len(stages), 'stages')


def full_rows(cv):
    """Rows of the whole canvas (not trimmed): the drawing's bottom middle must stay on the trellis' foot."""
    from painter import grid
    rows, legend = grid(cv)
    while rows and set(rows[0]) == {'.'}: rows.pop(0)   # empty rows on top only: the foot stays put
    return rows, legend


def build():
    laranjeira(); mangueira(); jabuticabeira(); parreira()
