/** Yams climbing on stakes, drawn at density 2: cará-do-ar (tubers in the air), cará (one great root). */
import { HEART, broadLeaf } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type RipeMound, plant, ripeUnderground, setOff, stage } from './fases-kit'
import { plantedPiece } from './fases-raizes'
import { type Pt, line, nudge, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

/** A stake of raw wood, two px thick, from its foot to its top. */
function stake(c: Canvas, from: Pt, to: Pt): void {
  line(from, to, (x, y) => {
    put(c, x, y, 'madeira', 1)
    put(c, x + 1, y, 'madeira', -2)
  })
}

/** The smallest yam leaf that shows its ribs, in art px. */
const RIBBED_FROM = 8

/** A yam leaf hanging off the vine: a heart with its ribs running to the tip. */
function yamLeaf(c: Canvas, at: Pt, deg: number, size: number, family: string, tone: number): void {
  const dry = family === 'palha'
  broadLeaf(c, at, deg, size, size * 0.92, HEART, family, {
    base: tone,
    rib: size < RIBBED_FROM ? undefined : dry ? ['palha', 2] : ['grama', 2],
    bend: 1,
  })
}

const sproutUp = (): Canvas =>
  plant(
    14,
    16,
    (c, cx, foot) => {
      line([cx, foot], [cx + 1, foot - 12], (x, y) => put(c, x, y, 'grama', 1))
      yamLeaf(c, [cx, foot - 8], 130, 7, 'folha', 1)
      yamLeaf(c, [cx + 2, foot - 10], 40, 5, 'folha', 0)
    },
    5,
  )

// ---------- Cará-do-ar: a vine wound up one tall stake, brown tubers hanging in the air among its leaves ----------

/** A leaf on the vine: how far up the stake, the side, size share, tone. Back ones first (from the top down). */
type VineLeaf = readonly [up: number, side: -1 | 1, size: number, tone: number]
const AIR_LEAVES: readonly VineLeaf[] = [
  [0.98, 1, 0.8, -1],
  [0.9, -1, 0.9, 1],
  [0.72, 1, 1, -1],
  [0.58, -1, 1, 0],
  [0.4, 1, 1, 0],
  [0.24, -1, 0.95, 1],
]
/** Where the tubers hang: how far up, x off the stake, radius. */
const AIR_TUBERS: readonly (readonly [up: number, dx: number, r: number])[] = [
  [0.74, -8, 4],
  [0.55, 10, 4.4],
  [0.38, -9, 4.6],
  [0.16, 8, 4.2],
]
/** How far a leaf stands off the stake, in art px. */
const VINE_REACH = 5

/** An aerial tuber on its string: a lumpy light brown potato, two lobes to it, with dark eyes. */
function airTuber(c: Canvas, x: number, y: number, r: number, from: Pt): void {
  line(from, [x, y - r], (px, py) => put(c, px, py, 'grama', 0))
  setOff(c, (layer) => {
    tiltedBall(layer, x + r * 0.35, y + r * 0.4, r * 0.95, r * 0.8, 0.6, 'terra', { base: 1, range: 2, dither: false })
    tiltedBall(layer, x - r * 0.25, y - r * 0.15, r, r * 0.86, 0.6, 'terra', { base: 2, range: 2, dither: false })
    if (r < 3) return
    for (const [dx, dy] of [
      [-2, 1],
      [1, -1],
      [2, 2],
    ] as const) {
      nudge(layer, Math.round(x + dx), Math.round(y + dy), -4)
      nudge(layer, Math.round(x + dx), Math.round(y + dy - 1), 1)
    }
  })
}

function airYam(w: number, h: number, count: number, size: number, tubers: number, old: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tall = foot - 2
    stake(c, [cx, foot], [cx, foot - tall])
    const reach = count === AIR_LEAVES.length ? 1 : 0.62
    // the vine winding round the stake
    for (let y = foot; y >= foot - tall * reach; y--) {
      const swing = Math.sin((foot - y) * 0.42)
      if (Math.cos((foot - y) * 0.42) > -0.2) put(c, cx + 0.5 + swing * 2.4, y, 'grama', swing < 0 ? 1 : -1)
    }
    AIR_LEAVES.slice(AIR_LEAVES.length - count).forEach(([up, side, k, tone], i) => {
      const y = foot - tall * up * (count === AIR_LEAVES.length ? 1 : 1.1)
      const at: Pt = [cx + side * VINE_REACH, y - 1]
      line([cx, y + 1], at, (px, py) => put(c, px, py, 'grama', 0))
      yamLeaf(c, at, side < 0 ? 132 : 48, size * k, old && i % 3 === 1 ? 'palha' : 'folha', tone)
    })
    const k = old ? 1 : 0.5
    for (const [up, dx, r] of AIR_TUBERS.slice(0, tubers)) {
      const y = foot - tall * up
      airTuber(c, cx + dx, y + 3, r * k, [cx, y - 3])
    }
  })
}

