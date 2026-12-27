/** Kitchen herbs, drawn at density 2: coentro, salsa, cebolinha, hortela. Each is ready when it is full and in flower;
 *  the parsley, which is picked before it flowers, when its fronds close into a bush. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FINE_LEAVES, FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stamp } from './fases-kit'
import { type Pt, ball, put } from './icon-kit'
import type { Canvas } from './painter'

/** A thin stalk bowing out from the foot: up first, then over to its tip. Returns the point at t (0 foot .. 1 tip). */
function bowed(c: Canvas, foot: Pt, tip: Pt, family: string, tone: number): (t: number) => Pt {
  const at = (t: number): Pt => [foot[0] + (tip[0] - foot[0]) * t ** 1.4, foot[1] + (tip[1] - foot[1]) * t]
  const n = Math.ceil(Math.hypot(tip[0] - foot[0], tip[1] - foot[1]) * 1.5)
  for (let i = 0; i <= n; i++) {
    const [x, y] = at(i / n)
    put(c, x, y, family, tone)
  }
  return at
}

// ---------- Coentro: airy, round three-lobed leaves on thin stalks, flat white umbels standing over them ----------

/** A stalk: where its tip is (shares of the half width and of the height) and its leaf's tone. Back ones first. */
type Spray = readonly [u: number, v: number, tone: number]
const CORIANDER_LEAVES: readonly Spray[] = [
  [0.2, 0.96, -1],
  [-0.3, 0.86, 0],
  [0.62, 0.74, -1],
  [-0.74, 0.62, 1],
  [0.12, 0.58, 0],
  [0.98, 0.42, 0],
  [-1, 0.28, 1],
  [-0.4, 0.34, 1],
  [0.5, 0.26, 0],
]
/** A coriander leaf, a letter a px: a little fan cut in three round lobes, on its stalk. */
const CORIANDER_LEAF = {
  big: ['....HLm....', '.HL.LLm.mm.', 'HLL.LLm.mmd', 'LLLLLmmmmmd', '.LLLLmmmmd.', '...LLmmd...', '.....k.....'],
  small: ['...HL...', 'HL.Lm.md', 'LLLLmmmd', '.LLmmmd.', '...kk...'],
} as const

/** Lays a coriander leaf with its stalk's end at `at`. */
export function corianderLeaf(c: Canvas, at: Pt, tone: number, size: keyof typeof CORIANDER_LEAF): void {
  const rows = CORIANDER_LEAF[size]
  const legend = {
    H: ['grama', tone + 2],
    L: ['grama', tone + 1],
    m: ['grama', tone],
    d: ['grama', tone - 1],
    k: ['grama', tone],
  } as const
  const [x, y] = [Math.round(at[0] - rows[0].length / 2), Math.round(at[1]) - rows.length + 1]
  setOff(c, (layer) => stamp(layer, { rows, legend }, x, y), ['folha', -3])
}

/** An umbel, a letter a px: loose clusters of tiny white flowers on thin rays from one point. */
const UMBEL: Stamp = {
  rows: [
    '....WW......',
    '.WW.Ww..WW..',
    '.Ww..r..Ww..',
    'W.r..r..r.WW',
    'Ww.r.r.r.rWw',
    '..rr.rr.rr..',
    '....rrrr....',
    '.....rr.....',
  ],
  legend: { W: ['algodao', 2], w: ['algodao', 0], r: ['grama', 0] },
}

/** An umbel on its stalk's tip. */
export function umbel(c: Canvas, [x, y]: Pt, flip = false): void {
  setOff(c, (layer) => stamp(layer, UMBEL, Math.round(x) - 5, Math.round(y) - UMBEL.rows.length + 1, flip))
}

function coriander(
  w: number,
  h: number,
  sprays: readonly Spray[],
  size: keyof typeof CORIANDER_LEAF,
  umbels: readonly Pt[] = [],
): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const leafSize = CORIANDER_LEAF[size].length
    const head = umbels.length ? 8 : 0
    const at = (u: number, v: number): Pt => [cx + u * (w / 2 - leafSize / 2), foot - v * (foot - head - leafSize)]
    for (const [x, y] of umbels) bowed(c, [cx, foot], [cx + x, y], 'grama', 1)
    for (const [u, v, tone] of sprays) bowed(c, [cx, foot], at(u, v), 'grama', tone)
    umbels.forEach(([x, y], i) => umbel(c, [cx + x, y], i % 2 === 1))
    for (const [u, v, tone] of sprays) corianderLeaf(c, at(u, v), tone, size)
  })
}

function coentro(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', coriander(32, 23, CORIANDER_LEAVES.slice(2), 'small')),
    stage(
      'maduro',
      'Maduro',
      coriander(50, 46, CORIANDER_LEAVES, 'big', [
        [-3, 8],
        [15, 14],
        [-16, 16],
      ]),
    ),
  ]
}

// ---------- Salsa: dark, glossy fronds cut in sharp teeth, close together on pale stalks ----------

