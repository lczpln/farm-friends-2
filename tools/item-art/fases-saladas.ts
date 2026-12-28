/** Leaf crops of the first Níveis, drawn at density 2: manjericao, mostarda, rucula. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FINE_LEAVES, FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stamp } from './fases-kit'
import { type Pt, line, put } from './icon-kit'
import type { Canvas } from './painter'

/** The dark line that sets a leaf off the ones behind it. */
const SHADE = ['pinho', -4] as const

/** A thin stem, two px (lit, shaded). */
function thinStem(c: Canvas, from: Pt, to: Pt, tone: number): void {
  line(from, to, (x, y) => {
    put(c, x, y, 'grama', tone + 1)
    put(c, x + 1, y, 'grama', tone - 1)
  })
}

// ---------- Manjericão: a dense round bush of glossy cupped leaves, white flower spikes over it ----------

/** A basil leaf: a broad smooth egg, creased by its veins. */
export const BASIL_LEAF: LeafShape = {
  half: ovate(0.46, 0.6),
  veins: [
    [0.2, 0.46],
    [0.5, 0.74],
  ],
}
/** The golden angle (radians): leaves placed by it cover the dome with no rows. */
const GOLDEN_ANGLE = 2.39996
/** How a basil leaf lies on the dome: how far it turns out at the rim, how much its angle and its size vary (degrees,
 *  share), how far it cups over (share of its length). */
const BASIL_POSE = { turn: 62, jitter: 34, vary: 0.2, cup: 0.18 } as const
/** Where the flower spikes stand (share of the dome's half width) and how tall each is (art px). */
const BASIL_SPIKES = { at: [-0.52, 0, 0.5], tall: [9, 12, 9] } as const

/** A glossy basil leaf from its stalk's end. */
export function basilLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number, cup = 0): void {
  setOff(
    c,
    (layer) =>
      broadLeaf(layer, at, deg, size, size * 0.74, BASIL_LEAF, 'folha-clara', {
        base: tone,
        rib: ['grama', 2],
        bend: size * cup,
      }),
    SHADE,
  )
}

/** A white flower spike standing on (x, y), its stalk two px: whorls of tiny flowers, narrower to the top, a green
 *  bract between two. */
export function basilSpike(c: Canvas, x: number, y: number, tall: number): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= tall; i++) {
        put(layer, x, y - i, 'grama', 2)
        put(layer, x + 1, y - i, 'grama', 0)
        const bract = i % 3 === 2
        if (bract) continue
        const reach = i > tall - 2 ? 0 : i > tall * 0.6 ? 1 : 2
        for (let dx = -reach; dx <= reach + 1; dx++)
          put(layer, x + dx, y - i, 'algodao', dx < 0 ? 3 : dx > reach - 1 ? 0 : 2)
      }
    },
    SHADE,
  )
}

function basil(w: number, h: number, size: number, count: number, flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const spike = flowers ? Math.max(...BASIL_SPIKES.tall) : 0
    const [rx, ry] = [w / 2 - size * 0.9, (foot - spike - size * 1.3) / 2]
    const middle = foot - 3 - ry
    for (const u of [-0.5, 0, 0.5]) thinStem(c, [cx + u * 5, foot], [cx + u * rx, middle], 0)
    if (flowers)
      BASIL_SPIKES.at.forEach((u, i) => {
        const rim = middle - ry * Math.sqrt(1 - u * u) - size * 0.55
        const x = Math.round(cx + u * rx)
        thinStem(c, [x, middle], [x, rim], 1)
        basilSpike(c, x, Math.round(rim), BASIL_SPIKES.tall[i]!)
      })
    const leaves = Array.from({ length: count }, (_, i) => {
      const r = Math.sqrt((i + 0.5) / count)
      return { i, u: Math.cos(i * GOLDEN_ANGLE) * r, v: Math.sin(i * GOLDEN_ANGLE) * r }
    }).sort((p, q) => q.v - p.v)
    for (const { i, u, v } of leaves) {
      const deg = -90 + u * BASIL_POSE.turn * (1.3 - v * 0.6) + (((i * 47) % 100) / 100 - 0.5) * BASIL_POSE.jitter
      const long = size * (1 - BASIL_POSE.vary * ((i * 3) % 4) * 0.33)
      const tone = 1 + (v > 0.4 ? -2 : v > -0.1 ? -1 : 0) + (u < -0.1 ? 1 : 0)
      basilLeaf(c, [cx + u * rx, middle - v * ry + size * 0.4], deg, long, tone, BASIL_POSE.cup * Math.abs(u) * 2)
    }
  })
}

