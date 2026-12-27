/** Late grains, drawn at density 2: sorgo, quinoa, cevada. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, plant, seedStage, setOff, sprout, stage, toward } from './fases-kit'
import { grassSprout, reed, tuft } from './grass-kit'
import { type Pt, ball, line, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Sorgo: three leafy canes, each with a fat upright head of round rust-red grains ----------

/** A sorghum cane: x of its foot and of its top off the middle, height share, tone. Back ones first. */
type Cane = readonly [foot: number, top: number, height: number, tone: number]
const SORGHUM_CANES: readonly Cane[] = [
  [1, 1, 1, -1],
  [-3, -13, 0.84, 0],
  [4, 14, 0.76, -1],
]
/** A cane's blades: how far up it, the side and the length share. The side canes only bear theirs outward. */
const SORGHUM_BLADES: readonly (readonly [up: number, side: -1 | 1, len: number])[] = [
  [0.58, 1, 0.8],
  [0.44, -1, 0.9],
  [0.24, 1, 1],
  [0.1, -1, 1],
]
/** The rows of a head's round grains, from its pointed top down: how many grains in each. */
const HEAD_ROWS: readonly number[] = [1, 2, 3, 4, 3, 4, 3, 2]
/** Art px between two grains of a row, and between two rows. */
const HEAD_GRAIN = { across: 2.9, down: 2.2 } as const

/** A head packed with round grains, standing on (x, y): a pointed egg, every grain lit, so its edge is beaded. */
export function grainHead(c: Canvas, x: number, y: number, k: number, family: string, tone: number): void {
  const { across, down } = HEAD_GRAIN
  setOff(c, (layer) => {
    HEAD_ROWS.forEach((n, row) => {
      const gy = y - (HEAD_ROWS.length - row) * down * k
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * across * k
        const side = off < -2 * k ? 1 : off > 2 * k ? -1 : 0
        ball(layer, x + off, gy, 2 * k, 1.8 * k, family, {
          base: tone + side + (row < 3 ? 1 : row > 5 ? -1 : 0),
          range: 2,
          dither: false,
        })
      }
    })
  })
}

function sorghum(w: number, h: number, canes: readonly Cane[], [family, shade, k]: readonly [string, number, number]) {
  return plant(w, h, (c, cx, foot) => {
    const tall = foot - HEAD_ROWS.length * HEAD_GRAIN.down * k - 2
    const tops = canes.map(([from, to, height, tone]) => {
      const at = reed(c, [cx + from, foot], [cx + to, foot - tall * height], 1.5, 'grama', tone + 1)
      for (const [up, side, len] of SORGHUM_BLADES) {
        if (to * side < -4) continue
        blade(c, at(up), side < 0 ? -140 : -40, 14 * len, 11 * len, 4, 'grama', tone + (side < 0 ? 1 : 0))
      }
      return [at(1), tone] as const
    })
    for (const [[x, y], tone] of tops)
      grainHead(c, Math.round(x) + 1, Math.round(y) + 1, k, family, shade + (tone < 0 ? 0 : 1))
  })
}