/** A frond: where its stalk ends (shares of the half width and of the height), its tone. Back ones first. */
const PARSLEY_FRONDS: readonly Spray[] = [
  [0.08, 1, -1],
  [-0.48, 0.86, 0],
  [0.62, 0.8, -1],
  [-0.98, 0.52, 1],
  [0.1, 0.56, 0],
  [1, 0.44, 0],
  [-0.5, 0.3, 1],
  [0.52, 0.2, 0],
]
/** A parsley frond, a letter a px: three toothed leaflets on one stalk, a dark fold x between them. */
const PARSLEY_FROND = {
  big: [
    '......H......',
    '.....HLm.....',
    '...H.LLm.m...',
    '...HLLLmmm...',
    '....LLLmm....',
    '.H..xLLmx..m.',
    'HLL.LxLxm.mm.',
    '.LLLLxLxmmmmd',
    'HLLLLxxxmmmd.',
    '..LLmx.xmdd..',
    '...m..k..d...',
    '......k......',
  ],
  small: ['....H....', '...HLm...', '..LLLmm..', 'H..LLm..m', 'LLLxLxmmd', '.LLxxxmd.', '..m.k.d..', '....k....'],
} as const

/** Lays a parsley frond with its stalk's end at `at`. */
export function parsleyFrond(c: Canvas, at: Pt, tone: number, size: keyof typeof PARSLEY_FROND): void {
  const rows = PARSLEY_FROND[size]
  const legend = {
    H: ['folha', tone + 2],
    L: ['folha', tone + 1],
    m: ['folha', tone - 1],
    d: ['folha', tone - 2],
    x: ['folha', tone - 4],
    k: ['folha-clara', tone + 1],
  } as const
  const [x, y] = [Math.round(at[0] - rows[0].length / 2), Math.round(at[1]) - rows.length + 1]
  setOff(c, (layer) => stamp(layer, { rows, legend }, x, y), ['pinho', -4])
}

function parsley(w: number, h: number, size: keyof typeof PARSLEY_FROND, fronds = PARSLEY_FRONDS): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const { length: tall, 0: top } = PARSLEY_FROND[size]
    const at = (u: number, v: number): Pt => [cx + u * (w / 2 - top.length / 2), foot - v * (foot - tall + 1)]
    for (const [u, v] of fronds) {
      const [x, y] = at(u, v)
      bowed(c, [cx, foot], [x, y], 'folha-clara', 1)
      bowed(c, [cx + 1, foot], [x + 1, y], 'folha-clara', -1)
    }
    for (const [u, v, tone] of fronds) parsleyFrond(c, at(u, v), tone, size)
  })
}

function salsa(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', parsley(29, 23, 'small', PARSLEY_FRONDS.slice(3))),
    stage('maduro', 'Maduro', parsley(50, 42, 'big')),
  ]
}

// ---------- Cebolinha: a sheaf of tall hollow tubes, white at the foot, round white flowers between their tips ----------

/** A tube: degrees off upright, length share, tone. Back ones first. */
type Tube = readonly [lean: number, len: number, tone: number]
const CHIVE_TUBES: readonly Tube[] = [
  [-4, 1, -2],
  [9, 0.96, -2],
  [-14, 0.94, -1],
  [18, 0.88, -2],
  [-24, 0.86, 0],
  [27, 0.8, -1],
  [3, 0.86, -1],
  [-9, 0.8, 1],
  [13, 0.74, 0],
  [-19, 0.68, 1],
  [35, 0.58, 0],
  [-34, 0.62, 1],
]
/** Up to where along a tube it is white. */
const CHIVE_WHITE = 0.2

/** A tube of the chives, bowing out a little, white at its foot. */
function chiveTube(c: Canvas, from: Pt, lean: number, len: number, tone: number): Pt {
  const n = Math.ceil(len * 1.4)
  let at: Pt = from
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = ((lean * (0.55 + t * 0.6) - 90) * Math.PI) / 180
    at = [from[0] + Math.cos(a) * len * t, from[1] + Math.sin(a) * len * t]
    const family = t < CHIVE_WHITE ? 'algodao' : t < CHIVE_WHITE + 0.12 ? 'grama' : 'folha-fria'
    const lift = family === 'algodao' ? 1 : family === 'grama' ? 1 : 1
    put(c, at[0], at[1], family, tone + lift + 1)
    if (t < 0.93) put(c, at[0] + 1, at[1], family, tone + lift - 1)
  }
  return at
}

/** The round flower head: tiny white bells packed in a ball, on a stalk. */
export function chiveFlower(c: Canvas, x: number, y: number, r: number): void {
  setOff(c, (layer) => {
    ball(layer, x, y, r, r, 'algodao', { base: 0, range: 2, dither: false })
    for (let dy = -Math.floor(r); dy <= r; dy++)
      for (let dx = -Math.floor(r); dx <= r; dx++)
        if ((dx + dy * 2 + 40) % 5 < 2 && (dy + 40) % 2 === 0 && Math.hypot(dx, dy) < r - 0.4)
          put(layer, x + dx, y + dy, 'flor', dy > 0 ? 0 : 2)
  })
}

