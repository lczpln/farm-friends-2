/**
 * Harvest icons (crops and fruit) redrawn by hand at density 2: one canvas px = one art px, lit by icon-kit.
 */
import { ICONS as EARS } from './colheita-espigas'
import { ICONS as FRUIT } from './colheita-frutos'
import { ICONS as GRAINS } from './colheita-graos'
import { ICONS as FIRST } from './colheita-primeiras'
import { ICONS as ROOTS } from './colheita-raizes'
import { ICONS as BUNCHES } from './colheita-macos'
import { ICONS as PODS } from './colheita-trepadeiras'
import { ICONS as RHIZOMES } from './colheita-rizomas'
import { ICONS as SEEDS } from './colheita-sementes'
import { ICONS as PULSES } from './colheita-vagens'
import { ICONS as GREENS } from './colheita-verdes'
import type { Icon } from './icons-build'
import { type Pt, ball, canvas, ellipse, leaf, line, nudge, put, repaint, tiltedBall, toneOf, tube } from './icon-kit'
import type { Canvas } from './painter'

/** A frond of carrot-like leaves: a stem from `from` to `to` with leaflets on both sides. */
export function frond(c: Canvas, from: Pt, to: Pt, front: boolean): void {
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

/** A short stalk with a leaf, on top of a fruit. */
function stalk(c: Canvas, at: Pt, leafTip: Pt | undefined): void {
  line(at, [at[0] + 1, at[1] - 4], (x, y, k) => put(c, x, y, 'madeira-escura', k ? 0 : -1))
  put(c, at[0] + 2, at[1] - 4, 'madeira-escura', 1)
  if (leafTip) leaf(c, [at[0] + 1, at[1] - 3], leafTip, 5, 'folha', { base: 0, rib: 'grama' })
}

function abobora(): Canvas {
  const c = canvas()
  const [cx, cy, rx, ry] = [16, 19, 13, 9.5]
  ball(c, cx, cy, rx, ry, 'laranja', { base: 0, range: 2 })
  // lobes: creases curving with the round, lit just left of each
  for (const k of [-0.68, -0.25, 0.22, 0.65]) {
    for (let y = Math.floor(cy - ry) + 2; y <= Math.ceil(cy + ry) - 2; y++) {
      const v = (y + 0.5 - cy) / ry
      const x = Math.round(cx + rx * k * Math.sqrt(Math.max(0, 1 - v * v)))
      nudge(c, x, y, -1)
      nudge(c, x - 1, y, 1)
    }
  }
  // the dimple and a thick ridged stem, with a curl of vine
  for (const x of [14, 15, 16, 17, 18]) nudge(c, x, 10, -1)
  tube(c, [16, 11], [18, 5], 2.2, 1.6, 'folha', { base: 0, range: 1 })
  put(c, 19, 5, 'grama', 1)
  line([19, 7], [24, 6], (x, y, k) => put(c, x, y + (k === 3 ? -1 : 0), 'grama', -1))
  put(c, 25, 5, 'grama', 0)
  put(c, 25, 4, 'grama', 0)
  leaf(c, [13, 9], [6, 6], 6, 'folha', { base: 0, rib: 'grama' })
  return c
}

function alface(): Canvas {
  const c = canvas()
  // leaves fanning up from the stalk: the outer ones dark and long, the heart pale and short
  const base: Pt = [16, 27]
  const fan = (deg: number, len: number, width: number, family: string, tone: number) => {
    const a = (deg * Math.PI) / 180
    leaf(c, base, [base[0] + Math.cos(a) * len, base[1] + Math.sin(a) * len], width, family, {
      base: tone,
      rib: 'grama',
      veins: 4,
      fullness: 0.45,
      shadow: 2,
    })
  }
  for (const d of [-170, -10, -140, -40]) fan(d, 15, 12, 'folha', 0)
  for (const d of [-120, -60]) fan(d, 17, 12, 'grama', -1)
  for (const d of [-150, -30]) fan(d, 13, 11, 'grama', 0)
  for (const d of [-105, -75]) fan(d, 14, 10, 'grama', 1)
  fan(-90, 11, 10, 'grama', 2)
  // a ruffled rim: every other px of a leaf's edge a step lighter
  const before = c.px.map((row) => [...row])
  for (let y = 1; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (before[y]![x] && !before[y - 1]![x] && x % 2 === 0) c.px[y]![x] = undefined
    }
  }
  return c
}

