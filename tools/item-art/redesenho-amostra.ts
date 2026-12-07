/**
 * Batch 4 sample: one icon of each kind redrawn by hand at density 2, to judge the look before the rest.
 */
import type { Icon, ToolIcon } from './icons-build'
import {
  type Pt,
  ball,
  canvas,
  emboss,
  handle,
  line,
  nudge,
  polygonRows,
  put,
  repaint,
  toneOf,
  tube,
} from './icon-kit'
import type { Canvas } from './painter'

/** A frond of carrot-like leaves: a stem from `from` to `to` with leaflets on both sides. */
function frond(c: Canvas, from: Pt, to: Pt, front: boolean): void {
  line(from, to, (x, y, k, n) => {
    put(c, x, y, 'grama', front ? 0 : -2)
    if (k > n * 0.3 && k % 2 === 0) {
      const tone = front ? 1 : -1
      put(c, x - 1, y - 1, 'grama', tone)
      put(c, x + 1, y - 1, 'folha', tone - 1)
      put(c, x - 2, y - 1, 'grama', tone - 1)
      put(c, x + 2, y, 'folha', tone - 2)
    }
  })
  put(c, to[0], to[1] - 1, 'grama', front ? 2 : 0)
}

function cenoura(): Canvas {
  const c = canvas()
  frond(c, [20, 12], [17, 2], false)
  frond(c, [21, 12], [29, 5], false)
  frond(c, [21, 12], [24, 1], true)
  frond(c, [21, 13], [28, 10], true)
  const ridges: Pt[] = []
  tube(c, [5, 29], [20, 13], 0.8, 5, 'laranja', { range: 2, round: true }, (x, y, t, s) => {
    const ph = t * 7
    if (t > 0.15 && t < 0.92 && Math.abs(ph - Math.round(ph)) < 0.11 && s > -0.75 && s < 0.35) ridges.push([x, y])
  })
  for (const [x, y] of ridges) {
    nudge(c, x, y, -1)
    nudge(c, x - 1, y - 1, 1)
  }
  // the green shoulder where the leaves start
  for (const [x, y] of [
    [19, 13],
    [20, 13],
    [21, 13],
    [20, 14],
    [22, 14],
  ] as const)
    repaint(c, x, y, () => ['grama', -1])
  return c
}

function energia(): Canvas {
  const c = canvas()
  const bolt: Pt[] = [
    [19, 1],
    [7, 18],
    [15, 18],
    [10, 31],
    [26, 12],
    [17, 12],
    [23, 1],
  ]
  const { rows, at } = polygonRows(bolt)
  c.stamp(rows, at[0], at[1], 'milho', { base: 0, light: 2, dark: 2, shadow: 0 })
  line([19, 4], [12, 15], (x, y) => put(c, x, y, 'algodao', 2))
  line([17, 16], [14, 24], (x, y) => put(c, x, y, 'milho', 3))
  return c
}

function machado(): Canvas {
  const c = canvas()
  handle(c, [3, 29], [21, 9])
  const head: Pt[] = [
    [16, 5],
    [19, 2],
    [23, 4],
    [27, 1],
    [30, 2],
    [32, 9],
    [30, 16],
    [27, 15],
    [24, 10],
    [20, 10],
  ]
  const { rows, at } = polygonRows(head)
  c.stamp(rows, at[0], at[1], 'ferro', { base: 1, light: 1, dark: 2, shadow: 1, grad: 1.5 })
  // the cutting edge, ground bright, a bevel line behind it
  rows.forEach((r, i) => {
    const y = at[1] + i
    const x = at[0] + r.lastIndexOf('#')
    if (y >= 4 && y <= 16) {
      put(c, x, y, 'algodao', -1 + (y % 3 ? 0 : 1))
      nudge(c, x - 2, y, 1)
    }
  })
  // the eye's wedge and a worn spot
  put(c, 20, 6, 'madeira-escura', -1)
  put(c, 21, 7, 'madeira-escura', -2)
  for (const [x, y] of [
    [24, 8],
    [26, 11],
    [23, 6],
  ] as const)
    nudge(c, x, y, -1)
  return c
}

