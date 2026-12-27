/** Grains, drawn at density 2: arroz, aveia, amaranto. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, plant, seedStage, stage } from './fases-kit'
import { type Pt, ball, line, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- What every grass shares: a tuft of blades, thin stems leaning out of it ----------

/** A blade of the tuft: degrees it rises (from -90 upright), length share, droop share, tone. Back ones first. */
type TuftBlade = readonly [deg: number, len: number, droop: number, tone: number]
const TUFT: readonly TuftBlade[] = [
  [-100, 1, 0.1, -2],
  [-76, 0.95, 0.12, -2],
  [-124, 0.95, 0.35, -1],
  [-54, 0.9, 0.38, -2],
  [-140, 0.85, 0.6, 0],
  [-38, 0.85, 0.62, -1],
  [-108, 0.7, 0.18, 0],
  [-68, 0.66, 0.2, -1],
  [-156, 0.62, 0.55, 1],
  [-24, 0.6, 0.55, 0],
]

/** A grass tuft from (cx, foot), its longest blade `len` px. */
function tuft(
  c: Canvas,
  cx: number,
  foot: number,
  len: number,
  family: (i: number) => readonly [string, number],
  blades = TUFT,
): void {
  blades.forEach(([deg, k, droop, tone], i) => {
    const [f, shift] = family(i)
    blade(c, [cx + Math.cos((deg * Math.PI) / 180) * 3, foot], deg, len * k, len * k * droop, 4, f, tone + shift)
  })
}

/** The sprout of a grass: three thin blades. */
const grassSprout = (family: string): Canvas =>
  plant(
    14,
    13,
    (c, cx, foot) => {
      blade(c, [cx - 1, foot], -114, 9, 1, 2, family, 1)
      blade(c, [cx, foot], -88, 10, 0, 2, family, 0)
      blade(c, [cx + 1, foot], -62, 8, 1.5, 2, family, -1)
    },
    5,
  )

/** A thin stem bowing out: from the foot to its top, two px (lit, shaded). Returns the point at t (0 foot .. 1 top). */
function reed(c: Canvas, foot: Pt, top: Pt, bow: number, family: string, tone: number): (t: number) => Pt {
  const at = (t: number): Pt => [foot[0] + (top[0] - foot[0]) * t ** bow, foot[1] + (top[1] - foot[1]) * t]
  const n = Math.ceil(foot[1] - top[1])
  for (let k = 0; k <= n; k++) {
    const [x, y] = at(k / n)
    put(c, x, y, family, tone)
    put(c, x + 1, y, family, tone - 2)
  }
  return at
}

// ---------- Arroz: a fountain of blades, heavy panicles bowing over to every side ----------

/** A rice panicle: where it leaves the tuft (x off the middle, share of the height), which side it bows to, its reach
 *  and fall in art px, its tone. Back ones first. */
interface RicePanicle {
  dx: number
  up: number
  side: -1 | 1
  reach: number
  fall: number
  tone: number
}
const RICE_PANICLES: readonly RicePanicle[] = [
  { dx: 1, up: 1, side: -1, reach: 9, fall: 8, tone: -1 },
  { dx: 0, up: 0.96, side: 1, reach: 11, fall: 9, tone: -2 },
  { dx: -3, up: 0.86, side: -1, reach: 13, fall: 12, tone: 0 },
  { dx: 4, up: 0.8, side: 1, reach: 14, fall: 12, tone: -1 },
  { dx: -1, up: 0.78, side: 1, reach: 6, fall: 12, tone: 0 },
  { dx: 0, up: 0.68, side: -1, reach: 8, fall: 12, tone: 1 },
]

/** Art px between two grains along a panicle. */
const RICE_GRAIN_STEP = 3
/** A rice grain hanging from its panicle: two px wide, three tall, lit on its left. */
const RICE_GRAIN: readonly (readonly [dx: number, dy: number, tone: number])[] = [
  [0, 0, 1],
  [1, 0, 0],
  [0, 1, 2],
  [1, 1, -1],
  [0, 2, 0],
  [1, 2, -2],
]