/** A peanut shell: two round chambers with a pinched waist, netted. */
function peanut(c: Canvas, a: Pt, b: Pt): void {
  const mine = new Set<string>()
  const mark = (x: number, y: number) => mine.add(`${x},${y}`)
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
  const mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  tiltedBall(c, mid[0], mid[1], 3.5, 3, angle, 'palha', { base: -1, range: 2 })
  for (const [x, y] of [a, b]) {
    tiltedBall(c, x, y, 4.6, 4.3, angle, 'palha', { base: 0, range: 2 })
  }
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (c.px[y]?.[x]?.[0] === 'palha') mark(x, y)
  for (const key of mine) {
    const [x, y] = key.split(',').map(Number) as [number, number]
    if (x % 3 === 0 && y % 3 === 0) put(c, x, y, 'terra', 0)
    else if ((x + 1) % 3 === 0 && (y + 1) % 3 === 0) nudge(c, x, y, 1)
  }
}

function amendoim(): Canvas {
  const c = canvas()
  peanut(c, [9, 5], [9, 15])
  peanut(c, [20, 14], [23, 24])
  return c
}

function batata(): Canvas {
  const c = canvas()
  const eyes = (pts: readonly Pt[]) => {
    for (const [x, y] of pts) {
      nudge(c, x, y, -2)
      nudge(c, x - 1, y - 1, 1)
    }
  }
  tiltedBall(c, 13, 14, 11, 7.5, -0.25, 'terra', { base: 1, range: 2 })
  eyes([
    [9, 12],
    [15, 10],
    [18, 15],
    [11, 17],
  ])
  tiltedBall(c, 22, 22, 7.5, 5.5, 0.3, 'terra', { base: 1, range: 2, shadow: 2 })
  eyes([
    [20, 21],
    [25, 23],
  ])
  return c
}

function batataDoce(): Canvas {
  const c = canvas()
  tube(c, [4, 26], [14, 17], 1, 5, 'rabanete', { base: -1, range: 2, round: true })
  tube(c, [14, 17], [26, 8], 5, 2, 'rabanete', { base: -1, range: 2, round: true })
  // shallow furrows across, and the cut tip showing the orange flesh
  for (const [a, b] of [
    [
      [9, 19],
      [12, 23],
    ],
    [
      [15, 13],
      [18, 17],
    ],
    [
      [20, 10],
      [22, 13],
    ],
  ] as const)
    line(a, b, (x, y) => nudge(c, x, y, -1))
  ball(c, 26, 8, 2.2, 2.2, 'laranja', { base: 1, range: 1, dome: 0.2 })
  line([4, 26], [1, 29], (x, y) => put(c, x, y, 'rabanete', -2))
  return c
}

function cafe(): Canvas {
  const c = canvas()
  line([3, 28], [27, 6], (x, y) => {
    put(c, x, y, 'madeira', 0)
    put(c, x + 1, y, 'madeira', -2)
  })
  leaf(c, [10, 21], [3, 9], 8, 'folha', { base: -1, rib: 'grama', veins: 3 })
  leaf(c, [20, 12], [29, 18], 8, 'folha', { base: -1, rib: 'grama', veins: 3 })
  const cherries: readonly (readonly [number, number, string, number])[] = [
    [13, 14, 'fruta', 0],
    [18, 12, 'fruta', -1],
    [12, 20, 'fruta', 0],
    [17, 18, 'fruta', 0],
    [21, 17, 'laranja', 0],
    [15, 24, 'fruta', -1],
    [20, 22, 'fruta', 0],
  ]
  for (const [x, y, f, t] of cherries)
    ball(c, x, y, 3.2, 3.2, f, { base: t, range: 2, glint: ['algodao', 1], shadow: 1 })
  return c
}

