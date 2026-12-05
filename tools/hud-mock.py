"""Write the screen scenes of the HUD tests (direction A, "Tabua rustica") from layout tables in art pixels.

Two formats:
- landscape (480x270): hud-arco, hud-bolha over mock-mundo (wood bubbles, the first test);
- portrait (270x480, phone held upright): hud-retrato-arco, hud-retrato-bolha over a world drawn at 2x zoom
  (mock-chao-retrato + mock-coisas-retrato), paper bubbles with paper labels.

The scenes are drawn by asset-atelier (`mlab scene art <id>`); tools/hud-compose.py lays the layers together.
"""
import json
from pathlib import Path

PX = 4                      # screen px per art px (art/projeto.json pixel)
MARGIN = 6
ICON = 16
BUBBLE = 24                 # bubble disc diameter (art px)
SLOT, SLOT_GAP, BAR_PAD = 20, 2, 4
BAR_H = 24                  # top panels
GLYPH = 6                   # pixel face advance per character (art px), used to size paper labels
LABEL_H, LABEL_PAD = 12, 4
WOOD, SLOT_MAT, PAPER = 'painel-tabua', 'encaixe', 'papel'
FONT_HUD, FONT_LABEL = 'hud', 'rotulo'

HOTBAR = ['semente', 'regador', 'enxada', 'machado', 'cesta', 'balde-agua']
SIDE = [('bolsa', 'Bolsa', 0), ('carta', 'Cartas', 2), ('mapa', 'Mapa', 0), ('amigos', 'Amigos', 0)]
ENERGY, MONEY, TEMP, CLOCK = '78', '1.340', '27°', '14:32'


def s(v):
    return [round(v[0] * PX), round(v[1] * PX)]


def panel(x, y, w, h, preset='HUD', material=WOOD):
    return {'material': material, 'preset': preset, 'at': s((x, y)), 'size': s((w, h))}


def color(x, y, w, h, c):
    return {'color': c, 'at': s((x, y)), 'size': s((w, h))}


def badge_disc(x, y, d):
    return {'material': 'plain', 'values': {'color': '@fruta', 'borderCorner': 24, 'borderDepth': 0, 'outline': True,
            'outlineColor': '@contorno', 'edgeDark': 2, 'edgeWidth': 1}, 'at': s((x, y)), 'size': s((d, d))}


def icon(name, cx, cy):
    return {'icon': name, 'at': s((cx, cy)), 'anchor': 'center', 'layer': 'interface'}


def text(t, x, y, anchor='left', font=FONT_HUD):
    return {'text': t, 'font': font, 'at': s((x, y)), 'anchor': anchor, 'layer': 'interface'}


class Hud:
    """Backdrop layers (panels) and items (icons, text) of one HUD screen."""

    def __init__(self, size):
        self.size, self.bg, self.items = size, [], []

    def energy(self, x, cy, bar=46):
        self.items.append(icon('energia', x + 6, cy))
        self.bg += [color(x + 16, cy - 3, bar, 7, '@contorno'), color(x + 17, cy - 2, round(bar * 0.78), 5, '@hera')]
        self.items.append(text(ENERGY, x + 20 + bar, cy))

    def money(self, x, cy):
        self.items.append(icon('moeda', x + 6, cy))
        self.items.append(text(MONEY, x + 16, cy))

    def weather(self, x, cy, day=''):
        self.items.append(icon('sol-nuvem', x + 6, cy))
        self.items.append(text(TEMP, x + 18, cy))
        self.items.append(text((day + ' ' if day else '') + CLOCK, x + 44, cy))

    def side_menu(self, x, top, w, h, gap):
        for i, (ic, label, badge) in enumerate(SIDE):
            y = top + i * (h + gap)
            self.bg.append(panel(x, y, w, h))
            self.items.append(icon(ic, x + w / 2, y + 13))
            self.items.append(text(label, x + w / 2, y + h - 8, 'center'))
            if badge:
                self.bg.append(badge_disc(x + w - 10, y - 4, 14))
                self.items.append(text(str(badge), x + w - 3, y + 3, 'center'))

    def hotbar(self, selected=0):
        n = len(HOTBAR)
        bw = BAR_PAD * 2 + n * SLOT + (n - 1) * SLOT_GAP
        bx, by = (self.size[0] - bw) // 2, self.size[1] - MARGIN - (SLOT + BAR_PAD * 2)
        self.bg.append(panel(bx, by, bw, SLOT + BAR_PAD * 2))
        for i, ic in enumerate(HOTBAR):
            x = bx + BAR_PAD + i * (SLOT + SLOT_GAP)
            if i == selected:
                self.bg.append(color(x - 2, by + BAR_PAD - 2, SLOT + 4, SLOT + 4, '@palha'))
            self.bg.append(panel(x, by + BAR_PAD, SLOT, SLOT, 'Normal', SLOT_MAT))
            self.items.append(icon(ic, x + SLOT / 2, by + BAR_PAD + SLOT / 2))

    def bubble(self, ic, cx, cy, material=WOOD):
        self.bg.append(panel(cx - BUBBLE / 2, cy - BUBBLE / 2, BUBBLE, BUBBLE, 'Bolha', material))
        self.items.append(icon(ic, cx, cy))

    def label(self, t, x, cy, anchor):
        """A label on the world. On paper: a paper tag, its near edge at x (anchor left/right) or centred on x."""
        if anchor in ('left', 'right', 'center'):
            w = len(t) * GLYPH + LABEL_PAD
            x0 = x if anchor == 'left' else x - w if anchor == 'right' else x - w / 2
            self.bg.append(panel(x0, cy - LABEL_H / 2, w, LABEL_H, 'Etiqueta', PAPER))
            self.items.append(text(t, x0 + w / 2, cy, 'center', FONT_LABEL))
        else:
            self.items.append(text(t, x, cy, anchor))

    def scene(self, sid, label):
        return {'id': sid, 'label': label, 'mode': 'screen', 'size': s(self.size),
                'layers': ['interface'], 'background': self.bg, 'items': self.items}


