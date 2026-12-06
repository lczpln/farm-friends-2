/**
 * Write the screen scenes of the HUD tests (direction A, "Tabua rustica") from layout tables in art pixels.
 *
 * Two formats:
 * - landscape (480x270): hud-arco, hud-bolha over mock-mundo (wood bubbles, the first test);
 * - portrait (270x480, phone held upright): hud-retrato-arco, hud-retrato-bolha over a world drawn at 2x zoom
 *   (mock-chao-retrato + mock-coisas-retrato), paper bubbles with paper labels.
 *
 * The scenes are drawn by asset-atelier (`mlab scene art <id>`); tools/hud-compose.ts lays the layers together.
 *
 * usage: tsx tools/hud-mock.ts
 */
import { isMain } from './lib/cli'
import { type JsonValue } from './lib/pyJson'
import { pyRound } from './lib/pyFormat'
import { ART_PIXEL, type Scene, writeScene } from './lib/scene'

const MARGIN = 6
const BUBBLE = 24 // bubble disc diameter (art px)
const SLOT = 20
const SLOT_GAP = 2
const BAR_PAD = 4
const BAR_H = 24 // top panels
const GLYPH = 6 // pixel face advance per character (art px), used to size paper labels
const LABEL_H = 12
const LABEL_PAD = 4
const WOOD = 'painel-tabua'
const SLOT_MAT = 'encaixe'
const PAPER = 'papel'
const FONT_HUD = 'hud'
const FONT_LABEL = 'rotulo'
const ENERGY_FILL = 0.78 // share of the energy bar shown full

const HOTBAR = ['semente', 'regador', 'enxada', 'machado', 'cesta', 'balde-agua']
/** Side menu: icon, label, unread badge (0 = none). */
const SIDE: readonly (readonly [string, string, number])[] = [
  ['bolsa', 'Bolsa', 0],
  ['carta', 'Cartas', 2],
  ['mapa', 'Mapa', 0],
  ['amigos', 'Amigos', 0],
]
const ENERGY = '78'
const MONEY = '1.340'
const TEMP = '27°'
const CLOCK = '14:32'

type Size = readonly [number, number]
type Item = { readonly [key: string]: JsonValue }
type Anchor = 'left' | 'right' | 'center' | 'top' | 'bottom'

/** Art px to screen px. */
function s(x: number, y: number): number[] {
  return [pyRound(x * ART_PIXEL), pyRound(y * ART_PIXEL)]
}

function panel(x: number, y: number, w: number, h: number, preset = 'HUD', material = WOOD): Item {
  return { material, preset, at: s(x, y), size: s(w, h) }
}

function color(x: number, y: number, w: number, h: number, c: string): Item {
  return { color: c, at: s(x, y), size: s(w, h) }
}

function badgeDisc(x: number, y: number, d: number): Item {
  const values = {
    color: '@fruta',
    borderCorner: 24,
    borderDepth: 0,
    outline: true,
    outlineColor: '@contorno',
    edgeDark: 2,
    edgeWidth: 1,
  }
  return { material: 'plain', values, at: s(x, y), size: s(d, d) }
}

function icon(name: string, cx: number, cy: number): Item {
  return { icon: name, at: s(cx, cy), anchor: 'center', layer: 'interface' }
}

function text(t: string, x: number, y: number, anchor: Anchor = 'left', font = FONT_HUD): Item {
  return { text: t, font, at: s(x, y), anchor, layer: 'interface' }
}

/** Backdrop layers (panels) and items (icons, text) of one HUD screen. */
class Hud {
  readonly bg: Item[] = []
  readonly items: Item[] = []

  constructor(readonly size: Size) {}

  energy(x: number, cy: number, bar = 46): void {
    this.items.push(icon('energia', x + 6, cy))
    this.bg.push(
      color(x + 16, cy - 3, bar, 7, '@contorno'),
      color(x + 17, cy - 2, pyRound(bar * ENERGY_FILL), 5, '@hera'),
    )
    this.items.push(text(ENERGY, x + 20 + bar, cy))
  }

  money(x: number, cy: number): void {
    this.items.push(icon('moeda', x + 6, cy))
    this.items.push(text(MONEY, x + 16, cy))
  }

  weather(x: number, cy: number, day = ''): void {
    this.items.push(icon('sol-nuvem', x + 6, cy))
    this.items.push(text(TEMP, x + 18, cy))
    this.items.push(text((day ? day + ' ' : '') + CLOCK, x + 44, cy))
  }

