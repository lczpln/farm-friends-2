/**
 * Fish and bait icons redrawn by hand at density 2. Every fish faces left on one builder (body, belly, fins, tail,
 * eye, barbels) and keeps its own markings, so the set reads as one family while each species is told apart.
 */
import type { Icon } from './icons-build'
import {
  type Pt,
  ball,
  canvas,
  line,
  nudge,
  polygonRows,
  put,
  repaint,
  speck,
  tiltedBall,
  toneOf,
  tube,
} from './icon-kit'
import type { Canvas } from './painter'

type Tone = readonly [family: string, tone: number]
type TailShape = 'none' | 'fork' | 'round' | 'square' | 'lunate'
type DorsalShape = 'soft' | 'spiny' | 'sail' | 'round'

/** Half heights of the body above and below its middle line, as shares of `height`, from snout (t 0) to tail (t 1). */
type Profile = readonly number[]
const PROFILE_T = [0, 0.1, 0.25, 0.45, 0.7, 0.9, 1] as const
const SLENDER_UP: Profile = [0.3, 0.62, 0.9, 1, 0.8, 0.42, 0.3]
const SLENDER_DOWN: Profile = [0.22, 0.58, 0.88, 1, 0.82, 0.42, 0.3]
const DEEP_UP: Profile = [0.36, 0.75, 1, 1, 0.82, 0.42, 0.28]
const DEEP_DOWN: Profile = [0.3, 0.7, 0.95, 1, 0.8, 0.4, 0.28]
const FLAT_HEAD_UP: Profile = [0.22, 0.45, 0.7, 0.92, 0.82, 0.45, 0.3]

/** Body px: which share of its height sits above (0 = back) and its place along (t). */
interface BodyPx {
  t: number
  v: number
}

interface FishSpec {
  /** snout x, tail-base x (art px), the middle line y and the body's half height */
  from: number
  to: number
  cy: number
  height: number
  up?: Profile
  down?: Profile
  back: Tone
  belly: Tone
  /** where the belly colour starts, as a share of the height from the back (0..1) */
  bellyFrom?: number
  tail: TailShape
  tailLength?: number
  tailTone: Tone
  /** the tail's outer rim in another colour (none when undefined) */
  tailEdge?: Tone
  /** the dorsal fin: from and to along the back (t), its height and kind */
  dorsal?: readonly [from: number, to: number, height: number]
  dorsalShape?: DorsalShape
  finTone?: Tone
  /** the anal fin along the belly (t) and its height */
  anal?: readonly [from: number, to: number, height: number]
  adipose?: boolean
  pectoral?: boolean
  visibleGlint?: boolean
  lowBarbels?: boolean
  barbels?: number
  eye?: 2 | 3
  /** iris colour round the pupil */
  iris?: Tone
  /** the mouth's length in px, from the snout back */
  mouth?: number
  /** a lateral line drawn a step lighter */
  lateral?: boolean
  /** scale edges a step darker on the upper body */
  scales?: boolean
  /** markings painted on the body after it is lit: see BodyPx */
  marks?: (c: Canvas, at: (x: number, y: number) => BodyPx | undefined) => void
}

const DEFAULT_FIN: Tone = ['ardosia', -2]
/** How much taller the body is drawn than its spec's half height. */
const FISH_GROW = 1.15

/** A profile's value at t, eased between its points. */
function profileAt(p: Profile, t: number): number {
  const k = Math.max(
    0,
    PROFILE_T.findIndex((pt, i) => t <= (PROFILE_T[i + 1] ?? 2) && t >= pt),
  )
  const t0 = PROFILE_T[k]!
  const t1 = PROFILE_T[k + 1] ?? 1
  const f = t1 > t0 ? (t - t0) / (t1 - t0) : 0
  const ease = (1 - Math.cos(f * Math.PI)) / 2
  return p[k]! + ((p[k + 1] ?? p[k]!) - p[k]!) * ease
}

/** Distance from p to the segment a-b. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}

/**
 * A fin: the solid shape spanned by its rays (base points to end points), each px toned by its nearest ray, so rays
 * and the membrane between them alternate; the outer rim a step lighter (or in `edge`).
 */
function finFan(c: Canvas, rays: readonly (readonly [Pt, Pt])[], [fam, tone]: Tone, edge?: Tone): void {
  const outline: Pt[] = [...rays.map((r) => r[0]), ...rays.map((r) => r[1]).reverse()]
  const { rows, at } = polygonRows(outline)
  rows.forEach((r, i) =>
    [...r].forEach((ch, j) => {
      if (ch !== '#') return
      const p: Pt = [at[0] + j + 0.5, at[1] + i + 0.5]
      let best = 0
      let bestD = Infinity
      rays.forEach(([ra, rb], k) => {
        const d = segDist(p, ra, rb)
        if (d < bestD) [best, bestD] = [k, d]
      })
      let rimD = Infinity
      for (let k = 0; k + 1 < rays.length; k++) rimD = Math.min(rimD, segDist(p, rays[k]![1], rays[k + 1]![1]))
      const rim = rimD < 0.9
      const ray = Math.floor(best / 2) % 2
      put(c, p[0], p[1], rim && edge ? edge[0] : fam, rim ? (edge ? edge[1] : tone + 1) : tone - ray)
    }),
  )
}

