/**
 * Fish and bait icons redrawn by hand at density 2. Every fish faces left on one builder (body, belly, fins, tail,
 * eye, barbels) and keeps its own markings, so the set reads as one family while each species is told apart.
 */
import type { Icon } from './icons-build'
import { type Pt, ball, canvas, leaf, line, nudge, polygonRows, put, repaint, tiltedBall, tube } from './icon-kit'
import type { Canvas } from './painter'
import { pyRound } from '../lib/pyFormat'

type Tone = readonly [family: string, tone: number]
type TailShape = 'fork' | 'round' | 'square'

interface FishSpec {
  /** the body's middle and half sizes, in art px */
  body: readonly [cx: number, cy: number, rx: number, ry: number]
  back: Tone
  belly: Tone
  /** where the belly starts, from -1 (top) to 1 (bottom) of the body */
  bellyFrom?: number
  tail: TailShape
  tailTone: Tone
  /** a dorsal fin along this share of the back (from, to: 0 head .. 1 tail) and its height */
  dorsal?: readonly [from: number, to: number, height: number]
  /** spiny dorsal: rays in two tones */
  spiny?: boolean
  finTone?: Tone
  /** a small adipose fin before the tail (catfish, characins) */
  adipose?: boolean
  /** barbels at the mouth (catfish) and their length */
  barbels?: number
  /** a flat, wide head (catfish): the top of the head is pressed down */
  flatHead?: boolean
  eye?: number
  /** markings painted on the body after it is lit */
  marks?: (c: Canvas, inBody: (x: number, y: number) => boolean) => void
}

const DEFAULT_FIN: Tone = ['ardosia', -2]

function tailOf(c: Canvas, x0: number, cy: number, h: number, shape: TailShape, [fam, tone]: Tone): void {
  const len = 7
  for (let j = 0; j < len; j++) {
    const spread = 1.5 + (j / (len - 1)) * h
    for (let i = -Math.ceil(spread); i <= Math.ceil(spread); i++) {
      if (Math.abs(i) > spread) continue
      const end = j === len - 1
      if (shape === 'fork' && j > 3 && Math.abs(i) < (j - 3) * 1.1) continue
      if (shape === 'round' && j > len - 3 && Math.abs(i) > spread - (j - len + 3) * 1.5) continue
      const ray = (i + 20) % 2 ? 0 : -1
      put(c, x0 + j, Math.round(cy + i), fam, tone + ray + (end ? -1 : 0) + (i < 0 ? 1 : 0))
    }
  }
}

