/** Crops grown for what is under the soil, drawn at density 2: inhame (taro), alho, araruta. */
import { type BroadLeafOptions, HEART, LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, blossom, buriedStage, plant, seedMound, stage, stalk } from './fases-kit'
import { MOUND_FRONT, type MoundLook, heavedSoil } from './heaved-soil'
import { type Pt, canvas, line, put, tiltedBall, tube } from './icon-kit'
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

/** A ripe root crop's mound: half its width, its height, how far up it the plant leaves the soil (art px), its shape. */
interface RipeMound {
  half: number
  height: number
  crown: number
  look: MoundLook
}

/** The ripe stage of a crop dug from the soil: `draw` paints the plant from its crown (cx, foot) on the mound. */
function ripeUnderground(
  w: number,
  h: number,
  mound: RipeMound,
  draw: (c: Canvas, cx: number, foot: number) => void,
): Stage {
  const c = canvas(w, h)
  draw(c, w / 2, h - 1 - MOUND_FRONT - mound.crown)
  return buriedStage('maduro', 'Maduro', c, heavedSoil(w, h, mound.half, mound.height, mound.look))
}

// ---------- Inhame (taro): big heart leaves hung from tall stalks, dry and hanging over the soil its corms raise ----------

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

/** The ripe taro's leaves: only the youngest is still up and green, the rest hang dry, the last two on the soil. */
const TARO_RIPE: readonly (TaroLeaf & { dry: boolean })[] = [
  { u: 0.1, v: 0.96, deg: 66, size: 0.8, tone: 0, dry: false },
  { u: -0.44, v: 0.72, deg: 118, size: 0.86, tone: 0, dry: true },
  { u: 0.54, v: 0.6, deg: 62, size: 0.86, tone: -1, dry: true },
  { u: -0.74, v: 0.34, deg: 128, size: 0.72, tone: -1, dry: true },
  { u: 0.76, v: 0.3, deg: 50, size: 0.66, tone: -2, dry: true },
]
const TARO_MOUND: RipeMound = { half: 17, height: 9, crown: 6, look: 'threeLumps' }

type TaroTops = readonly (TaroLeaf & { dry?: boolean })[]

/** The taro's leaves on their stalks from its foot (cx, foot), blades `size` long. */
function taroLeaves(c: Canvas, cx: number, foot: number, leaves: TaroTops, size: number): void {
  const w = c.W
  const tall = foot - size * 0.45
  const tipOf = (l: TaroLeaf): Pt => [cx + (l.u * w) / 2, foot - l.v * tall]
  for (const l of leaves) {
    const tip = tipOf(l)
    // the stalk rises from the crown and bows out to its leaf; a dry one has given way and bows more
    const knee: Pt = [cx + (l.u * w) / 2 / 2.6, foot - Math.min(1, l.v * (l.dry ? 0.95 : 0.62)) * tall]
    for (const [from, to] of [
      [[cx, foot], knee],
      [knee, tip],
    ] as const)
      line(from, to, (x, y) => {
        put(c, x, y, l.dry ? 'palha' : 'folha-clara', l.dry ? -1 : l.tone + 1)
        put(c, x + 1, y, l.dry ? 'palha' : 'uva', l.dry ? -3 : -1)
      })
  }
  for (const l of leaves) {
    const o: BroadLeafOptions = { base: l.tone, rib: l.dry ? ['palha', 2] : TARO_RIB, bend: 1.5 }
    const long = size * l.size
    broadLeaf(c, tipOf(l), l.deg, long, long * TARO_WIDTH, HEART, l.dry ? 'palha' : 'folha-fria', o)
  }
}

const taro = (w: number, h: number, leaves: TaroTops, size: number): Canvas =>
  plant(w, h, (c, cx, foot) => taroLeaves(c, cx, foot, leaves, size))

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
  const j = taro(34, 32, TARO_LEAVES.slice(2), 13)
  const g = taro(50, 48, TARO_LEAVES, 17)
  // the last leaf still rolled up, a pale spear out of the middle
  tube(g, [24, 17], [20, 1], 1.8, 0.7, 'grama', { base: 1, range: 2, round: true })
  return [
    plantedPiece('Muda', 'terra', 0, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('crescida', 'Crescida', g),
    ripeUnderground(54, 50, TARO_MOUND, (c, cx, foot) => taroLeaves(c, cx, foot, TARO_RIPE, 17)),
  ]
}

// ---------- Alho: flat blades folded up a stout neck, the curled scape, the lower blades dry over the soil its bulb raises ----------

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
    put(c, cx - 1, y, y > foot - 5 ? 'algodao' : 'folha-clara', y > foot - 5 ? 0 : 2)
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

