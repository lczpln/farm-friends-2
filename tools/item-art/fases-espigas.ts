/** Late grains, drawn at density 2: sorgo, quinoa, cevada. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR, SMALL_GRAINS } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, plant, seedStage, setOff, sprout, stage, toward } from './fases-kit'
import { grassSprout, reed, tuft } from './grass-kit'
import { type Pt, ball, canvas, line, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Sorgo: three leafy canes, each with a loose head of round rust-red grains, one bigger than the others ----------

/** A sorghum cane: x of its foot and of its top off the middle, height share, tone. Back ones first, the tallest last. */
type Cane = readonly [foot: number, top: number, height: number, tone: number]
const SORGHUM_CANES: readonly Cane[] = [
  [-3, -16, 0.74, 0],
  [4, 16, 0.56, -1],
  [1, 0, 1, 0],
]
/** A cane's blades: how far up it, the side and the length share. The side canes only bear theirs outward. */
const SORGHUM_BLADES: readonly (readonly [up: number, side: -1 | 1, len: number])[] = [
  [0.58, 1, 0.8],
  [0.44, -1, 0.9],
  [0.24, 1, 1],
  [0.1, -1, 1],
]
/** The bunches of a sorghum head, uneven on purpose: x and height off its foot, radius (art px). Back ones first, the
 *  sides standing out of it. */
export type Bunch = readonly [dx: number, up: number, r: number]
export const SORGHUM_BUNCHES: readonly Bunch[] = [
  [0.5, 25, 1.6],
  [-2.2, 21.5, 2.2],
  [2.8, 20, 2.3],
  [-6.6, 16.5, 2.3],
  [0, 17, 2.6],
  [6, 14.8, 2.5],
  [-3.6, 13, 2.8],
  [2.4, 11.4, 2.9],
  [-8.4, 9.6, 2.4],
  [8, 8.6, 2.3],
  [-2, 7.4, 2.8],
  [4, 5.2, 2.4],
  [-5, 4.6, 2.2],
  [0.4, 2.4, 2],
]
/** The bunches of a smaller or a green head. */
export const SMALL_BUNCHES: readonly Bunch[] = [
  [0.2, 18.5, 1.5],
  [-2.4, 14.8, 1.9],
  [2.8, 13.6, 1.9],
  [-5, 11.6, 2],
  [0.4, 10.2, 2],
  [5.6, 9.2, 2],
  [-4.4, 6.2, 2.1],
  [1, 5.6, 2.1],
  [4.6, 4.4, 1.8],
  [-1.2, 1.6, 1.7],
]
/** The grains of a bunch: how many round its edge, how far out they lie (share of its radius). */
const BUNCH_GRAINS = { around: 5, out: 0.86 } as const
/** The dark round a bunch, that parts it from the next: art px and tone steps. */
const BUNCH_GAP = { px: 0.7, tone: -4 } as const
/** A grain, 2 x 2 px, by the tone steps of its px: a lit upper left, a shaded lower right. */
const GRAIN: readonly (readonly [dx: number, dy: number, tone: number])[] = [
  [0, 0, 2],
  [1, 0, 0],
  [0, 1, 0],
  [1, 1, -2],
]

/** A loose head of round grains on (x, y): uneven bunches on short branches off one stalk, dark gaps between them. */
export function grainHead(c: Canvas, x: number, y: number, bunches: readonly Bunch[], family: string, tone: number) {
  const dark = tone + BUNCH_GAP.tone
  setOff(c, (layer) => {
    for (const [dx, up] of bunches)
      line([x, y - up * 0.8], [x + dx, y - up], (px, py) => put(layer, px, py, family, dark))
    bunches.forEach(([dx, up, r], b) => {
      const [bx, by] = [x + dx, y - up]
      const side = dx < -3 ? 1 : dx > 3 ? -1 : 0
      ball(layer, bx, by, r + BUNCH_GAP.px, r + BUNCH_GAP.px, family, { base: dark, range: 0 })
      const { around, out } = BUNCH_GRAINS
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * Math.PI * 2 + b * 1.3
        const reach = i === around ? 0 : r * out
        const [gx, gy] = [Math.round(bx + Math.cos(a) * reach - 1), Math.round(by + Math.sin(a) * reach - 1)]
        for (const [px, py, t] of GRAIN) put(layer, gx + px, gy + py, family, tone + side + t)
      }
    })
  })
}

/** Three sorghum canes, the middle one `tall` px, each with its head of `family` grains; ripe, the middle head is full. */
function sorghum(w: number, h: number, tall: number, family: string, shade: number, ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const tops = SORGHUM_CANES.map(([from, to, height, tone]) => {
      const at = reed(c, [cx + from, foot], [cx + to, foot - tall * height], 1.5, 'grama', tone + 1)
      for (const [up, side, len] of SORGHUM_BLADES) {
        if (to * side < -4) continue
        blade(c, at(up), side < 0 ? -140 : -40, 14 * len, 11 * len, 4, 'grama', tone + (side < 0 ? 1 : 0))
      }
      return { top: at(1), tone, bunches: ripe && height === 1 ? SORGHUM_BUNCHES : SMALL_BUNCHES }
    })
    for (const { top, tone, bunches } of tops)
      grainHead(c, Math.round(top[0]) + 0.5, Math.round(top[1]) + 2, bunches, family, shade + tone)
  })
}