function fish(s: FishSpec): Canvas {
  const c = canvas()
  const [cx, cy, rx, ry] = s.body
  const fin = s.finTone ?? DEFAULT_FIN
  const tailX = Math.round(cx + rx - 2)
  // behind the body: tail, dorsal, anal and adipose fins
  tailOf(c, tailX, cy, Math.min(ry * 1.1, 7), s.tail, s.tailTone)
  if (s.dorsal) {
    const [from, to, h] = s.dorsal
    const x0 = Math.round(cx - rx + from * 2 * rx)
    const x1 = Math.round(cx - rx + to * 2 * rx)
    for (let x = x0; x <= x1; x++) {
      const u = (x + 0.5 - cx) / rx
      const top = cy - ry * Math.sqrt(Math.max(0, 1 - u * u))
      const k = (x - x0) / Math.max(1, x1 - x0)
      const height = h * (s.spiny ? 0.7 + 0.3 * Math.sin(k * Math.PI) : 1 - k * 0.6)
      for (let y = Math.round(top - height); y <= Math.round(top) + 1; y++)
        put(c, x, y, fin[0], fin[1] + (s.spiny ? (x % 2 ? 0 : -1) : y === Math.round(top - height) ? 1 : 0))
    }
  }
  const anal: Pt[] = [
    [cx + rx * 0.25, cy + ry * 0.7],
    [cx + rx * 0.5, cy + ry + 3],
    [cx + rx * 0.7, cy + ry * 0.6],
  ]
  const { rows, at } = polygonRows(anal)
  rows.forEach((r, i) =>
    [...r].forEach((ch, j) => ch === '#' && put(c, at[0] + j, at[1] + i, fin[0], fin[1] - (j % 2))),
  )
  if (s.adipose) {
    const ax = Math.round(cx + rx * 0.72)
    const ay = Math.round(cy - ry * 0.75)
    for (const [dx, dy] of [
      [0, -1],
      [1, -1],
      [1, -2],
      [2, -1],
    ] as const)
      put(c, ax + dx, ay + dy, fin[0], fin[1])
  }
  // the body, lit as a lump, then the belly in its own colour
  ball(c, cx, cy, rx, ry, s.back[0], { base: s.back[1], range: 2 })
  const inBody = (x: number, y: number): boolean => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1
  const bellyFrom = s.bellyFrom ?? 0.2
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const v = (y + 0.5 - cy) / ry
      if (!inBody(x, y) || v < bellyFrom) continue
      repaint(c, x, y, (p) => [
        s.belly[0],
        s.belly[1] + (p[1] - s.back[1]) + (v - bellyFrom < 0.15 && (x + y) % 2 ? 1 : 0),
      ])
    }
  }
  if (s.flatHead) {
    for (let x = Math.floor(cx - rx); x < cx - rx * 0.4; x++) {
      for (let y = Math.floor(cy - ry); y <= cy; y++) {
        const u = (x + 0.5 - cx) / rx
        const top = cy - ry * Math.sqrt(Math.max(0, 1 - u * u)) * (0.55 + 0.45 * ((x - (cx - rx)) / (rx * 0.6)))
        if (y < top && c.px[y]?.[x]?.[0] === s.back[0]) c.px[y]![x] = undefined
      }
    }
  }
  s.marks?.(c, inBody)
  // the gill cover's arc and the pectoral fin
  const gx = Math.round(cx - rx * 0.55)
  for (let y = Math.round(cy - ry * 0.6); y <= Math.round(cy + ry * 0.6); y++) {
    const x = gx + pyRound(1.4 * Math.sin(((y - (cy - ry * 0.6)) / (ry * 1.2)) * Math.PI))
    if (inBody(x, y)) nudge(c, x, y, -2)
  }
  leaf(c, [gx + 2, cy + ry * 0.2], [gx + 6, cy + ry * 0.55], 3, fin[0], { base: fin[1] + 1 })
  // the eye: a dark pupil in a pale ring, a glint; then the mouth
  const ex = Math.round(cx - rx * 0.72)
  const ey = Math.round(cy - ry * 0.25)
  const e = s.eye ?? 2
  for (let dy = -1; dy < e; dy++) for (let dx = -1; dx < e; dx++) put(c, ex + dx, ey + dy, 'algodao', 1)
  for (let dy = 0; dy < e; dy++) for (let dx = 0; dx < e; dx++) put(c, ex + dx, ey + dy, 'contorno', 0)
  put(c, ex, ey, 'algodao', 3)
  const mx = Math.round(cx - rx) + 1
  const my = Math.round(cy + ry * 0.15)
  put(c, mx, my, 'contorno', 0)
  put(c, mx + 1, my, s.back[0], s.back[1] - 3)
  if (s.barbels) {
    const b = s.barbels
    // whiskers sweeping back from the mouth: one long over the cheek, two short under the chin
    line(
      [mx, my - 1],
      [mx + b * 0.9, my - 2 - b * 0.25],
      (x, y, k) => k > 1 && put(c, x, y - (k > 3 ? 1 : 0), 'contorno', 0),
    )
    line([mx, my + 1], [mx + b * 0.5, my + 3], (x, y) => put(c, x, y, 'contorno', 0))
    line([mx + 1, my + 2], [mx + b * 0.7, my + 4], (x, y) => put(c, x, y, s.back[0], s.back[1] - 3))
  }
  return c
}

/** Spots of one tone where pick(x, y) says so, inside the body. */
const spots =
  (family: string, tone: number, pick: (x: number, y: number) => boolean) =>
  (c: Canvas, inBody: (x: number, y: number) => boolean): void => {
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (inBody(x, y) && pick(x, y)) put(c, x, y, family, tone)
  }

const bagre = (): Canvas =>
  fish({
    body: [15, 17, 12, 5],
    back: ['pedra', 0],
    belly: ['algodao', -1],
    bellyFrom: 0.3,
    tail: 'fork',
    tailTone: ['pedra', -1],
    dorsal: [0.3, 0.42, 5],
    adipose: true,
    barbels: 8,
    flatHead: true,
    finTone: ['pedra', -2],
  })