function manjericao(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 4)),
    stage('jovem', 'Jovem', basil(32, 23, 9, 8)),
    stage('maduro', 'Maduro', basil(54, 54, 13, 19, true)),
  ]
}

// ---------- Mostarda: a vase of big light frilled leaves on white midribs, yellow flowers over it ----------

/** A mustard leaf: broad past its middle, its whole edge frilled. */
export const FRILLED_LEAF: LeafShape = {
  half: (t) => ovate(0.64, 0.42)(t) * (1 - 0.34 * Math.abs(Math.sin(t * 14))),
  veins: [
    [0.22, 0.5],
    [0.46, 0.76],
  ],
}
/** A leaf round the crown: degrees, length share, tone. Back ones first. */
type Ray = readonly [deg: number, len: number, tone: number]
const MUSTARD_LEAVES: readonly Ray[] = [
  [-90, 1, -1],
  [-58, 1, -2],
  [-124, 1, 0],
  [-30, 0.92, -1],
  [-152, 0.94, 1],
  [-78, 0.6, 1],
  [-108, 0.62, 1],
]
/** A cluster of four-petalled mustard flowers over their buds, a letter a px. */
const MUSTARD_FLOWERS = {
  rows: ['..YY...', '.YyyY..', 'YY.yYY.', 'YyO.YyY', '.yYYyO.', '..Yy...', '...k...'],
  legend: { Y: ['milho', 1], y: ['milho', -1], O: ['laranja', 0], k: ['grama', 0] },
} as const satisfies Stamp

/** Lays a cluster of mustard flowers with its stalk's end at (x, y). */
export function mustardFlowers(c: Canvas, x: number, y: number, flip = false): void {
  setOff(c, (layer) => stamp(layer, MUSTARD_FLOWERS, x - 3, y - 6, flip), SHADE)
}

/** A frilled mustard leaf from its foot, its midrib pale and wide. */
export function mustardLeaf(c: Canvas, at: Pt, deg: number, len: number, tone: number, bend = 0): void {
  setOff(
    c,
    (layer) =>
      broadLeaf(layer, at, deg, len, len * 0.54, FRILLED_LEAF, 'grama', { base: tone, rib: ['algodao', 1], bend }),
    SHADE,
  )
}

function mustard(w: number, h: number, size: number, leaves: readonly Ray[], flowers: readonly Pt[] = []): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (const [x, y] of flowers) thinStem(c, [cx, foot], [cx + x, y], 0)
    for (const [deg, k, tone] of leaves) mustardLeaf(c, [cx, foot - 1], deg, size * k, tone, Math.abs(deg + 90) * 0.06)
    flowers.forEach(([x, y], i) => mustardFlowers(c, cx + x, y, i % 2 === 1))
  })
}

function mostarda(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', mustard(38, 25, 19, MUSTARD_LEAVES.slice(1, 6))),
    stage(
      'maduro',
      'Maduro',
      mustard(60, 48, 30, MUSTARD_LEAVES, [
        [-12, 9],
        [2, 7],
        [15, 11],
      ]),
    ),
  ]
}

// ---------- Rúcula: a loose fountain of narrow leaves cut in round lobes, a big lobe at each tip ----------

