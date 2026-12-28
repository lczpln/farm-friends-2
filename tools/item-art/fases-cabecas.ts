/** Crops that close into a head, drawn at density 2: couve-flor, repolho. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { plant, seedStage, setOff, sprout, stage } from './fases-kit'
import { BROCCOLI_LEAVES, broccoliLeaves } from './fases-verdes'
import { type Pt, ball, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Couve-flor: a big white curd sunk in upright blue-green leaves ----------

/** The curd's lumps, back ones first: x, y (shares of its radii), radius share, tone. */
const CURD_LUMPS: readonly (readonly [u: number, v: number, r: number, tone: number])[] = [
  [-0.4, -0.6, 0.42, 1],
  [0.34, -0.62, 0.42, 1],
  [-0.78, 0.06, 0.38, 1],
  [0.8, 0.02, 0.38, -1],
  [0, -0.1, 0.46, 1],
  [-0.42, 0.52, 0.42, 0],
  [0.44, 0.5, 0.42, -1],
]
/** The shade between two lumps: how wide (art px) and its tone. */
const CURD_GAP = { px: 0.8, tone: -3 } as const

/** How a curd is painted, ripe and young: its colour, and steps lighter its lumps and the shade between them are. */
const CURD_LOOK = {
  ripe: { family: 'algodao', lumps: 0, gap: 0 },
  young: { family: 'grama', lumps: 2, gap: 2 },
} as const

/** A curd: big smooth lumps packed close, a soft shade between them; white when ripe, pale green before. */
export function curd(
  c: Canvas,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  look: keyof typeof CURD_LOOK = 'ripe',
): void {
  const { family, lumps, gap: gapLift } = CURD_LOOK[look]
  const shade = CURD_GAP.tone + gapLift
  setOff(
    c,
    (layer) => {
      ball(layer, cx, cy, rx, ry, family, { base: shade, range: 0 })
      for (const [u, v, r, tone] of CURD_LUMPS) {
        const [x, y] = [cx + u * rx * 0.84, cy + v * ry * 0.84]
        const gap = Math.min(CURD_GAP.px, rx * 0.08)
        ball(layer, x, y, r * rx + gap, r * ry + gap, family, { base: shade, range: 0 })
        ball(layer, x, y, r * rx, r * ry, family, { base: tone + lumps, range: 2, dither: false })
      }
    },
    ['folha', -4],
  )
}

/** The leaves that stand round the curd: behind it, then in front, low. */
const CUP_BACK = BROCCOLI_LEAVES.slice(0, 4)
const CUP_FRONT = BROCCOLI_LEAVES.slice(4)

function couveFlor(): Stage[] {
  const j = plant(34, 24, (c, cx, foot) => broccoliLeaves(c, [cx, foot - 3], 16))
  const h = plant(48, 34, (c, cx, foot) => {
    broccoliLeaves(c, [cx, foot - 6], 23, CUP_BACK)
    curd(c, cx, foot - 11, 6.5, 5.5, 'young')
    broccoliLeaves(c, [cx, foot - 3], 21, CUP_FRONT)
  })
  const m = plant(58, 42, (c, cx, foot) => {
    broccoliLeaves(c, [cx, foot - 9], 27, CUP_BACK)
    curd(c, cx, foot - 15, 13, 10.5)
    broccoliLeaves(c, [cx, foot - 3], 25, CUP_FRONT)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'couve', 4)),
    stage('jovem', 'Jovem', j),
    stage('cabeca', 'Cabeça', h),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Repolho: a tight pale round head, its veined wrapper leaves open around it on the soil ----------

/** An outer cabbage leaf: broad as it is long, waved at the edge. */
const CABBAGE_LEAF: LeafShape = {
  half: (t) => ovate(0.6, 0.42)(t) * (1 - 0.08 * Math.abs(Math.sin(t * 11))),
  veins: [
    [0.1, 0.44],
    [0.36, 0.7],
  ],
}
/** The outer leaves round the head: degrees, length share, tone. Back ones first. */
const CABBAGE_LEAVES: readonly (readonly [deg: number, len: number, tone: number])[] = [
  [-90, 0.92, -2],
  [-128, 0.98, -1],
  [-52, 0.98, -2],
  [-160, 1, 0],
  [-20, 1, -1],
  [172, 0.8, 1],
  [8, 0.8, 0],
]

/** The same leaves when the head is full: pushed open round it, and the two that lie in front of its foot. */
const CABBAGE_OPEN = CABBAGE_LEAVES.slice(1, 5)
const CABBAGE_FRONT = [
  [174, 0.92, 1],
  [6, 0.92, 0],
] as const

function cabbageLeaves(c: Canvas, at: Pt, size: number, leaves = CABBAGE_LEAVES, width = 0.82): void {
  for (const [deg, k, tone] of leaves)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, at, deg, size * k, size * k * width, CABBAGE_LEAF, 'couve', {
          base: tone,
          rib: ['couve', 3],
          bend: size * 0.1,
        }),
      ['couve', -4],
    )
}

