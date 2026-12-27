/** Crops grown for a rhizome of fingers, drawn at density 2: gengibre, cúrcuma. */
import { LANCE, type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type RipeMound, plant, ripeUnderground, setOff, stage, stalk } from './fases-kit'
import { plantedPiece } from './fases-raizes'
import { type Pt, ball, line, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Gengibre: reeds with narrow leaves in two ranks, dry and bent over the soil its root raises ----------

/** A ginger reed: x of its foot and its top off the middle, height share, tone, and up to where (share) its leaves are
 *  dry, all of it when 1. Back ones first. */
type Reed = readonly [foot: number, top: number, height: number, tone: number, dryTo?: number]
const GINGER_REEDS: readonly Reed[] = [
  [1, 1, 1, -1],
  [-3, -13, 0.84, 0],
  [4, 14, 0.72, -1],
]
/** The ripe clump: the middle reed still green at its top, the outer ones dry and leaning out. */
const GINGER_RIPE: readonly Reed[] = [
  [1, 2, 1, -1, 0.6],
  [3, 17, 0.62, -2, 1],
  [-3, -17, 0.74, -1, 1],
]
/** Art px between two leaves up a green reed, and up one with dry leaves. */
const GINGER_STEP = 7.5
const GINGER_DRY_STEP = 5.6
const GINGER_RIB = ['grama', 3] as const
const GINGER_MOUND: RipeMound = { half: 16, height: 9, crown: 6, look: 'twoLumps' }

/** The ginger's reeds from their foot (cx, foot), the tallest `tall` px, their narrow leaves `size` long. A dry leaf
 *  droops. */
function ginger(c: Canvas, cx: number, foot: number, reeds: readonly Reed[], tall: number, size: number): void {
  for (const [from, to, height, tone, dryTo = 0] of reeds) {
    const rise = tall * height
    const at = (t: number): Pt => [cx + from + (to - from) * t ** 1.3, foot - rise * t]
    const n = Math.ceil(rise)
    for (let k = 0; k <= n; k++) {
      const [x, y] = at(k / n)
      ;[2, 0, -2].forEach((t, i) => put(c, x + i, y, dryTo === 1 ? 'palha' : 'folha-clara', tone + t))
    }
    const count = Math.floor((rise * 0.72) / (dryTo > 0 ? GINGER_DRY_STEP : GINGER_STEP))
    for (let i = 0; i <= count; i++) {
      const t = 0.28 + (0.72 * i) / Math.max(1, count)
      const side = i % 2 ? 1 : -1
      const last = i === count
      const dry = t <= dryTo
      const lift = dry ? -24 : 42
      const deg = last ? -90 + (dry ? Math.sign(to) * 105 : side * 12) : side < 0 ? -180 + lift : -lift
      broadLeaf(c, at(t), deg, size * (last ? 0.85 : 1), size * 0.32, LANCE, dry ? 'palha' : 'folha', {
        base: tone + (side < 0 ? 1 : 0),
        rib: dry ? ['palha', tone + 3] : GINGER_RIB,
        bend: last ? 0 : size * 0.3,
      })
    }
  }
}

const gingerPlant = (w: number, h: number, reeds: readonly Reed[], size: number): Canvas =>
  plant(w, h, (c, cx, foot) => ginger(c, cx, foot, reeds, foot - size * 0.6, size))

function gengibre(): Stage[] {
  const b = plant(
    14,
    15,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 11], (x, y) => put(c, x, y, 'folha-clara', 2))
      line([cx + 1, foot], [cx + 1, foot - 8], (x, y) => put(c, x, y, 'folha-clara', 0))
      broadLeaf(c, [cx, foot - 6], -50, 7, 3, LANCE, 'folha', { base: 1 })
    },
    5,
  )
  return [
    plantedPiece('Rizoma', 'palha', 1, ['rabanete', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', gingerPlant(30, 30, GINGER_REEDS.slice(0, 2), 11)),
    stage('crescida', 'Crescida', gingerPlant(50, 54, GINGER_REEDS, 15)),
    ripeUnderground(60, 56, GINGER_MOUND, (c, cx, foot) => ginger(c, cx, foot, GINGER_RIPE, 38, 14)),
  ]
}

// ---------- Cúrcuma: great paddle leaves standing like a fan, a pale pink cone of flower, dry and lying over the soil its root raises ----------

/** The turmeric's leaf: a broad paddle, widest past its middle, ribbed aslant. */
const PADDLE: LeafShape = {
  half: ovate(0.52, 0.75),
  veins: [
    [0.12, 0.34],
    [0.32, 0.54],
    [0.52, 0.74],
  ],
}
/** A paddle: x of its stalk's foot off the middle, degrees, size share, tone. Back ones first. */
type Paddle = readonly [dx: number, deg: number, size: number, tone: number, dry?: boolean]
const PADDLES: readonly Paddle[] = [
  [1, -84, 1, -1],
  [3, -58, 0.95, -2],
  [-2, -118, 0.95, 0],
  [4, -36, 0.74, -1],
  [-4, -144, 0.74, 1],
]
/** The ripe plant's paddles, all but lying: the back ones still green to their browned tips, the front ones dry. */
const PADDLES_RIPE: readonly Paddle[] = [
  [2, -58, 0.84, -1],
  [-2, -122, 0.84, 0],
  [4, -20, 1, -1, true],
  [-4, -160, 1, 0, true],
  [6, 14, 0.8, -1, true],
  [-6, 166, 0.8, 0, true],
]
/** How a plant holds its paddles: their bare stalk and their width, as shares of the leaf's length, and from where to
 *  its tip a green one has browned. */
interface Hold {
  stalk: number
  width: number
  browns?: number
}
const STANDING: Hold = { stalk: 0.42, width: 0.46 }
const LYING: Hold = { stalk: 0.2, width: 0.5, browns: 0.72 }
const TURMERIC_MOUND: RipeMound = { half: 16, height: 8, crown: 6, look: 'leftLump' }

/** The turmeric's paddles from its foot (cx, foot), the longest `size` px. */
function turmeric(c: Canvas, cx: number, foot: number, paddles: readonly Paddle[], size: number, hold: Hold): void {
  const { browns = 1 } = hold
  for (const [dx, deg, k, tone, dry] of paddles) {
    const a = (deg * Math.PI) / 180
    const stalk = size * hold.stalk * k
    const at: Pt = [cx + dx + Math.cos(a) * stalk, foot + Math.sin(a) * stalk]
    line([cx + dx * 0.6, foot], at, (x, y) => {
      put(c, x, y, dry ? 'palha' : 'grama', tone + (dry ? 0 : 2))
      put(c, x + 1, y, dry ? 'palha' : 'grama', tone - (dry ? 2 : 0))
    })
    broadLeaf(c, at, deg, size * k, size * k * hold.width * (dry ? 0.86 : 1), PADDLE, dry ? 'palha' : 'folha-clara', {
      base: tone + (dry ? 0 : 1),
      rib: dry ? ['palha', -3] : ['grama', 3],
      bend: Math.min(9, Math.abs(deg + 90) * 0.09),
      recolour: (t) => (t <= browns ? undefined : ['palha', dry ? tone - 2 : tone + 1]),
    })
  }
}

const turmericPlant = (w: number, h: number, paddles: readonly Paddle[], size: number): Canvas =>
  plant(w, h, (c, cx, foot) => turmeric(c, cx, foot, paddles, size, STANDING))

/** Half the width of the flower's rows of scales, from its top down. */
const CONE: readonly number[] = [1.4, 2.6, 3.4, 3.8, 3.4, 2.6]

/** The turmeric's flower from its top (x, y): a cone of pale scales, lilac at its top. Withered, it has shrunk, dulled
 *  and nods to one side. */
function turmericFlower(c: Canvas, x: number, y: number, withered = false): void {
  const [k, dull] = withered ? [0.82, -1] : [1, 0]
  setOff(c, (layer) => {
    CONE.forEach((wide, row) => {
      const lilac = row < 3
      const family = lilac ? 'flor' : 'algodao'
      const cx = x + (withered ? Math.max(0, 3 - row) ** 1.4 * 0.7 : 0)
      const cy = y + row * 2.6 * k
      for (const side of [1, -1])
        ball(layer, cx + side * wide * 0.5 * k + 0.5, cy, wide * 0.62 * k, 1.8, family, {
          base: (side < 0 ? 2 : 0) + dull * (lilac ? 1 : 2),
          range: 1,
          dither: false,
        })
      put(layer, cx, cy + 1, family, -2 + dull)
    })
  })
}

function curcuma(): Stage[] {
  const b = plant(
    14,
    17,
    (c, cx, foot) => {
      line([cx, foot], [cx, foot - 4], (x, y) => put(c, x, y, 'grama', 1))
      broadLeaf(c, [cx, foot - 3], -96, 11, 5.4, PADDLE, 'folha-clara', { base: 1, rib: ['grama', 3] })
    },
    5,
  )
  const f = turmericPlant(62, 48, PADDLES, 31)
  turmericFlower(f, 31, 24)
  return [
    plantedPiece('Rizoma', 'laranja', 0, ['grama', 2]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', turmericPlant(34, 28, PADDLES.slice(0, 3), 18)),
    stage('flor', 'Flor', f),
    ripeUnderground(62, 42, TURMERIC_MOUND, (c, cx, foot) => {
      turmeric(c, cx, foot, PADDLES_RIPE.slice(0, 2), 25, LYING)
      stalk(c, [cx, foot], [cx, foot - 6], 'grama', 1)
      turmericFlower(c, cx, foot - 18, true)
      turmeric(c, cx, foot, PADDLES_RIPE.slice(2), 25, LYING)
    }),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'gengibre',
    'Gengibre',
    'Crop: ginger by stage (rhizome piece in its mound, sprout, two reeds, a clump of reeds with narrow leaves, dry reeds bent over the raised, cracked soil). One plant per plot tile.',
    gengibre(),
    FLAT_CROP,
  ],
  [
    'curcuma',
    'Cúrcuma',
    'Crop: turmeric by stage (rhizome piece in its mound, sprout, three paddle leaves, a fan of great paddles round a pale lilac cone, broad paddles lying dry over the raised, cracked soil round the withered cone). One plant per plot tile.',
    curcuma(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