const cara = (): Canvas =>
  fish({
    body: [14, 16, 10, 7.5],
    back: ['couve', 0],
    belly: ['grama', 0],
    bellyFrom: 0.35,
    tail: 'round',
    tailTone: ['couve', -1],
    dorsal: [0.25, 0.95, 4],
    spiny: true,
    finTone: ['couve', -2],
    eye: 3,
    marks: (c, inBody) => {
      // the dark blotch mid side and faint bars
      for (let y = 14; y < 18; y++)
        for (let x = 15; x < 19; x++) if ((x - 16.5) ** 2 + (y - 15.5) ** 2 < 4.5) put(c, x, y, 'pinho', -1)
      spots('couve', -2, (x, y) => (x === 12 || x === 21) && y % 3 !== 0)(c, inBody)
    },
  })

const cascudo = (): Canvas => {
  const c = fish({
    body: [15, 18, 12, 5.5],
    back: ['madeira-escura', 0],
    belly: ['madeira-escura', -1],
    bellyFrom: 0.5,
    tail: 'square',
    tailTone: ['madeira-escura', -1],
    dorsal: [0.25, 0.55, 7],
    spiny: true,
    finTone: ['madeira-escura', -1],
    flatHead: true,
    barbels: 3,
    marks: (cv, inBody) => {
      // armour plates: rows of scutes, and pale spots
      spots('madeira-escura', -2, (x, y) => (x + (y % 4 < 2 ? 0 : 2)) % 4 === 0 && y % 2 === 0)(cv, inBody)
      spots('palha', -1, (x, y) => (x * 5 + y * 7) % 13 === 0)(cv, inBody)
    },
  })
  return c
}

const dourado = (): Canvas =>
  fish({
    body: [14, 16, 12, 5.8],
    back: ['milho', 0],
    belly: ['algodao', 1],
    bellyFrom: 0.45,
    tail: 'fork',
    tailTone: ['laranja', 0],
    dorsal: [0.42, 0.6, 5],
    finTone: ['laranja', -1],
    marks: spots('laranja', -1, (x, y) => (x + y) % 2 === 0 && y % 2 === 1 && x > 7),
  })

const mandi = (): Canvas =>
  fish({
    body: [14, 17, 11, 4.8],
    back: ['palha', 0],
    belly: ['algodao', 0],
    bellyFrom: 0.35,
    tail: 'fork',
    tailTone: ['palha', -1],
    dorsal: [0.3, 0.42, 6],
    spiny: true,
    finTone: ['palha', -2],
    adipose: true,
    barbels: 6,
    flatHead: true,
    marks: spots('madeira-escura', -1, (x, y) => [12, 13, 19, 20].includes(x) && y < 19),
  })

const pacu = (): Canvas =>
  fish({
    body: [14, 16, 10.5, 8.5],
    back: ['ardosia', 0],
    belly: ['laranja', 0],
    bellyFrom: 0.25,
    tail: 'fork',
    tailTone: ['ardosia', -2],
    dorsal: [0.5, 0.68, 4],
    finTone: ['ardosia', -2],
    adipose: true,
    eye: 3,
  })

const piau = (): Canvas =>
  fish({
    body: [14, 16, 12, 5],
    back: ['palha', -1],
    belly: ['algodao', 0],
    bellyFrom: 0.3,
    tail: 'fork',
    tailTone: ['ardosia', -1],
    dorsal: [0.4, 0.55, 5],
    adipose: true,
    marks: spots('ardosia', -3, (x, y) => [9.5, 15.5, 21.5].some((sx) => (x - sx) ** 2 + (y - 16) ** 2 < 3)),
  })

const pintado = (): Canvas =>
  fish({
    body: [15, 17, 12.5, 5],
    back: ['ardosia', 0],
    belly: ['algodao', 1],
    bellyFrom: 0.3,
    tail: 'fork',
    tailTone: ['ardosia', -1],
    dorsal: [0.32, 0.45, 6],
    adipose: true,
    barbels: 9,
    flatHead: true,
    marks: (c, inBody) => {
      spots('contorno', 0, (x, y) => (x * 3 + y * 5) % 7 === 0 && y < 19 && x > 6)(c, inBody)
      // and the dark bars of the young
      spots('ardosia', -3, (x, y) => (x === 14 || x === 20) && y > 13 && y < 18)(c, inBody)
    },
  })

