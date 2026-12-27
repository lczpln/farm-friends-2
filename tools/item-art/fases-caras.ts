/** Yams climbing on stakes, drawn at density 2: cará-do-ar (tubers in the air), cará (one great root). */
import { HEART, broadLeaf } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { mound, plant, setOff, stage } from './fases-kit'
import { plantedPiece } from './fases-raizes'
import { type Pt, line, nudge, put, tiltedBall, tube } from './icon-kit'
import type { Canvas } from './painter'

/** A stake of raw wood, two px thick, from its foot to its top. */
function stake(c: Canvas, from: Pt, to: Pt): void {
  line(from, to, (x, y) => {
    put(c, x, y, 'madeira', 1)
    put(c, x + 1, y, 'madeira', -2)
  })
}

/** A yam leaf hanging off the vine: a heart with its ribs running to the tip. */
function yamLeaf(c: Canvas, at: Pt, deg: number, size: number, family: string, tone: number): void {
  const dry = family === 'palha'
  broadLeaf(c, at, deg, size, size * 0.92, HEART, family, {
    base: tone,
    rib: dry ? ['palha', 2] : ['grama', 2],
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

// ---------- Cará: a tent of three stakes thick with heart leaves, one great shaggy root standing in front ----------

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

/** The great yam's rootlets: from the root to their tip, off its middle. */
const YAM_ROOTLETS: readonly (readonly [from: Pt, to: Pt])[] = [
  [
    [-6, -3],
    [-8, -7],
  ],
  [
    [0, -5],
    [-1, -8],
  ],
  [
    [-11, 0],
    [-15, -2],
  ],
]
/** The great yam: a long shaggy brown root lying across the mound, its thick end cut to the white flesh. */
function greatYam(c: Canvas, cx: number): void {
  const [x, y, turn] = [cx - 1, c.H - 8, -0.18]
  const [ux, uy] = [Math.cos(turn), Math.sin(turn)]
  setOff(c, (layer) => {
    for (const [from, to] of YAM_ROOTLETS)
      line([x + from[0], y + from[1]], [x + to[0], y + to[1]], (px, py) => put(layer, px, py, 'terra', 1))
    tube(layer, [x - ux * 15, y - uy * 15 + 2], [x - ux * 3, y - uy * 3], 1, 5.4, 'terra', {
      base: 1,
      range: 2,
      round: true,
    })
    tube(layer, [x - ux * 3, y - uy * 3], [x + ux * 9, y + uy * 9], 5.4, 6.4, 'terra', { base: 1, range: 2 })
    // the rough skin: short dark dashes along it
    for (const [dx, dy] of [
      [-10, 0],
      [-5, 2],
      [-3, -2],
      [1, 1],
      [4, -3],
      [5, 3],
    ] as const)
      for (const k of [0, 1]) nudge(layer, Math.round(x + dx + k), Math.round(y + dy), -2)
    // the cut end
    const [ex, ey] = [x + ux * 9.5, y + uy * 9.5]
    tiltedBall(layer, ex, ey, 3.6, 6.4, turn, 'terra', { base: -3, range: 0 })
    tiltedBall(layer, ex + 0.3, ey, 2.7, 5.4, turn, 'algodao', { base: 2, range: 1, dither: false })
  })
  mound(c, cx, 14)
}

function tentYam(w: number, h: number, size: number, count: number, old: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tall = foot - 3
    for (const [from, to] of TENT) stake(c, [cx + (from * w) / 50, foot], [cx + to, foot - tall])
    TENT_LEAVES.slice(TENT_LEAVES.length - count).forEach(([u, up, deg, tone], i) => {
      const at: Pt = [cx + (u * w) / 2, foot - tall * up]
      yamLeaf(c, at, deg, size, old && i % 4 === 1 ? 'palha' : 'folha-fria', tone)
    })
  })
}

function cara(): Stage[] {
  const m = tentYam(52, 52, 14, 8, true)
  greatYam(m, 26)
  return [
    plantedPiece('Muda', 'terra', 0, ['grama', 1]),
    stage('broto', 'Broto', sproutUp()),
    stage('jovem', 'Jovem', tentYam(40, 34, 10, 4, false)),
    stage('crescida', 'Crescida', tentYam(50, 48, 14, 8, false)),
    stage('maduro', 'Maduro', m),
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
    'Crop: yam by stage (tuber in its mound, sprout, young vine on a small tent of stakes, tent thick with heart leaves, one great brown root cut white in front of it). One plant per plot tile.',
    cara(),
    FLAT_CROP,
  ],
]
