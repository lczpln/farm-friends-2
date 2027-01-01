/**
 * Goods, materials and tool icons redrawn by hand at density 2. Tools draw their metal in `ferro`, which each tier
 * swaps for its own metal (linked variants).
 */
import type { Icon, ToolIcon, ToolTiers, VariantIcon } from './icons-build'
import {
  type Pt,
  ball,
  box,
  canvas,
  handle,
  inPolygon,
  line,
  nudge,
  polygonRows,
  put,
  repaint,
  tiltedBall,
  toneOf,
  tube,
  speck,
} from './icon-kit'
import { vessel } from './louca'
import type { Canvas } from './painter'

/** A faceted rock: a polygon lit per facet (each facet's tone from its own normal), with a contact line. */
function rock(c: Canvas, outline: readonly Pt[], family: string, base: number, ridge: Pt): void {
  const { rows, at } = polygonRows(outline)
  const mine = new Set<string>()
  rows.forEach((r, i) =>
    [...r].forEach((ch, j) => {
      if (ch !== '#') return
      const x = at[0] + j
      const y = at[1] + i
      // facets: the side of the ridge point decides which way the face turns
      const dx = x + 0.5 - ridge[0]
      const dy = y + 0.5 - ridge[1]
      const n: [number, number, number] = [dx > 0 ? 0.6 : -0.6, dy > 0 ? 0.6 : -0.5, 0.6]
      put(c, x, y, family, toneOf(n, x, y, { base, range: 2, dither: false }))
      mine.add(`${x},${y}`)
    }),
  )
  // lit and shaded rims
  for (const key of mine) {
    const [x, y] = key.split(',').map(Number) as [number, number]
    if (!mine.has(`${x - 1},${y}`) || !mine.has(`${x},${y - 1}`)) nudge(c, x, y, 1)
    else if (!mine.has(`${x + 1},${y}`) || !mine.has(`${x},${y + 1}`)) nudge(c, x, y, -1)
  }
}

/** A mound of loose stuff (sand, flour): a low dome, grainy. */
function mound(c: Canvas, cx: number, base: number, rx: number, h: number, family: string, tone: number): void {
  ball(c, cx, base, rx, h, family, { base: tone, range: 2, cut: (_x, y) => y >= base })
  for (let y = base - h; y < base; y++)
    for (let x = cx - rx; x <= cx + rx; x++) if (speck(x, y, 1, 4)) nudge(c, x, y, speck(x, y, 2, 2) ? 1 : -1)
}

/** An open burlap sack showing its contents on top. */
function sack(c: Canvas, contents: string, tone: number): void {
  const [cx, top, rx, bottom] = [16, 11, 12, 29]
  for (let y = top; y <= bottom; y++) {
    for (let x = cx - rx - 1; x <= cx + rx + 1; x++) {
      const v = (y - top) / (bottom - top)
      const w = rx * (0.92 + 0.12 * Math.sin(v * Math.PI)) - (v > 0.85 ? (v - 0.85) * 12 : 0)
      const u = (x + 0.5 - cx) / w
      if (Math.abs(u) > 1) continue
      const t = toneOf([u, v > 0.8 ? 0.5 : 0, 0.8], x, y, { base: 0, range: 2 })
      put(c, x, y, 'capacho', t + ((x + y) % 2 ? 0 : -1) + (y % 3 === 0 ? -1 : 0))
    }
  }
  // the rolled-down hem and the contents heaped in the mouth
  ball(c, cx, top + 1, rx + 0.5, 3, 'capacho', { base: 1, range: 1, dome: 0.3 })
  ball(c, cx, top, rx - 1.5, 2.2, contents, { base: tone - 1, range: 1, dome: 0.2 })
  mound(c, cx, top + 1, rx - 3, 5, contents, tone)
  for (let x = cx - rx + 2; x <= cx + rx - 2; x += 2) put(c, x, top + 3, 'capacho', -2)
}

function areia(): Canvas {
  const c = canvas()
  mound(c, 16, 26, 14, 11, 'palha', 1)
  return c
}

/** An ingot: a trapezoid block, wider at the base, lit on its top. */
function ingot(c: Canvas, x: number, y: number, family: string): void {
  const top: Pt[] = [
    [x + 3, y],
    [x + 19, y],
    [x + 22, y + 4],
    [x, y + 4],
  ]
  const side: Pt[] = [
    [x, y + 4],
    [x + 22, y + 4],
    [x + 22, y + 9],
    [x, y + 9],
  ]
  for (const [poly, tone] of [
    [top, 1],
    [side, -1],
  ] as const) {
    const { rows, at } = polygonRows(poly)
    rows.forEach((r, i) =>
      [...r].forEach((ch, j) => ch === '#' && put(c, at[0] + j, at[1] + i, family, tone + (j === 0 ? 1 : 0))),
    )
  }
  line([x + 4, y + 1], [x + 17, y + 1], (px, py) => put(c, px, py, family, 3))
}

/** Ingot sizes in the iso view (art px): length runs down-right, width down-left, the top face is inset and raised. */
const BAR = { length: 10, width: 4.5, height: 5, inset: 1.3 } as const

/** A ground point of the bar (length, width, height) on the 2:1 iso screen, from the bar's back corner. */
function isoAt(cx: number, cy: number, x: number, y: number, z: number): Pt {
  return [cx + (x - y) * 2, cy + (x + y) - z]
}

/**
 * A smelted bar seen in the iso view (#172): a trapezoid block, its top face smaller than its foot. Light from the upper
 * left: top brightest, the down-left face lit, the down-right face in shade; a gleam along the top's near edge.
 */