const pirarucu = (): Canvas =>
  fish({
    body: [14, 17, 12.5, 5.2],
    back: ['couve', -1],
    belly: ['algodao', -1],
    bellyFrom: 0.4,
    tail: 'round',
    tailTone: ['fruta', -1],
    dorsal: [0.7, 0.92, 4],
    finTone: ['couve', -2],
    marks: (c, inBody) => {
      // the big scales, edged red toward the tail
      for (let y = 12; y < 23; y++) {
        for (let x = 4; x < 28; x++) {
          if (!inBody(x, y) || (x + (Math.floor(y / 3) % 2) * 2) % 4 !== 0 || y % 3 === 0) continue
          put(c, x, y, x > 17 ? 'fruta' : 'couve', x > 17 ? -1 : -2)
        }
      }
    },
  })

const traira = (): Canvas =>
  fish({
    body: [14, 17, 12, 5.5],
    back: ['folha', 0],
    belly: ['palha', -1],
    bellyFrom: 0.4,
    tail: 'round',
    tailTone: ['folha', -1],
    dorsal: [0.38, 0.62, 5],
    finTone: ['folha', -2],
    marks: (c, inBody) => {
      spots('pinho', -1, (x, y) => (x * 7 + y * 3) % 9 < 2 && x > 6)(c, inBody)
      // the teeth of a big mouth
      put(c, 3, 18, 'algodao', 2)
      put(c, 4, 19, 'algodao', 2)
    },
  })

const tucunare = (): Canvas =>
  fish({
    body: [14, 16, 11.5, 6.5],
    back: ['grama', 0],
    belly: ['milho', 0],
    bellyFrom: 0.3,
    tail: 'square',
    tailTone: ['grama', -1],
    dorsal: [0.25, 0.85, 5],
    spiny: true,
    finTone: ['grama', -2],
    eye: 3,
    marks: (c, inBody) => {
      spots('pinho', -1, (x, y) => [10, 11, 16, 17, 21, 22].includes(x) && y > 10 && y < 21)(c, inBody)
      // the eyespot at the tail's base: a black dot ringed in yellow
      for (let y = 13; y < 19; y++)
        for (let x = 24; x < 30; x++) {
          const d = (x - 26.5) ** 2 + (y - 15.5) ** 2
          if (d < 2.5) put(c, x, y, 'contorno', 0)
          else if (d < 5.5) put(c, x, y, 'milho', 1)
        }
    },
  })

function lambari(): Canvas {
  const c = fish({
    body: [14, 16, 11, 5.5],
    back: ['ardosia', 0],
    belly: ['algodao', 0],
    bellyFrom: 0.1,
    tail: 'fork',
    tailTone: ['fruta', -1],
    dorsal: [0.45, 0.58, 4],
    adipose: true,
    eye: 3,
    marks: (cv) => {
      for (let x = 9; x < 24; x++) repaint(cv, x, 15, () => ['algodao', 2])
      for (const [x, y] of [
        [10, 13],
        [11, 13],
        [10, 14],
        [11, 14],
        [22, 15],
        [23, 15],
        [22, 16],
        [23, 16],
      ] as const)
        put(cv, x, y, 'contorno', 0)
    },
  })
  return c
}