/** A panicle: a stem rising from the foot and bowing over, a fringe of single grains hanging all along the fall. */
function ricePanicle(
  c: Canvas,
  cx: number,
  foot: number,
  tall: number,
  p: RicePanicle,
  family: string,
  stemFamily: string,
): void {
  const crest: Pt = [cx + p.dx + p.side * 2, foot - tall * p.up]
  line([cx + p.dx * 0.6, foot], crest, (x, y) => put(c, x, y, stemFamily, p.tone))
  const at = (t: number): Pt => [
    crest[0] + p.side * p.reach * Math.sin((t * Math.PI) / 2),
    crest[1] - 2 * Math.sin(t * Math.PI) + p.fall * t * t,
  ]
  const steps = Math.round((p.reach + p.fall) * 2)
  let since = 0
  let last = at(0)
  let row = 0
  for (let i = 0; i <= steps; i++) {
    const q = at(i / steps)
    since += Math.hypot(q[0] - last[0], q[1] - last[1])
    last = q
    put(c, q[0], q[1], stemFamily, p.tone + 1)
    if (since < RICE_GRAIN_STEP && i < steps) continue
    since = 0
    // the grains hang in turns: one close under the stem, the next lower and further out
    for (const [out, down] of row++ % 2
      ? ([[0, 1]] as const)
      : ([
          [p.side * 2, 0],
          [-p.side, 3],
        ] as const))
      for (const [dx, dy, t] of RICE_GRAIN)
        put(c, Math.round(q[0] + out) + dx, Math.round(q[1] + down) + dy, family, p.tone + t)
  }
}

function arroz(): Stage[] {
  const j = plant(34, 24, (c, cx, foot) => tuft(c, cx, foot, 20, () => ['grama', 0]))
  const e = plant(42, 34, (c, cx, foot) => {
    tuft(c, cx, foot, 26, () => ['grama', 0])
    for (const p of RICE_PANICLES.slice(0, 5))
      ricePanicle(c, cx, foot, 26, { ...p, reach: p.reach * 0.7, fall: p.fall * 0.55 }, 'grama', 'grama')
  })
  const m = plant(46, 38, (c, cx, foot) => {
    tuft(c, cx, foot, 26, (i) => (i % 3 === 0 ? ['palha', -1] : ['grama', 0]))
    for (const p of RICE_PANICLES) ricePanicle(c, cx, foot, 31, p, 'milho', 'palha')
  })
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('grama')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', e),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Aveia: tall stems with open panicles, loose drops hanging from thin arms ----------

/** An oat stem: x of its top off the middle (share of the half width), its height share, tone. Back ones first. */
const OAT_STEMS: readonly (readonly [lean: number, height: number, tone: number])[] = [
  [0.05, 1, -1],
  [-0.42, 0.9, 0],
  [0.5, 0.86, -1],
  [-0.12, 0.72, 1],
  [0.28, 0.66, 0],
]
/** The panicle's arms: how far down the stem's top (art px), the side, how far out, how far its drop hangs. */
const OAT_ARMS: readonly (readonly [down: number, side: -1 | 1, out: number, hang: number])[] = [
  [0, 1, 2, 1],
  [2, -1, 4, 2],
  [5, 1, 5, 2],
  [8, -1, 5, 3],
  [11, 1, 4, 3],
]

/** The colours of a spikelet's lit and shaded sides, and how many steps the shaded one is lighter than its family. */
interface Husk {
  lit: string
  shaded: string
  pale: number
}
const GREEN_HUSK: Husk = { lit: 'grama', shaded: 'grama', pale: 1 }
/** The ripe drops are bleached, paler than rice's gold, so the two never look the same crop. */
const RIPE_HUSK: Husk = { lit: 'algodao', shaded: 'palha', pale: 1 }

/** An oat spikelet hanging from (x, y): two long husks closed to a drop, the lit one paler. */
function spikelet(c: Canvas, x: number, y: number, husk: Husk, tone: number): void {
  for (const [dx, dy, t] of [
    [0, 0, 0],
    [0, 1, 1],
    [1, 1, -1],
    [-1, 2, 1],
    [0, 2, 1],
    [1, 2, -1],
    [-1, 3, 1],
    [0, 3, 0],
    [1, 3, -2],
    [0, 4, 0],
    [1, 4, -2],
    [0, 5, -1],
  ] as const)
    put(c, x + dx, y + dy, t > 0 ? husk.lit : husk.shaded, tone + t + (t > 0 ? 0 : husk.pale))
}

function oats(w: number, h: number, tall: number, stems: number, ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const family = ripe ? 'palha' : 'grama'
    tuft(c, cx, foot, tall * 0.56, (i) => (ripe && i % 2 === 0 ? ['palha', -1] : ['folha-clara', 0]))
    for (const [lean, height, tone] of OAT_STEMS.slice(0, stems)) {
      const top: Pt = [cx + (lean * w) / 2, foot - tall * height]
      const at = reed(c, [cx + lean * 4, foot], top, 1.8, family, tone)
      for (const [down, side, out, hang] of OAT_ARMS) {
        const from = at(1 - down / (tall * height))
        const to: Pt = [from[0] + side * out, from[1] + 1]
        line(from, to, (x, y) => put(c, x, y, family, tone))
        spikelet(c, Math.round(to[0]), Math.round(to[1]) + hang - 1, ripe ? RIPE_HUSK : GREEN_HUSK, tone)
      }
    }
  })
}