  sideMenu(x: number, top: number, w: number, h: number, gap: number): void {
    SIDE.forEach(([ic, label, badge], i) => {
      const y = top + i * (h + gap)
      this.bg.push(panel(x, y, w, h))
      this.items.push(icon(ic, x + w / 2, y + 13))
      this.items.push(text(label, x + w / 2, y + h - 8, 'center'))
      if (badge) {
        this.bg.push(badgeDisc(x + w - 10, y - 4, 14))
        this.items.push(text(String(badge), x + w - 3, y + 3, 'center'))
      }
    })
  }

  hotbar(selected = 0): void {
    const n = HOTBAR.length
    const bw = BAR_PAD * 2 + n * SLOT + (n - 1) * SLOT_GAP
    const bx = Math.floor((this.size[0] - bw) / 2)
    const by = this.size[1] - MARGIN - (SLOT + BAR_PAD * 2)
    this.bg.push(panel(bx, by, bw, SLOT + BAR_PAD * 2))
    HOTBAR.forEach((ic, i) => {
      const x = bx + BAR_PAD + i * (SLOT + SLOT_GAP)
      if (i === selected) this.bg.push(color(x - 2, by + BAR_PAD - 2, SLOT + 4, SLOT + 4, '@palha'))
      this.bg.push(panel(x, by + BAR_PAD, SLOT, SLOT, 'Normal', SLOT_MAT))
      this.items.push(icon(ic, x + SLOT / 2, by + BAR_PAD + SLOT / 2))
    })
  }

  bubble(ic: string, cx: number, cy: number, material = WOOD): void {
    this.bg.push(panel(cx - BUBBLE / 2, cy - BUBBLE / 2, BUBBLE, BUBBLE, 'Bolha', material))
    this.items.push(icon(ic, cx, cy))
  }

  /** A label on the world. On paper: a paper tag, its near edge at x (anchor left/right) or centred on x. */
  label(t: string, x: number, cy: number, anchor: Anchor): void {
    if (anchor === 'left' || anchor === 'right' || anchor === 'center') {
      const w = t.length * GLYPH + LABEL_PAD
      const x0 = anchor === 'left' ? x : anchor === 'right' ? x - w : x - w / 2
      this.bg.push(panel(x0, cy - LABEL_H / 2, w, LABEL_H, 'Etiqueta', PAPER))
      this.items.push(text(t, x0 + w / 2, cy, 'center', FONT_LABEL))
    } else {
      this.items.push(text(t, x, cy, anchor))
    }
  }

  scene(id: string, label: string): Scene {
    return {
      id,
      label,
      mode: 'screen',
      size: s(...this.size),
      layers: ['interface'],
      background: this.bg,
      items: this.items,
    }
  }
}

// --- landscape (first test, wood bubbles) ---------------------------------------------------------------------
const LAND: Size = [480, 270]

function landscape(): Hud {
  const h = new Hud(LAND)
  const cy = MARGIN + BAR_H / 2
  h.bg.push(panel(MARGIN, MARGIN, 156, BAR_H))
  h.energy(MARGIN + 6, cy, 52)
  h.money(106, cy)
  const wx = LAND[0] - MARGIN - 120
  h.bg.push(panel(wx, MARGIN, 120, BAR_H))
  h.weather(wx + 6, cy, 'Sáb')
  h.sideMenu(LAND[0] - MARGIN - 42, 40, 42, 36, 4)
  h.hotbar()
  return h
}

/** One bubble of an arc: icon, label, bubble offset, label anchor, label offset. */
type ArcBubble = readonly [string, string, number, number, Anchor, number, number]

function landscapeArc(): Scene {
  const h = landscape()
  const [tx, ty] = [332, 88] // arc centre over the tree crown in mock-mundo
  const arc: readonly ArcBubble[] = [
    ['machado', 'Cortar', -27, -24, 'right', -42, -24],
    ['fruta', 'Frutas', 0, -34, 'bottom', 0, -50],
    ['lupa', 'Ver', 27, -24, 'left', 42, -24],
  ]
  for (const [ic, lab, dx, dy, la, lx, ly] of arc) {
    h.bubble(ic, tx + dx, ty + dy)
    h.label(lab, tx + lx, ty + ly, la)
  }
  return h.scene('hud-arco', 'HUD A: arco de bolhas (árvore)')
}