/** A cane stalk with its nodes (rings) and a lit side. */
function caneStalk(c: Canvas, x: number, top: number, bottom: number, nodes: readonly number[]): void {
  tube(c, [x, top], [x, bottom], 2.6, 2.6, 'palha', { base: 0, range: 2 }, (px, py) => {
    if (nodes.some((n) => py === n)) put(c, px, py, 'uva', -1)
    else if (nodes.some((n) => py === n + 1)) nudge(c, px, py, 1)
    else if (nodes.some((n) => py === n - 1)) put(c, px, py, 'grama', -1)
  })
  ball(c, x, top, 2.4, 1.2, 'grama', { base: 1, range: 1, dome: 0.2 })
}

function cana(): Canvas {
  const c = canvas()
  caneStalk(c, 20, 6, 30, [12, 19, 26])
  leaf(c, [21, 19], [30, 9], 4, 'grama', { base: -1 })
  caneStalk(c, 11, 2, 30, [8, 15, 22])
  leaf(c, [10, 15], [2, 6], 4, 'grama', { base: 0 })
  return c
}

function couve(): Canvas {
  const c = canvas()
  line([5, 29], [10, 23], (x, y) => {
    put(c, x, y, 'grama', 1)
    put(c, x + 1, y, 'grama', -1)
  })
  leaf(c, [9, 24], [28, 4], 20, 'couve', { base: 0, rib: 'grama', veins: 4, fullness: 0.55 })
  // a wavy edge: bites on the rim
  for (const [x, y] of [
    [8, 13],
    [12, 7],
    [19, 3],
    [28, 13],
    [23, 22],
    [17, 26],
  ] as const) {
    if (c.px[y]?.[x]) c.px[y]![x] = undefined
  }
  return c
}

function feijao(): Canvas {
  const c = canvas()
  const beans: readonly (readonly [number, number, number])[] = [
    [12, 11, 0.35],
    [21, 12, -0.5],
    [8, 19, -0.2],
    [23, 20, 0.6],
    [15, 21, 0.1],
  ]
  for (const [x, y, a] of beans) {
    tiltedBall(c, x, y, 5, 3.5, a, 'palha', { base: 0, range: 2, shadow: 2, glint: ['algodao', 1] })
    // the carioca stripes: short brown strokes along the bean
    for (const [k, j] of [
      [-4, -1],
      [-3, 1],
      [-1, -2],
      [0, 0],
      [1, 2],
      [2, -1],
      [3, 1],
    ] as const) {
      const sx = Math.round(x + k * Math.cos(a) - j * Math.sin(a))
      const sy = Math.round(y + k * Math.sin(a) + j * Math.cos(a))
      if (c.px[sy]?.[sx]?.[0] === 'palha') put(c, sx, sy, 'terra', -1)
    }
    // the hilum: a pale dash on the inner curve
    put(c, Math.round(x - Math.sin(a) * 3), Math.round(y + Math.cos(a) * 3), 'algodao', 1)
  }
  return c
}

function jabuticaba(): Canvas {
  const c = canvas()
  // a piece of the trunk the fruit grow on
  tube(c, [2, 25], [30, 15], 4, 4, 'madeira', { base: -1, range: 2 }, (x, y) => {
    if ((x * 3 + y) % 7 === 0) nudge(c, x, y, 1)
  })
  const fruit: readonly Pt[] = [
    [7, 18],
    [13, 15],
    [19, 13],
    [25, 11],
    [10, 23],
    [16, 21],
    [22, 19],
  ]
  for (const [x, y] of fruit) ball(c, x, y, 3.6, 3.6, 'uva', { base: -2, range: 2, glint: ['algodao', 2], shadow: 1 })
  return c
}

function laranja(): Canvas {
  const c = canvas()
  ball(c, 16, 18, 11, 10.5, 'laranja', { base: 0, range: 2, glint: ['algodao', 1] })
  // the peel's pores: a sparse speckle
  for (let y = 9; y < 28; y++) for (let x = 6; x < 27; x++) if ((x * 7 + y * 5) % 11 === 0) nudge(c, x, y, -1)
  put(c, 16, 8, 'folha', -1)
  stalk(c, [16, 8], [25, 4])
  return c
}