const GARLIC_MOUND: RipeMound = { half: 12, height: 6, crown: 4, look: 'leftLump' }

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
  return [
    plantedPiece('Dente', 'algodao', 0, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('haste', 'Haste', h),
    ripeUnderground(46, 36, GARLIC_MOUND, (c, cx, foot) => void garlic(c, cx, foot, 23, 6, GARLIC_DRY)),
  ]
}

// ---------- Araruta: a clump of thin stems with lance leaves, white flowers, the leaves dry and fallen over the soil its rhizomes raise ----------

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

/** The ripe clump's leaves: two still up, the others dried and fallen out over the soil. */
const ARROWROOT_RIPE: readonly ClumpLeaf[] = [
  [-0.14, 0.72, -102, 0.9, 0],
  [0.22, 0.66, -70, 0.9, -1],
  [-0.44, 0.52, -150, 0.95, 0],
  [0.5, 0.48, -24, 0.95, -1],
  [0.04, 0.44, -92, 0.8, 0],
  [-0.58, 0.3, 168, 0.95, 0],
  [0.6, 0.26, 14, 0.95, -1],
]
/** Which of them are still green. */
const ARROWROOT_GREEN: readonly number[] = [0, 4]
const ARROWROOT_MOUND: RipeMound = { half: 17, height: 9, crown: 6, look: 'twoLumps' }

/** The arrowroot clump from its foot (cx, foot), its leaves `size` long and up to `tall` px high; `dry(i)` turns a
 *  leaf to straw. */
function clump(
  c: Canvas,
  cx: number,
  foot: number,
  leaves: readonly ClumpLeaf[],
  size: number,
  tall: number,
  dry: (i: number) => boolean = () => false,
): void {
  const at = (l: ClumpLeaf): Pt => [cx + l[0] * (c.W / 2 - size * 0.3), foot - l[1] * (tall - 2 - size * 0.3)]
  leaves.forEach((l, i) => stalk(c, [cx + l[0] * 5, foot], at(l), dry(i) ? 'palha' : 'grama', l[4]))
  leaves.forEach((l, i) => {
    const straw = dry(i)
    broadLeaf(c, at(l), l[2], size * l[3], size * l[3] * ARROWROOT_WIDTH, LANCE, straw ? 'palha' : 'folha-clara', {
      base: l[4] - (straw ? 1 : 0),
      rib: straw ? ['palha', 1] : ARROWROOT_RIB,
      bend: Math.abs(l[2] + 90) * 0.06,
    })
  })
}

const arrowroot = (w: number, h: number, leaves: readonly ClumpLeaf[], size: number, tall = h): Canvas =>
  plant(w, h, (c, cx, foot) => clump(c, cx, foot, leaves, size, tall))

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
  const j = arrowroot(34, 29, ARROWROOT_LEAVES.slice(4), 13)
  const f = arrowroot(48, 56, ARROWROOT_LEAVES, 17, 46)
  for (const [x, y, top] of ARROWROOT_FLOWERS) {
    line([24, 36], [x, y], (px, py) => put(f, px, py, 'grama', 1))
    line([x, y], [x, top], (px, py) => put(f, px, py, 'grama', 1))
    blossom(f, x - 1, top)
    blossom(f, x + 2, top + 3)
  }
  return [
    plantedPiece('Rizoma', 'algodao', -1, ['grama', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    ripeUnderground(54, 42, ARROWROOT_MOUND, (c, cx, foot) =>
      clump(c, cx, foot, ARROWROOT_RIPE, 17, 36, (i) => !ARROWROOT_GREEN.includes(i)),
    ),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'inhame',
    'Inhame',
    'Crop: taro by stage (a piece of corm with its bud, first heart leaf, three leaves, tall clump of heart leaves on purple stalks, leaves dry and hanging over the raised, cracked soil). One plant per plot tile.',
    inhame(),
    FLAT_CROP,
  ],
  [
    'alho',
    'Alho',
    'Crop: garlic by stage (clove, two blades, young plant, curled scape, dry lower blades over the raised, cracked soil). One plant per plot tile.',
    alho(),
    FLAT_CROP,
  ],
  [
    'araruta',
    'Araruta',
    'Crop: arrowroot by stage (a piece of rhizome, two leaves, young clump, tall clump in white flower, dry leaves fallen over the raised, cracked soil). One plant per plot tile.',
    araruta(),
    FLAT_CROP,
  ],
]
