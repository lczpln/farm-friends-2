/** Crops grown for what is under the soil, drawn at density 2: inhame (taro), alho, araruta. */
import { type BroadLeafOptions, HEART, LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, blossom, mound, plant, seedMound, setOff, stage, stalk } from './fases-kit'
import { type Pt, ball, line, nudge, put, tiltedBall, tube } from './icon-kit'
import type { Canvas } from './painter'

/** What is planted instead of a seed: a piece of the root, half out of its mound, with a green bud. */
export function plantedPiece(
  label: string,
  family: string,
  tone: number,
  bud: readonly [family: string, tone: number],
): Stage {
  const c = seedMound()
  tiltedBall(c, 9, 3, 4, 2.4, -0.2, family, { base: tone, range: 2, cut: (_x, y) => y > 4 })
  put(c, 11, 0, bud[0], bud[1])
  put(c, 11, 1, bud[0], bud[1] - 1)
  put(c, 12, 0, bud[0], bud[1] + 1)
  return stage('semente', label, c)
}

// ---------- Inhame (taro): big heart leaves hung from tall stalks, the ringed brown corm out of the soil ----------

/** A taro leaf: where its stalk ends (share of the plant's half width and of its height), where the blade points,
 *  its size (share) and tone. Back ones first. */
interface TaroLeaf {
  u: number
  v: number
  deg: number
  size: number
  tone: number
}
const TARO_LEAVES: readonly TaroLeaf[] = [
  { u: 0.12, v: 1, deg: 62, size: 0.86, tone: -1 },
  { u: -0.42, v: 0.86, deg: 128, size: 0.95, tone: 0 },
  { u: 0.56, v: 0.66, deg: 48, size: 0.95, tone: -1 },
  { u: -0.62, v: 0.46, deg: 142, size: 0.85, tone: 1 },
  { u: 0.05, v: 0.62, deg: 96, size: 1, tone: 1 },
]
/** The taro's leaf: how wide for its length. */
const TARO_WIDTH = 0.92
const TARO_RIB = ['grama', 2] as const

/** The taro: `count` leaves (the last ones of TARO_LEAVES, so a young plant has the front ones), blades `size` long;
 *  `dry` turns the lowest leaf yellow. */
function taro(w: number, h: number, count: number, size: number, dry: boolean, half?: number): Canvas {
  return plant(
    w,
    h,
    (c, cx, foot) => {
      const leaves = TARO_LEAVES.slice(TARO_LEAVES.length - count)
      const tall = foot - size * 0.45
      for (const l of leaves) {
        const tip: Pt = [cx + (l.u * w) / 2, foot - l.v * tall]
        // the stalk rises from the crown and bows out to its leaf
        const knee: Pt = [cx + (l.u * w) / 2 / 2.6, foot - l.v * tall * 0.62]
        for (const [from, to] of [
          [[cx, foot], knee],
          [knee, tip],
        ] as const)
          line(from, to, (x, y) => {
            put(c, x, y, 'folha-clara', l.tone + 1)
            put(c, x + 1, y, 'uva', -1)
          })
      }
      leaves.forEach((l, i) => {
        const tip: Pt = [cx + (l.u * w) / 2, foot - l.v * tall]
        const old = dry && i === count - 2
        const o: BroadLeafOptions = { base: l.tone, rib: old ? ['palha', 2] : TARO_RIB, bend: 1.5 }
        broadLeaf(c, tip, l.deg, size * l.size, size * l.size * TARO_WIDTH, HEART, old ? 'palha' : 'folha-fria', o)
      })
    },
    half,
  )
}

/** The corm heaved out of the soil: a brown ringed lump. */
function corm(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, 'terra', { base: 2, range: 2, cut: (_x, y) => y > c.H - 2 })
  for (const k of [-0.35, 0.2]) {
    for (let x = Math.ceil(cx - rx * 0.86); x < cx + rx * 0.86; x++) {
      const u = (x + 0.5 - cx) / rx
      nudge(c, x, Math.round(cy + ry * (k + 0.22 * Math.sqrt(1 - u * u))), -2)
    }
  }
}

/** The white cut face of a corm, specked with purple. */
function cormCut(c: Canvas, cx: number, cy: number): void {
  tiltedBall(c, cx, cy, 2.8, 4, 0.5, 'terra', { base: -2, range: 0 })
  tiltedBall(c, cx, cy, 2.1, 3.3, 0.5, 'algodao', { base: 2, range: 1, dither: false })
  put(c, cx - 1, cy - 1, 'flor', 0)
  put(c, cx, cy + 1, 'flor', 0)
}