function isoBar(family: string): Canvas {
  const c = canvas()
  const { length: L, width: W, height: H, inset: i } = BAR
  const [cx, cy] = [17, 9]
  const at = (x: number, y: number, z: number) => isoAt(cx, cy, x, y, z)
  const top = [at(i, i * 0.6, H), at(L - i, i * 0.6, H), at(L - i, W - i * 0.6, H), at(i, W - i * 0.6, H)]
  const faces: [Pt[], number][] = [
    [[at(L, 0, 0), at(L, W, 0), top[2]!, top[1]!], -2],
    [[at(0, W, 0), at(L, W, 0), top[2]!, top[3]!], 0],
    [top, 1],
  ]
  for (const [poly, tone] of faces) {
    const { rows, at: o } = polygonRows(poly)
    rows.forEach((r, row) => [...r].forEach((ch, col) => ch === '#' && put(c, o[0] + col, o[1] + row, family, tone)))
  }
  // a gleam across the top, and the lit edge where the top meets the lit face
  line(at(i + 2, i * 0.6 + 0.6, H), at(i + 4.5, W - i * 0.6 - 0.4, H), (x, y) => put(c, x, y, family, 3))
  line(top[3]!, top[2]!, (x, y) => put(c, x, y, family, 3))
  return c
}

/** Bars smelted from the mine's ores: copper is the base, silver and gold swap its metal (the tool tiers' colours). */
const BAR_METALS = {
  prata: ['Barra de prata', { madeira: 'agua-brilho' }],
  ouro: ['Barra de ouro', { madeira: 'milho' }],
} as const

/** The mine's ores (item ids `minerio-<metal>`, shared mine/ores.ts): the same metals as the bars. */
const ORE_METALS = {
  cobre: ['Minério de cobre', { ardosia: 'laranja' }],
  prata: ['Minério de prata', { ardosia: 'agua-brilho', couve: 'algodao' }],
  ouro: ['Minério de ouro', { ardosia: 'milho', couve: 'janela' }],
} as const

function barraDeFerro(): Canvas {
  const c = canvas()
  ingot(c, 3, 18, 'ferro')
  ingot(c, 7, 9, 'ferro')
  return c
}

function cafeTorrado(): Canvas {
  const c = canvas()
  sack(c, 'madeira-escura', 0)
  // roasted beans on top: ovals with their crease
  for (const [x, y] of [
    [12, 7],
    [17, 6],
    [21, 8],
    [15, 9],
  ] as const) {
    tiltedBall(c, x, y, 2.2, 1.5, 0.5, 'madeira-escura', { base: 0, range: 2 })
    put(c, x, y, 'contorno', 0)
  }
  return c
}

function cal(): Canvas {
  const c = canvas()
  sack(c, 'algodao', 1)
  return c
}

function farinha(): Canvas {
  const c = canvas()
  sack(c, 'palha', 1)
  return c
}

function fuba(): Canvas {
  const c = canvas()
  sack(c, 'milho', 0)
  return c
}

function calcario(): Canvas {
  const c = canvas()
  rock(
    c,
    [
      [4, 24],
      [7, 12],
      [15, 6],
      [24, 9],
      [29, 18],
      [26, 27],
      [10, 28],
    ],
    'algodao',
    -1,
    [15, 15],
  )
  // the layered lines of sediment
  line([7, 17], [27, 21], (x, y) => nudge(c, x, y, -1))
  line([6, 22], [26, 25], (x, y) => nudge(c, x, y, -1))
  return c
}

function capim(): Canvas {
  const c = canvas()
  // a sheaf of cut grass, fanned at the top, tied in the middle
  for (let k = 0; k < 13; k++) {
    const x0 = 14 + (k % 5) * 0.8
    const top: Pt = [4 + k * 2, 3 + Math.abs(k - 6) * 0.7]
    const bottom: Pt = [12 + k * 0.7, 29]
    line(top, [x0, 17], (x, y) => put(c, x, y, k % 3 ? 'palha' : 'grama', k % 2 ? 0 : -1))
    line([x0, 17], bottom, (x, y) => put(c, x, y, 'palha', k % 2 ? -1 : -2))
  }
  box(c, 12, 16, 10, 3, 1, 'madeira', { base: 0 })
  return c
}

function carvao(): Canvas {
  const c = canvas()
  const lumps: readonly (readonly [readonly Pt[], Pt])[] = [
    [
      [
        [6, 14],
        [12, 8],
        [19, 10],
        [20, 17],
        [11, 19],
      ],
      [13, 13],
    ],
    [
      [
        [16, 14],
        [24, 10],
        [29, 16],
        [27, 22],
        [18, 21],
      ],
      [23, 15],
    ],
    [
      [
        [3, 22],
        [9, 17],
        [17, 19],
        [18, 27],
        [8, 28],
      ],
      [11, 22],
    ],
    [
      [
        [16, 24],
        [22, 20],
        [28, 23],
        [26, 29],
        [18, 29],
      ],
      [22, 24],
    ],
  ]
  for (const [poly, ridge] of lumps) rock(c, poly, 'ardosia', -3, ridge)
  for (let y = 8; y < 29; y++)
    for (let x = 3; x < 29; x++) if (speck(x, y, 4, 13)) repaint(c, x, y, (p) => [p[0], p[1] + 3])
  return c
}