/** A log seen end-on: bark ring, growth rings, the pith and a check crack. */
function logEnd(c: Canvas, cx: number, cy: number, r: number): void {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const u = (x + 0.5 - cx) / r
      const v = (y + 0.5 - cy) / r
      const d = Math.hypot(u, v)
      if (d > 1) continue
      if (d > 0.78) {
        put(c, x, y, 'madeira-escura', toneOf([u / d, v / d, 0.3], x, y, { range: 2 }))
        continue
      }
      const ring = Math.floor(d * r * 0.75) % 2
      const shade = u + v > 0.55 ? -1 : u + v < -0.7 ? 1 : 0
      put(c, x, y, ring ? 'madeira' : 'palha', (ring ? 1 : 0) + shade)
    }
  }
  put(c, Math.floor(cx), Math.floor(cy), 'madeira', -1)
  line([cx + 0.5, cy + 0.5], [cx + r * 0.6, cy + r * 0.45], (x, y) => put(c, x, y, 'madeira-escura', -1))
}

function madeira(): Canvas {
  const c = canvas()
  logEnd(c, 16, 11, 7)
  logEnd(c, 9.5, 22, 7)
  logEnd(c, 22.5, 22, 7)
  return c
}

function moeda(): Canvas {
  const c = canvas()
  const [cx, cy, rx, ry] = [15, 16, 10, 12.5]
  ball(c, cx + 2, cy, rx, ry, 'milho', { base: -2, range: 1, dome: 0.2 })
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const d = Math.hypot(u, v)
      if (d > 1) continue
      // a raised rim: outward on its outer half, inward on its inner half; the face flat inside
      const n: [number, number, number] =
        d > 0.9 ? [u / d, v / d, 0.5] : d > 0.78 ? [-u / d, -v / d, 0.5] : [0, 0, 1]
      put(c, x, y, 'milho', toneOf(n, x, y, { range: 2 }))
    }
  }
  // the face's stamp: an inner raised ring and a diamond
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      const d = Math.hypot(u, v)
      if (d > 0.52 && d <= 0.62) put(c, x, y, 'milho', toneOf([-u / d, -v / d, 0.6], x, y, { range: 2 }))
    }
  }
  const diamond: Pt[] = []
  for (let y = cy - 5; y < cy + 5; y++)
    for (let x = cx - 4; x < cx + 4; x++)
      if (Math.abs(x + 0.5 - cx) / 3.5 + Math.abs(y + 0.5 - cy) / 4.5 <= 1) diamond.push([x, y])
  emboss(c, diamond, 'milho', 0, 2)
  put(c, 10, 8, 'algodao', 2)
  put(c, 9, 9, 'algodao', 1)
  return c
}

function lambari(): Canvas {
  const c = canvas()
  // the tail: forked, reddish, with rays
  const tail = (top: boolean): Pt[] =>
    top
      ? [
          [23, 15],
          [29, 8],
          [31, 9],
          [28, 16],
        ]
      : [
          [23, 17],
          [28, 16],
          [31, 23],
          [29, 24],
        ]
  for (const lobe of [true, false]) {
    const { rows, at } = polygonRows(tail(lobe))
    rows.forEach((r, i) =>
      [...r].forEach((ch, j) => {
        if (ch === '#') put(c, at[0] + j, at[1] + i, 'fruta', (i + j) % 3 ? -1 : 0)
      }),
    )
  }
  // dorsal and anal fins behind the body
  for (const [x, y, t] of [
    [14, 9, -1],
    [15, 9, -2],
    [15, 10, -2],
    [16, 10, -2],
    [17, 10, -3],
    [18, 21, -1],
    [19, 21, -2],
    [20, 21, -2],
    [17, 21, -1],
  ] as const)
    put(c, x, y, y < 16 ? 'ardosia' : 'algodao', t)
  // the body: slender, silver
  ball(c, 14, 16, 11, 5.5, 'ardosia', { base: 0, range: 2 })
  for (let y = 16; y < 22; y++) {
    for (let x = 3; x < 26; x++) {
      repaint(c, x, y, (p) => (p[0] === 'ardosia' ? ['algodao', y > 19 ? -2 : y > 17 ? -1 : 0] : undefined))
    }
  }
  // the silver side stripe, the spot behind the gill and the dark spot before the tail
  for (let x = 9; x < 24; x++) repaint(c, x, 15, () => ['algodao', 2])
  for (const [x, y] of [
    [10, 13],
    [11, 13],
    [10, 14],
    [11, 14],
    [22, 15],
    [23, 15],
    [22, 16],
    [23, 16],
    [24, 16],
  ] as const)
    put(c, x, y, 'contorno', 0)
  // the gill cover's arc
  for (let y = 13; y < 20; y++) put(c, 8 + Math.round(Math.sin(((y - 13) / 6) * Math.PI)), y, 'ardosia', -2)
  // the big eye with a glint, and the mouth
  for (const [x, y] of [
    [5, 14],
    [6, 14],
    [5, 15],
    [6, 15],
    [4, 15],
    [5, 13],
  ] as const)
    put(c, x, y, 'algodao', 1)
  put(c, 5, 14, 'contorno', 0)
  put(c, 6, 15, 'contorno', 0)
  put(c, 5, 15, 'contorno', 0)
  put(c, 6, 14, 'algodao', 3)
  put(c, 3, 17, 'ardosia', -3)
  return c
}

