"""Write the screen scenes of the HUD test (direction A, "Tabua rustica") from one layout in art pixels.

The scenes are drawn by asset-atelier (`mlab scene art <id>`); tools/hud-compose.py lays each HUD over the world mock.
"""
import json
from pathlib import Path

PX = 4                      # screen px per art px (art/projeto.json pixel)
SCREEN = (480, 270)         # interface resolution in art px
MARGIN = 6
PANEL = 'painel-tabua'
ICON = 16
BUBBLE = 24                 # bubble disc diameter (art px)
SLOT, SLOT_GAP, BAR_PAD = 20, 2, 4
SIDE_W, SIDE_H, SIDE_GAP, SIDE_TOP = 42, 36, 4, 40
FONT = 'hud'

HOTBAR = ['semente', 'regador', 'enxada', 'machado', 'cesta', 'balde-agua']
SIDE = [('bolsa', 'Bolsa', 0), ('carta', 'Cartas', 2), ('mapa', 'Mapa', 0), ('amigos', 'Amigos', 0)]


def s(v):
    return [round(v[0] * PX), round(v[1] * PX)]


def panel(x, y, w, h, preset='HUD', material=PANEL):
    return {'material': material, 'preset': preset, 'at': s((x, y)), 'size': s((w, h))}


def badge_disc(x, y, d):
    return {'material': 'plain', 'values': {'color': '@fruta', 'borderCorner': 24, 'borderDepth': 0, 'outline': True,
            'outlineColor': '@contorno', 'edgeDark': 2, 'edgeWidth': 1}, 'at': s((x, y)), 'size': s((d, d))}


def color(x, y, w, h, c):
    return {'color': c, 'at': s((x, y)), 'size': s((w, h))}


def icon(name, cx, cy):
    return {'icon': name, 'at': s((cx, cy)), 'anchor': 'center', 'layer': 'interface'}


def text(t, x, y, anchor='left'):
    return {'text': t, 'font': FONT, 'at': s((x, y)), 'anchor': anchor, 'layer': 'interface'}


def hud_base():
    bg, items = [], []
    # top left: energy bar and money
    bg.append(panel(MARGIN, MARGIN, 156, 24))
    cy = MARGIN + 12
    items.append(icon('energia', MARGIN + 12, cy))
    bg += [color(28, cy - 3, 52, 7, '@contorno'), color(29, cy - 2, 40, 5, '@hera')]
    items.append(text('78', 84, cy))
    items.append(icon('moeda', 112, cy))
    items.append(text('1.340', 122, cy))
    # top right: weather and clock
    w = 120
    x = SCREEN[0] - MARGIN - w
    bg.append(panel(x, MARGIN, w, 24))
    items.append(icon('sol-nuvem', x + 12, cy))
    items.append(text('27°', x + 24, cy))
    items.append(text('Sáb 14:32', x + 50, cy))
    # side menu
    sx = SCREEN[0] - MARGIN - SIDE_W
    for i, (ic, label, badge) in enumerate(SIDE):
        y = SIDE_TOP + i * (SIDE_H + SIDE_GAP)
        bg.append(panel(sx, y, SIDE_W, SIDE_H))
        items.append(icon(ic, sx + SIDE_W / 2, y + 13))
        items.append(text(label, sx + SIDE_W / 2, y + 28, 'center'))
        if badge:
            bg.append(badge_disc(sx + SIDE_W - 10, y - 4, 14))
            items.append(text(str(badge), sx + SIDE_W - 3, y + 3, 'center'))
    # hotbar
    n = len(HOTBAR)
    bw = BAR_PAD * 2 + n * SLOT + (n - 1) * SLOT_GAP
    bx, by = (SCREEN[0] - bw) // 2, SCREEN[1] - MARGIN - (SLOT + BAR_PAD * 2)
    bg.append(panel(bx, by, bw, SLOT + BAR_PAD * 2))
    for i, ic in enumerate(HOTBAR):
        x = bx + BAR_PAD + i * (SLOT + SLOT_GAP)
        if i == 0:
            bg.append(color(x - 2, by + BAR_PAD - 2, SLOT + 4, SLOT + 4, '@palha'))
        bg.append(panel(x, by + BAR_PAD, SLOT, SLOT, 'Normal', 'encaixe'))
        items.append(icon(ic, x + SLOT / 2, by + BAR_PAD + SLOT / 2))
    return bg, items


def bubbles(bg, items, acts):
    """acts: [(icon, label, cx, cy, label_anchor, lx, ly)] in art px."""
    for ic, label, cx, cy, la, lx, ly in acts:
        bg.append(panel(cx - BUBBLE / 2, cy - BUBBLE / 2, BUBBLE, BUBBLE, 'Bolha'))
        items.append(icon(ic, cx, cy))
        items.append(text(label, lx, ly, la))


def scene(sid, label, acts):
    bg, items = hud_base()
    bubbles(bg, items, acts)
    return {'id': sid, 'label': label, 'mode': 'screen', 'size': s(SCREEN),
            'layers': ['interface'], 'background': bg, 'items': items}


TREE = (332, 88)   # arc centre over the tree crown in mock-mundo
WELL = (250, 80)
SCENES = [
    scene('hud-arco', 'HUD A: arco de bolhas (árvore)', [
        ('machado', 'Cortar', TREE[0] - 27, TREE[1] - 24, 'right', TREE[0] - 42, TREE[1] - 24),
        ('fruta', 'Frutas', TREE[0], TREE[1] - 34, 'bottom', TREE[0], TREE[1] - 50),
        ('lupa', 'Ver', TREE[0] + 27, TREE[1] - 24, 'left', TREE[0] + 42, TREE[1] - 24)]),
    scene('hud-bolha', 'HUD A: bolha única (poço)', [
        ('balde-agua', 'Tirar água', WELL[0], WELL[1], 'bottom', WELL[0], WELL[1] - 16)]),
]

for sc in SCENES:
    Path(f"art/scenes/{sc['id']}.json").write_text(json.dumps(sc, ensure_ascii=False, indent=1) + '\n')
    print('wrote', sc['id'])