/** A glass jar with contents, a cloth lid tied with string. */
function jar(c: Canvas, contents: string, tone: number, cloth: string): void {
  const [cx, top, rx, bottom] = [16, 9, 10, 29]
  for (let y = top; y <= bottom; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      if (Math.abs(u) > 1 || (y > bottom - 2 && Math.abs(u) > 0.85)) continue
      const glass = y < top + 4
      put(c, x, y, glass ? 'agua' : contents, toneOf([u, 0, 0.8], x, y, { base: glass ? 2 : tone, range: 2 }))
    }
  }
  // the glass's shine: a pale stripe down the left
  for (let y = top + 1; y < bottom - 2; y++) put(c, cx - rx + 2, y, 'algodao', y % 4 ? 1 : 0)
  // the cloth over the lid, checked, and its string
  for (let y = top - 5; y <= top + 2; y++) {
    for (let x = cx - rx - 2; x <= cx + rx + 2; x++) {
      const u = Math.abs(x + 0.5 - cx) / (rx + 2)
      if (u > 1 || (y > top - 1 && u < 0.85 && (x + y) % 3 === 0) || (y === top + 2 && (x + y) % 2)) continue
      if (y < top - 3 && u > 0.8) continue
      put(c, x, y, (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? cloth : 'algodao', y < top - 2 ? 1 : 0)
    }
  }
  line([cx - rx - 1, top], [cx + rx + 1, top], (x, y) => put(c, x, y, 'palha', -1))
}

function doceDeLeite(): Canvas {
  const c = canvas()
  jar(c, 'madeira', 1, 'fruta')
  return c
}

function mel(): Canvas {
  const c = canvas()
  jar(c, 'milho', 0, 'palha')
  // a wooden dipper leaning in
  line([18, 6], [27, 0], (x, y) => {
    put(c, x, y, 'madeira', 1)
    put(c, x + 1, y, 'madeira', -1)
  })
  return c
}

function la(): Canvas {
  const c = canvas()
  // a ball of wool: a fluffy round wound in strands that curve around it, a loose end curling away
  const [cx, cy, r] = [15, 16, 11]
  ball(c, cx, cy, r, r, 'algodao', { base: 0, range: 2 })
  // the strands: arcs that bend with the ball (meridians turned a little), dark with a lit edge beside them
  const tilt = 0.55
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const qx = (x + 0.5 - cx) / r
      const qy = (y + 0.5 - cy) / r
      const u = qx * Math.cos(tilt) + qy * Math.sin(tilt)
      const v = -qx * Math.sin(tilt) + qy * Math.cos(tilt)
      if (u * u + v * v >= 0.92) continue
      const m = (u / Math.sqrt(1 - v * v)) * 2.6 // which strand, curved like a meridian
      const f = m - Math.floor(m)
      if (f < 0.32) nudge(c, x, y, f < 0.16 ? -2 : -1)
      else if (f > 0.86) nudge(c, x, y, 1)
    }
  }
  // the loose end trailing off the ball
  line([23, 25], [26, 27], (x, y) => put(c, x, y, 'algodao', -1))
  line([27, 27], [30, 26], (x, y) => put(c, x, y, 'algodao', -1))
  return c
}

function leite(): Canvas {
  const c = canvas()
  // a metal milk churn: a shoulder, a neck with a lid, two handles
  tube(c, [16, 14], [16, 29], 10, 10, 'ardosia', { base: 1, range: 2 })
  ball(c, 16, 14, 10, 4, 'ardosia', { base: 1, range: 2, cut: (_x, y) => y > 14 })
  tube(c, [16, 4], [16, 11], 5, 5, 'ardosia', { base: 1, range: 2 })
  ball(c, 16, 4, 6, 2.2, 'ardosia', { base: 2, range: 1, dome: 0.3 })
  for (const y of [20, 27]) for (let x = 6; x <= 26; x++) if (c.px[y]?.[x]) nudge(c, x, y, -1)
  for (const x of [5, 27]) for (const y of [15, 16, 17]) put(c, x, y, 'ardosia', y === 15 ? 1 : -1)
  return c
}

function leiteDeCabra(): Canvas {
  const c = canvas()
  // a glass bottle of milk with a cork
  tube(c, [16, 15], [16, 29], 8, 8, 'algodao', { base: 1, range: 2 })
  ball(c, 16, 15, 8, 5, 'algodao', { base: 1, range: 2, cut: (_x, y) => y > 15 })
  tube(c, [16, 4], [16, 11], 3, 3, 'agua', { base: 2, range: 1 })
  tube(c, [16, 1], [16, 4], 2.5, 2.5, 'palha', { base: 0, range: 1 })
  for (let y = 12; y < 28; y++) put(c, 11, y, 'algodao', 3)
  return c
}

/**
 * Raw ore (#188): a stone lump with nuggets of `metal` broken through its lit top, a glint on each and two pixels of
 * `accent` (copper's green patina, silver's white point, gold's cream top, iron's rust), as the rocks' ore stamps.
 */
function oreLump(metal: string, accent: string): Canvas {
  const c = canvas()
  rock(
    c,
    [
      [4, 21],
      [8, 11],
      [16, 7],
      [26, 10],
      [29, 20],
      [22, 27],
      [10, 27],
    ],
    'pedra',
    1,
    [16, 15],
  )
  const nuggets: readonly (readonly Pt[])[] = [
    [
      [8, 15],
      [11, 11],
      [16, 10],
      [18, 14],
      [14, 18],
      [9, 18],
    ],
    [
      [18, 18],
      [22, 14],
      [26, 16],
      [25, 21],
      [20, 22],
    ],
    [
      [11, 22],
      [14, 20],
      [16, 23],
      [13, 25],
    ],
  ]
  for (const n of nuggets) rock(c, n, metal, 0, [n[1]![0] + 1, n[1]![1] + 2])
  for (const [x, y] of [
    [11, 13],
    [12, 13],
    [22, 16],
    [13, 21],
  ] as const)
    put(c, x, y, 'algodao', 3)
  for (const [x, y] of [
    [16, 14],
    [25, 19],
  ] as const)
    put(c, x, y, accent, 0)
  return c
}