function fish(s: FishSpec): Canvas {
  const c = canvas()
  // drawn a little larger than the spec's numbers, so the fish fills its cell like the other icons
  const from = s.from - 1
  const { to, cy } = s
  const height = s.height * FISH_GROW
  const up = s.up ?? SLENDER_UP
  const down = s.down ?? SLENDER_DOWN
  const fin = s.finTone ?? DEFAULT_FIN
  const len = to - from
  const tOf = (x: number): number => (x + 0.5 - from) / len
  const topAt = (x: number): number => cy - height * profileAt(up, Math.min(1, Math.max(0, tOf(x))))
  const botAt = (x: number): number => cy + height * profileAt(down, Math.min(1, Math.max(0, tOf(x))))
  const xAt = (t: number): number => Math.round(from + t * len)

  // ---- behind the body: tail, dorsal, anal, adipose
  const tl = s.tailLength ?? 7
  const tailRays: [Pt, Pt][] = []
  const tTop = topAt(to)
  const tBot = botAt(to)
  const spread = Math.max(height * 0.95, 5)
  for (let k = 0; k <= 14; k++) {
    const f = k / 14 // 0 top lobe .. 1 bottom lobe
    const a: Pt = [to - 1, tTop + (tBot - tTop) * f]
    const off = (f - 0.5) * 2 // -1..1
    let reach = tl
    if (s.tail === 'fork') reach = tl * (0.45 + 0.55 * Math.pow(Math.abs(off), 0.7))
    else if (s.tail === 'lunate') reach = tl * (0.7 + 0.3 * Math.abs(off))
    else if (s.tail === 'round') reach = tl * (1 - 0.3 * off * off)
    tailRays.push([a, [a[0] + reach, cy + off * spread * (s.tail === 'round' ? 0.85 : 1)]])
  }
  if (s.tail !== 'none') finFan(c, tailRays, s.tailTone, s.tailEdge)

  if (s.dorsal) {
    const [d0, d1, h] = s.dorsal
    const rays: [Pt, Pt][] = []
    for (let x = xAt(d0); x <= xAt(d1); x++) {
      const k = (x - xAt(d0)) / Math.max(1, xAt(d1) - xAt(d0))
      const shape = s.dorsalShape ?? 'soft'
      const reach =
        shape === 'spiny'
          ? h * (0.75 + 0.25 * Math.sin(k * Math.PI)) * (x % 2 ? 1 : 0.82)
          : shape === 'sail'
            ? h * (1 - k * 0.2)
            : shape === 'round'
              ? h * Math.sin(Math.min(1, 0.15 + k) * Math.PI) * 0.9 + 1
              : h * (1 - k * 0.7)
      const base: Pt = [x, topAt(x) + 1]
      rays.push([base, [x + reach * 0.45, topAt(x) - reach]])
    }
    finFan(c, rays, fin)
  }
  const [a0, a1, ah] = s.anal ?? [0.66, 0.84, height * 0.6]
  const analRays: [Pt, Pt][] = []
  for (let x = xAt(a0); x <= xAt(a1); x++) {
    const k = (x - xAt(a0)) / Math.max(1, xAt(a1) - xAt(a0))
    analRays.push([
      [x, botAt(x) - 1],
      [x + ah * 0.5, botAt(x) + ah * (1 - k * 0.6)],
    ])
  }
  finFan(c, analRays, fin)
  if (s.adipose) {
    const ax = xAt(0.84)
    for (const [dx, dy] of [
      [0, 0],
      [1, -1],
      [2, -1],
      [3, 0],
      [1, 0],
      [2, 0],
    ] as const)
      put(c, ax + dx, topAt(ax) + dy, fin[0], fin[1] + (dy < 0 ? 1 : 0))
  }

  // ---- the body: a lit, countershaded spindle
  const bodyAt = new Map<string, BodyPx>()
  const bellyFrom = s.bellyFrom ?? 0.55
  for (let x = from; x <= to; x++) {
    const t = tOf(x)
    const top = topAt(x)
    const bot = botAt(x)
    for (let y = Math.floor(top); y <= Math.ceil(bot); y++) {
      if (y + 0.5 < top || y + 0.5 > bot) continue
      // a rounded snout: the first columns lose their corners
      if (t < 0.06 && (y + 0.5 < top + 0.8 || y + 0.5 > bot - 0.8)) continue
      const v = (y + 0.5 - top) / (bot - top)
      const sAcross = v * 2 - 1
      const nx = t < 0.22 ? -((0.22 - t) / 0.22) * 0.75 : t > 0.85 ? ((t - 0.85) / 0.15) * 0.35 : 0
      const ny = sAcross * 0.92
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny))
      const lit = toneOf([nx, ny, nz], x, y, { base: 0, range: 2 })
      const blend = v - bellyFrom
      const isBelly = blend > 0.04 || (blend > -0.04 && (x + y) % 2 === 0)
      const [fam, base] = isBelly ? s.belly : s.back
      put(c, x, y, fam, base + lit)
      bodyAt.set(`${x},${y}`, { t, v })
    }
  }
  const at = (x: number, y: number): BodyPx | undefined => bodyAt.get(`${x},${y}`)
  // scales: offset rows of small arcs, each edge a step darker, on the back and flank
  if (s.scales) {
    for (const [key, { t, v }] of bodyAt) {
      const [x, y] = key.split(',').map(Number) as [number, number]
      if (t < 0.28 || t > 0.95 || v > 0.8) continue
      const row = Math.floor(y / 2)
      if (y % 2 === 1 && (x + (row % 2) * 2) % 4 === 0) nudge(c, x, y, -1)
      else if (y % 2 === 0 && (x + (row % 2) * 2) % 4 === 1) nudge(c, x, y, 1)
    }
  }
  if (s.lateral) {
    for (let x = xAt(0.28); x <= to - 1; x++) {
      const y = Math.round(topAt(x) + (botAt(x) - topAt(x)) * 0.42)
      if (at(x, y)) nudge(c, x, y, x % 2 ? 1 : 2)
    }
  }
  s.marks?.(c, at)

  // ---- the head: gill cover, pectoral fin, eye, mouth, barbels
  const gx = xAt(0.25)
  const gTop = topAt(gx)
  const gBot = botAt(gx)
  for (let y = Math.ceil(gTop + 1); y <= Math.floor(gBot - 1); y++) {
    const f = (y - gTop) / (gBot - gTop)
    const x = gx + Math.round(1.6 * Math.sin(f * Math.PI)) - 1
    if (at(x, y)) {
      nudge(c, x, y, -1)
      nudge(c, x - 1, y, 1)
    }
  }
  // the pectoral fin: a small fan just behind the gill, low on the flank
  const pecBase: Pt = [gx + 1, cy + height * 0.25]
  if (s.pectoral !== false)
    finFan(
      c,
      [0, 1, 2, 3].map((k): [Pt, Pt] => [
        [pecBase[0], pecBase[1] + k * 0.5],
        [pecBase[0] + 4.5 - k * 0.4, pecBase[1] + 1.5 + k * 0.9],
      ]),
      [fin[0], fin[1] + 1],
    )
  // the eye: a dark pupil with a glint, its iris showing as a thin ring above and in front
  const ex = xAt(0.13)
  const ey = Math.round(topAt(ex) + (botAt(ex) - topAt(ex)) * 0.32)
  const e = s.eye ?? 2
  const iris = s.iris ?? [s.back[0], s.back[1] + 2]
  for (let dy = -1; dy <= e; dy++)
    for (let dx = -1; dx <= e; dx++) {
      const corner = (dx === -1 || dx === e) && (dy === -1 || dy === e)
      if (!corner) put(c, ex + dx, ey + dy, iris[0], iris[1] - (dx === e || dy === e ? 1 : 0))
    }
  for (let dy = 0; dy < e; dy++) for (let dx = 0; dx < e; dx++) put(c, ex + dx, ey + dy, 'contorno', 0)
  put(c, ex, ey, 'algodao', 3)
  // the mouth: a short dark slit from the snout, longer on big-mouthed fish
  const my = Math.round(cy + height * 0.08)
  for (let k = 0; k < (s.mouth ?? 2); k++) if (at(from + k, my)) put(c, from + k, my, s.back[0], s.back[1] - 3)
  if (s.barbels) {
    const b = s.barbels
    if (s.lowBarbels) line([from + 1, my], [from + b, my + 1], (x, y) => put(c, x, y, 'contorno', 0))
    else
      line(
        [from + 1, my - 1],
        [from + b * 0.9, my - 2 - b * 0.3],
        (x, y, k) => k > 0 && put(c, x, y - (k > 3 ? 1 : 0), 'contorno', 0),
      )
    line([from + 1, my + 1], [from + b * 0.55, my + 3], (x, y) => put(c, x, y, 'contorno', 0))
    line([from + 2, my + 2], [from + b * 0.8, my + 4], (x, y) => put(c, x, y, s.back[0], s.back[1] - 3))
  }
  if (s.visibleGlint) put(c, ex, ey, 'algodao', 3)
  return c
}