/** The tilapia keeps its own hand drawing: scales row by row, bars, a fan of fin rays. */
function tilapia(): Canvas {
  const c = canvas()
  for (let k = 0; k < 10; k++) {
    const x = 9 + k * 1.4
    const top = 5 + Math.abs(k - 4) * 0.35
    for (let y = pyRound(top); y < 11; y++) put(c, pyRound(x), y, 'ardosia', k % 2 ? -1 : -2)
  }
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 6; j++) {
      if (Math.abs(i - 5.5) <= 1.5 + j * 0.9) put(c, 25 + j, 10 + i, 'ardosia', (i + (j > 2 ? 1 : 0)) % 2 ? -1 : -2)
    }
    if (Math.abs(i - 5.5) <= 5) put(c, 30, 10 + i, 'fruta', i % 3 ? 0 : -1)
  }
  ball(c, 15, 16.5, 12, 7.5, 'ardosia', { base: 0, range: 2 })
  for (let y = 17; y < 24; y++) {
    for (let x = 4; x < 26; x++) {
      const inBelly = (x - 14) ** 2 / 130 + (y - 25) ** 2 / 40 <= 1
      repaint(c, x, y, (p) => (p[0] === 'ardosia' && inBelly ? ['algodao', y > 21 ? -2 : -1] : undefined))
    }
  }
  for (let y = 11; y < 20; y += 2) {
    for (let x = 9 + (Math.floor(y / 2) % 2) * 2; x < 25; x += 4) {
      for (const dx of [0, 1, 2])
        repaint(c, x + dx, y + (dx === 1 ? 0 : 1), (p) => (p[0] === 'ardosia' ? [p[0], p[1] - 1] : undefined))
    }
  }
  for (const bx of [11, 16, 21]) {
    for (let y = 11; y < 22; y++) {
      for (const X of [bx, bx + 1]) {
        repaint(c, X, y, (p) =>
          (y + X) % 3 && (p[0] === 'ardosia' || p[0] === 'algodao') ? ['ardosia', -3] : undefined,
        )
      }
    }
  }
  for (let y = 12; y < 22; y++) {
    const x = 8 + pyRound(1.6 * Math.sin(((y - 12) / 9) * Math.PI))
    put(c, x, y, 'ardosia', -3)
    put(c, x - 1, y, 'ardosia', 1)
  }
  const rays: readonly Pt[] = [
    [0, 0],
    [1, 1],
    [2, 1],
    [3, 2],
    [1, 2],
    [2, 3],
  ]
  rays.forEach(([dx, dy], k) => put(c, 11 + dx, 17 + dy, 'fruta', k % 2 ? -1 : -2))
  put(c, 3, 16, 'contorno', 0)
  put(c, 4, 16, 'ardosia', -3)
  for (let dx = -2; dx < 2; dx++)
    for (let dy = -2; dy < 2; dy++)
      if (Math.abs(dx + 0.5) + Math.abs(dy + 0.5) <= 2.5) put(c, 6 + dx, 14 + dy, 'algodao', -1)
  for (const [dx, dy] of [
    [-1, -1],
    [0, -1],
    [-1, 0],
    [0, 0],
  ] as const)
    put(c, 6 + dx, 14 + dy, 'contorno', 0)
  put(c, 5, 13, 'algodao', 3)
  return c
}

function arraia(): Canvas {
  const c = canvas()
  // the tail with its sting, behind the disc
  line([16, 20], [18, 30], (x, y, k) => {
    put(c, x, y, 'terra', -1)
    put(c, x + 1, y, 'terra', -3)
    if (k === 6) {
      put(c, x + 2, y, 'algodao', -1)
      put(c, x + 3, y + 1, 'algodao', -2)
    }
  })
  ball(c, 16, 13, 13, 10.5, 'terra', { base: 0, range: 2, dome: 0.5 })
  // eyespots: pale rings with a dark heart, spread on the disc
  for (const [x, y] of [
    [9, 9],
    [15, 7],
    [21, 9],
    [7, 14],
    [13, 13],
    [19, 13],
    [24, 15],
    [10, 18],
    [17, 18],
  ] as const) {
    for (const [dx, dy] of [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ] as const)
      put(c, x + dx, y + dy, 'milho', 0)
    put(c, x, y, 'madeira-escura', -1)
  }
  // the eyes and spiracles
  put(c, 13, 5, 'contorno', 0)
  put(c, 18, 5, 'contorno', 0)
  put(c, 13, 4, 'algodao', 1)
  put(c, 18, 4, 'algodao', 1)
  return c
}

function minhoca(): Canvas {
  const c = canvas()
  // an S of segments, the band (clitellum) a step darker
  const path: Pt[] = []
  for (let k = 0; k <= 40; k++) {
    const t = k / 40
    path.push([5 + t * 22, 16 + Math.sin(t * Math.PI * 2.2) * 8])
  }
  for (let k = 0; k < path.length - 1; k++) {
    const r = k < 2 || k > 37 ? 1.6 : 2.4
    tube(c, path[k]!, path[k + 1]!, r, r, 'rabanete', { base: k > 8 && k < 13 ? -1 : 1, range: 2, round: true })
  }
  // the rings between segments, across the body
  for (let k = 3; k < path.length - 2; k += 2) {
    const [x0, y0] = path[k - 1]!
    const [x1, y1] = path[k + 1]!
    const [nx, ny] = [-(y1 - y0), x1 - x0]
    const n = Math.hypot(nx, ny)
    for (const d of [-1.5, -0.5, 0.5, 1.5])
      nudge(c, Math.round(path[k]![0] + (nx / n) * d), Math.round(path[k]![1] + (ny / n) * d), -1)
  }
  return c
}