/** The ores' base: a plain grey vein (`ardosia`) with a touch of `couve`, which the variants swap per metal. */
function minerio(): Canvas {
  return oreLump('ardosia', 'couve')
}

/** Iron ore, of the same family as the mine's ores: a blue-grey vein with rust. */
function minerioDeFerro(): Canvas {
  return oreLump('ardosia', 'madeira')
}

function ouro(): Canvas {
  const c = canvas()
  rock(
    c,
    [
      [5, 19],
      [9, 12],
      [16, 10],
      [24, 12],
      [28, 18],
      [22, 24],
      [11, 24],
    ],
    'milho',
    0,
    [15, 16],
  )
  for (const [x, y] of [
    [11, 14],
    [12, 14],
    [18, 13],
    [22, 16],
  ] as const)
    put(c, x, y, 'algodao', 3)
  return c
}

function ovo(): Canvas {
  const c = canvas()
  tiltedBall(c, 12, 15, 7.5, 9.5, -0.3, 'algodao', { base: 1, range: 2, glint: ['algodao', 3] })
  tiltedBall(c, 21, 20, 7, 8.5, 0.25, 'palha', { base: 1, range: 2, glint: ['algodao', 2], shadow: 2 })
  return c
}

function pedra(): Canvas {
  const c = canvas()
  rock(
    c,
    [
      [3, 23],
      [7, 13],
      [15, 8],
      [25, 10],
      [29, 20],
      [24, 27],
      [8, 28],
    ],
    'pedra',
    0,
    [15, 17],
  )
  for (let y = 8; y < 29; y++) for (let x = 3; x < 30; x++) if (speck(x, y, 3, 11)) nudge(c, x, y, -1)
  return c
}

function quartzo(): Canvas {
  const c = canvas()
  // a cluster of six-sided crystals on a bit of rock
  rock(
    c,
    [
      [3, 27],
      [8, 22],
      [24, 22],
      [29, 27],
      [26, 30],
      [6, 30],
    ],
    'pedra',
    0,
    [16, 26],
  )
  const crystal = (base: Pt, tip: Pt, w: number, tone: number) => {
    const [dx, dy] = [tip[0] - base[0], tip[1] - base[1]]
    const len = Math.hypot(dx, dy)
    const [ux, uy, px, py] = [dx / len, dy / len, -dy / len, dx / len]
    const h = w / 2
    const shoulder = len - w * 0.9
    const at = (a: number, b: number): Pt => [base[0] + ux * a + px * b, base[1] + uy * a + py * b]
    // two long faces (lit and shaded) meeting at the middle edge, and the pointed tip
    const faces: readonly (readonly [readonly Pt[], number])[] = [
      [[at(0, -h), at(shoulder, -h), at(len, 0), at(0, 0)], tone + 1],
      [[at(0, 0), at(len, 0), at(shoulder, h), at(0, h)], tone - 1],
    ]
    for (const [poly, t] of faces) {
      const { rows, at: o } = polygonRows(poly)
      rows.forEach((r, i) => [...r].forEach((ch, j) => ch === '#' && put(c, o[0] + j, o[1] + i, 'algodao', t)))
    }
    line(base, tip, (x, y) => put(c, x, y, 'agua', 3))
  }
  crystal([10, 26], [5, 9], 6, 0)
  crystal([22, 26], [27, 10], 6, -1)
  crystal([16, 27], [16, 2], 8, 1)
  return c
}

function queijoMinas(): Canvas {
  const c = canvas()
  // a wheel of fresh cheese: a squat cylinder, its top marked by the basket
  const [cx, top, rx, ry, h] = [16, 13, 13, 5.5, 9]
  for (let y = Math.floor(top - ry); y <= top + h + ry; y++) {
    for (let x = cx - rx; x <= cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      const vt = (y + 0.5 - top) / ry
      const vb = (y + 0.5 - top - h) / ry
      if (u * u + vt * vt <= 1) put(c, x, y, 'algodao', (vt < -0.4 ? 2 : 1) + ((x + y) % 4 === 0 ? -1 : 0))
      else if (y + 0.5 >= top && (y + 0.5 <= top + h || u * u + vb * vb <= 1))
        put(c, x, y, 'palha', toneOf([u, 0, 0.8], x, y, { base: 1, range: 2 }) + (y % 3 === 0 ? -1 : 0))
    }
  }
  return c
}