/** Paints body px where pick says, with one tone. */
const spots =
  (family: string, tone: number, pick: (x: number, y: number, p: BodyPx) => boolean) =>
  (c: Canvas, at: (x: number, y: number) => BodyPx | undefined): void => {
    for (let y = 0; y < 32; y++) {
      for (let x = 0; x < 32; x++) {
        const p = at(x, y)
        if (p && pick(x, y, p)) put(c, x, y, family, tone)
      }
    }
  }
/** Vertical bars at these shares of the length (t), `width` wide, above `below` (share of the height). */
const bars =
  (family: string, tone: number, ts: readonly number[], width: number, below = 0.85) =>
  (x: number, _y: number, p: BodyPx): boolean =>
    p.v < below && ts.some((t) => Math.abs(p.t - t) * 25 < width / 2) && (x + _y) % 5 !== 0

// Narrow silver body with one dark lateral stripe, yellow fins and a forked tail.
const canivete = (): Canvas =>
  fish({
    from: 2,
    to: 24,
    cy: 16,
    height: 3.6,
    back: ['ardosia', 1],
    belly: ['algodao', 1],
    bellyFrom: 0.55,
    tail: 'fork',
    tailLength: 6,
    tailTone: ['milho', 0],
    tailEdge: ['palha', -2],
    dorsal: [0.49, 0.63, 4],
    finTone: ['milho', -1],
    anal: [0.68, 0.8, 2],
    mouth: 1,
    iris: ['milho', 1],
    marks: spots('ardosia', -3, (_x, y, p) => p.t > 0.21 && y === 16),
  })