function manga(): Canvas {
  const c = canvas()
  tiltedBall(c, 15, 18, 12, 8.5, -0.6, 'milho', { base: 0, range: 2, glint: ['algodao', 1] })
  // the red blush on the sunny shoulder: a diagonal ramp, dithered where it meets the yellow
  for (let y = 4; y < 30; y++) {
    for (let x = 2; x < 30; x++) {
      const g = x + y
      repaint(c, x, y, (p) =>
        p[0] !== 'milho'
          ? undefined
          : g < 21 || (g < 24 && (x + y * 3) % 2)
            ? ['fruta', p[1] + 1]
            : g < 27 || (g < 30 && x % 2)
              ? ['laranja', p[1]]
              : undefined,
      )
    }
  }
  stalk(c, [23, 10], [29, 4])
  return c
}

function uva(): Canvas {
  const c = canvas()
  line([16, 9], [18, 4], (x, y) => put(c, x, y, 'madeira-escura', 0))
  leaf(c, [18, 6], [28, 4], 7, 'folha', { base: 0, rib: 'grama', veins: 3 })
  line([14, 7], [10, 4], (x, y, k) => put(c, x, y + (k % 2), 'grama', -1))
  const rows: readonly (readonly number[])[] = [[9, 15, 21], [12, 18, 24], [9, 15, 21], [12, 18], [15]]
  rows.forEach((xs, i) => {
    for (const x of xs) ball(c, x, 12 + i * 4, 3.7, 3.7, 'uva', { base: 0, range: 2, glint: ['flor', 2], shadow: 1 })
  })
  return c
}

function girassol(): Canvas {
  const c = canvas()
  // stem and a leaf
  line([16, 20], [17, 31], (x, y) => {
    put(c, x, y, 'grama', 0)
    put(c, x + 1, y, 'folha', -1)
  })
  leaf(c, [17, 27], [27, 22], 6, 'grama', { base: -1, rib: 'grama' })
  // petals radiating, the back ring darker
  const [cx, cy] = [16, 12]
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + (k % 2 ? 0.2 : 0)
    const r = k % 2 ? 11 : 10.5
    leaf(c, [cx + Math.cos(a) * 4, cy + Math.sin(a) * 4], [cx + Math.cos(a) * r, cy + Math.sin(a) * r], 4, 'milho', {
      base: k % 2 ? -1 : 0,
    })
  }
  // the seed disc: a dark dome with a spiral-ish checker
  ball(c, cx, cy, 5.6, 5.6, 'madeira-escura', { base: 0, range: 2 })
  for (let y = cy - 5; y <= cy + 5; y++)
    for (let x = cx - 5; x <= cx + 5; x++) if ((x + y) % 2 === 0 && (x * y) % 3 === 0) nudge(c, x, y, -1)
  return c
}

function mandioca(): Canvas {
  const c = canvas()
  tube(c, [3, 28], [24, 9], 1.2, 5, 'madeira', { base: -1, range: 2, round: false }, (x, y) => {
    if ((x * 5 + y * 3) % 9 === 0) nudge(c, x, y, -1) // the rough bark
  })
  // the cut end: white flesh with a pink rim of inner peel
  for (const [x, y] of ellipse(9, 9).flatMap((r, i) =>
    [...r].flatMap((ch, j) => (ch === '#' ? [[j, i] as const] : [])),
  ))
    put(c, 21 + x, 4 + y, 'algodao', x + y < 6 ? 2 : x + y > 10 ? 0 : 1)
  for (let a = 0; a < Math.PI * 2; a += 0.2)
    put(c, Math.round(25 + Math.cos(a) * 4), Math.round(8 + Math.sin(a) * 4), 'rabanete', 1)
  put(c, 25, 8, 'palha', 1)
  return c
}

function melancia(): Canvas {
  const c = canvas()
  const [cx, cy, r] = [16, 10, 14]
  for (let y = cy; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r
      if (d > 1) continue
      if (d > 0.9) put(c, x, y, 'couve', x > cx ? -2 : -1)
      else if (d > 0.82) put(c, x, y, 'grama', 1)
      else if (d > 0.75) put(c, x, y, 'algodao', 0)
      else put(c, x, y, 'fruta', y === cy ? 2 : d < 0.45 ? 1 : 0)
    }
  }
  // the seeds in an arc
  for (let k = 0; k < 7; k++) {
    const a = Math.PI * (0.18 + (k / 6) * 0.64)
    const x = Math.round(cx + Math.cos(a) * r * 0.55)
    const y = Math.round(cy + Math.sin(a) * r * 0.55)
    put(c, x, y, 'contorno', 0)
    put(c, x, y + 1, 'contorno', 0)
    put(c, x - 1, y, 'fruta', 2)
  }
  return c
}