function massa(): Canvas {
  const c = canvas()
  // a ball of maize dough pinched by fingers, a crumb beside it
  ball(c, 15, 17, 10.5, 9, 'milho', { base: -1, range: 2, glint: ['algodao', 0] })
  for (const [x, y] of [
    [11, 13],
    [17, 11],
    [20, 17],
    [13, 20],
  ] as const) {
    tiltedBall(c, x, y, 2.2, 1.6, 0.6, 'milho', { base: -2, range: 1, dither: false })
    nudge(c, x - 1, y - 2, 1)
  }
  for (let y = 9; y < 26; y++) for (let x = 5; x < 26; x++) if ((x * 7 + y * 11) % 17 === 0) nudge(c, x, y, -1)
  ball(c, 26, 25, 3, 2.5, 'milho', { base: -1, range: 2 })
  return c
}

/** A fish hook: shank down from the eye, the bend and the barb. */
function hook(c: Canvas, x: number, top: number, bottom: number): void {
  line([x, top], [x, bottom], (px, py) => put(c, px, py, 'ferro', 1))
  for (const [dx, dy, t] of [
    [1, 1, 0],
    [2, 1, -1],
    [3, 0, 0],
    [4, -1, 1],
    [4, -2, 1],
    [4, -3, 1],
    [3, -3, 2],
  ] as const)
    put(c, x + dx, bottom + dy, 'ferro', t)
  put(c, x, top - 1, 'ferro', 2)
  put(c, x + 1, top - 1, 'ferro', 0)
}

function iscaFruta(): Canvas {
  const c = canvas()
  line([16, 0], [16, 9], (x, y) => put(c, x, y, 'algodao', 0))
  hook(c, 16, 10, 25)
  // pieces of ripe fruit threaded on the hook
  tiltedBall(c, 14, 19, 5, 4, -0.4, 'laranja', { base: 0, range: 2, glint: ['algodao', 1] })
  tiltedBall(c, 19, 23, 4, 3, 0.4, 'fruta', { base: 0, range: 2, shadow: 1 })
  return c
}

function iscaBoa(): Canvas {
  const c = canvas()
  // a lure: a plug-shaped body, red head, white flank, a diving lip and two treble hooks
  tube(c, [6, 13], [26, 13], 4.5, 2.5, 'algodao', { base: 1, range: 2, round: true })
  for (let y = 7; y < 19; y++)
    for (let x = 0; x < 11; x++) repaint(c, x, y, (p) => (p[0] === 'algodao' ? ['fruta', p[1] - 1] : undefined))
  for (let x = 12; x < 25; x += 2) nudge(c, x, 11, -1)
  put(c, 7, 11, 'contorno', 0)
  put(c, 7, 10, 'algodao', 3)
  const lip: Pt[] = [
    [1, 14],
    [4, 13],
    [5, 17],
    [2, 18],
  ]
  const { rows, at } = polygonRows(lip)
  rows.forEach((r, i) => [...r].forEach((ch, j) => ch === '#' && put(c, at[0] + j, at[1] + i, 'agua', 2 - i)))
  for (const hx of [12, 22]) {
    line([hx, 18], [hx, 21], (x, y) => put(c, x, y, 'ferro', 0))
    for (const dx of [-3, 0, 3]) {
      put(c, hx + dx, 23, 'ferro', 1)
      put(c, hx + dx, 22, 'ferro', 0)
      put(c, hx + dx + Math.sign(dx || 1), 24, 'ferro', -1)
    }
    line([hx - 3, 22], [hx + 3, 22], (x, y) => put(c, x, y, 'ferro', 0))
  }
  put(c, 27, 13, 'ferro', 2)
  put(c, 28, 13, 'ferro', 0)
  return c
}

export const ICONS: readonly Icon[] = [
  ['peixe-lambari', 'Lambari', lambari],
  ['peixe-tilapia', 'Tilápia', tilapia],
  ['peixe-cara', 'Cará', cara],
  ['peixe-piau', 'Piau', piau],
  ['peixe-bagre', 'Bagre', bagre],
  ['peixe-mandi', 'Mandi', mandi],
  ['peixe-traira', 'Traíra', traira],
  ['peixe-cascudo', 'Cascudo', cascudo],
  ['peixe-dourado', 'Dourado', dourado],
  ['peixe-tucunare', 'Tucunaré', tucunare],
  ['peixe-pacu', 'Pacu', pacu],
  ['peixe-pintado', 'Pintado', pintado],
  ['peixe-arraia', 'Arraia', arraia],
  ['peixe-pirarucu', 'Pirarucu', pirarucu],
  ['isca-minhoca', 'Minhoca', minhoca],
  ['isca-massa', 'Massa de fubá', massa],
  ['isca-fruta', 'Isca de fruta', iscaFruta],
  ['isca-boa', 'Isca boa', iscaBoa],
]