function inhame(): Stage[] {
  const b = plant(
    14,
    16,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 7], (x, y) => put(c, x, y, 'grama', 0))
      broadLeaf(c, [cx, foot - 8], 60, 8, 7, HEART, 'folha-fria', { base: 1, rib: TARO_RIB })
    },
    5,
  )
  const j = taro(34, 32, 3, 13, false)
  const g = taro(50, 48, 5, 17, false)
  // the last leaf still rolled up, a pale spear out of the middle
  tube(g, [24, 17], [20, 1], 1.8, 0.7, 'grama', { base: 1, range: 2, round: true })
  const m = taro(52, 54, 5, 17, true, 10)
  setOff(m, (layer) => {
    corm(layer, 17, m.H - 9, 7, 5.6)
    cormCut(layer, 13, m.H - 9)
  })
  setOff(m, (layer) => corm(layer, 34, m.H - 8, 5.6, 4.8))
  return [
    plantedPiece('Muda', 'terra', 0, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('crescida', 'Crescida', g),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Alho: flat blades folded up a stout neck, the curled scape, a white bulb streaked purple ----------

/** A garlic blade, foot up: its side, degrees it rises, length share, droop share. */
interface GarlicBlade {
  side: -1 | 1
  rise: number
  len: number
  droop: number
}
const GARLIC_BLADES: readonly GarlicBlade[] = [
  { side: -1, rise: 30, len: 0.72, droop: 0.62 },
  { side: 1, rise: 36, len: 0.76, droop: 0.6 },
  { side: -1, rise: 48, len: 0.78, droop: 0.42 },
  { side: 1, rise: 56, len: 0.8, droop: 0.4 },
  { side: -1, rise: 68, len: 0.66, droop: 0.18 },
  { side: 1, rise: 76, len: 0.62, droop: 0.14 },
]
/** Art px between two garlic blades up the neck. */
const GARLIC_NODE = 2.6
/** How many of the lowest blades have dried on a ripe plant. */
const GARLIC_DRY = 3

/** The garlic's neck and its first `count` blades, `size` px long at length 1. */
function garlic(c: Canvas, cx: number, foot: number, size: number, count: number, dry = 0): Pt {
  const top = foot - 3 - count * GARLIC_NODE
  for (let y = foot; y >= top; y--) {
    put(c, cx - 1, y, 'algodao', dry ? 0 : -1)
    put(c, cx, y, y > foot - 5 ? 'algodao' : 'folha-clara', y > foot - 5 ? 0 : 1)
    put(c, cx + 1, y, y > foot - 5 ? 'algodao' : 'folha-clara', y > foot - 5 ? -2 : -1)
  }
  GARLIC_BLADES.slice(0, count).forEach((b, i) => {
    const y = foot - 3 - i * GARLIC_NODE
    const len = size * b.len
    const straw = i < dry
    const deg = b.side < 0 ? -180 + b.rise : -b.rise
    blade(
      c,
      [cx + b.side, y],
      deg,
      len,
      len * b.droop,
      4,
      straw ? 'palha' : 'folha-fria',
      (b.side < 0 ? 1 : 0) - (straw ? 1 : 0),
    )
  })
  return [cx, top]
}

/** The scape: a round stalk rising from the neck and curling once round, the pale pointed bud at its end. */
function scape(c: Canvas, at: Pt, rise: number, r: number): void {
  const [x0, y0] = at
  for (let y = y0; y > y0 - rise; y--) {
    put(c, x0, y, 'grama', 1)
    put(c, x0 + 1, y, 'grama', -1)
  }
  let last: Pt = [x0, y0 - rise]
  for (let k = 0; k <= SCAPE_TURN * 24; k++) {
    const a = Math.PI + (k / 24) * Math.PI * 2 // from the left of the ring, over the top, round and down
    const p: Pt = [x0 + r + Math.cos(a) * r, y0 - rise + Math.sin(a) * r * 0.9]
    put(c, p[0], p[1], 'grama', Math.sin(a) < 0 ? 2 : 0)
    put(c, p[0], p[1] + 1, 'grama', Math.sin(a) < 0 ? 0 : -1)
    last = p
  }
  tiltedBall(c, last[0] - 1, last[1] + 1, 2.8, 1.8, 0.6, 'algodao', { base: 0, range: 2 })
  put(c, last[0] - 3, last[1] - 1, 'grama', 1)
}
/** How far round the scape's curl goes, in turns. */
const SCAPE_TURN = 0.72

/** The bulb's cloves, back ones first: x off its middle and half width, as shares of the bulb's half width. */
const CLOVES: readonly (readonly [x: number, half: number])[] = [
  [-0.62, 0.42],
  [0.62, 0.42],
  [-0.24, 0.46],
  [0.3, 0.46],
]

/** The bulb out of the soil: fat cloves side by side under a papery skin drawn up to the neck, purple between them. */
function garlicBulb(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  // the skin gathered into the neck
  for (let k = 0; k < ry * 0.9; k++) {
    const half = Math.round(1 + (k / ry) ** 1.6 * rx * 0.8)
    for (let dx = -half; dx <= half; dx++)
      put(c, cx + dx, cy - ry * 1.5 + k, 'algodao', dx < -half * 0.3 ? 1 : dx > half * 0.4 ? -2 : 0)
  }
  for (const [x, half] of CLOVES) {
    const tall = ry * (1 - Math.abs(x) * 0.3)
    ball(c, cx + x * rx, cy, half * rx + 1, tall + 0.6, 'flor', { base: -1, range: 1 }) // the purple edge of its skin
    ball(c, cx + x * rx, cy - 0.4, half * rx, tall, 'algodao', { base: x > 0.5 ? -1 : 0, range: 2 })
  }
  // a purple streak on each clove, where its skin is thin
  for (const [x] of CLOVES)
    for (let k = 0.1; k < 0.7; k += 0.2) put(c, cx + x * rx * (1 - k * 0.2), cy + k * ry, 'flor', 1)
  // the roots under it
  for (const dx of [-3, -1, 1, 3]) put(c, cx + dx, cy + ry + 1, 'palha', dx < 0 ? 0 : -2)
}

function alho(): Stage[] {
  const b = plant(
    14,
    14,
    (c, cx, foot) => {
      blade(c, [cx, foot], -108, 10, 0.6, 3, 'folha-fria', 1)
      blade(c, [cx, foot], -68, 8, 1.2, 2, 'folha-fria', 0)
    },
    5,
  )
  const j = plant(34, 28, (c, cx, foot) => void garlic(c, cx, foot, 20, 4), 6)
  const h = plant(
    44,
    46,
    (c, cx, foot) => {
      const top = garlic(c, cx, foot, 24, 6)
      scape(c, [top[0], top[1] + 3], 14, 4)
    },
    6,
  )
  const m = plant(46, 36, (c, cx, foot) => void garlic(c, cx, foot - 10, 23, 6, GARLIC_DRY), 10)
  garlicBulb(m, 23, m.H - 9, 8, 6)
  return [
    plantedPiece('Dente', 'algodao', 0, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('haste', 'Haste', h),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Araruta: a clump of thin stems with lance leaves, white flowers, white ringed rhizomes ----------

/** A leaf of the clump: where its stalk ends (share of the plant's half width and height), degrees, length share and
 *  tone. Back ones first: the clump opens like a fan, each blade nearly upright. */
type ClumpLeaf = readonly [u: number, v: number, deg: number, size: number, tone: number]
const ARROWROOT_LEAVES: readonly ClumpLeaf[] = [
  [-0.12, 0.7, -98, 1, -1],
  [0.24, 0.66, -72, 1, -2],
  [-0.42, 0.56, -122, 1, 0],
  [0.52, 0.52, -52, 1, -1],
  [0.06, 0.46, -84, 0.95, 0],
  [-0.62, 0.34, -146, 0.95, 1],
  [0.66, 0.3, -32, 0.95, 0],
  [-0.24, 0.28, -112, 0.85, 1],
  [0.3, 0.24, -62, 0.8, 0],
]
const ARROWROOT_RIB = ['grama', 3] as const
/** The arrowroot's leaf: how wide for its length. */
const ARROWROOT_WIDTH = 0.42

/** The arrowroot clump, its leaves up to `tall` px over a crown `crown` px out of the soil; `dry(i)` turns a leaf to straw. */
function arrowroot(
  w: number,
  h: number,
  leaves: readonly ClumpLeaf[],
  size: number,
  dry: (i: number) => boolean,
  half?: number,
  tall = h,
  crown = 0,
): Canvas {
  return plant(
    w,
    h,
    (c, cx, ground) => {
      const foot = ground - crown
      const at = (l: ClumpLeaf): Pt => [cx + l[0] * (w / 2 - size * 0.3), foot - l[1] * (tall - 2 - size * 0.3)]
      for (const l of leaves) stalk(c, [cx + l[0] * 5, foot], at(l), 'grama', l[4])
      leaves.forEach((l, i) => {
        const straw = dry(i)
        broadLeaf(c, at(l), l[2], size * l[3], size * l[3] * ARROWROOT_WIDTH, LANCE, straw ? 'palha' : 'folha-clara', {
          base: l[4] - (straw ? 1 : 0),
          rib: straw ? ['palha', 1] : ARROWROOT_RIB,
          bend: Math.abs(l[2] + 90) * 0.06,
        })
      })
    },
    half,
  )
}

/** A white root cone from the crown down to its thin tip, two short ring marks on it. */
function rootCone(c: Canvas, a: Pt, b: Pt, r: number): void {
  tube(c, a, b, r, 0.5, 'algodao', { base: 0, range: 2, round: true, dither: false }, (x, y, t, s) => {
    for (const at of ROOT_RINGS) if (s < 0.45 && Math.abs(t - at - s * s * 0.06) < 0.045) put(c, x, y, 'terra', 2)
  })
}
/** Where a root's ring marks are, along it. */
const ROOT_RINGS = [0.28, 0.56] as const
/** The ripe clump's roots, off the crown (x) and up from the foot (y), thick end to tip. Back ones first. */
const ARROWROOT_CONES: readonly (readonly [from: Pt, to: Pt, r: number])[] = [
  [[-5, 9], [-13, -1], 3.8],
  [[6, 9], [13, -1], 3.6],
  [[1, 8], [2, -3], 3.8],
]
/** Half the width of the ripe clump's mound, which the roots' tips are sunk in, in art px. */
const ARROWROOT_MOUND = 16
/** How far the ripe clump's crown stands out of the soil, showing its roots, in art px. */
const ARROWROOT_CROWN = 6

/** The flower stalks over the leaves: x, where they leave the clump, their top. */
const ARROWROOT_FLOWERS: readonly (readonly [x: number, y: number, top: number])[] = [
  [22, 20, 2],
  [30, 22, 6],
]

function araruta(): Stage[] {
  const b = plant(
    14,
    15,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 5], (x, y) => put(c, x, y, 'grama', 0))
      broadLeaf(c, [cx, foot - 4], -118, 9, 4.5, LANCE, 'folha-clara', { base: 1, rib: ARROWROOT_RIB })
      broadLeaf(c, [cx, foot - 4], -52, 7, 4, LANCE, 'folha-clara', { base: 0, rib: ARROWROOT_RIB })
    },
    5,
  )
  const j = arrowroot(34, 29, ARROWROOT_LEAVES.slice(4), 13, () => false)
  const f = arrowroot(48, 56, ARROWROOT_LEAVES, 17, () => false, undefined, 46)
  for (const [x, y, top] of ARROWROOT_FLOWERS) {
    line([24, 36], [x, y], (px, py) => put(f, px, py, 'grama', 1))
    line([x, y], [x, top], (px, py) => put(f, px, py, 'grama', 1))
    blossom(f, x - 1, top)
    blossom(f, x + 2, top + 3)
  }
  const m = arrowroot(50, 50, ARROWROOT_LEAVES, 17, (i) => i % 3 !== 1, ARROWROOT_MOUND, 41, ARROWROOT_CROWN)
  const foot = m.H - 2
  for (const [[ax, ay], [bx, by], r] of ARROWROOT_CONES)
    setOff(m, (layer) => rootCone(layer, [25 + ax, foot - ay], [25 + bx, foot - by], r))
  mound(m, 25, ARROWROOT_MOUND) // the soil over the tips: the plant is held by it, not standing on its roots
  return [
    plantedPiece('Rizoma', 'algodao', -1, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'inhame',
    'Inhame',
    'Crop: taro by stage (a piece of corm with its bud, first heart leaf, three leaves, tall clump of heart leaves on purple stalks, a yellowing leaf and the ringed corms out of the soil). One plant per plot tile.',
    inhame(),
    FLAT_CROP,
  ],
  [
    'alho',
    'Alho',
    'Crop: garlic by stage (clove, two blades, young plant, curled scape, dry lower blades over a white bulb streaked purple). One plant per plot tile.',
    alho(),
    FLAT_CROP,
  ],
  [
    'araruta',
    'Araruta',
    'Crop: arrowroot by stage (a piece of rhizome, two leaves, young clump, tall clump in white flower, drying clump with white ringed rhizomes out of the soil). One plant per plot tile.',
    araruta(),
    FLAT_CROP,
  ],
]