function sorgo(): Stage[] {
  const j = plant(32, 27, (c, cx, foot) => tuft(c, cx, foot, 23, () => ['grama', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('grama')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', sorghum(50, 46, 26, 'folha-clara', 0, false)),
    stage('maduro', 'Maduro', sorghum(56, 60, 31, 'tijolo', 0, true)),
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
export function club(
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

// ---------- Cevada: thin stems, each flat ear nodding over with a long brush of fine bristles ----------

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
  { foot: -1, top: -4, height: 0.9, side: -1, tone: 0 },
  { foot: 4, top: 8, height: 0.72, side: 1, tone: -1 },
  { foot: -4, top: -8, height: 0.6, side: -1, tone: 1 },
]
/** An ear's pairs of grains and the art px between them. */
const BARLEY_EAR = { pairs: 5, step: 3 } as const
/** How long a grain's bristle is, and the degrees it opens from the ear. */
const BRISTLE = { len: 12, open: 7 } as const

/** A barley plant: what takes the outline, and the bristles, too fine for one, on a canvas behind it. */
interface Barley {
  plant: Canvas
  bristles: Canvas
}

/** A barley ear from the stem's top: it leaves along `deg` and droops, two rows of grains, a bristle to each. */
function barleyEar({ plant: c, bristles }: Barley, at: Pt, deg: number, droop: number, family: string, tone: number) {
  const { pairs, step } = BARLEY_EAR
  let spot = at
  for (let i = 0; i < pairs; i++) {
    const turn = deg + droop * i
    const a = (turn * Math.PI) / 180
    for (const side of [1, -1]) {
      const [x, y] = [spot[0] - Math.sin(a) * 1.7 * side, spot[1] + Math.cos(a) * 1.7 * side]
      const lit = side * Math.cos(a) < 0
      const tip = toward([x, y], turn + BRISTLE.open * side + droop, BRISTLE.len)
      line([x, y], tip, (px, py) => put(bristles, px, py, family, tone + (lit ? 1 : -1)))
      setOff(
        c,
        (layer) => tiltedBall(layer, x, y, 2.6, 1.6, a + side * 0.5, family, { base: tone + (lit ? 1 : -1), range: 1 }),
        [family, tone - 4],
      )
    }
    spot = toward(spot, turn, step)
  }
  const last = deg + droop * pairs
  line(spot, toward(spot, last, BRISTLE.len), (x, y) => put(bristles, x, y, family, tone + 1))
}

function barley(w: number, h: number, tall: number, ripe: boolean): Barley {
  const bristles = canvas(w, h)
  const drawn = plant(w, h, (c, cx, foot) => {
    const family = ripe ? 'palha' : 'folha-clara'
    tuft(c, cx, foot, tall * 0.5, (i) => (ripe && i % 3 !== 1 ? ['palha', -1] : ['folha-clara', 0]))
    for (const s of BARLEY_STEMS) {
      const top: Pt = [cx + s.top, foot - tall * s.height]
      reed(c, [cx + s.foot, foot], top, 1.6, family, s.tone + 1)
      const up = ripe ? -48 : -80
      const deg = s.side > 0 ? up : -180 - up
      barleyEar({ plant: c, bristles }, top, deg, s.side * (ripe ? 16 : 3), family, s.tone + (ripe ? 1 : 0))
    }
  })
  return { plant: drawn, bristles }
}

function bristledStage(key: string, label: string, { plant: c, bristles }: Barley): Stage {
  const [, , rows, legend] = stage(key, label, c)
  const [hairs, hairLegend] = bristles.rows()
  return [key, label, rows, legend, { own: true, behind: { rows: hairs, legend: hairLegend } }]
}

function cevada(): Stage[] {
  const j = plant(32, 25, (c, cx, foot) => tuft(c, cx, foot, 21, () => ['folha-clara', 1]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('folha-clara')),
    stage('jovem', 'Jovem', j),
    bristledStage('espiga', 'Espiga', barley(48, 56, 26, false)),
    bristledStage('maduro', 'Maduro', barley(66, 50, 38, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'sorgo',
    'Sorgo',
    'Crop: sorghum by stage (seed mound, three blades, tuft, three leafy canes with small green heads, loose heads of round rust-red grains in uneven bunches). One plant per plot tile.',
    sorgo(),
    [...FLAT_CROP, SMALL_GRAINS],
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
    'Crop: barley by stage (seed mound, three blades, tuft, green ears standing with their bristles, straw ears nodding over with long fine bristles). One plant per plot tile.',
    cevada(),
    FLAT_CROP,
  ],
]