const curimba = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 5,
    up: DEEP_UP,
    back: ['ardosia', 1],
    belly: ['algodao', 0],
    bellyFrom: 0.53,
    tail: 'fork',
    tailTone: ['ardosia', 0],
    tailEdge: ['ardosia', -3],
    dorsal: [0.35, 0.57, 5],
    dorsalShape: 'sail',
    finTone: ['ardosia', -1],
    anal: [0.72, 0.85, 3],
    adipose: true,
    lateral: true,
    scales: true,
    mouth: 1,
    iris: ['milho', 1],
    marks: spots('folha-fria', 1, (x, y, p) => p.t > 0.22 && p.v < 0.33 && (x + y * 2) % 4 < 2),
  })

// A knifefish's long ribbon fin runs under the body, with no dorsal fin.
const sarapo = (): Canvas =>
  fish({
    from: 2,
    to: 29,
    cy: 15,
    height: 4,
    up: [0.28, 0.76, 1, 0.8, 0.55, 0.25, 0.11],
    down: [0.26, 0.72, 1, 1, 0.7, 0.27, 0.12],
    back: ['rocha-funda', 0],
    belly: ['pedra', -1],
    bellyFrom: 0.77,
    tail: 'none',
    tailTone: ['rocha-funda', -1],
    anal: [0.2, 0.88, 3.5],
    finTone: ['ardosia', -1],
    iris: ['palha', 2],
    mouth: 2,
    marks: spots('palha', 1, (x, y, p) => p.t > 0.2 && (x + Math.floor(y / 2)) % 5 === 0),
  })

// Tuvira's narrow, banded flank above a long ribbon fin.
const tuvira = (): Canvas =>
  fish({
    from: 2,
    to: 30,
    cy: 14,
    height: 4.1,
    up: [0.35, 0.76, 1, 0.88, 0.62, 0.27, 0.15],
    down: [0.28, 0.78, 0.86, 0.92, 0.6, 0.32, 0.15],
    back: ['pinho', -1],
    belly: ['palha', 1],
    bellyFrom: 0.78,
    tail: 'none',
    tailTone: ['pinho', -1],
    anal: [0.19, 0.9, 4.3],
    finTone: ['capacho', 0],
    iris: ['milho', 2],
    mouth: 3,
    marks: spots('palha', 1, (x, y, p) => p.t > 0.24 && (x + Math.floor(y * 0.7)) % 5 < 2),
  })

// The muçum has no paired fins. Its narrowing tail curls up behind the head.
function mucum(): Canvas {
  const eel = fish({
    from: 2,
    to: 30,
    cy: 16,
    height: 3.6,
    up: [0.58, 0.96, 1, 0.9, 0.75, 0.46, 0.15],
    down: [0.44, 0.91, 1, 0.84, 0.7, 0.4, 0.15],
    back: ['madeira-escura', -1],
    belly: ['capacho', 0],
    bellyFrom: 0.72,
    tail: 'none',
    tailTone: ['madeira-escura', -2],
    iris: ['palha', 1],
    pectoral: false,
    lateral: true,
    mouth: 4,
  })
  const c = canvas()
  const bend = [0, 1, 1, 2, 3, 3, 4, 4, 4, 3, 3, 2, 1, 0, -1, -2, -3, -4, -5, -5, -5, -4, -3]
  eel.px.forEach((row, y) =>
    row.forEach((p, x) => {
      if (p) put(c, x, y + (bend[x - 8] ?? 0), p[0], p[1])
    }),
  )
  return c
}

// Jacundá's broken dark line, red belly and the eye spot on the tail.
const jacunda = (): Canvas =>
  fish({
    from: 3,
    to: 24,
    cy: 16,
    height: 5,
    up: FLAT_HEAD_UP,
    back: ['folha', 0],
    belly: ['laranja', 0],
    bellyFrom: 0.58,
    tail: 'round',
    tailLength: 6,
    tailTone: ['pinho', -1],
    tailEdge: ['milho', 1],
    dorsal: [0.23, 0.85, 3.5],
    dorsalShape: 'spiny',
    finTone: ['folha', -1],
    anal: [0.63, 0.86, 2],
    iris: ['fruta', 2],
    mouth: 5,
    marks: (c, at) => {
      spots('pinho', -3, (x, y, p) => p.t > 0.21 && Math.abs(y - 15) <= (x % 5 < 3 ? 1 : 0))(c, at)
      spots('fruta', 0, (x, _y, p) => p.t > 0.3 && p.t < 0.68 && p.v > 0.77 && x % 4 !== 0)(c, at)
      ball(c, 24, 15, 2.3, 2.3, 'milho', { base: 1, range: 1 })
      ball(c, 24, 15, 1.4, 1.4, 'contorno', { range: 0 })
    },
  })

// The lungfish has a broad snout, a single tapering fin and long, slender paired fins.
function piramboia(): Canvas {
  const c = fish({
    from: 2,
    to: 30,
    cy: 15,
    height: 5,
    up: [0.44, 0.87, 1, 0.97, 0.79, 0.54, 0.2],
    down: [0.38, 0.88, 1, 0.88, 0.66, 0.42, 0.2],
    back: ['rocha-funda', 0],
    belly: ['couve', -1],
    bellyFrom: 0.72,
    tail: 'none',
    tailTone: ['rocha-funda', -1],
    dorsal: [0.55, 0.92, 2.4],
    dorsalShape: 'round',
    anal: [0.64, 0.9, 2],
    finTone: ['couve', -2],
    pectoral: false,
    iris: ['milho', 1],
    mouth: 4,
    marks: spots('milho', 1, (x, y, p) => p.t > 0.22 && p.v < 0.69 && speck(x, y, 2, 5)),
  })
  tube(c, [9, 18], [17, 24], 1.3, 0.55, 'pinho', { base: 1, range: 2 })
  tube(c, [19, 18], [24, 22], 1, 0.55, 'pinho', { base: 0, range: 2 })
  return c
}

