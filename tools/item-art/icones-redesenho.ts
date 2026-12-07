/**
 * Icons redrawn by hand at the project's density (32 px cells): what the extra pixels buy when a drawing is redrawn
 * instead of blown up (scales, fin rays, wood grain, a metal edge, a leaf's vein). Drawn in art px, so they replace
 * the icons of the same id that the other modules write: run this module last.
 * Usage: pnpm exec tsx tools/item-art/icons-build.ts ... icones-redesenho
 */
import { pyRound } from '../lib/pyFormat'
import type { Icon, ToolIcon } from './icons-build'
import { ART_PIXELS, Canvas, type Pixel } from './painter'

/** The redrawn icons' cell, in art px. */
const CELL = 32

/** Rows of a filled ellipse w x h ('#'); cut(i, j) -> true leaves a cell empty. */
function ellipse(w: number, h: number, cut?: (i: number, j: number) => boolean): string[] {
  const rows: string[] = []
  for (let i = 0; i < h; i++) {
    let r = ''
    for (let j = 0; j < w; j++) {
      const u = (j + 0.5 - w / 2) / (w / 2)
      const v = (i + 0.5 - h / 2) / (h / 2)
      r += u * u + v * v <= 1 && !(cut && cut(i, j)) ? '#' : '.'
    }
    rows.push(r)
  }
  return rows
}

/** Repaints one art px when there is something there and keep(p) says so. */
function repaint(c: Canvas, x: number, y: number, to: (p: Pixel) => Pixel | undefined): void {
  const p = c.px[y]?.[x]
  if (!p) return
  const q = to(p)
  if (q) c.px[y]![x] = q
}

function tilapia(): Canvas {
  const c = new Canvas(CELL, CELL, ART_PIXELS)
  // dorsal fin (spiny: rays in two tones), behind the body
  for (let k = 0; k < 10; k++) {
    const x = 9 + k * 1.4
    const top = 5 + Math.abs(k - 4) * 0.35
    for (let y = pyRound(top); y < 11; y++) c.dot(pyRound(x), y, 'ardosia', k % 2 ? -1 : -2)
  }
  // tail: a fan with rays, its edge red
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 6; j++) {
      if (Math.abs(i - 5.5) <= 1.5 + j * 0.9) c.dot(25 + j, 10 + i, 'ardosia', (i + (j > 2 ? 1 : 0)) % 2 ? -1 : -2)
    }
    if (Math.abs(i - 5.5) <= 5) c.dot(30, 10 + i, 'fruta', i % 3 ? 0 : -1)
  }
  // the body: a deep oval, lit from the upper left
  c.stamp(ellipse(24, 15), 3, 9, 'ardosia', { base: 0, light: 1, dark: 2, shadow: 1, grad: 1.2 })
  // belly: lighter, silvery
  for (let y = 17; y < 24; y++) {
    for (let x = 4; x < 26; x++) {
      const inBelly = (x - 14) ** 2 / 130 + (y - 25) ** 2 / 40 <= 1
      repaint(c, x, y, (p) => (p[0] === 'ardosia' && inBelly ? ['algodao', y > 21 ? -2 : -1] : undefined))
    }
  }
  // scales: small arcs in rows, offset every other row, on the upper body
  for (let y = 11; y < 20; y += 2) {
    for (let x = 9 + (Math.floor(y / 2) % 2) * 2; x < 25; x += 4) {
      for (const dx of [0, 1, 2]) {
        repaint(c, x + dx, y + (dx === 1 ? 0 : 1), (p) =>
          p[0] === 'ardosia' ? [p[0], Math.max(-4, p[1] - 1)] : undefined,
        )
      }
    }
  }
  // the dark bars of a tilapia, broken into the scales
  for (const bx of [11, 16, 21]) {
    for (let y = 11; y < 22; y++) {
      for (const X of [bx, bx + 1]) {
        repaint(c, X, y, (p) =>
          (y + X) % 3 && (p[0] === 'ardosia' || p[0] === 'algodao') ? ['ardosia', -3] : undefined,
        )
      }
    }
  }
  // gill cover: an arc behind the eye, lit on its front edge
  for (let y = 12; y < 22; y++) {
    const x = 8 + pyRound(1.6 * Math.sin(((y - 12) / 9) * Math.PI))
    c.dot(x, y, 'ardosia', -3).dot(x - 1, y, 'ardosia', 1)
  }
  // pectoral fin: a small fan of rays over the body
  const rays: readonly (readonly [number, number])[] = [
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [1, 2],
    [2, 3],
  ]
  rays.forEach(([dx, dy], k) => c.dot(11 + dx, 17 + dy, 'fruta', k % 2 ? -1 : -2))
  // mouth and the eye: dark ring, iris, a glint
  c.dot(3, 16, 'contorno', 0).dot(4, 16, 'ardosia', -3)
  for (let dx = -2; dx < 2; dx++) {
    for (let dy = -2; dy < 2; dy++)
      if (Math.abs(dx + 0.5) + Math.abs(dy + 0.5) <= 2.5) c.dot(6 + dx, 14 + dy, 'algodao', -1)
  }
  for (const [dx, dy] of [
    [-1, -1],
    [0, -1],
    [-1, 0],
    [0, 0],
  ] as const)
    c.dot(6 + dx, 14 + dy, 'contorno', 0)
  c.dot(5, 13, 'algodao', 3)
  return c
}