# --- landscape (first test, wood bubbles) ---------------------------------------------------------------------
LAND = (480, 270)


def landscape():
    h = Hud(LAND)
    cy = MARGIN + BAR_H / 2
    h.bg.append(panel(MARGIN, MARGIN, 156, BAR_H))
    h.energy(MARGIN + 6, cy, bar=52)
    h.money(106, cy)
    wx = LAND[0] - MARGIN - 120
    h.bg.append(panel(wx, MARGIN, 120, BAR_H))
    h.weather(wx + 6, cy, 'Sáb')
    h.side_menu(LAND[0] - MARGIN - 42, 40, 42, 36, 4)
    h.hotbar()
    return h


def landscape_arc():
    h, t = landscape(), (332, 88)  # arc centre over the tree crown in mock-mundo
    for ic, lab, dx, dy, la, lx, ly in [('machado', 'Cortar', -27, -24, 'right', -42, -24),
                                       ('fruta', 'Frutas', 0, -34, 'bottom', 0, -50),
                                       ('lupa', 'Ver', 27, -24, 'left', 42, -24)]:
        h.bubble(ic, t[0] + dx, t[1] + dy)
        h.label(lab, t[0] + lx, t[1] + ly, la)
    return h.scene('hud-arco', 'HUD A: arco de bolhas (árvore)')


def landscape_single():
    h, w = landscape(), (250, 80)
    h.bubble('balde-agua', *w)
    h.label('Tirar água', w[0], w[1] - 16, 'bottom')
    return h.scene('hud-bolha', 'HUD A: bolha única (poço)')


# --- portrait (phone upright, world at 2x zoom, paper bubbles) -----------------------------------------------
PORT = (270, 480)
WORLD_PIXEL = 6             # screen px per world art px on a 1080-wide phone: 180 world art px across (HUD: 4)
LABEL_GAP = 4               # space between a bubble and its paper label


def portrait():
    h = Hud(PORT)
    cy = MARGIN + BAR_H / 2
    h.bg.append(panel(MARGIN, MARGIN, PORT[0] - 2 * MARGIN, BAR_H))
    h.energy(MARGIN + 6, cy, bar=44)
    h.money(104, cy)
    h.weather(166, cy)
    h.side_menu(PORT[0] - MARGIN - 40, 38, 40, 36, 4)
    h.hotbar()
    return h


def portrait_arc():
    h, t, r = portrait(), (142, 182), 27   # arc centre over the tree crown (HUD art px)
    half = BUBBLE / 2 + LABEL_GAP
    for ic, lab, dx, dy, side in [('machado', 'Cortar', -r, -14, 'right'), ('fruta', 'Frutas', 0, -r - 7, 'top'),
                                  ('lupa', 'Ver', r, -14, 'left')]:
        bx, by = t[0] + dx, t[1] + dy
        h.bubble(ic, bx, by, PAPER)
        if side == 'top':
            h.label(lab, bx, by - half - LABEL_H / 2, 'center')
        else:
            h.label(lab, bx - half if side == 'right' else bx + half, by, side)
    return h.scene('hud-retrato-arco', 'HUD retrato: arco de bolhas de papel (árvore)')


def portrait_single():
    h, w = portrait(), (204, 298)
    h.bubble('balde-agua', *w, PAPER)
    h.label('Tirar água', w[0], w[1] - BUBBLE / 2 - LABEL_GAP - LABEL_H / 2, 'center')
    return h.scene('hud-retrato-bolha', 'HUD retrato: bolha única de papel (poço)')


# The world behind the portrait HUD, in world art px (180x320 = the portrait screen at WORLD_PIXEL). The map's
# north-west edge crosses the top left: tools/hud-compose.py --edge 140 turns the ground past it black.
WORLD = (PORT[0] * PX // WORLD_PIXEL, PORT[1] * PX // WORLD_PIXEL)
WORLD_PIECES = [('cerca', 40, 140), ('cerca', 85, 118), ('arbusto', 150, 150), ('pinheiro', 20, 215),
                ('arvore', 95, 195), ('poco', 135, 255), ('barril', 50, 272), ('caixote', 64, 286)]


def world_scenes():
    size = s(WORLD)
    ground = {'id': 'mock-chao-retrato', 'label': 'Mock retrato: chão', 'mode': 'screen', 'size': size,
              'layers': ['chao'], 'background': {'material': 'grama', 'preset': 'Normal'}, 'items': []}
    things = {'id': 'mock-coisas-retrato', 'label': 'Mock retrato: coisas', 'mode': 'screen', 'size': size,
              'layers': ['coisas'], 'items': [{'piece': p, 'at': s((x, y)), 'anchor': 'foot', 'layer': 'coisas',
                                               'shadow': 'ground'} for p, x, y in WORLD_PIECES]}
    return [ground, things]


SCENES = [landscape_arc(), landscape_single(), portrait_arc(), portrait_single(), *world_scenes()]

if __name__ == '__main__':
    for sc in SCENES:
        Path(f"art/scenes/{sc['id']}.json").write_text(json.dumps(sc, ensure_ascii=False, indent=1) + '\n')
        print('wrote', sc['id'])