function chives(w: number, h: number, len: number, tubes: readonly Tube[], flowers: readonly Pt[] = []): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (const [x, y] of flowers) bowed(c, [cx, foot], [cx + x, y], 'folha-fria', 1)
    tubes.forEach(([lean, k, tone]) => chiveTube(c, [cx + lean * 0.12, foot], lean, len * k, tone))
    for (const [x, y] of flowers) chiveFlower(c, cx + x + 0.5, y, 3.4)
  })
}

function cebolinha(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', chives(14, 14, 11, CHIVE_TUBES.slice(6, 9))),
    stage('jovem', 'Jovem', chives(26, 27, 24, CHIVE_TUBES.slice(4))),
    stage(
      'maduro',
      'Maduro',
      chives(44, 48, 42, CHIVE_TUBES, [
        [-10, 5],
        [7, 4],
        [17, 12],
      ]),
    ),
  ]
}

// ---------- Hortelã: square upright stems, toothed leaves in crossed pairs, lilac spikes at the tips ----------

/** A mint leaf: a pointed egg, creased by its side veins. */
export const MINT_LEAF: LeafShape = {
  half: ovate(0.42, 0.75),
  veins: [
    [0.2, 0.46],
    [0.5, 0.76],
  ],
}
/** A stem: how far out it stands (share of the half width), its height share, tone. Back ones first. */
type MintStem = readonly [out: number, up: number, tone: number]
const MINT_STEMS: readonly MintStem[] = [
  [0.02, 1, -1],
  [-0.94, 0.78, 0],
  [0.94, 0.7, -1],
  [-0.4, 0.44, 1],
  [0.44, 0.38, 0],
]
/** Art px between two pairs of leaves up a stem. */
const MINT_NODE = 7.5
/** A spike's whorls of tiny flowers from its tip down: half the width of each row and its tone step. */
const SPIKE_ROWS: readonly (readonly [half: number, step: number])[] = [
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -3],
  [1, 1],
  [1, 0],
  [1, -3],
  [1, 1],
  [1, 0],
  [1, -3],
  [1, 0],
]

/** A lilac spike with its tip at (x, y). */
export function mintSpike(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) =>
    SPIKE_ROWS.forEach(([half, step], i) => {
      for (let dx = -half; dx <= half; dx++) put(layer, x + dx, y + i, 'flor', step + (dx < 0 ? 1 : dx > 0 ? -1 : 0))
    }),
  )
}

/** Mint stems, each with its pairs of leaves held out level, smaller up the stem. */
function mint(w: number, h: number, size: number, stems: readonly MintStem[], spikes = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const spike = spikes ? SPIKE_ROWS.length - 1 : 0
    for (const [out, up, tone] of stems) {
      const tip: Pt = [cx + out * (w / 2 - size), foot - up * (foot - spike - size * 0.4)]
      const at = bowed(c, [cx + out * 3, foot], tip, 'folha-clara', tone + 1)
      const tall = foot - tip[1]
      const pairs = Math.max(2, Math.floor(tall / MINT_NODE))
      for (let i = 0; i < pairs; i++) {
        const up = tall - (pairs - 1 - i) * MINT_NODE
        const p = at(up / tall)
        const k = size * (1 - (i / pairs) * 0.4)
        setOff(
          c,
          (layer) => {
            for (const side of [1, -1] as const)
              broadLeaf(layer, p, -90 + side * 72, k, k * 0.66, MINT_LEAF, 'folha', {
                base: tone + (side < 0 ? 1 : 0),
                rib: ['folha-clara', tone + 2],
                bend: 2,
              })
          },
          ['pinho', -4],
        )
      }
      if (spikes) mintSpike(c, Math.round(tip[0]), Math.round(tip[1]) - spike)
    }
  })
}

function hortela(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', mint(34, 24, 8, MINT_STEMS.slice(0, 3))),
    stage('maduro', 'Maduro', mint(54, 46, 10, MINT_STEMS, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'coentro',
    'Coentro',
    'Crop: coriander by stage (seed mound, sprout, airy tuft of round three-lobed leaves, the full tuft under flat white umbels). One plant per plot tile.',
    coentro(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'salsa',
    'Salsa',
    'Crop: parsley by stage (seed mound, sprout, small tuft of toothed leaves, dense bush of dark toothed fronds on pale stalks). One plant per plot tile.',
    salsa(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'cebolinha',
    'Cebolinha',
    'Crop: spring onion by stage (seed mound, three tubes, a tuft, a tall sheaf of hollow tubes white at the foot with round white flowers). One plant per plot tile.',
    cebolinha(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
  [
    'hortela',
    'Hortelã',
    'Crop: mint by stage (seed mound, sprout, three leafy stems, a bush of upright stems with toothed leaves in pairs and lilac flower spikes). One plant per plot tile.',
    hortela(),
    [...FLAT_CROP, FINE_LEAVES],
  ],
]