/** A rocket leaf's pairs of lobes, foot to tip: where each starts and ends along it and how far it reaches out (shares);
 *  each points to the tip, so it is widest at its far end. */
const ROCKET_LOBES: readonly (readonly [from: number, to: number, reach: number])[] = [
  [0.16, 0.32, 0.62],
  [0.4, 0.57, 0.9],
]
/** How wide the bare leaf is between two lobes, and where its long round tip starts. */
const ROCKET_BARE = { waist: 0.2, tip: 0.64 } as const
const rocketTip = ovate(0.4, 0.55)
/** A rocket leaf: narrow, cut nearly to its rib between its lobes. */
export const ROCKET_LEAF: LeafShape = {
  half: (t) => {
    if (t >= ROCKET_BARE.tip) return rocketTip((t - ROCKET_BARE.tip) / (1 - ROCKET_BARE.tip)) * 0.92
    const lobe = ROCKET_LOBES.find(([from, to]) => t >= from && t <= to)
    if (!lobe) return ROCKET_BARE.waist
    const [from, to, reach] = lobe
    return ROCKET_BARE.waist + (reach - ROCKET_BARE.waist) * ((t - from) / (to - from)) ** 0.6
  },
}
const ROCKET_LEAVES: readonly Ray[] = [
  [-90, 1, -1],
  [-47, 1, -1],
  [-133, 1, 0],
  [-14, 0.94, 0],
  [-166, 0.94, 1],
]
/** Its flower, a letter a px: four cream petals, a dark vein at the foot of each. */
const ROCKET_FLOWER = {
  rows: ['..WWw..', '..WWw..', 'WWWkwww', 'WWkYkww', 'wWWkwww', '..Www..', '..www..'],
  legend: { W: ['algodao', 2], w: ['algodao', 0], k: ['madeira-escura', -1], Y: ['milho', 0] },
} as const satisfies Stamp
/** Where the flowers stand: x off the middle, y above the foot. */
const ROCKET_FLOWERS: readonly (readonly [dx: number, up: number])[] = [
  [-12, 38],
  [2, 44],
  [15, 36],
]

/** A lobed rocket leaf from its foot. */
export function rocketLeaf(c: Canvas, at: Pt, deg: number, len: number, tone: number, bend = 0): void {
  setOff(
    c,
    (layer) =>
      broadLeaf(layer, at, deg, len, len * 0.34, ROCKET_LEAF, 'folha', { base: tone + 1, rib: ['grama', 2], bend }),
    SHADE,
  )
}

function rocket(w: number, h: number, size: number, leaves: readonly Ray[], flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    if (flowers)
      for (const [dx, up] of ROCKET_FLOWERS) {
        thinStem(c, [cx, foot], [cx + dx, foot - up], 1)
        setOff(c, (layer) => stamp(layer, ROCKET_FLOWER, cx + dx - 3, foot - up - 3), SHADE)
      }
    for (const [deg, k, tone] of leaves) rocketLeaf(c, [cx, foot - 1], deg, size * k, tone, Math.abs(deg + 90) * 0.08)
  })
}

function rucula(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', rocket(40, 24, 19, ROCKET_LEAVES.slice(1))),
    stage('maduro', 'Maduro', rocket(64, 52, 31, ROCKET_LEAVES, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'manjericao',
    'Manjericão',
    'Crop: basil by stage (seed mound, sprout, two leafy tips, a dense round bush of glossy cupped leaves with white flower spikes). One plant per plot tile.',
    manjericao(),
    FLAT_CROP,
  ],
  [
    'mostarda',
    'Mostarda',
    'Crop: mustard greens by stage (seed mound, sprout, young rosette, a vase of big frilled light leaves on white midribs with yellow flowers). One plant per plot tile.',
    mostarda(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'rucula',
    'Rúcula',
    'Crop: rocket by stage (seed mound, sprout, young rosette, a loose fountain of narrow leaves cut in round lobes, cream flowers over it). One plant per plot tile.',
    rucula(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
]
