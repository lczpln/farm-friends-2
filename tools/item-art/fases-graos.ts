/** Grains, drawn at density 2: arroz, aveia, amaranto. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { SET_OFF_LINE, blade, plant, seedStage, setOff, stage } from './fases-kit'
import { type Pt, ball, line, put, repaint } from './icon-kit'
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
  { dx: -1, up: 1, side: -1, reach: 12, fall: 9, tone: 0 },
  { dx: 1, up: 0.98, side: 1, reach: 13, fall: 10, tone: -1 },
  { dx: -4, up: 0.66, side: -1, reach: 14, fall: 13, tone: 0 },
  { dx: 4, up: 0.64, side: 1, reach: 14, fall: 13, tone: -1 },
  { dx: 0, up: 0.7, side: 1, reach: 6, fall: 14, tone: 1 },
]

/** Art px between two grains along a panicle, and how far each stands off its middle, by turns to either side. */
const RICE_GRAIN = { step: 2, off: 1.5 } as const

/** A panicle: a stem rising from the foot and bowing over, thick with plump grains plaited along the whole fall. */
function ricePanicle(
  c: Canvas,
  cx: number,
  foot: number,
  tall: number,
  p: RicePanicle,
  family: string,
  stemFamily: string,
  /** the grains' size: 1 when ripe */
  size = 1,
  /** the line between the grains and what is behind them */
  behind: readonly [string, number] = SET_OFF_LINE,
): void {
  const crest: Pt = [cx + p.dx + p.side * 2, foot - tall * p.up]
  line([cx + p.dx * 0.6, foot], crest, (x, y) => put(c, x, y, stemFamily, p.tone))
  const at = (t: number): Pt => [
    crest[0] + p.side * p.reach * Math.sin((t * Math.PI) / 2),
    crest[1] - 3 * Math.sin(t * Math.PI) + p.fall * t * t,
  ]
  const n = Math.round((p.reach + p.fall) / RICE_GRAIN.step / 1.25)
  const grains = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const [x, y] = at(t)
    const [nx, ny] = at(Math.min(1, t + 0.05))
    const [px, py] = at(Math.max(0, t - 0.05))
    const len = Math.hypot(nx - px, ny - py) || 1
    const off = (i % 2 ? 1 : -1) * RICE_GRAIN.off * size * (1 - t * 0.6)
    // full in the middle of the fall, thin at the stem and at the tip
    const r = size * (0.9 + 0.8 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.74)))
    return { x: x - ((ny - py) / len) * off, y: y + ((nx - px) / len) * off, r, lit: i % 2 ? -1 : 1 }
  })
  setOff(
    c,
    (layer) => {
      for (const g of grains) ball(layer, g.x, g.y, g.r, g.r, family, { base: p.tone + g.lit, range: 1, dither: false })
    },
    behind,
  )
}

function arroz(): Stage[] {
  const j = plant(34, 24, (c, cx, foot) => tuft(c, cx, foot, 20, () => ['grama', 0]))
  const e = plant(42, 34, (c, cx, foot) => {
    tuft(c, cx, foot, 28, () => ['grama', 0])
    for (const p of RICE_PANICLES)
      ricePanicle(c, cx, foot, 25, { ...p, reach: p.reach * 0.62, fall: p.fall * 0.3 }, 'folha-clara', 'grama', 0.7, [
        'grama',
        -3,
      ])
  })
  const m = plant(50, 40, (c, cx, foot) => {
    tuft(c, cx, foot, 34, () => ['grama', 0])
    for (const p of RICE_PANICLES) ricePanicle(c, cx, foot, 29, p, 'milho', 'grama')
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

/** An oat stem: x of its foot and of its top off the middle, its height share, tone. Back ones first. */
type OatStem = readonly [foot: number, top: number, height: number, tone: number]
const OAT_STEMS: readonly OatStem[] = [
  [-1, -5, 1, 0],
  [2, 6, 0.93, -1],
  [-4, -17, 0.84, 1],
  [4, 17, 0.78, 0],
]
/** The panicle's arms, set by turns so the drops hang clear of each other: how far down the stem's top (art px), the
 *  side, how far out. */
const OAT_ARMS: readonly (readonly [down: number, side: -1 | 1, out: number])[] = [
  [0, 1, 1],
  [3, -1, 3],
  [7, 1, 3],
  [11, -1, 4],
  [15, 1, 3],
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

function oats(w: number, h: number, tall: number, stems: readonly OatStem[], ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const family = ripe ? 'palha' : 'grama'
    tuft(c, cx, foot, tall * 0.4, (i) => (ripe && i % 2 === 0 ? ['palha', 0] : ['folha-clara', 0]))
    for (const [from, to, height, tone] of stems) {
      const top: Pt = [cx + to, foot - tall * height]
      const at = reed(c, [cx + from, foot], top, 1.2, family, tone + 1)
      for (const [down, side, out] of OAT_ARMS) {
        const node = at(1 - down / (tall * height))
        const end: Pt = [node[0] + side * out, node[1] + 1]
        line(node, end, (x, y) => put(c, x, y, family, tone + 1))
        spikelet(c, Math.round(end[0]), Math.round(end[1]) + 1, ripe ? RIPE_HUSK : GREEN_HUSK, tone)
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
    stage('espiga', 'Espiga', oats(44, 46, 38, OAT_STEMS, false)),
    stage('maduro', 'Maduro', oats(46, 54, 46, OAT_STEMS, true)),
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
  const f = plant(40, 44, (c, cx, foot) => {
    amaranthStalk(c, cx, foot, 12, 14, 6)
    // still green, only its tip turning: the magenta is the harvest's signal
    plume(c, cx, 4, 0.5, 'grama', 0)
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < c.W; x++) repaint(c, x, y, (p) => (p[0] === 'grama' ? ['rabanete', p[1] + 1] : undefined))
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
    [...FLAT_CROP, RIPE_COLOUR],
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