function aveia(): Stage[] {
  const j = plant(32, 26, (c, cx, foot) => tuft(c, cx, foot, 22, () => ['folha-clara', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('folha-clara')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', oats(40, 44, 38, 4, false)),
    stage('maduro', 'Maduro', oats(44, 50, 44, 5, true)),
  ]
}

// ---------- Amaranto: a red stalk with red-ribbed leaves, a great magenta plume with hanging tassels ----------

/** An amaranth leaf up the stalk: its height share, side, size share, tone. */
const AMARANTH_LEAVES: readonly (readonly [up: number, side: -1 | 1, size: number, tone: number])[] = [
  [0.78, 1, 0.7, -1],
  [0.7, -1, 0.75, 0],
  [0.56, 1, 0.9, -1],
  [0.46, -1, 0.95, 0],
  [0.32, 1, 1, -1],
  [0.2, -1, 1, 1],
]

function amaranthStalk(c: Canvas, cx: number, foot: number, top: number, size: number, count: number): void {
  for (let y = foot; y >= top; y--) {
    put(c, cx - 1, y, 'rabanete', 0)
    put(c, cx, y, 'rabanete', -1)
    put(c, cx + 1, y, 'rabanete', -3)
  }
  for (const [up, side, k, tone] of AMARANTH_LEAVES.slice(AMARANTH_LEAVES.length - count)) {
    const y = foot - (foot - top) * up
    broadLeaf(c, [cx + side * 2, y], side < 0 ? -142 : -38, size * k, size * k * 0.5, LANCE, 'folha', {
      base: tone,
      rib: ['rabanete', -1],
      bend: size * 0.5,
    })
  }
}

/** A tassel of the plume: where it leaves the stalk (px down from the plume's top), the point it reaches (px off that
 *  start), how far its tip hangs, its radius and tone. Back ones first. */
interface Tassel {
  down: number
  to: Pt
  hang: number
  r: number
  tone: number
}
const PLUME: readonly Tassel[] = [
  { down: 17, to: [11, -5], hang: 7, r: 2, tone: -2 },
  { down: 18, to: [-11, -5], hang: 8, r: 2, tone: -1 },
  { down: 14, to: [8, -7], hang: 3, r: 2.2, tone: -1 },
  { down: 14, to: [-8, -7], hang: 3, r: 2.2, tone: 0 },
  { down: 22, to: [8, -2], hang: 9, r: 2.2, tone: -1 },
  { down: 22, to: [-8, -2], hang: 10, r: 2.2, tone: 0 },
  { down: 25, to: [0, -25], hang: 0, r: 3.4, tone: 0 },
  { down: 24, to: [4, -9], hang: 2, r: 2, tone: 0 },
  { down: 23, to: [-4, -10], hang: 2, r: 2, tone: 1 },
]
/** Art px between two tufts of flowers along a tassel. */
const TUFT_STEP = 1.6

/** A plume from its top (x, y): each tassel a string of tiny flower tufts, lit on the left, notched between. */
export function plume(c: Canvas, x: number, y: number, k: number, family: string, shift = 0): void {
  for (const tassel of PLUME) {
    const from: Pt = [x, y + tassel.down * k]
    const n = Math.ceil(((Math.hypot(...tassel.to) + tassel.hang) * k) / TUFT_STEP)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const px = from[0] + tassel.to[0] * k * Math.sin((t * Math.PI) / 2)
      const py = from[1] + tassel.to[1] * k * t + tassel.hang * k * t ** 3
      const r = Math.max(1, tassel.r * Math.sqrt(k) * (1 - t * 0.55))
      const sway = i % 2 ? 0.7 : -0.7 // the tufts stand to either side, so the edge is ragged like a feather's
      ball(c, px + sway, py, r, r, family, {
        base: tassel.tone + shift + (i % 3 === 0 ? 1 : 0),
        range: 2,
        dither: false,
      })
      if (i % 3 === 1) put(c, px + r * 0.4, py + r * 0.4, family, tassel.tone + shift - 2)
    }
  }
}

function amaranto(): Stage[] {
  const b = plant(
    14,
    13,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 5], (x, y) => put(c, x, y, 'rabanete', 0))
      broadLeaf(c, [cx, foot - 5], -146, 6, 4, LANCE, 'folha', { base: 1, rib: ['rabanete', 1] })
      broadLeaf(c, [cx, foot - 5], -34, 6, 4, LANCE, 'folha', { base: 0, rib: ['rabanete', 1] })
    },
    5,
  )
  const j = plant(32, 28, (c, cx, foot) => {
    amaranthStalk(c, cx, foot, 10, 12, 4)
    for (const [deg, tone] of [
      [-112, 1],
      [-66, 0],
    ] as const)
      broadLeaf(c, [cx, 12], deg, 9, 4.5, LANCE, 'folha', { base: tone, rib: ['rabanete', 0] })
  })
  const f = plant(40, 48, (c, cx, foot) => {
    amaranthStalk(c, cx, foot, 14, 14, 6)
    plume(c, cx, 3, 0.66, 'rabanete', 1)
  })
  const m = plant(44, 60, (c, cx, foot) => {
    amaranthStalk(c, cx, foot, 16, 15, 6)
    plume(c, cx, 4, 1.15, 'rabanete')
  })
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('pendao', 'Pendão', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'arroz',
    'Arroz',
    'Crop: rice by stage (seed mound, three blades, tuft, green panicles, golden panicles bowed over to every side). One plant per plot tile.',
    arroz(),
    FLAT_CROP,
  ],
  [
    'aveia',
    'Aveia',
    'Crop: oats by stage (seed mound, three blades, tuft, tall green stems with open panicles, the stems dried to straw with loose hanging drops). One plant per plot tile.',
    aveia(),
    FLAT_CROP,
  ],
  [
    'amaranto',
    'Amaranto',
    'Crop: amaranth by stage (seed mound, red-ribbed sprout, young stalk, tall stalk with a small plume, great magenta plume with hanging tassels). One plant per plot tile.',
    amaranto(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