/** The jar the mayonnaise machine fills (#955): its red lid and an egg on the label. */
function maionese(): Canvas {
  const c = canvas()
  const [cx, rx] = [16, 10]
  for (let y = 8; y <= 29; y++)
    for (let x = cx - rx; x < cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      const bottom = 27 + 2.4 * Math.sqrt(1 - u * u)
      const shoulder = y < 11 ? (11 - y) * 0.1 : 0
      if (y > bottom || Math.abs(u) > 1 - shoulder) continue
      const glass = y > bottom - 1.4
      if (glass) put(c, x, y, 'agua-brilho', u < 0 ? 2 : 0)
      else put(c, x, y, u < 0.85 ? 'milho' : 'palha', u < -0.55 ? 3 : u < 0.5 ? 2 : 1)
    }
  line([8, 13], [8, 23], (x, y) => put(c, x, y, 'algodao', y === 20 ? 1 : 3))
  for (let y = 14; y < 25; y++)
    for (let x = 11; x < 22; x++) put(c, x, y, 'algodao', y === 24 || x === 21 ? 0 : y === 14 || x === 11 ? 1 : 3)
  ball(c, 16.4, 19.5, 3.4, 4.2, 'milho', { base: 0, range: 1 })
  for (let y = 2; y <= 9; y++)
    for (let x = cx - rx; x < cx + rx; x++) {
      const u = (x + 0.5 - cx) / rx
      const top = ((y + 0.5 - 4.5) / 2.5) ** 2 + u * u <= 1
      const curve = 2.5 * Math.sqrt(1 - u * u)
      if (top) put(c, x, y, 'fruta', u < 0.2 ? 2 : 1)
      else if (y > 4 && y < 7 + curve) put(c, x, y, 'fruta', toneOf([u, 0, 0.8], x, y, { base: -1, range: 2 }))
    }
  return c
}

/** The mayonnaise machine (#955), drawn for its size from the scene's camera: table, big bowl, whisk and crank. */
function maioneseira(): Canvas {
  const c = canvas()
  const [cx, top, half] = [15, 20.5, 13]
  for (const [x, y, tone] of [
    [3, 22, 1],
    [23, 22, -1],
    [13, 25, 0],
  ] as const)
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 5; j++) put(c, x + k, y + j, 'madeira-escura', k < 2 ? tone : tone - 1)
  // the table's top, a diamond, and its two edges
  for (let x = cx - half; x < cx + half; x++) {
    const reach = (half - Math.abs(x + 0.5 - cx)) / 2
    for (let y = Math.ceil(top - reach - 0.5); y + 0.5 <= top + reach + 2; y++)
      put(c, x, y, 'madeira', y + 0.5 > top + reach ? (x < cx ? 0 : -2) : x < cx ? 2 : 1)
  }
  // the stand at the back and the arm that comes over the bowl from it
  for (let y = 6; y < 19; y++) for (let x = 20; x < 23; x++) put(c, x, y, 'ferro', x === 20 ? 0 : -2)
  for (let k = 0; k < 14; k++) {
    const [x, y] = [23 - k, 1 + (k >> 1)]
    for (let j = 0; j < 6; j++) put(c, x, y + j, 'madeira', j < 2 ? 3 : j < 5 ? 0 : -1)
  }
  line([21, 7], [26, 10], (x, y) => {
    put(c, x, y, 'ferro', 3)
    put(c, x, y + 1, 'ferro', 0)
  })
  ball(c, 20, 7, 2.6, 2.6, 'ferro', { base: 2, range: 1 })
  ball(c, 27, 10.5, 2.4, 2.4, 'fruta', { base: 0, range: 2 })
  const [bx, by, rx, ry] = [12, 15.5, 9.5, 4.2]
  vessel(c, {
    at: [bx, by],
    rx,
    ry,
    depth: 8.5,
    family: 'algodao',
    base: 0,
    fill: (x, y, u) => put(c, x, y, 'milho', u > 0.6 ? 1 : 2),
  })
  // its blue rim, whole all the way round
  for (let y = 10; y <= 20; y++)
    for (let x = 1; x <= 23; x++) {
      const [u, v] = [x + 0.5 - bx, y + 0.5 - by]
      if ((u / rx) ** 2 + (v / ry) ** 2 <= 1 && (u / (rx - 1.3)) ** 2 + (v / (ry - 1.1)) ** 2 > 1)
        put(c, x, y, 'agua', u < -5 || v < 0 ? 1 : 0)
    }
  // the whisk: its rod down from the arm, the wires gathered at it
  for (let y = 9; y < 13; y++) for (const x of [11, 12]) put(c, x, y, 'ferro', x === 11 ? 1 : -1)
  for (const [y, wide] of [
    [13, 1],
    [14, 2],
    [15, 3],
    [16, 3],
    [17, 2],
  ] as const)
    for (const [x, tone] of [
      [11 - wide, 0],
      [11, -1],
      [12, -2],
      [12 + wide, -1],
    ] as const)
      put(c, x, y, 'ferro', tone)
  return c
}

function rapadura(): Canvas {
  const c = canvas()
  box(c, 4, 13, 19, 13, 6, 'madeira', {
    base: 0,
    texture: (face, x, y) => (speck(x, y, face === 'top' ? 1 : 5, 5) ? (face === 'top' ? 1 : -1) : 0),
  })
  return c
}

function tabua(): Canvas {
  const c = canvas()
  for (const [y, tone] of [
    [9, 0],
    [16, 1],
    [23, 0],
  ] as const)
    box(c, 3 + (y === 16 ? 2 : 0), y, 22, 4, 4, 'madeira', {
      base: tone,
      texture: (face, x, yy) =>
        face === 'front' && (x * 3 + yy * 7) % 11 === 0 ? -1 : face === 'top' && x % 7 === 0 ? -1 : 0,
    })
  return c
}