function landscapeSingle(): Scene {
  const h = landscape()
  const [wx, wy] = [250, 80]
  h.bubble('balde-agua', wx, wy)
  h.label('Tirar água', wx, wy - 16, 'bottom')
  return h.scene('hud-bolha', 'HUD A: bolha única (poço)')
}

// --- portrait (phone upright, world at 2x zoom, paper bubbles) -----------------------------------------------
const PORT: Size = [270, 480]
const WORLD_PIXEL = 6 // screen px per world art px on a 1080-wide phone: 180 world art px across (HUD: 4)
const LABEL_GAP = 4 // space between a bubble and its paper label

function portrait(): Hud {
  const h = new Hud(PORT)
  const cy = MARGIN + BAR_H / 2
  h.bg.push(panel(MARGIN, MARGIN, PORT[0] - 2 * MARGIN, BAR_H))
  h.energy(MARGIN + 6, cy, 44)
  h.money(104, cy)
  h.weather(166, cy)
  h.sideMenu(PORT[0] - MARGIN - 40, 38, 40, 36, 4)
  h.hotbar()
  return h
}

function portraitArc(): Scene {
  const h = portrait()
  const [tx, ty] = [142, 182] // arc centre over the tree crown (HUD art px)
  const r = 27
  const half = BUBBLE / 2 + LABEL_GAP
  const arc: readonly (readonly [string, string, number, number, 'left' | 'right' | 'top'])[] = [
    ['machado', 'Cortar', -r, -14, 'right'],
    ['fruta', 'Frutas', 0, -r - 7, 'top'],
    ['lupa', 'Ver', r, -14, 'left'],
  ]
  for (const [ic, lab, dx, dy, side] of arc) {
    const bx = tx + dx
    const by = ty + dy
    h.bubble(ic, bx, by, PAPER)
    if (side === 'top') h.label(lab, bx, by - half - LABEL_H / 2, 'center')
    else h.label(lab, side === 'right' ? bx - half : bx + half, by, side)
  }
  return h.scene('hud-retrato-arco', 'HUD retrato: arco de bolhas de papel (árvore)')
}

function portraitSingle(): Scene {
  const h = portrait()
  const [wx, wy] = [204, 298]
  h.bubble('balde-agua', wx, wy, PAPER)
  h.label('Tirar água', wx, wy - BUBBLE / 2 - LABEL_GAP - LABEL_H / 2, 'center')
  return h.scene('hud-retrato-bolha', 'HUD retrato: bolha única de papel (poço)')
}

// The world behind the portrait HUD, in world art px (180x320 = the portrait screen at WORLD_PIXEL). The map's
// north-west edge crosses the top left: tools/hud-compose.ts --edge 140 turns the ground past it black.
const WORLD: Size = [Math.floor((PORT[0] * ART_PIXEL) / WORLD_PIXEL), Math.floor((PORT[1] * ART_PIXEL) / WORLD_PIXEL)]
const WORLD_PIECES: readonly (readonly [string, number, number])[] = [
  ['cerca', 40, 140],
  ['cerca', 85, 118],
  ['arbusto', 150, 150],
  ['pinheiro', 20, 215],
  ['arvore', 95, 195],
  ['poco', 135, 255],
  ['barril', 50, 272],
  ['caixote', 64, 286],
]

function worldScenes(): Scene[] {
  const size = s(...WORLD)
  const ground: Scene = {
    id: 'mock-chao-retrato',
    label: 'Mock retrato: chão',
    mode: 'screen',
    size,
    layers: ['chao'],
    background: { material: 'grama', preset: 'Normal' },
    items: [],
  }
  const things: Scene = {
    id: 'mock-coisas-retrato',
    label: 'Mock retrato: coisas',
    mode: 'screen',
    size,
    layers: ['coisas'],
    items: WORLD_PIECES.map(([piece, x, y]) => ({
      piece,
      at: s(x, y),
      anchor: 'foot',
      layer: 'coisas',
      shadow: 'ground',
    })),
  }
  return [ground, things]
}

export function scenes(): Scene[] {
  return [landscapeArc(), landscapeSingle(), portraitArc(), portraitSingle(), ...worldScenes()]
}

if (isMain(import.meta.url)) {
  for (const scene of scenes()) {
    writeScene(scene)
    console.log('wrote', scene.id)
  }
}
