/** Crops grown for a rhizome of fingers, drawn at density 2: gengibre, cúrcuma. */
import { LANCE, type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { mound, plant, setOff, stage } from './fases-kit'
import { plantedPiece } from './fases-raizes'
import { type Pt, ball, line, nudge, put, tiltedBall } from './icon-kit'
import type { Canvas } from './painter'

/** Half the width of the mound a ripe rhizome sits in, in art px. */
const RIPE_MOUND = 14

/** A finger of a rhizome: its middle off the plant's foot (x, up), radii, turn (radians). Back ones first. */
interface Finger {
  dx: number
  up: number
  rx: number
  ry: number
  turn: number
}

/** The rhizome heaved out of the soil: knobbly fingers with faint rings, the soil laid over its underside. */
function rhizome(
  c: Canvas,
  cx: number,
  fingers: readonly Finger[],
  family: string,
  tone: number,
  tip: readonly [family: string, tone: number],
): void {
  const foot = c.H - 2
  setOff(c, (layer) => {
    for (const f of fingers) {
      const [x, y] = [cx + f.dx, foot - f.up]
      tiltedBall(layer, x, y, f.rx, f.ry, f.turn, family, { base: tone, range: 2, dither: false })
      const [ux, uy] = [Math.cos(f.turn), Math.sin(f.turn)]
      // a ring mark across the finger, broken in the light
      for (let s = -0.2; s < 0.8; s += 0.2)
        nudge(
          layer,
          Math.round(x + ux * f.rx * 0.2 - uy * f.ry * s - 0.5),
          Math.round(y + uy * f.rx * 0.2 + ux * f.ry * s - 0.5),
          -1,
        )
      // the bud at its end
      const end: Pt = [x + ux * (f.rx - 0.9), y + uy * (f.rx - 0.9)]
      ball(layer, end[0], end[1], 1.4, 1.3, tip[0], { base: tip[1], range: 1, dither: false })
    }
  })
  mound(c, cx, RIPE_MOUND)
}

// ---------- Gengibre: reeds with narrow leaves in two ranks, a golden hand of root with pink buds ----------

/** A ginger reed: x of its foot and its top off the middle, height share, tone. Back ones first. */
type Reed = readonly [foot: number, top: number, height: number, tone: number]
const GINGER_REEDS: readonly Reed[] = [
  [1, 2, 1, -1],
  [-3, -11, 0.86, 0],
  [4, 13, 0.74, -1],
]
/** Art px between two leaves up a reed. */
const GINGER_STEP = 6.5
const GINGER_RIB = ['grama', 3] as const

function ginger(
  w: number,
  h: number,
  reeds: readonly Reed[],
  size: number,
  old: boolean,
  crown = 0,
  half?: number,
): Canvas {
  return plant(
    w,
    h,
    (c, cx, ground) => {
      const foot = ground - crown
      const tall = foot - size * 0.5
      for (const [from, to, height, tone] of reeds) {
        const rise = tall * height
        const at = (t: number): Pt => [cx + from + (to - from) * t ** 1.3, foot - rise * t]
        const n = Math.ceil(rise)
        for (let k = 0; k <= n; k++) {
          const [x, y] = at(k / n)
          put(c, x, y, 'folha-clara', tone + 2)
          put(c, x + 1, y, 'folha-clara', tone)
          put(c, x + 2, y, 'folha-clara', tone - 2)
        }
        const count = Math.floor((rise * 0.72) / GINGER_STEP)
        for (let i = 0; i <= count; i++) {
          const t = 0.28 + (0.72 * i) / Math.max(1, count)
          const side = i % 2 ? 1 : -1
          const dry = old && i < 2
          const last = i === count
          broadLeaf(
            c,
            at(t),
            last ? -90 + side * 12 : side < 0 ? -134 : -46,
            size * (last ? 0.8 : 1),
            size * 0.32,
            LANCE,
            dry ? 'palha' : 'folha',
            { base: tone + (side < 0 ? 1 : 0), rib: dry ? ['palha', 2] : GINGER_RIB, bend: last ? 0 : size * 0.3 },
          )
        }
      }
    },
    half,
  )
}

const GINGER_ROOT: readonly Finger[] = [
  { dx: -2, up: 7, rx: 4.6, ry: 3.6, turn: -1.4 },
  { dx: 7, up: 7, rx: 4, ry: 3, turn: -1.1 },
  { dx: -10, up: 5, rx: 5.2, ry: 3.4, turn: 3.7 },
  { dx: 11, up: 4, rx: 5, ry: 3.2, turn: -0.4 },
  { dx: 1, up: 3.5, rx: 8, ry: 4, turn: 0 },
]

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
  const m = ginger(50, 56, GINGER_REEDS, 16, true, 5, RIPE_MOUND)
  rhizome(m, 25, GINGER_ROOT, 'palha', 1, ['rabanete', 2])
  return [
    plantedPiece('Rizoma', 'palha', 1, ['rabanete', 1]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', ginger(30, 30, GINGER_REEDS.slice(0, 2), 11, false)),
    stage('crescida', 'Crescida', ginger(48, 52, GINGER_REEDS, 16, false)),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Cúrcuma: great paddle leaves standing like a fan, a pale pink cone of flower, fingers of orange root ----------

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
type Paddle = readonly [dx: number, deg: number, size: number, tone: number]
const PADDLES: readonly Paddle[] = [
  [1, -84, 1, -1],
  [3, -58, 0.95, -2],
  [-2, -118, 0.95, 0],
  [4, -36, 0.74, -1],
  [-4, -144, 0.74, 1],
]
/** The bare stalk under a paddle, as a share of the leaf's length. */
const PADDLE_STALK = 0.42

function turmeric(
  w: number,
  h: number,
  paddles: readonly Paddle[],
  size: number,
  old: boolean,
  crown = 0,
  half?: number,
) {
  return plant(
    w,
    h,
    (c, cx, ground) => {
      const foot = ground - crown
      paddles.forEach(([dx, deg, k, tone], i) => {
        const a = (deg * Math.PI) / 180
        const stalk = size * PADDLE_STALK * k
        const at: Pt = [cx + dx + Math.cos(a) * stalk, foot + Math.sin(a) * stalk]
        line([cx + dx * 0.6, foot], at, (x, y) => {
          put(c, x, y, 'grama', tone + 2)
          put(c, x + 1, y, 'grama', tone)
        })
        const dry = old && i >= 3
        broadLeaf(c, at, deg, size * k, size * k * 0.46, PADDLE, dry ? 'palha' : 'folha-clara', {
          base: tone + (dry ? 0 : 1),
          rib: dry ? ['palha', 2] : ['grama', 3],
          bend: Math.abs(deg + 90) * 0.09,
          // the old leaves turn from the tip back
          recolour: old && !dry ? (t) => (t > 0.78 ? ['palha', tone + 1] : undefined) : undefined,
        })
      })
    },
    half,
  )
}

/** The turmeric's flower: a cone of pale scales, pink at its top, between the leaves. */
function turmericFlower(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) => {
    for (let row = 0; row < 6; row++) {
      const wide = [1.4, 2.6, 3.4, 3.8, 3.4, 2.6][row]!
      for (const side of [1, -1])
        ball(layer, x + side * wide * 0.5 + 0.5, y + row * 2.6, wide * 0.62, 1.8, row < 3 ? 'flor' : 'algodao', {
          base: side < 0 ? 2 : 0,
          range: 1,
          dither: false,
        })
      put(layer, x, y + row * 2.6 + 1, row < 3 ? 'flor' : 'algodao', -2)
    }
  })
}

const TURMERIC_ROOT: readonly Finger[] = [
  { dx: -6, up: 7, rx: 5, ry: 2.8, turn: -2 },
  { dx: 4, up: 8, rx: 5, ry: 2.8, turn: -1.2 },
  { dx: -11, up: 4.5, rx: 5.4, ry: 2.8, turn: 3.5 },
  { dx: 11, up: 5, rx: 5.6, ry: 2.8, turn: -0.5 },
  { dx: 0, up: 4, rx: 6.4, ry: 4, turn: 0 },
]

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
  const f = turmeric(62, 48, PADDLES, 31, false)
  turmericFlower(f, 31, 24)
  const m = turmeric(62, 52, PADDLES, 31, true, 5, RIPE_MOUND)
  rhizome(m, 31, TURMERIC_ROOT, 'laranja', 1, ['milho', 1])
  return [
    plantedPiece('Rizoma', 'laranja', 0, ['grama', 2]),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', turmeric(34, 28, PADDLES.slice(0, 3), 18, false)),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'gengibre',
    'Gengibre',
    'Crop: ginger by stage (rhizome piece in its mound, sprout, two reeds, a clump of reeds with narrow leaves, yellowing clump over a golden hand of root with pink buds). One plant per plot tile.',
    gengibre(),
    FLAT_CROP,
  ],
  [
    'curcuma',
    'Cúrcuma',
    'Crop: turmeric by stage (rhizome piece in its mound, sprout, three paddle leaves, a fan of great paddles round a pale pink cone, yellowing fan over fingers of orange root). One plant per plot tile.',
    curcuma(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