const matrinxa = (): Canvas =>
  fish({
    from: 2,
    to: 23,
    cy: 16,
    height: 5.5,
    back: ['ardosia', 0],
    belly: ['algodao', 1],
    bellyFrom: 0.54,
    tail: 'lunate',
    tailTone: ['rocha-funda', 0],
    tailEdge: ['ardosia', -3],
    dorsal: [0.41, 0.62, 5],
    finTone: ['fruta', 0],
    anal: [0.59, 0.84, 4],
    lateral: true,
    adipose: true,
    scales: true,
    iris: ['milho', 1],
    marks: spots('ardosia', -2, (x, y) => Math.abs(x - 9) + Math.abs(y - 14) <= 1),
  })

const jau = (): Canvas =>
  fish({
    from: 2,
    to: 23,
    cy: 16,
    height: 6.5,
    up: FLAT_HEAD_UP,
    down: DEEP_DOWN,
    back: ['madeira-escura', -1],
    belly: ['algodao', 0],
    bellyFrom: 0.55,
    tail: 'fork',
    tailLength: 7,
    tailTone: ['madeira', -1],
    tailEdge: ['madeira-escura', -2],
    dorsal: [0.34, 0.56, 6],
    dorsalShape: 'sail',
    finTone: ['madeira', -1],
    adipose: true,
    iris: ['milho', 0],
    barbels: 10,
    lowBarbels: true,
    mouth: 5,
    marks: spots('madeira', 0, (x, y, p) => p.v < 0.5 && p.t > 0.25 && speck(x, y, 2, 9)),
  })

const lambari = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 5,
    back: ['ardosia', 1],
    belly: ['algodao', 1],
    bellyFrom: 0.58,
    tail: 'fork',
    tailTone: ['fruta', 0],
    tailEdge: ['fruta', -1],
    dorsal: [0.47, 0.58, 4],
    finTone: ['algodao', -1],
    adipose: true,
    iris: ['algodao', 1],
    lateral: true,
    scales: true,
    marks: (c, at) => {
      // the dark shoulder spot and the band to the tail
      spots('contorno', 0, (x, y, p) => Math.abs(p.t - 0.3) < 0.04 && p.v > 0.25 && p.v < 0.5)(c, at)
      spots('ardosia', -3, (x, y, p) => p.t > 0.86 && p.v > 0.35 && p.v < 0.65)(c, at)
    },
  })

const tilapia = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 7.5,
    up: DEEP_UP,
    down: DEEP_DOWN,
    back: ['ardosia', 0],
    belly: ['algodao', -1],
    bellyFrom: 0.62,
    tail: 'square',
    tailLength: 6,
    tailTone: ['ardosia', -1],
    tailEdge: ['fruta', 0],
    dorsal: [0.28, 0.92, 5],
    dorsalShape: 'spiny',
    anal: [0.65, 0.9, 4],
    eye: 3,
    iris: ['milho', -1],
    scales: true,
    marks: spots('ardosia', -4, bars('ardosia', -4, [0.38, 0.56, 0.74], 3.4, 0.8)),
  })

const cara = (): Canvas =>
  fish({
    from: 4,
    to: 23,
    cy: 16,
    height: 7.5,
    up: DEEP_UP,
    down: DEEP_DOWN,
    back: ['couve', 0],
    belly: ['grama', 1],
    bellyFrom: 0.6,
    tail: 'round',
    tailLength: 6,
    tailTone: ['couve', -1],
    dorsal: [0.25, 0.95, 4],
    dorsalShape: 'spiny',
    finTone: ['couve', -1],
    anal: [0.62, 0.92, 4],
    eye: 3,
    iris: ['fruta', 0],
    scales: true,
    marks: spots('pinho', -1, (x, y, p) => (p.t - 0.55) ** 2 * 120 + (p.v - 0.45) ** 2 * 30 < 1),
  })

const piau = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 5,
    back: ['palha', -1],
    belly: ['algodao', 0],
    bellyFrom: 0.55,
    tail: 'fork',
    tailTone: ['ardosia', -1],
    dorsal: [0.4, 0.55, 5],
    adipose: true,
    mouth: 1,
    scales: true,
    marks: spots('ardosia', -3, (x, y, p) =>
      [0.38, 0.6, 0.82].some((t) => (p.t - t) ** 2 * 400 + (p.v - 0.45) ** 2 * 18 < 1),
    ),
  })

const bagre = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 5,
    up: FLAT_HEAD_UP,
    back: ['pedra', 0],
    belly: ['algodao', -1],
    bellyFrom: 0.6,
    tail: 'fork',
    tailTone: ['pedra', -1],
    dorsal: [0.3, 0.42, 6],
    dorsalShape: 'sail',
    finTone: ['pedra', -2],
    adipose: true,
    barbels: 8,
    mouth: 4,
    lateral: true,
  })

