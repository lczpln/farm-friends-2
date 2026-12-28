/** Crops picked for their loose leaves, drawn at density 2: agriao, taioba, almeirao, espinafre. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FINE_LEAVES, FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stamp, toward } from './fases-kit'
import { type Pt, ball, line, put, tube } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Agrião: a low mat of creeping stems, round glossy leaflets in pairs, tiny white flowers on top ----------

/** A creeping stem: where its tip lies (shares of the half width and of the height), tone. Back ones first. */
type Creeper = readonly [u: number, v: number, tone: number]
const CRESS_STEMS: readonly Creeper[] = [
  [0.1, 1, -1],
  [-0.5, 0.9, 0],
  [0.62, 0.84, -1],
  [-0.96, 0.56, 1],
  [1, 0.5, 0],
  [-0.24, 0.52, 1],
  [0.36, 0.44, 0],
  [-0.66, 0.22, 1],
  [0.72, 0.18, 0],
]

/** The dark between two leaflets. */
const CRESS_SHADE = ['pinho', -4] as const

/** A cress leaf from its stem's tip: a round leaflet at the end, a pair of smaller ones behind it. */
export function cressLeaf(c: Canvas, from: Pt, tip: Pt, r: number, tone: number): void {
  const deg = (Math.atan2(tip[1] - from[1], tip[0] - from[0]) * 180) / Math.PI
  const back = toward(tip, deg, -r * 2)
  setOff(
    c,
    (layer) => {
      for (const side of [-1, 1]) {
        const [x, y] = toward(back, deg + side * 90, r * 1.05)
        ball(layer, x, y, r * 0.8, r * 0.66, 'folha', { base: tone + (side < 0 ? 1 : 0), range: 1, dither: false })
      }
      ball(layer, tip[0], tip[1], r * 1.2, r * 0.9, 'folha', { base: tone + 1, range: 1, dither: false })
      // the vein of the round leaflet, from its stalk half way over it
      line(toward(tip, deg, -r * 0.9), toward(tip, deg, r * 0.3), (x, y) => put(layer, x, y, 'grama', 2))
    },
    CRESS_SHADE,
  )
}

/** A cluster of tiny flowers, a letter a px: W lit, w shaded petals. */
const CRESS_CLUSTER: Stamp = {
  rows: ['..WW...', '..Ww.WW', 'WW...Ww', 'Ww.WW..', '...Ww..'],
  legend: { W: ['algodao', 2], w: ['algodao', 0] },
}

/** A cluster of tiny white flowers with its middle at (x, y). */
export function cressFlowers(c: Canvas, x: number, y: number, flip = false): void {
  setOff(c, (layer) => stamp(layer, CRESS_CLUSTER, x - 3, y - 2, flip), CRESS_SHADE)
}

function cress(w: number, h: number, r: number, stems: readonly Creeper[], flowers: readonly number[] = []): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const head = flowers.length ? 4 : 0
    const at = ([u, v]: Creeper): Pt => [cx + u * (w / 2 - r * 1.3), foot - 2 - v * (foot - 3 - head - r)]
    for (const s of stems)
      line([cx, foot], at(s), (x, y) => {
        put(c, x, y, 'folha-clara', s[2] + 1)
        put(c, x, y + 1, 'folha-clara', s[2] - 1)
      })
    stems.forEach((s, i) => {
      cressLeaf(c, [cx, foot], at(s), r, s[2])
      if (flowers.includes(i)) cressFlowers(c, Math.round(at(s)[0]), Math.round(at(s)[1] - r), i % 2 === 1)
    })
  })
}

function agriao(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', cress(32, 17, 3, CRESS_STEMS.slice(3))),
    stage('maduro', 'Maduro', cress(58, 30, 4, CRESS_STEMS, [0, 2, 3, 5])),
  ]
}

// ---------- Taioba: huge bright arrow leaves held up on stout pale stalks ----------

/** An arrow leaf: two pointed lobes swept back behind the stalk, a wide notch between them, a long point. */
const ARROW: LeafShape = {
  back: 0.46,
  half: (t) => (t < 0 ? 1 + t * 0.5 : Math.cos(t * (Math.PI / 2)) ** 0.95),
  notch: (t) => 0.06 - t * 1.6,
  veins: [
    [0.02, 0.26],
    [0.24, 0.5],
    [0.48, 0.74],
  ],
}
/** A taioba leaf: where its stalk ends (shares of the half width and of the height), where it points, size, tone. */
interface TaiobaLeaf {
  u: number
  v: number
  deg: number
  size: number
  tone: number
}
const TAIOBA_LEAVES: readonly TaiobaLeaf[] = [
  { u: 0.04, v: 0.78, deg: -84, size: 0.84, tone: -1 },
  { u: 0.46, v: 0.76, deg: 26, size: 0.94, tone: -1 },
  { u: -0.44, v: 0.82, deg: 150, size: 0.98, tone: 1 },
  { u: 0.5, v: 0.36, deg: 40, size: 0.86, tone: 0 },
  { u: -0.36, v: 0.44, deg: 132, size: 1.22, tone: 1 },
]
/** The young plant's two leaves, and the grown one's three with its newest still rolled. */
const TAIOBA_YOUNG = TAIOBA_LEAVES.slice(1, 3)
const TAIOBA_GROWN = TAIOBA_LEAVES.slice(1, 4)