function sorgo(): Stage[] {
  const j = plant(32, 27, (c, cx, foot) => tuft(c, cx, foot, 23, () => ['grama', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('grama')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', sorghum(48, 46, SORGHUM_CANES, ['folha-clara', 1, 0.75])),
    stage('maduro', 'Maduro', sorghum(52, 57, SORGHUM_CANES, ['tijolo', 0, 1.1])),
  ]
}

// ---------- Quinoa: one stalk branched like a candlestick, fat upright plumes of orange seed ----------

/** A quinoa plume: x of its foot off the stalk, how far up the stalk it leaves (share), its length and radius, tone.
 *  Back ones first. */
interface Club {
  dx: number
  up: number
  len: number
  r: number
  tone: number
}
const CLUBS: readonly Club[] = [
  { dx: 0, up: 0.6, len: 25, r: 3.8, tone: 0 },
  { dx: -8, up: 0.5, len: 19, r: 3.2, tone: 0 },
  { dx: 8, up: 0.48, len: 18, r: 3.2, tone: -1 },
  { dx: -15, up: 0.36, len: 14, r: 2.8, tone: 1 },
  { dx: 15, up: 0.34, len: 13, r: 2.8, tone: -1 },
]
/** Quinoa leaves up the stalk: height share, side, size share, tone. */
const QUINOA_LEAVES: readonly (readonly [up: number, side: -1 | 1, size: number, tone: number])[] = [
  [0.4, 1, 0.75, -1],
  [0.34, -1, 0.8, 0],
  [0.2, 1, 1, -1],
  [0.12, -1, 1, 1],
]

/** A plume standing on (x, y): a string of lumps, fat in the middle, each notched from the next. */
function club(
  c: Canvas,
  x: number,
  y: number,
  len: number,
  r: number,
  families: readonly string[],
  tone: number,
): void {
  setOff(c, (layer) => {
    const n = Math.round(len / 2.6)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const wide = r * (0.62 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.82)) - t * 0.2)
      const sway = i === n ? 0 : i % 2 ? 0.9 : -0.9
      const family = families[Math.min(families.length - 1, Math.floor(t * families.length))]!
      ball(layer, x + sway, y - len * t, wide, wide * 0.85, family, {
        base: tone + (i % 2 ? 0 : 1),
        range: 2,
        dither: false,
      })
    }
  })
}

function quinoaPlant(
  w: number,
  h: number,
  leafSize: number,
  clubs: readonly Club[],
  k: number,
  families: readonly string[],
  old: boolean,
): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tall = foot - 3
    for (let y = foot; y >= foot - tall * 0.62; y--) {
      put(c, cx - 1, y, 'folha-clara', 1)
      put(c, cx, y, 'folha-clara', 0)
      put(c, cx + 1, y, 'folha-clara', -2)
    }
    for (const b of clubs) {
      const from: Pt = [cx, foot - tall * b.up + 7]
      line(from, [cx + b.dx, foot - tall * b.up], (x, y) => {
        put(c, x, y, 'folha-clara', b.tone)
        put(c, x, y + 1, 'folha-clara', b.tone - 2)
      })
    }
    QUINOA_LEAVES.forEach(([up, side, size, tone], i) => {
      const red = old && i % 2 === 0
      broadLeaf(
        c,
        [cx + side, foot - tall * up],
        side < 0 ? -158 : -22,
        leafSize * size,
        leafSize * size * 0.7,
        LANCE,
        red ? 'fruta' : 'folha',
        {
          base: tone,
          rib: red ? ['laranja', 0] : ['grama', 1],
          bend: leafSize * 0.35,
        },
      )
    })
    for (const b of clubs) club(c, cx + b.dx + 0.5, foot - tall * b.up, b.len * k, b.r * k, families, b.tone)
  })
}

function quinoa(): Stage[] {
  const j = plant(26, 24, (c, cx, foot) => {
    for (let y = foot; y >= foot - 15; y--) {
      put(c, cx, y, 'folha-clara', 1)
      put(c, cx + 1, y, 'folha-clara', -1)
    }
    for (const [up, deg, size, tone] of [
      [13, -120, 8, 0],
      [13, -60, 8, -1],
      [8, -155, 10, 1],
      [7, -25, 10, 0],
      [15, -90, 8, 1],
    ] as const)
      broadLeaf(c, [cx + 0.5, foot - up], deg, size, size * 0.7, LANCE, 'folha', {
        base: tone,
        rib: ['grama', 1],
        bend: 1,
      })
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j),
    stage('pendao', 'Pendão', quinoaPlant(38, 44, 13, CLUBS.slice(0, 3), 0.62, ['folha-clara', 'grama'], false)),
    stage('maduro', 'Maduro', quinoaPlant(46, 58, 14, CLUBS, 1, ['laranja', 'laranja', 'milho'], true)),
  ]
}

// ---------- Cevada: thin stems, each ear nodding over with a long brush of bristles ----------