const mandi = (): Canvas =>
  fish({
    from: 4,
    to: 23,
    cy: 16,
    height: 4.6,
    up: FLAT_HEAD_UP,
    back: ['palha', 0],
    belly: ['algodao', 0],
    bellyFrom: 0.62,
    tail: 'fork',
    tailTone: ['palha', -1],
    dorsal: [0.3, 0.42, 6],
    dorsalShape: 'sail',
    finTone: ['palha', -2],
    adipose: true,
    barbels: 6,
    mouth: 3,
    marks: spots('madeira-escura', -1, bars('madeira-escura', -1, [0.42, 0.72], 2.4, 0.6)),
  })

const traira = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 5.5,
    back: ['folha', 0],
    belly: ['palha', -1],
    bellyFrom: 0.62,
    tail: 'round',
    tailTone: ['folha', -1],
    dorsal: [0.38, 0.62, 5],
    dorsalShape: 'round',
    finTone: ['folha', -2],
    mouth: 5,
    iris: ['fruta', 0],
    scales: true,
    marks: (c, at) => {
      spots('pinho', -1, (x, y, p) => p.v < 0.7 && p.t > 0.25 && speck(x, y, 3, 4))(c, at)
      put(c, 5, 18, 'algodao', 2) // the teeth of a big mouth
      put(c, 7, 18, 'algodao', 2)
    },
  })

const jeju = (): Canvas =>
  fish({
    from: 3,
    to: 24,
    cy: 16,
    height: 4.7,
    up: FLAT_HEAD_UP,
    back: ['capacho', -1],
    belly: ['palha', 1],
    tail: 'round',
    tailLength: 6,
    tailTone: ['pedra', 0],
    dorsal: [0.45, 0.7, 4],
    dorsalShape: 'round',
    finTone: ['madeira', -1],
    iris: ['milho', 1],
    mouth: 4,
    marks: (c, at) => {
      // A dark, broken stripe from the gill to the rounded tail.
      spots('madeira-escura', -3, (x, y, p) => p.t > 0.22 && Math.abs(y - 16) <= (x % 5 < 3 ? 1 : 0))(c, at)
    },
  })

const piabanha = (): Canvas =>
  fish({
    from: 3,
    to: 22,
    cy: 16,
    height: 5.8,
    back: ['agua-brilho', -1],
    belly: ['algodao', 1],
    tail: 'fork',
    tailLength: 8,
    tailTone: ['milho', 0],
    tailEdge: ['ardosia', -2],
    finTone: ['palha', 0],
    dorsal: [0.43, 0.59, 5],
    anal: [0.64, 0.84, 3],
    adipose: true,
    scales: true,
    iris: ['milho', 1],
    marks: spots('ardosia', -2, (_x, _y, p) => p.t > 0.3 && p.t < 0.42 && p.v > 0.24 && p.v < 0.53),
  })

const piranha = (): Canvas =>
  fish({
    from: 4,
    to: 23,
    cy: 16,
    height: 8,
    up: [0.25, 0.5, 0.97, 1, 0.8, 0.4, 0.26],
    down: DEEP_DOWN,
    back: ['rocha', 1],
    belly: ['fruta', 1],
    bellyFrom: 0.49,
    tail: 'lunate',
    tailTone: ['rocha', -2],
    dorsal: [0.4, 0.61, 5],
    dorsalShape: 'sail',
    anal: [0.55, 0.87, 3],
    finTone: ['rocha', -1],
    iris: ['fruta', 2],
    mouth: 5,
    marks: (c, at) => {
      spots('algodao', 0, (x, y, p) => p.t > 0.29 && p.v < 0.51 && speck(x, y, 4, 3))(c, at)
      for (const x of [4, 6]) put(c, x, 18, 'algodao', 3)
    },
  })

const truta = (): Canvas =>
  fish({
    from: 3,
    to: 24,
    cy: 16,
    height: 5.1,
    back: ['couve', 0],
    belly: ['algodao', 1],
    tail: 'square',
    tailLength: 6,
    tailTone: ['couve', -1],
    dorsal: [0.4, 0.6, 4],
    adipose: true,
    finTone: ['agua-brilho', -2],
    mouth: 4,
    marks: (c, at) => {
      // Rainbow trout's pink band just below its freckled back.
      spots('rabanete', 2, (_x, _y, p) => p.t > 0.24 && p.v >= 0.4 && p.v < 0.62)(c, at)
      spots('pinho', -3, (x, y, p) => p.t > 0.2 && p.v < 0.48 && speck(x, y, 3, 8))(c, at)
    },
  })

const piracanjuba = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 6.4,
    back: ['palha', 0],
    belly: ['algodao', 0],
    tail: 'fork',
    tailTone: ['fruta', 1],
    tailEdge: ['fruta', -2],
    dorsal: [0.45, 0.64, 5],
    finTone: ['fruta', 0],
    anal: [0.6, 0.85, 3],
    adipose: true,
    scales: true,
    lateral: true,
    marks: spots('rocha-funda', -1, (_x, _y, p) => p.t > 0.78 && Math.abs(p.v - 0.48) < 0.24),
  })