function tomate(): Canvas {
  const c = new Canvas(CELL, CELL, ART_PIXELS)
  // the fruit: a wide round, flattened, with lobes at the shoulder
  const cut = (i: number, j: number) => (i === 0 && [6, 7, 14, 15].includes(j)) || (i === 1 && [7, 14].includes(j))
  c.stamp(ellipse(22, 19, cut), 5, 9, 'fruta', { base: 0, light: 2, dark: 2, shadow: 1, grad: 1 })
  // the creases of the lobes, running down from the stem
  for (let y = 10; y < 18; y++) {
    for (const x of [10 + Math.floor((y - 10) / 4), 21 - Math.floor((y - 10) / 4)]) {
      repaint(c, x, y, (p) => ['fruta', Math.max(-4, p[1] - 1)])
    }
  }
  // a hard window glint and a softer reflected light at the bottom
  for (const [x, y] of [
    [10, 13],
    [11, 13],
    [10, 14],
    [11, 12],
    [12, 12],
  ] as const)
    c.dot(x, y, 'algodao', 1)
  for (const [x, y] of [
    [9, 15],
    [12, 14],
    [13, 12],
    [9, 16],
  ] as const)
    c.dot(x, y, 'fruta', 3)
  for (let x = 12; x < 20; x++) if (x % 2) c.dot(x, 26, 'laranja', -1)
  // the calyx: five pointed sepals laid star-wise, and the stem
  const sepals = [
    [-7, 2],
    [-5, -2],
    [0, 3],
    [5, -2],
    [7, 2],
  ] as const
  for (const [sx, sy] of sepals) {
    const n = Math.max(Math.abs(sx), Math.abs(sy), 2)
    for (let k = 0; k <= n; k++) {
      const x = 16 + pyRound((sx * k) / n)
      const y = 10 + pyRound((sy * k) / n)
      c.dot(x, y, 'grama', k < n / 2 ? 1 : 0)
      if (k < n - 1) c.dot(x, y + 1, 'folha', -1).dot(x + (sx >= 0 ? 1 : -1), y + 1, 'folha', -2)
    }
  }
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) c.dot(16 + dx, 10 + dy, 'folha', dx + dy < 0 ? 0 : -1)
  for (let y = 5; y < 10; y++) c.dot(16 + (y < 7 ? 1 : 0), y, 'folha', y > 6 ? 0 : 1)
  c.dot(17, 4, 'folha', -1).dot(16, 9, 'folha', -2)
  return c
}

function enxada(): Canvas {
  const c = new Canvas(CELL, CELL, ART_PIXELS)
  // the handle: a pole of wood three art px thick on the diagonal, lit on its upper edge, grain and knots
  for (let k = 0; k < 22; k++) {
    const x = 3 + k
    const y = 29 - k
    c.dot(x, y, 'madeira', 2)
      .dot(x + 1, y, 'madeira', k % 6 ? 0 : -2)
      .dot(x + 1, y + 1, 'madeira', -1)
    c.dot(x + 2, y + 1, 'madeira', -3)
  }
  // the blade: a wide plate across the handle's end, hanging down, worn bright at its cutting edge
  const blade = [
    '...#########.',
    '..###########',
    '.############',
    '#############',
    '#############',
    '#############',
    '############.',
    '###########..',
    '##########...',
    '#########....',
    '########.....',
    '#######......',
  ]
  c.stamp(blade, 14, 1, 'ferro', { base: 1, light: 1, dark: 2, shadow: 1, grad: 1.5 })
  blade.forEach((r, i) => c.dot(14 + r.indexOf('#'), 1 + i, 'algodao', -1))
  for (let x = 14; x < 21; x++) c.dot(x, 12, 'algodao', -2 + (x % 2))
  // the collar that holds it, and two rivets with their shadows
  const collar = [
    [25, 5, 1],
    [26, 5, 0],
    [25, 6, -1],
    [26, 6, -2],
    [24, 6, 0],
    [24, 7, -1],
  ] as const
  for (const [x, y, t] of collar) c.dot(x, y, 'madeira-escura', t)
  for (const [x, y] of [
    [20, 4],
    [23, 7],
  ] as const)
    c.dot(x, y, 'ferro', 3).dot(x + 1, y + 1, 'ferro', -3)
  for (const [x, y] of [
    [17, 6],
    [19, 9],
    [24, 3],
    [16, 9],
  ] as const)
    c.dot(x, y, 'ferro', 0) // pitting on the face
  return c
}

export const ICONS: readonly Icon[] = [
  ['peixe-tilapia', 'Tilápia', tilapia],
  ['tomate', 'Tomate', tomate],
]
export const TOOLS: readonly ToolIcon[] = [['ferramenta-enxada', 'Enxada', enxada, {}]]