function milho(): Canvas {
  const c = canvas()
  // the cob: kernels in rows, each lit at its top-left
  tube(c, [13, 6], [18, 27], 4.8, 3.8, 'milho', { base: 0, range: 2, round: true }, (x, y) => {
    if (y % 2 === 0 || x % 2 === 0) nudge(c, x, y, -1)
  })
  // the husk leaves wrapping the lower half, and the silk
  leaf(c, [17, 28], [6, 10], 8, 'grama', { base: -1, rib: 'grama' })
  leaf(c, [16, 28], [27, 12], 8, 'grama', { base: 0, rib: 'grama' })
  for (const [x, y] of [
    [13, 3],
    [14, 4],
    [12, 4],
    [15, 3],
    [14, 2],
  ] as const)
    put(c, x, y, 'palha', 1)
  return c
}

function morango(): Canvas {
  const c = canvas()
  // sepals behind the berry, pointing up
  leaf(c, [16, 10], [8, 5], 4, 'folha', { base: -1 })
  leaf(c, [16, 10], [24, 5], 4, 'folha', { base: -1 })
  // the berry: wide rounded shoulders narrowing to a soft point, lit as a lump
  const [cx, top, h, wide] = [16, 9, 20, 11.5]
  for (let y = top; y <= top + h; y++) {
    const t = (y + 0.5 - top) / h
    const shoulder = t < 0.18 ? 0.72 + 0.28 * Math.sqrt(1 - ((0.18 - t) / 0.18) ** 2) : 1
    const w = wide * (1 - Math.pow(t, 2.2)) * shoulder
    for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      const u = (x + 0.5 - cx) / Math.max(w, 0.5)
      if (Math.abs(u) > 1) continue
      const v = (t - 0.45) * 1.4
      put(
        c,
        x,
        y,
        'fruta',
        toneOf([u * 0.9, v, Math.sqrt(Math.max(0.05, 1 - u * u * 0.8 - v * v * 0.5))], x, y, { base: 0, range: 2 }),
      )
    }
  }
  // seeds: staggered rows, each a yellow fleck sitting in a dark dimple
  for (let y = top + 5; y < top + h - 2; y += 3) {
    const odd = ((y - top) / 3) % 2
    for (let x = 4 + (odd ? 2 : 0); x < 29; x += 4) {
      if (
        c.px[y]?.[x]?.[0] !== 'fruta' ||
        c.px[y + 1]?.[x]?.[0] !== 'fruta' ||
        c.px[y]?.[x - 1]?.[0] !== 'fruta' ||
        c.px[y]?.[x + 1]?.[0] !== 'fruta'
      )
        continue
      put(c, x, y, 'milho', x < cx ? 1 : 0)
      nudge(c, x, y + 1, -2)
    }
  }
  put(c, 10, 14, 'algodao', 1)
  put(c, 11, 13, 'algodao', 2)
  put(c, 10, 15, 'fruta', 3)
  // the calyx laid over the shoulders, and the stem
  for (const tip of [
    [5, 12],
    [9, 15],
    [15, 16],
    [21, 15],
    [27, 12],
  ] as const)
    leaf(c, [16, 9], tip, 4.5, 'grama', { base: 0, rib: 'folha' })
  line([16, 9], [17, 2], (x, y) => {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
  })
  return c
}

function rabanete(): Canvas {
  const c = canvas()
  leaf(c, [15, 13], [8, 2], 7, 'grama', { base: 0, rib: 'grama', veins: 3 })
  leaf(c, [17, 13], [25, 3], 7, 'grama', { base: -1, rib: 'grama', veins: 3 })
  line([16, 26], [17, 30], (x, y) => put(c, x, y, 'algodao', -1))
  ball(c, 16, 19, 8, 7.5, 'rabanete', { base: 0, range: 2, glint: ['algodao', 1] })
  for (const x of [14, 15, 16, 17, 18]) put(c, x, 26, 'algodao', x < 16 ? 0 : -1)
  return c
}

export { cenoura, tomate }