/** The veins of a cabbage head's front leaf, from its foot: how far out each ends (shares of the radius) and its bow. */
const HEAD_VEINS: readonly (readonly [u: number, v: number, bow: number])[] = [
  [-0.62, -0.12, -0.34],
  [-0.12, -0.56, -0.1],
  [0.5, -0.24, 0.3],
]

/** A cabbage head: a pale green ball, one leaf wrapped over the other, a few white veins spreading from its foot. */
export function cabbageHead(c: Canvas, cx: number, cy: number, r: number, family = 'grama'): void {
  setOff(
    c,
    (layer) => {
      ball(layer, cx, cy, r, r * 0.92, family, { base: 1, range: 2, dither: false })
      for (const [u, v, bow] of HEAD_VEINS)
        for (let i = 0; i <= 2 * r; i++) {
          const t = i / (2 * r)
          const x = cx + (u * t + bow * Math.sin(t * Math.PI) * 0.6) * r
          const y = cy + r * (0.7 + (v - 0.7) * t)
          put(layer, x, y, family, 3)
        }
      // the edge of the leaf wrapped over the top, a dark fold under it
      for (let i = 0; i <= 4 * r; i++) {
        const t = i / (4 * r)
        const [x, y] = [cx - r * 0.9 + t * r * 1.62, cy - r * 0.22 - Math.sin(t * Math.PI * 0.86) * r * 0.5]
        put(layer, x, y, family, 3)
        put(layer, x, y + 1, family, -2)
      }
    },
    ['couve', -4],
  )
}

function repolho(): Stage[] {
  const j = plant(38, 27, (c, cx, foot) => cabbageLeaves(c, [cx, foot - 7], 17))
  const h = plant(50, 36, (c, cx, foot) => {
    cabbageLeaves(c, [cx, foot - 10], 22)
    cabbageHead(c, cx, foot - 13, 6.5, 'folha-clara')
  })
  const m = plant(64, 44, (c, cx, foot) => {
    cabbageLeaves(c, [cx, foot - 9], 28, CABBAGE_OPEN)
    cabbageHead(c, cx, foot - 20, 16)
    cabbageLeaves(c, [cx, foot - 9], 25, CABBAGE_FRONT, 0.66)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'couve', 4)),
    stage('jovem', 'Jovem', j),
    stage('cabeca', 'Cabeça', h),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'couve-flor',
    'Couve-flor',
    'Crop: cauliflower by stage (seed mound, blue-green sprout, rosette of long leaves, a small curd in the leaves, a big white curd sunk in them). One plant per plot tile.',
    couveFlor(),
    FLAT_CROP,
  ],
  [
    'repolho',
    'Repolho',
    'Crop: cabbage by stage (seed mound, blue-green sprout, open rosette of broad leaves, a small head closing, a big pale round head in its wrapper leaves). One plant per plot tile.',
    repolho(),
    FLAT_CROP,
  ],
]