const cascudo = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 17,
    height: 5.5,
    up: FLAT_HEAD_UP,
    down: [0.2, 0.35, 0.45, 0.5, 0.5, 0.4, 0.3],
    back: ['madeira-escura', 0],
    belly: ['madeira-escura', -1],
    bellyFrom: 0.7,
    tail: 'lunate',
    tailTone: ['madeira-escura', -1],
    dorsal: [0.25, 0.55, 7],
    dorsalShape: 'sail',
    finTone: ['madeira-escura', -1],
    barbels: 3,
    visibleGlint: true,
    marks: (c, at) => {
      // armour plates in rows, and pale spots
      spots(
        'madeira-escura',
        -2,
        (x, y, p) => p.t > 0.25 && (x + (Math.floor(y / 3) % 2) * 2) % 4 === 0 && y % 3 === 0,
      )(c, at)
      spots('palha', -1, (x, y) => speck(x, y, 5, 9))(c, at)
    },
  })

const dourado = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 6,
    back: ['milho', 0],
    belly: ['algodao', 1],
    bellyFrom: 0.66,
    tail: 'fork',
    tailLength: 8,
    tailTone: ['laranja', 0],
    tailEdge: ['fruta', -1],
    dorsal: [0.42, 0.58, 5],
    finTone: ['laranja', -1],
    adipose: true,
    mouth: 4,
    iris: ['milho', 1],
    scales: true,
    lateral: true,
    marks: spots('laranja', -1, (x, y, p) => p.v < 0.6 && p.t > 0.3 && y % 2 === 1 && (x + y) % 4 === 0),
  })

const tucunare = (): Canvas =>
  fish({
    from: 3,
    to: 23,
    cy: 16,
    height: 6.5,
    up: DEEP_UP,
    back: ['grama', 0],
    belly: ['milho', 0],
    bellyFrom: 0.55,
    tail: 'square',
    tailTone: ['grama', -1],
    dorsal: [0.25, 0.85, 5],
    dorsalShape: 'spiny',
    finTone: ['grama', -2],
    anal: [0.62, 0.86, 4],
    eye: 3,
    iris: ['fruta', 0],
    mouth: 4,
    scales: true,
    marks: (c, at) => {
      spots('pinho', -2, bars('pinho', -2, [0.35, 0.55, 0.75], 2.8, 0.75))(c, at)
      // the eyespot at the tail's base: a black dot ringed in yellow
      for (let y = 12; y < 21; y++)
        for (let x = 22; x < 29; x++) {
          const d = (x - 24.5) ** 2 + (y - 15.5) ** 2
          if (d < 2.3) put(c, x, y, 'contorno', 0)
          else if (d < 5) put(c, x, y, 'milho', 1)
        }
    },
  })

const pacu = (): Canvas =>
  fish({
    from: 4,
    to: 23,
    cy: 16,
    height: 8.5,
    up: DEEP_UP,
    down: DEEP_DOWN,
    back: ['ardosia', 0],
    belly: ['laranja', 0],
    bellyFrom: 0.58,
    tail: 'fork',
    tailLength: 6,
    tailTone: ['ardosia', -2],
    dorsal: [0.48, 0.66, 4],
    finTone: ['ardosia', -2],
    anal: [0.6, 0.9, 3],
    adipose: true,
    eye: 3,
    mouth: 2,
  })

const pintado = (): Canvas =>
  fish({
    from: 2,
    to: 23,
    cy: 16,
    height: 5,
    up: FLAT_HEAD_UP,
    back: ['ardosia', 0],
    belly: ['algodao', 1],
    bellyFrom: 0.62,
    tail: 'fork',
    tailLength: 7,
    tailTone: ['ardosia', -1],
    dorsal: [0.32, 0.45, 6],
    dorsalShape: 'sail',
    adipose: true,
    barbels: 9,
    mouth: 4,
    marks: (c, at) => {
      spots('contorno', 0, (x, y, p) => p.v < 0.6 && p.t > 0.2 && speck(x, y, 2, 5))(c, at)
      spots('ardosia', -3, bars('ardosia', -3, [0.5, 0.72], 1.6, 0.6))(c, at)
    },
  })

const pirarucu = (): Canvas =>
  fish({
    from: 2,
    to: 23,
    cy: 16,
    height: 5.2,
    back: ['couve', -1],
    belly: ['algodao', -1],
    bellyFrom: 0.62,
    tail: 'round',
    tailLength: 6,
    tailTone: ['fruta', -1],
    tailEdge: ['fruta', -2],
    dorsal: [0.68, 0.92, 4],
    dorsalShape: 'round',
    finTone: ['couve', -2],
    anal: [0.68, 0.92, 4],
    mouth: 4,
    scales: true,
    marks: (c, at) => {
      // the scales toward the tail edged red, as on a grown pirarucu
      spots(
        'fruta',
        -1,
        (x, y, p) => p.t > 0.55 && p.v < 0.8 && y % 2 === 1 && (x + (Math.floor(y / 2) % 2) * 2) % 4 === 0,
      )(c, at)
      spots('fruta', 0, (x, y, p) => p.t > 0.75 && p.v > 0.5 && p.v < 0.9 && speck(x, y, 1, 2))(c, at)
    },
  })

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
  // eyespots: orange hearts in a dark ring, smaller toward the rim
  for (const [x, y, r] of [
    [10, 9, 2.2],
    [17, 8, 2.2],
    [23, 11, 1.8],
    [7, 15, 1.8],
    [14, 14, 2.4],
    [21, 17, 2.2],
    [11, 20, 1.8],
    [17, 21, 1.6],
  ] as const) {
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const d = Math.hypot(dx, dy)
        if (d <= r - 0.9) put(c, x + dx, y + dy, 'laranja', dx + dy < 0 ? 1 : 0)
        else if (d <= r + 0.2) put(c, x + dx, y + dy, 'madeira-escura', -1)
      }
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
  // one hook hanging from a ring under the belly
  hook(c, 18, 19, 26)
  put(c, 27, 13, 'ferro', 2)
  put(c, 28, 13, 'ferro', 0)
  return c
}