function cenoura(): Canvas {
  const c = canvas()
  frond(c, [20, 12], [17, 2], false)
  frond(c, [21, 12], [29, 5], false)
  frond(c, [21, 12], [24, 1], true)
  frond(c, [21, 13], [28, 10], true)
  const ridges: Pt[] = []
  tube(c, [5, 29], [20, 13], 0.8, 5, 'laranja', { range: 2, round: true }, (x, y, t, s) => {
    const ph = t * 7
    if (t > 0.12 && t < 0.92 && Math.abs(ph - Math.round(ph)) < 0.09 && s > -0.85 && s < 0.2) ridges.push([x, y])
  })
  for (const [x, y] of ridges) {
    nudge(c, x, y, -2)
    nudge(c, x, y - 1, 1)
  }
  return c
}

function tomate(): Canvas {
  const c = canvas()
  const cut = (i: number, j: number) => (i === 0 && [6, 7, 14, 15].includes(j)) || (i === 1 && [7, 14].includes(j))
  c.stamp(ellipse(22, 19, cut), 5, 9, 'fruta', { base: 0, light: 2, dark: 2, shadow: 1, grad: 1 })
  for (let y = 10; y < 18; y++) {
    for (const x of [10 + Math.floor((y - 10) / 4), 21 - Math.floor((y - 10) / 4)]) {
      repaint(c, x, y, (p) => ['fruta', p[1] - 1])
    }
  }
  for (const [x, y] of [
    [10, 13],
    [11, 13],
    [10, 14],
    [11, 12],
    [12, 12],
  ] as const)
    put(c, x, y, 'algodao', 1)
  for (const [x, y] of [
    [9, 15],
    [12, 14],
    [13, 12],
    [9, 16],
  ] as const)
    put(c, x, y, 'fruta', 3)
  for (let x = 12; x < 20; x++) if (x % 2) put(c, x, 26, 'laranja', -1)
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
      const x = 16 + Math.round((sx * k) / n)
      const y = 10 + Math.round((sy * k) / n)
      put(c, x, y, 'grama', k < n / 2 ? 1 : 0)
      if (k < n - 1) {
        put(c, x, y + 1, 'folha', -1)
        put(c, x + (sx >= 0 ? 1 : -1), y + 1, 'folha', -2)
      }
    }
  }
  for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) put(c, 16 + dx, 10 + dy, 'folha', dx + dy < 0 ? 0 : -1)
  for (let y = 5; y < 10; y++) put(c, 16 + (y < 7 ? 1 : 0), y, 'folha', y > 6 ? 0 : 1)
  put(c, 17, 4, 'folha', -1)
  put(c, 16, 9, 'folha', -2)
  return c
}

/** Where a popcorn ear's lit side turns orange: across the ear, -1 the lit edge .. 1 the shaded one. */
const PIPOCA_LIT_SIDE = -0.25

/** A popcorn ear: short, plump and round-tipped, deep orange-red kernels in rows (a dark line between them, the lit
 *  side orange, a shine), its straw husk peeled back from the foot. */
function milhoPipoca(): Canvas {
  const c = canvas()
  // the husk, peeled down and spread behind the ear
  leaf(c, [16, 28], [4, 18], 7, 'palha', { base: -1, rib: 'palha' })
  leaf(c, [17, 28], [28, 19], 7, 'palha', { base: 0, rib: 'palha' })
  tube(c, [15, 10], [17, 21], 6, 6, 'fruta', { base: 0, range: 1, round: true }, (x, y, _t, s) => {
    if (y % 2 === 0)
      nudge(c, x, y, -1) // the line between two rows of kernels
    else if (s < PIPOCA_LIT_SIDE) repaint(c, x, y, (p) => ['laranja', p[1] - 1])
  })
  for (const [x, y, t] of [
    [12, 7, 2],
    [12, 9, 1],
    [11, 11, 1],
  ] as const)
    put(c, x, y, 'laranja', t) // the shine
  leaf(c, [17, 28], [10, 21], 5, 'palha', { base: 1, rib: 'palha' }) // a husk leaf in front
  line([17, 27], [18, 30], (x, y) => put(c, x, y, 'palha', -2)) // the stalk
  return c
}

/** Where the onion's skin lines run (shares of its half width), from the neck down round the bulb. */
const ONION_LINES = [-0.55, 0.05, 0.6] as const