/** One arrow leaf on its stalk's end. */
export function arrowLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number, width = 0.8): void {
  setOff(
    c,
    (layer) =>
      broadLeaf(layer, at, deg, size, size * width, ARROW, 'folha-clara', {
        base: tone + 1,
        rib: ['grama', 3],
        bend: size * 0.1,
      }),
    ['pinho', -4],
  )
}

/** A leaf still rolled up: a pale spear standing on its stalk, one edge wound over the other. */
function rolledLeaf(c: Canvas, foot: Pt, tall: number, len: number): void {
  const top = foot[1] - tall
  tube(c, foot, [foot[0], top + len], 1.4, 1.2, 'grama', { base: 1, range: 2, dither: false })
  setOff(
    c,
    (layer) => {
      tube(layer, [foot[0], top + len], [foot[0] + 1, top], 2.6, 0.5, 'folha-clara', {
        base: 2,
        range: 2,
        dither: false,
      })
      line([foot[0] + 2, top + len - 1], [foot[0], top + 3], (x, y) => put(layer, x, y, 'folha-clara', -1))
    },
    ['pinho', -4],
  )
}

function taiobaPlant(w: number, h: number, size: number, leaves: readonly TaiobaLeaf[], rolled = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    if (rolled) rolledLeaf(c, [cx, foot], foot - 2, size)
    const at = (l: TaiobaLeaf): Pt => [cx + (l.u * w) / 2, foot - l.v * (foot - size * 0.3)]
    for (const l of leaves) {
      // the stalk rises straight, then bows out to its leaf
      const [from, to] = [[cx + l.u * 8, foot] as const, at(l)]
      const n = Math.ceil((foot - to[1]) * 1.5)
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const [x, y] = [from[0] + (to[0] - from[0]) * t ** 2, from[1] + (to[1] - from[1]) * t]
        put(c, x - 1, y, 'grama', l.tone + 2)
        put(c, x, y, 'grama', l.tone)
        put(c, x + 1, y, 'grama', l.tone - 2)
      }
    }
    for (const l of leaves) arrowLeaf(c, at(l), l.deg, size * l.size, l.tone)
  })
}

function taioba(): Stage[] {
  const b = plant(
    16,
    17,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 6], (x, y) => put(c, x, y, 'grama', 1))
      broadLeaf(c, [cx, foot - 7], -58, 8, 7, ARROW, 'folha-clara', { base: 2, rib: ['grama', 3] })
    },
    5,
  )
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', taiobaPlant(44, 30, 14, TAIOBA_YOUNG)),
    stage('crescida', 'Crescida', taiobaPlant(56, 46, 17, TAIOBA_GROWN, true)),
    stage('maduro', 'Maduro', taiobaPlant(66, 60, 21, TAIOBA_LEAVES)),
  ]
}

// ---------- Almeirão: a fountain of long narrow leaves, cut in teeth down a wide pale midrib, sky blue flowers ----------

/** A chicory leaf: a long strap, its edge in backward teeth. */
export const CHICORY_LEAF: LeafShape = {
  half: (t) => (0.42 + 0.58 * ovate(0.62, 0.6)(t)) * (1 - 0.42 * ((t * 5.2) % 1)) * (t > 0.94 ? 0.5 : 1),
}
/** Its leaves round the crown: degrees, length share, tone. Back ones first. */
type Ray = readonly [deg: number, len: number, tone: number]
const CHICORY_LEAVES: readonly Ray[] = [
  [-98, 1, -1],
  [-74, 0.96, -2],
  [-124, 0.98, 0],
  [-50, 0.94, -1],
  [-148, 0.94, 1],
  [-28, 0.9, 0],
  [-108, 0.72, 1],
  [-66, 0.68, 0],
  [-166, 0.74, 1],
  [-12, 0.7, 0],
]