/** A barley stem: x of its foot and of its top off the middle, height share, the side its ear nods to, tone. */
interface BarleyStem {
  foot: number
  top: number
  height: number
  side: -1 | 1
  tone: number
}
const BARLEY_STEMS: readonly BarleyStem[] = [
  { foot: 1, top: 3, height: 1, side: 1, tone: 0 },
  { foot: -1, top: -4, height: 0.93, side: -1, tone: 0 },
  { foot: 4, top: 9, height: 0.7, side: 1, tone: -1 },
  { foot: -4, top: -10, height: 0.64, side: -1, tone: 1 },
]
/** An ear's pairs of grains and the art px between them. */
const BARLEY_EAR = { pairs: 5, step: 2.4 } as const
/** The brush of bristles past the ear: how long, and each bristle's spread (degrees), length share and tone. */
const BRUSH = 13
const BRISTLES: readonly (readonly [spread: number, len: number, tone: number])[] = [
  [-20, 0.72, 1],
  [20, 0.7, -2],
  [-12, 0.92, -1],
  [13, 0.9, 0],
  [-5, 1, 2],
  [5, 1, -1],
  [0, 0.82, 1],
]

/** A barley ear from the stem's top: it leaves along `deg` and droops, two rows of grains and a brush of bristles. */
function barleyEar(c: Canvas, at: Pt, deg: number, droop: number, family: string, tone: number): void {
  const spine: Pt[] = [at]
  const { pairs, step } = BARLEY_EAR
  let turn = deg
  for (let i = 0; i < pairs; i++) {
    spine.push(toward(spine.at(-1)!, turn, step))
    turn += droop
  }
  const root = spine[pairs - 1]!
  for (const [spread, len, t] of BRISTLES)
    line(root, toward(root, turn + spread, BRUSH * len), (x, y) => put(c, x, y, family, tone + t))
  setOff(c, (layer) => {
    spine.slice(0, -1).forEach((p, i) => {
      const a = ((deg + droop * i) * Math.PI) / 180
      for (const side of [1, -1]) {
        const [x, y] = [p[0] - Math.sin(a) * 1.7 * side, p[1] + Math.cos(a) * 1.7 * side]
        const upper = side * Math.cos(a) < 0
        const base = tone + (upper ? 1 : -1) - (i % 2)
        tiltedBall(layer, x, y, 2.2, 1.5, a + side * 0.45, family, { base, range: 1, dither: false })
      }
    })
  })
}

function barley(w: number, h: number, tall: number, ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const family = ripe ? 'palha' : 'folha-clara'
    tuft(c, cx, foot, tall * 0.5, (i) => (ripe && i % 3 !== 1 ? ['palha', -1] : ['folha-clara', 0]))
    for (const s of BARLEY_STEMS) {
      const top: Pt = [cx + s.top, foot - tall * s.height]
      reed(c, [cx + s.foot, foot], top, 1.6, family, s.tone + 1)
      const up = ripe ? -58 : -80
      const deg = s.side > 0 ? up : -180 - up
      barleyEar(c, top, deg, s.side * (ripe ? 14 : 3), family, s.tone + (ripe ? 1 : 0))
    }
  })
}

function cevada(): Stage[] {
  const j = plant(32, 25, (c, cx, foot) => tuft(c, cx, foot, 21, () => ['folha-clara', 1]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('folha-clara')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', barley(48, 48, 25, false)),
    stage('maduro', 'Maduro', barley(62, 44, 34, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'sorgo',
    'Sorgo',
    'Crop: sorghum by stage (seed mound, three blades, tuft, three leafy canes with small green heads, fat upright heads of round rust-red grains). One plant per plot tile.',
    sorgo(),
    FLAT_CROP,
  ],
  [
    'quinoa',
    'Quinoa',
    'Crop: quinoa by stage (seed mound, sprout, young stalk, branched stalk with small green plumes, fat upright orange plumes like a candlestick). One plant per plot tile.',
    quinoa(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
  [
    'cevada',
    'Cevada',
    'Crop: barley by stage (seed mound, three blades, tuft, green ears standing with their bristles, straw ears nodding over with a long brush of bristles). One plant per plot tile.',
    cevada(),
    FLAT_CROP,
  ],
]