function telha(): Canvas {
  const c = canvas()
  // two clay roof tiles, arched, going back up and right; the front one's cut edge shows its thickness
  for (const [cx, cy] of [
    [18, 13],
    [11, 24],
  ] as const) {
    const [outer, inner, depth] = [8, 6, 9]
    for (let k = depth; k >= 0; k--) {
      for (let a = Math.PI; a <= Math.PI * 2 + 0.01; a += 0.04) {
        const x = Math.round(cx + Math.cos(a) * outer + k * 0.8)
        const y = Math.round(cy + Math.sin(a) * outer * 0.85 - k * 0.6)
        put(
          c,
          x,
          y,
          'telhado',
          toneOf([Math.cos(a), Math.sin(a), 0.5], x, y, { base: 1, range: 2 }) + (k === depth ? 1 : 0),
        )
      }
    }
    for (let y = cy - outer; y <= cy; y++) {
      for (let x = cx - outer; x <= cx + outer; x++) {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) / 0.85)
        if (d <= outer && d > inner) put(c, x, y, 'tijolo', 0)
        else if (d <= inner) put(c, x, y, 'telhado', -3)
      }
    }
  }
  return c
}

function tijolo(): Canvas {
  const c = canvas()
  const tex = (face: 'top' | 'front' | 'side', x: number, y: number): number => (speck(x, y, face.length, 13) ? -1 : 0)
  box(c, 3, 20, 19, 7, 5, 'tijolo', { base: 1, texture: tex })
  box(c, 7, 11, 19, 7, 5, 'tijolo', { base: 1, texture: tex })
  return c
}

function vidro(): Canvas {
  const c = canvas()
  // a sheet of glass leaning, its edge green, reflections across it
  const pane: Pt[] = [
    [9, 4],
    [28, 4],
    [23, 28],
    [4, 28],
  ]
  const { rows, at } = polygonRows(pane)
  rows.forEach((r, i) =>
    [...r].forEach((ch, j) => {
      if (ch !== '#') return
      const x = at[0] + j
      const y = at[1] + i
      const edge =
        !inPolygon(pane, x - 0.5, y + 0.5) || !inPolygon(pane, x + 1.5, y + 0.5) || i === 0 || i === rows.length - 1
      put(c, x, y, edge ? 'couve' : 'agua', edge ? 1 : 2 + (i < 6 ? 1 : 0))
    }),
  )
  for (const [a, b] of [
    [
      [12, 22],
      [20, 8],
    ],
    [
      [15, 23],
      [21, 13],
    ],
  ] as const)
    line(a, b, (x, y) => put(c, x, y, 'algodao', 2))
  return c
}