/** A silvery live minnow under a cork float, distinct from a landed lambari. */
function iscaViva(): Canvas {
  const c = fish({
    from: 5,
    to: 22,
    cy: 20,
    height: 3.8,
    back: ['agua', 1],
    belly: ['algodao', 1],
    tail: 'fork',
    tailTone: ['laranja', 0],
    dorsal: [0.46, 0.62, 3],
    finTone: ['agua-brilho', 0],
    lateral: true,
  })
  line([13, 4], [13, 15], (x, y) => put(c, x, y, 'algodao', 0))
  ball(c, 13, 8, 3.5, 4.6, 'algodao', { base: 0, range: 2 })
  ball(c, 13, 8, 3.5, 4.6, 'fruta', { base: 0, range: 2, cut: (_, y) => y >= 8 })
  put(c, 12, 5, 'algodao', 2)
  return c
}

/** A tiger-striped surface plug with an orange throat and a feathered tail. */
function iscaTucunare(): Canvas {
  const c = canvas()
  hook(c, 11, 16, 25)
  hook(c, 22, 15, 22)
  tube(c, [22, 12], [30, 7], 1.8, 0.7, 'fruta', { base: 1, range: 2 })
  tube(c, [23, 12], [30, 13], 1.5, 0.8, 'laranja', { base: 0, range: 2 })
  tube(c, [7, 13], [24, 11], 5.8, 2.3, 'milho', { base: 1, range: 2, round: true }, (x, y, t, s) => {
    if (s < -0.52) put(c, x, y, 'grama', 2)
    if (s > 0.45) put(c, x, y, 'laranja', s > 0.78 ? -1 : 1)
    if (x > 9 && x < 23 && (x + Math.floor(y / 3)) % 5 < 2 && s < 0.1) put(c, x, y, 'grama', -3)
  })
  ball(c, 7, 12, 3, 3, 'fruta', { range: 2 })
  ball(c, 7, 12, 1.8, 1.8, 'contorno', { range: 0 })
  put(c, 6, 11, 'algodao', 2)
  put(c, 2, 13, 'ferro', 2)
  return c
}

/** A rolled tin rim, moist soil and a pink worm draped over the edge. */
function lataMinhoca(): Canvas {
  const c = canvas()
  ball(c, 16, 24, 11, 4, 'ardosia', { base: 1, range: 2 })
  tube(c, [16, 10], [16, 24], 11, 11, 'agua', { base: 1, range: 3 })
  for (const y of [16, 23]) ball(c, 16, y, 11, 3.6, 'agua-brilho', { base: 0, range: 2, cut: (_, py) => py < y + 1 })
  for (const y of [16, 23]) ball(c, 16, y - 1, 11, 3.5, 'agua', { base: -1, range: 3, cut: (_, py) => py < y + 1 })
  ball(c, 16, 10, 12, 5, 'agua-brilho', { base: 1, range: 2 })
  ball(c, 16, 10, 10, 3.6, 'terra-arada', { base: 0, range: 2 })
  for (const [x, y] of [
    [9, 10],
    [15, 8],
    [22, 10],
    [17, 11],
  ] as const)
    put(c, x, y, 'terra', 0)
  const body: Pt[] = [
    [9, 10],
    [10, 6],
    [13, 4],
    [16, 5],
    [17, 10],
    [19, 15],
    [22, 17],
    [23, 20],
    [21, 22],
  ]
  for (let i = 1; i < body.length; i++)
    tube(c, body[i - 1]!, body[i]!, 1.9, 1.9, 'rabanete', { base: i === 5 ? 0 : 1, range: 2, round: true })
  for (const [x, y] of body.slice(1, -1)) nudge(c, x, y, -1)
  return c
}

export const ICONS: readonly Icon[] = [
  ['peixe-canivete', 'Canivete', canivete],
  ['peixe-curimba', 'Curimba', curimba],
  ['peixe-sarapo', 'Sarapó', sarapo],
  ['peixe-tuvira', 'Tuvira', tuvira],
  ['peixe-mucum', 'Muçum', mucum],
  ['peixe-jacunda', 'Jacundá', jacunda],
  ['peixe-piramboia', 'Piramboia', piramboia],
  ['peixe-matrinxa', 'Matrinxã', matrinxa],
  ['peixe-jau', 'Jaú', jau],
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
  ['peixe-jeju', 'Jeju', jeju],
  ['peixe-piabanha', 'Piabanha', piabanha],
  ['peixe-piranha', 'Piranha', piranha],
  ['peixe-truta', 'Truta', truta],
  ['peixe-piracanjuba', 'Piracanjuba', piracanjuba],
  ['isca-minhoca', 'Minhoca', minhoca],
  ['isca-massa', 'Massa de fubá', massa],
  ['isca-fruta', 'Isca de fruta', iscaFruta],
  ['isca-boa', 'Isca boa', iscaBoa],
  ['isca-viva', 'Isca viva', iscaViva],
  ['isca-tucunare', 'Isca de tucunaré', iscaTucunare],
  ['lata-minhoca', 'Lata de minhoca', lataMinhoca],
]