function paoDeQueijo(): Canvas {
  const c = canvas()
  // the plate: a shallow rim and its well
  ball(c, 16, 24, 15, 5.5, 'algodao', { base: 0, range: 1, dome: 0.25 })
  ball(c, 16, 23.5, 11, 3.5, 'algodao', { base: -1, range: 1, dome: 0.1 })
  const spots = (cx: number, cy: number): void => {
    for (const [dx, dy] of [
      [-2, -2],
      [1, -3],
      [2, 0],
      [-1, 1],
    ] as const)
      put(c, cx + dx, cy + dy, 'laranja', -1)
  }
  for (const [cx, cy] of [
    [16, 12],
    [10, 15],
    [22, 15],
    [16, 18],
    [10, 21],
    [22, 21],
  ] as const) {
    ball(c, cx, cy, 5.5, 5, 'palha', { base: 0, range: 2, glint: ['algodao', 1], shadow: 2 })
    spots(cx, cy)
  }
  return c
}

/** A seed packet: paper with a crimped top, a picture window and a band in the crop's colour. */
function packet(c: Canvas, band: string): void {
  for (let y = 3; y <= 29; y++) {
    for (let x = 7; x <= 24; x++) {
      const edge = x === 7 ? 1 : x === 24 ? -2 : x === 23 ? -1 : 0
      if (y <= 6) {
        if (y === 3 && x % 2) continue // the cut teeth
        put(c, x, y, 'algodao', (x % 2 ? -1 : -2) + (y === 4 ? 1 : 0) + Math.min(0, edge))
      } else if (y >= 25) put(c, x, y, band, (y === 25 ? 1 : 0) + edge)
      else put(c, x, y, 'algodao', edge + (y === 7 ? -2 : 0))
    }
  }
  for (let y = 9; y <= 23; y++) {
    for (let x = 9; x <= 22; x++) {
      const frame = y === 9 || y === 23 || x === 9 || x === 22
      put(c, x, y, 'algodao', frame ? (y === 23 || x === 22 ? 1 : -2) : 2)
    }
  }
}

function sementeCenoura(): Canvas {
  const c = canvas()
  packet(c, 'laranja')
  line([17, 14], [15, 11], (x, y) => put(c, x, y, 'grama', 0))
  line([17, 14], [20, 11], (x, y) => put(c, x, y, 'grama', -1))
  put(c, 18, 11, 'grama', 1)
  put(c, 14, 12, 'grama', 1)
  tube(c, [11, 21], [17, 15], 0.6, 2.6, 'laranja', { range: 2, round: true })
  return c
}

export const ICONS: readonly Icon[] = [
  ['cenoura', 'Cenoura', cenoura],
  ['energia', 'Energia', energia],
  ['madeira', 'Madeira', madeira],
  ['moeda', 'Réis', moeda],
  ['peixe-lambari', 'Lambari', lambari],
  ['prato-pao-de-queijo', 'Pão de queijo', paoDeQueijo],
  ['semente-cenoura', 'Semente de cenoura', sementeCenoura],
]
export const TOOLS: readonly ToolIcon[] = [['ferramenta-machado', 'Machado', machado, {}]]