function madeira(): Canvas {
  const c = canvas()
  const logEnd = (cx: number, cy: number, r: number): void => {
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
  logEnd(16, 11, 7)
  logEnd(9.5, 22, 7)
  logEnd(22.5, 22, 7)
  return c
}

/** The stump of a felled tree, squat as the one on the ground: its cut on top, bark furrows and a root to each side. */
const STUMP = {
  cut: { cx: 16, cy: 9, rx: 9, ry: 4.6 },
  /** Of the cut's radius: the bark round it, and the ring round the heart. */
  bark: 0.84,
  ring: { from: 0.44, to: 0.62 },
  /** A little left of the middle, or the closed ring round it reads as an eye. */
  heart: { x: 14, y: 8, size: 2 },
  /** The trunk stands on a round foot this deep. */
  foot: { y: 22, depth: 5 },
  /** From inside the trunk out to the tip, thick to thin; the second piece lies on the ground. */
  roots: [
    { from: [10, 20], knee: [6, 23.5], tip: [2.5, 25.5], radii: [3.4, 2.2, 1.2], tone: 1 },
    { from: [22, 20], knee: [26, 24], tip: [29.5, 27], radii: [3.4, 2.4, 1.2], tone: -1 },
  ],
  /** Furrows of the bark, top to bottom. */
  furrows: [
    [
      [10, 15],
      [9, 21],
    ],
    [
      [15, 16],
      [15, 19],
    ],
    [
      [18, 18],
      [19, 23],
    ],
    [
      [22, 14],
      [23, 21],
    ],
  ],
} as const

function toco(): Canvas {
  const c = canvas()
  const { cut, bark, ring, heart, foot, roots, furrows } = STUMP
  for (const { from, knee, tip, radii, tone } of roots) {
    tube(c, knee, tip, radii[1], radii[2], 'madeira-escura', { base: tone, dither: false, round: true })
    tube(c, from, knee, radii[0], radii[1], 'madeira-escura', { base: tone, dither: false, round: true })
  }
  for (let x = cut.cx - cut.rx; x < cut.cx + cut.rx; x++) {
    const across = (x + 0.5 - cut.cx) / cut.rx
    const front = Math.sqrt(1 - across * across)
    const tone = toneOf([across, 0.15, front], x, 0, { base: 1, dither: false })
    for (let y = cut.cy; y < foot.y + foot.depth * front; y++) put(c, x, y, 'madeira-escura', tone)
  }
  // The root on the shaded side is lit along its top edge only.
  for (let x = cut.cx + cut.rx; x < c.W; x++) {
    const top = c.px.findIndex((row) => row[x])
    if (top >= 0) nudge(c, x, top, 1)
  }
  // The lit edge of the bark, down to where the root leaves it.
  line([cut.cx - cut.rx, cut.cy + 2], [cut.cx - cut.rx, foot.y - 5], (x, y) => nudge(c, x, y, 1))
  for (const [top, bottom] of furrows) line(top, bottom, (x, y) => nudge(c, x, y, -2))
  for (let y = Math.floor(cut.cy - cut.ry); y < cut.cy + cut.ry; y++) {
    for (let x = cut.cx - cut.rx; x < cut.cx + cut.rx; x++) {
      const u = (x + 0.5 - cut.cx) / cut.rx
      const v = (y + 0.5 - cut.cy) / cut.ry
      const d = Math.hypot(u, v)
      if (d > 1) continue
      if (d > bark) put(c, x, y, 'madeira-escura', v < 0 ? 2 : 3)
      else if (d >= ring.from && d < ring.to) put(c, x, y, 'madeira', 1)
      else put(c, x, y, 'palha', u + v > 0.6 ? 1 : 2)
    }
  }
  for (let i = 0; i < heart.size ** 2; i++)
    put(c, heart.x + (i % heart.size), heart.y + Math.floor(i / heart.size), 'madeira', -1)
  return c
}

// ---------- Tools ----------

export function enxada(): Canvas {
  const c = canvas()
  // a hoe (after Lucas's reference): the set's straight handle, a small iron collar at its tip
  // and a flat blade, about a third of the icon tall, hanging from it with its bright straight edge at the bottom.
  // An axe's head sits across the handle with its curved edge in line with it.
  handle(c, [3, 29], [21, 11]) // an exact 45 degree run: even steps, no jitter
  // the blade: steel flaring from the socket to a wide edge, lit down its left side
  const blade: Pt[] = [
    [23, 10],
    [27, 9],
    [30, 20],
    [23, 21],
  ]
  const { rows, at } = polygonRows(blade)
  c.stamp(rows, at[0], at[1], 'ferro', { base: 1, light: 1, dark: 1, shadow: 1, grad: 1 })
  line([23, 11], [23, 20], (x, y) => put(c, x, y, 'ferro', 3))
  // the sharpened edge: two bright rows along the bottom
  rows.forEach((r, i) => {
    if (i < rows.length - 2) return
    const tone = i === rows.length - 1 ? 0 : -2
    for (let j = r.indexOf('#'); j <= r.lastIndexOf('#'); j++) put(c, at[0] + j, at[1] + i, 'algodao', tone)
  })
  // the collar wrapping the handle's tip
  box(c, 21, 8, 3, 3, 1, 'ferro', { base: 0 })
  return c
}

export function machado(): Canvas {
  const c = canvas()
  handle(c, [3, 27], [21, 9]) // exact 45 degrees: even steps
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
  rows.forEach((r, i) => {
    const y = at[1] + i
    const x = at[0] + r.lastIndexOf('#')
    if (y >= 4 && y <= 16) {
      put(c, x, y, 'algodao', -1 + (y % 3 ? 0 : 1))
      nudge(c, x - 2, y, 1)
    }
  })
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

/** Where the handle meets the pick's head (art px). */
const PICK_EYE: Pt = [21, 9]
/** The head is a crescent square across the handle: its outer edge a circle of this radius, its underside a second
 * circle sunk this far down the handle (so the underside curves more), and this thick over the eye. */
const PICK_OUTER = 9.5
const PICK_SINK = 3.2
const PICK_THICK = 3.4

function picareta(): Canvas {
  const c = canvas()
  handle(c, [3, 27], [22, 8]) // exact 45 degrees: even steps, its top through the head's middle
  // The pick as in the farmer's hand (Lucas 2026-12-11): the handle runs into the middle of the head, the same iron on
  // both sides, the head arching away from the handle's foot and curved underneath, thinning to its two points.
  // Worked out in the head's own axes: u across the handle, v up the handle, the eye at 0.
  const across: Pt = [Math.SQRT1_2, Math.SQRT1_2]
  const up: Pt = [Math.SQRT1_2, -Math.SQRT1_2]
  const outerV = 1 - PICK_OUTER
  const innerV = outerV - PICK_SINK
  const innerR = PICK_OUTER + PICK_SINK - PICK_THICK
  const head = new Set<string>()
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      const dx = x - PICK_EYE[0]
      const dy = y - PICK_EYE[1]
      const u = dx * across[0] + dy * across[1]
      const v = dx * up[0] + dy * up[1]
      const inOuter = u * u + (v - outerV) ** 2 <= PICK_OUTER * PICK_OUTER
      const inInner = u * u + (v - innerV) ** 2 <= innerR * innerR
      if (inOuter && !inInner && v > outerV) head.add(`${x},${y}`)
    }
  const has = (x: number, y: number): boolean => head.has(`${x},${y}`)
  for (const key of head) {
    const [x, y] = key.split(',').map(Number) as [number, number]
    const lit = !has(x - 1, y) || !has(x, y - 1)
    const dark = !has(x + 1, y) || !has(x, y + 1)
    put(c, x, y, 'ferro', lit && !dark ? 2 : dark && !lit ? -2 : 0)
  }
  return c
}

export function regador(): Canvas {
  const c = canvas()
  // the spout, rising to the right with its rose, on an exact 45 degree run (even steps)
  line([20, 21], [28, 13], (x, y) => {
    put(c, x, y, 'ferro', 1)
    put(c, x + 1, y, 'ferro', -1)
  })
  tiltedBall(c, 29, 11, 2.5, 3, 0.6, 'ferro', { base: 1, range: 2 })
  // the body: a can lit as a cylinder, its handle arching over
  for (let a = Math.PI * 1.05; a <= Math.PI * 1.95; a += 0.05)
    put(c, Math.round(13 + Math.cos(a) * 8), Math.round(13 + Math.sin(a) * 7), 'ferro', a < Math.PI * 1.5 ? 1 : -1)
  tube(c, [13, 14], [13, 28], 9.5, 9.5, 'ferro', { base: 1, range: 2 })
  ball(c, 13, 14, 9.5, 3, 'ferro', { base: 2, range: 1, dome: 0.3 })
  ball(c, 13, 14, 6, 1.8, 'ferro', { base: -3, range: 0, dome: 0.1 })
  for (let x = 4; x <= 22; x++) if (c.px[20]?.[x]) nudge(c, x, 20, -1)
  return c
}

/** Rows of the bamboo cane's rings: two dark rows across its whole width, then a light bulge (critic r1). */
const BAMBOO_RINGS = [9, 15, 21]
/** The bobber's fruta tones, row by row, over its white belly. */
const BOBBER: readonly (readonly number[])[] = [
  [1, 1, 0, -1],
  [1, 1, 0, -1],
  [0, 0, -1, -2],
]

function vara(): Canvas {
  const c = canvas()
  // The bamboo rod every farmer starts with (Lucas 2026-12-11: it must read as bamboo): a yellow-green cane at exact
  // 45 degrees, 3 px at the butt, 2 px from row 14 and 1 px at the tip, ringed across its width; a cord at the butt.
  for (let y = 4; y <= 16; y++) put(c, 26, y, 'algodao', 1)
  for (let y = 5; y <= 27; y++) {
    const x = 30 - y
    const width = y < 8 ? 1 : y < 15 ? 2 : 3
    const dark = BAMBOO_RINGS.includes(y) || BAMBOO_RINGS.includes(y - 1)
    const bulge = BAMBOO_RINGS.includes(y - 2)
    for (let i = 0; i < width; i++) {
      if (dark) put(c, x + i, y, 'grama', -3)
      else if (bulge) put(c, x + i, y, 'milho', 2)
      else if (i === 0) put(c, x + i, y, 'milho', 1)
      else put(c, x + i, y, 'grama', i === width - 1 ? 0 : 2)
    }
  }
  for (const y of [25, 27]) {
    put(c, 30 - y, y, 'algodao', 0)
    put(c, 31 - y, y, 'algodao', 0)
    put(c, 32 - y, y, 'algodao', -2)
  }
  // the red bobber, lit from the left, its white belly at the waterline
  BOBBER.forEach((row, i) => row.forEach((tone, j) => put(c, 24 + j, 17 + i, 'fruta', tone)))
  for (let x = 24; x <= 27; x++) put(c, x, 20, 'algodao', 0)
  return c
}

/** label suffix and swap of the head's metal, per tier */
export const VARIANT_ICONS: readonly VariantIcon[] = [
  [
    'minerio',
    'Minério',
    minerio,
    ORE_METALS,
    'Mine ore (#188): frames minerio-cobre, minerio-prata, minerio-ouro are the item ids; the base is the drawing.',
  ],
  [
    'barra-cobre',
    'Barra de cobre',
    () => isoBar('madeira'),
    BAR_METALS,
    'Smelted bar (#172); prata and ouro are linked variants (swap of the metal).',
  ],
]

export const TIERS: ToolTiers = {
  ferro: ['de ferro', {}],
  bronze: ['de bronze', { ferro: 'tijolo' }],
  prata: ['de prata', { ferro: 'agua-brilho' }],
  ouro: ['de ouro', { ferro: 'milho' }],
}
/** The rod's base is bamboo; the other tiers swap the cane (and its nodes, which read as a jointed rod). */
const ROD_TIERS: ToolTiers = {
  bambu: ['de bambu', {}],
  bronze: ['de bronze', { milho: 'tijolo', grama: 'madeira-escura' }],
  prata: ['de prata', { milho: 'agua-brilho', grama: 'ardosia' }],
  ouro: ['de ouro', { grama: 'milho' }],
}

export const ICONS: readonly Icon[] = [
  ['fuba', 'Fubá', fuba],
  ['farinha', 'Farinha', farinha],
  ['cafe-torrado', 'Café torrado', cafeTorrado],
  ['rapadura', 'Rapadura', rapadura],
  ['maionese', 'Maionese', maionese],
  ['maioneseira', 'Maioneseira', maioneseira],
  ['queijo-minas', 'Queijo minas', queijoMinas],
  ['doce-de-leite', 'Doce de leite', doceDeLeite],
  ['tabua', 'Tábua', tabua],
  ['carvao', 'Carvão', carvao],
  ['barra-de-ferro', 'Barra de ferro', barraDeFerro],
  ['tijolo', 'Tijolo', tijolo],
  ['telha', 'Telha', telha],
  ['cal', 'Cal', cal],
  ['vidro', 'Vidro', vidro],
  ['ovo', 'Ovo', ovo],
  ['leite', 'Leite', leite],
  ['leite-de-cabra', 'Leite de cabra', leiteDeCabra],
  ['mel', 'Mel', mel],
  ['la', 'Lã', la],
  ['madeira', 'Madeira', madeira],
  ['toco', 'Toco', toco],
  ['pedra', 'Pedra', pedra],
  // Argila is authored directly in art/icons alongside the other forage icons.
  ['areia', 'Areia', areia],
  ['calcario', 'Calcário', calcario],
  ['minerio-de-ferro', 'Minério de ferro', minerioDeFerro],
  ['quartzo', 'Quartzo', quartzo],
  ['ouro', 'Ouro', ouro],
  ['capim', 'Capim', capim],
]
export const TOOLS: readonly ToolIcon[] = [
  ['ferramenta-enxada', 'Enxada', enxada, TIERS],
  ['ferramenta-regador', 'Regador', regador, TIERS],
  ['ferramenta-machado', 'Machado', machado, TIERS],
  ['ferramenta-picareta', 'Picareta', picareta, TIERS],
  ['ferramenta-vara', 'Vara de pescar', vara, ROD_TIERS],
]