function chicoryLeaves(c: Canvas, at: Pt, size: number, leaves: readonly Ray[]): void {
  for (const [deg, k, tone] of leaves)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, at, deg, size * k, size * 0.3, CHICORY_LEAF, 'folha', {
          base: tone,
          rib: ['algodao', 0],
          bend: Math.abs(deg + 90) * 0.1 + 1,
        }),
      ['pinho', -4],
    )
}

/** A chicory flower: a flat sky blue star with square-cut petals. */
export function chicoryFlower(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) => {
    for (let i = 0; i < 8; i++) {
      const [px, py] = toward([x + 0.5, y + 0.5], i * 45, i % 2 ? 2.8 : 3.6)
      line([x, y], [px, py], (lx, ly) => put(layer, lx, ly, 'diamante', py < y ? 2 : px < x ? 1 : -1))
    }
    put(layer, x, y, 'algodao', 1)
    put(layer, x + 1, y, 'diamante', -3)
  })
}

function chicory(w: number, h: number, size: number, leaves: readonly Ray[], flowers: readonly Pt[] = []): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (const [x, y] of flowers)
      line([cx, foot], [cx + x, y], (lx, ly) => {
        put(c, lx, ly, 'folha-clara', 1)
        put(c, lx + 1, ly, 'folha-clara', -1)
      })
    chicoryLeaves(c, [cx, foot - 1], size, leaves)
    for (const [x, y] of flowers) chicoryFlower(c, cx + x, y)
  })
}

function almeirao(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', chicory(34, 22, 18, CHICORY_LEAVES.slice(2, 8))),
    stage(
      'maduro',
      'Maduro',
      chicory(56, 42, 30, CHICORY_LEAVES, [
        [-9, 6],
        [4, 4],
        [14, 9],
      ]),
    ),
  ]
}

// ---------- Espinafre: a wide low rosette of dark spoon leaves on pink-footed stalks ----------

/** A spinach leaf: a smooth rounded spoon. */
export const SPOON: LeafShape = {
  half: (t) => ovate(0.52, 0.5)(t),
  veins: [
    [0.15, 0.42],
    [0.42, 0.7],
  ],
}
const SPINACH_LEAVES: readonly Ray[] = [
  [-92, 1, -2],
  [-62, 0.98, -2],
  [-122, 0.98, -1],
  [-36, 0.98, -1],
  [-146, 1, 0],
  [-12, 0.92, -1],
  [-168, 0.94, 0],
  [-78, 0.7, 0],
  [-112, 0.7, 1],
]
/** The bare stalk under a spinach leaf, as a share of the whole length, and up to where it is pink. */
const SPINACH_STALK = { bare: 0.46, pink: 0.5 } as const

function spinach(w: number, h: number, size: number, leaves: readonly Ray[]): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const crown: Pt = [cx, foot - 1]
    for (const [deg, k, tone] of leaves) {
      const at = toward(crown, deg, size * k * SPINACH_STALK.bare)
      line(crown, at, (x, y, i, n) => {
        const pink = i < n * SPINACH_STALK.pink
        put(c, x, y, pink ? 'rabanete' : 'grama', pink ? 1 : 2)
        put(c, x, y + 1, pink ? 'rabanete' : 'grama', pink ? -1 : 0)
      })
      const long = size * k * (1 - SPINACH_STALK.bare)
      setOff(
        c,
        (layer) =>
          broadLeaf(layer, at, deg, long, long * 0.74, SPOON, 'folha-fria', {
            base: tone,
            rib: ['grama', 1],
            bend: Math.abs(deg + 90) * 0.03,
          }),
        ['pinho', -4],
      )
    }
  })
}

function espinafre(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', spinach(34, 21, 18, SPINACH_LEAVES.slice(3))),
    stage('maduro', 'Maduro', spinach(60, 34, 30, SPINACH_LEAVES)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'agriao',
    'Agrião',
    'Crop: watercress by stage (seed mound, sprout, small mat, wide low mat of round glossy leaflets with tiny white flowers). One plant per plot tile.',
    agriao(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'taioba',
    'Taioba',
    'Crop: tannia by stage (seed mound, one arrow leaf, two leaves, three and one still rolled, five huge bright arrow leaves on stout pale stalks). One plant per plot tile.',
    taioba(),
    FLAT_CROP,
  ],
  [
    'almeirao',
    'Almeirão',
    'Crop: chicory by stage (seed mound, sprout, young rosette, fountain of long toothed leaves with a wide pale midrib and sky blue flowers). One plant per plot tile.',
    almeirao(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'espinafre',
    'Espinafre',
    'Crop: spinach by stage (seed mound, sprout, young rosette, wide rosette of dark spoon leaves on pink-footed stalks). One plant per plot tile.',
    espinafre(),
    FLAT_CROP,
  ],
]