function caraDoAr(): Stage[] {
  return [
    plantedPiece('Muda', 'terra', 1, ['grama', 1]),
    stage('broto', 'Broto', sproutUp()),
    stage('jovem', 'Jovem', airYam(30, 38, 3, 10, 0, false)),
    stage('crescida', 'Crescida', airYam(40, 58, 6, 13, 0, false)),
    stage('maduro', 'Maduro', airYam(42, 60, 6, 13, 4, true)),
  ]
}

// ---------- Cará: a tent of three stakes thick with heart leaves, yellowing over the great hill its root raises ----------

/** The tent's stakes: x of the foot and of the top off the middle. */
const TENT: readonly (readonly [foot: number, top: number])[] = [
  [-15, 3],
  [15, -3],
  [0, 0],
]
/** The tent's leaves: x off the middle (share of its half width), how far up, degrees, tone. Back ones first. */
const TENT_LEAVES: readonly (readonly [u: number, up: number, deg: number, tone: number])[] = [
  [0.02, 0.92, 80, 0],
  [-0.2, 0.76, 124, 1],
  [0.24, 0.74, 56, -1],
  [0.02, 0.62, 96, 0],
  [-0.42, 0.52, 128, 1],
  [0.46, 0.5, 52, -1],
  [-0.6, 0.28, 130, 1],
  [0.64, 0.26, 50, 0],
]

/** Which of TENT_LEAVES have turned yellow on the ripe plant (the rest are green), and which have already fallen. */
const TENT_YELLOW: readonly number[] = [0, 1, 5, 6]
const TENT_FALLEN: readonly number[] = [2, 3]
/** Fallen leaves lying round the ripe plant's hill: x off the middle, px up from the foot, degrees. */
const TENT_LITTER: readonly (readonly [x: number, up: number, deg: number])[] = [
  [-15, 0, 168],
  [17, -2, 10],
]
const YAM_MOUND: RipeMound = { half: 18, height: 12, crown: 1, look: 'threeLumps' }

/** The tent of stakes and its leaves over the foot (cx, foot), `tall` px high; `ripe`, it has turned yellow. */
function tent(c: Canvas, cx: number, foot: number, tall: number, size: number, count: number, ripe = false): void {
  const w = c.W
  for (const [from, to] of TENT) stake(c, [cx + (from * w) / 50, foot], [cx + to, foot - tall])
  TENT_LEAVES.slice(TENT_LEAVES.length - count).forEach(([u, up, deg, tone], i) => {
    if (ripe && TENT_FALLEN.includes(i)) return
    const yellow = ripe && TENT_YELLOW.includes(i)
    yamLeaf(
      c,
      [cx + (u * w) / 2, foot - tall * up],
      deg,
      size,
      yellow ? 'palha' : 'folha-fria',
      tone - (yellow ? 1 : 0),
    )
  })
}

const tentYam = (w: number, h: number, size: number, count: number): Canvas =>
  plant(w, h, (c, cx, foot) => tent(c, cx, foot, foot - 3, size, count))

function cara(): Stage[] {
  return [
    plantedPiece('Muda', 'terra', 0, ['grama', 1]),
    stage('broto', 'Broto', sproutUp()),
    stage('jovem', 'Jovem', tentYam(40, 34, 10, 4)),
    stage('crescida', 'Crescida', tentYam(50, 48, 14, 8)),
    ripeUnderground(52, 52, YAM_MOUND, (c, cx, foot) => {
      tent(c, cx, foot, 44, 13, 8, true)
      for (const [x, up, deg] of TENT_LITTER) yamLeaf(c, [cx + x, foot - up], deg, 9, 'palha', -1)
    }),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'cara-do-ar',
    'Cará-do-ar',
    'Crop: air yam by stage (tuber in its mound, sprout, young vine on a stake, tall vine of heart leaves, vine hung with brown tubers in the air). One plant per plot tile.',
    caraDoAr(),
    FLAT_CROP,
  ],
  [
    'cara',
    'Cará',
    'Crop: yam by stage (tuber in its mound, sprout, young vine on a small tent of stakes, tent thick with heart leaves, its leaves yellow over the raised, cracked hill of soil). One plant per plot tile.',
    cara(),
    FLAT_CROP,
  ],
]