/** An onion: a round copper bulb with fine skin lines, its dry neck and the stub of its roots. */
function cebola(): Canvas {
  const c = canvas()
  const [cx, cy, rx, ry] = [16, 19, 10.5, 9] as const
  ball(c, cx, cy, rx, ry, 'madeira', { base: 0, range: 2, glint: ['palha', 2] })
  for (const k of ONION_LINES)
    for (let v = -0.75; v <= 0.8; v += 0.08) {
      const y = cy + v * ry
      nudge(c, Math.round(cx + k * rx * Math.sqrt(1 - v * v)), Math.round(y), -1)
    }
  // the neck narrowing to the dry, twisted top
  tube(c, [16, 11], [18, 3], 2.6, 1, 'palha', { base: 0, range: 1, round: true })
  put(c, 19, 2, 'palha', -1)
  put(c, 20, 2, 'palha', -2)
  // the root stub under the bulb
  for (const dx of [-2, -1, 0, 1, 2]) put(c, cx + dx, 28 + (Math.abs(dx) === 2 ? 0 : 1), 'algodao', dx < 0 ? 0 : -1)
  return c
}

/** The open boll's dry bracts: degrees from its heart, pointing out between the locks. */
const BOLL_BRACTS = [-140, -40, 140, 40] as const
/** The boll's locks of fibre, back first: x, y, rx, ry. */
const BOLL_LOCKS: readonly (readonly [number, number, number, number])[] = [
  [16, 9, 5.5, 4.5],
  [9, 15, 6, 5.5],
  [23, 15, 6, 5.5],
  [16, 20, 6.5, 5.5],
]

/** Cotton: an open boll, four white locks of fibre puffed out of the brown bracts, a lobed leaf behind. */
function algodao(): Canvas {
  const c = canvas()
  for (const [deg, tone] of [
    [-25, -1],
    [5, 0],
    [35, -1],
  ] as const)
    leaf(
      c,
      [22, 24],
      [22 + Math.cos((deg * Math.PI) / 180) * 9, 24 + Math.sin((deg * Math.PI) / 180) * 9 - 3],
      5,
      'folha',
      {
        base: tone,
        rib: 'grama',
      },
    )
  for (const deg of BOLL_BRACTS) {
    const a = (deg * Math.PI) / 180
    leaf(c, [16, 15], [16 + Math.cos(a) * 14, 15 + Math.sin(a) * 13], 5, 'madeira-escura', { base: 0 })
  }
  line([16, 24], [17, 30], (x, y) => {
    put(c, x, y, 'madeira-escura', 0)
    put(c, x + 1, y, 'madeira-escura', -2)
  })
  for (const [x, y, rx, ry] of BOLL_LOCKS) ball(c, x, y, rx, ry, 'algodao', { base: 1, range: 2, shadow: 1 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['rabanete', 'Rabanete', rabanete],
  ['alface', 'Alface', alface],
  ['feijao', 'Feijão', feijao],
  ['couve', 'Couve', couve],
  ['melancia', 'Melancia', melancia],
  ['cenoura', 'Cenoura', cenoura],
  ['amendoim', 'Amendoim', amendoim],
  ['girassol', 'Girassol', girassol],
  ['milho', 'Milho', milho],
  ['abobora', 'Abóbora', abobora],
  ['batata', 'Batata', batata],
  ['tomate', 'Tomate', tomate],
  ['morango', 'Morango', morango],
  ['batata-doce', 'Batata-doce', batataDoce],
  ['mandioca', 'Mandioca', mandioca],
  ['cana', 'Cana', cana],
  ['cafe', 'Café', cafe],
  ['milho-pipoca', 'Milho-pipoca', milhoPipoca],
  ['cebola', 'Cebola', cebola],
  ['algodao', 'Algodão', algodao],
  ['fruta-uva', 'Uva', uva],
  ['fruta-jabuticaba', 'Jabuticaba', jabuticaba],
  ['fruta-laranja', 'Laranja', laranja],
  ['fruta-manga', 'Manga', manga],
  ...FIRST,
  ...GREENS,
  ...GRAINS,
  ...FRUIT,
  ...PULSES,
  ...ROOTS,
  ...EARS,
  ...SEEDS,
  ...RHIZOMES,
  ...BUNCHES,
  ...PODS,
]
