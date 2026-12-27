/** The two millets, drawn at density 2: milheto (heads standing like candles), painco (heads nodding like foxtails). */
import { FLAT_CROP, RIPE_COLOUR, SMALL_GRAINS } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, plant, seedStage, setOff, stage } from './fases-kit'
import { grassSprout, reed, tuft } from './grass-kit'
import { type Pt, ball, put } from './icon-kit'
import type { Canvas } from './painter'

/** The families a head wears once ripe. */
const RIPE_HEADS: readonly string[] = ['milho']
/** The dark line that sets a head off the stems and leaves behind it: brown for a ripe one, green for a young one. */
const shadeOf = (family: string) =>
  RIPE_HEADS.includes(family) ? (['madeira-escura', -2] as const) : (['folha', -4] as const)

/** A stem: x of its foot and of its top off the middle, height share, tone. Back ones first. */
type Stem = readonly [foot: number, top: number, height: number, tone: number]

// ---------- Milheto: stout stems with maize-like leaves, thick grain candles standing straight up ----------

const MILLET_STEMS: readonly Stem[] = [
  [-1, -7, 1, -1],
  [2, 9, 0.94, -1],
  [-4, -19, 0.8, 0],
  [4, 20, 0.74, 0],
]
/** A candle of grains: its length and half width (art px), the share of its length from which it narrows to its tip. */
const CANDLE = { len: 22, half: 3.4, narrows: 0.35 } as const
/** How far a candle leans out, as a share of how far its stem does. */
const CANDLE_LEAN = 0.14
/** The room of one grain, a px of husk with it (art px). */
const GRAIN_PITCH = 3
/** Of ten rows, how many have a grain standing out of the candle's side. */
const OUT_OF_TEN = 4

/** What a candle's grains wear and the husk between them: greenish gold when ripe, plain green before. */
export const RIPE_GRAINS = [
  ['milho', -1],
  ['grama', -1],
] as const
const YOUNG_GRAINS = [
  ['folha-clara', 1],
  ['folha-clara', -2],
] as const

/** A steady dice for one grain of a candle: 0 to 9 by its row and its place in it. */
const grainDice = (row: number, cell: number): number => {
  const wave = Math.sin(row * 12.9898 + cell * 78.233) * 43758.5453
  return Math.floor((wave - Math.floor(wave)) * 10)
}

/** A millet candle from its foot to its tip: a rod narrowing to a point, packed with round `grain`s on green `husk`,
 *  each row a chance step off the one below, a few standing out of its sides. */
export function grainCandle(
  c: Canvas,
  from: Pt,
  to: Pt,
  half: number,
  grain: readonly [family: string, tone: number],
  husk: readonly [family: string, tone: number],
): void {
  const [ex, ey] = [to[0] - from[0], to[1] - from[1]]
  const len = Math.hypot(ex, ey)
  const reach = Math.ceil(len + half)
  setOff(
    c,
    (layer) => {
      for (let y = Math.floor(from[1] - reach); y <= from[1] + reach; y++)
        for (let x = Math.floor(from[0] - reach); x <= from[0] + reach; x++) {
          const [dx, dy] = [x + 0.5 - from[0], y + 0.5 - from[1]]
          const along = (dx * ex + dy * ey) / len
          const across = (dy * ex - dx * ey) / len
          if (along < 0 || along > len) continue
          const row = Math.floor(along / GRAIN_PITCH)
          const narrow = Math.max(0, (along / len - CANDLE.narrows) / (1 - CANDLE.narrows))
          const out = grainDice(row, across < 0 ? 50 : 90) < OUT_OF_TEN ? 1 : 0
          const edge = half * (1 - 0.95 * narrow ** 1.4) - (along < 1 ? 1 : 0) + out
          if (Math.abs(across) > edge) continue
          const place = across + GRAIN_PITCH * 32 + (grainDice(row, 7) % GRAIN_PITCH)
          const cell = Math.floor(place / GRAIN_PITCH)
          const [u, v] = [place - cell * GRAIN_PITCH, along - row * GRAIN_PITCH]
          const side = across < -half * 0.3 ? 1 : across > half * 0.45 ? -1 : 0
          const between = u >= GRAIN_PITCH - 1
          const [family, tone] = between ? husk : grain
          // each grain round: lit at its upper left, darker at its foot
          const round = between ? 0 : u < 1 && v >= GRAIN_PITCH - 1 ? 1 : v < 1 ? -1 : 0
          put(layer, x, y, family, tone + round + side - (grainDice(row, cell) < 3 ? 1 : 0))
        }
    },
    shadeOf(grain[0]),
  )
}

function millet(w: number, h: number, tall: number, stems: readonly Stem[], ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const stemFamily = ripe ? 'palha' : 'grama'
    const len = ripe ? CANDLE.len : CANDLE.len * 0.7
    tuft(c, cx, foot, tall * 0.5, (i) => (ripe && i % 3 === 0 ? ['palha', 0] : ['grama', 0]))
    for (const [from, to, k, tone] of stems) {
      const top = Math.round(foot - tall * k)
      const at = reed(c, [cx + from, foot], [cx + to, top], 1.3, stemFamily, tone + 1)
      const side = Math.sign(to)
      const node = at(0.56)
      blade(c, node, side < 0 ? -150 : -30, 13, 6, 4, ripe ? 'palha' : 'grama', tone)
      const base: Pt = [cx + to + 0.5, top + 2]
      const tip: Pt = [base[0] + to * CANDLE_LEAN, base[1] - len]
      const [grain, husk] = ripe ? RIPE_GRAINS : YOUNG_GRAINS
      grainCandle(c, base, tip, ripe ? CANDLE.half : 2.2, [grain[0], grain[1] + tone], [husk[0], husk[1] + tone])
    }
  })
}

function milheto(): Stage[] {
  const j = plant(34, 27, (c, cx, foot) => tuft(c, cx, foot, 23, () => ['grama', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('grama')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', millet(52, 50, 33, MILLET_STEMS, false)),
    stage('maduro', 'Maduro', millet(54, 60, 36, MILLET_STEMS, true)),
  ]
}

// ---------- Painço: a leafy tuft, fat ochre foxtails bowed over by their own weight ----------

const FOXTAIL_STEMS: readonly Stem[] = [
  [0, -3, 1.04, 0],
  [3, 7, 0.86, -1],
  [-3, -6, 0.42, 1],
]
/** A foxtail: how far out it swings, how high it rises first and how far its tip hangs (art px), the size of its tufts,
 *  how far they stand to either side, and how many it has. */
const FOXTAIL = { out: 12, rise: 6, hang: 20, tuft: 2, sway: 1.1, tufts: 20 } as const

/** A head ragged with tufts of grain along `path` (0 at its stem, 1 at its tip): `n` tufts of radius `r`, each `sway` off
 *  the middle, one side then the other, the dark between them showing; `thick` is how thick it is along the way. */
export function tuftedHead(
  c: Canvas,
  path: (t: number) => Pt,
  [n, r, sway]: readonly [n: number, r: number, sway: number],
  family: string,
  tone = 0,
  thick: (t: number) => number = (t) => 1 - t * 0.35,
): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const [x, y] = path(t)
        const size = r * thick(t)
        const off = (i % 2 ? 1 : -1) * sway * thick(t)
        ball(layer, x + off, y, size, size, family, { base: tone + (i % 3 === 0 ? 1 : 0), range: 2, dither: false })
        if (i % 3 !== 1) continue
        for (const dx of [0, 1]) put(layer, x - off * 0.4 + dx, y + size * 0.5, family, tone - 3)
      }
    },
    shadeOf(family),
  )
}

/** A fat foxtail off a stem's top: up and over to `side`, then hanging. */
export function foxtail(c: Canvas, [x, y]: Pt, side: -1 | 1, k: number, family: string, tone = 0): void {
  const path = (t: number): Pt => [
    x + side * FOXTAIL.out * k * Math.sin((t * Math.PI) / 2),
    y - FOXTAIL.rise * k * Math.sin(Math.min(1, t * 2) * Math.PI) + FOXTAIL.hang * k * t ** 2.2,
  ]
  tuftedHead(c, path, [Math.round(FOXTAIL.tufts * k), FOXTAIL.tuft * Math.sqrt(k), FOXTAIL.sway * k], family, tone)
}

function foxtails(w: number, h: number, tall: number, ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    tuft(c, cx, foot, tall * 0.66, (i) => (ripe && i % 4 === 1 ? ['palha', 0] : ['folha-clara', 0]))
    for (const [from, to, k, tone] of FOXTAIL_STEMS) {
      const top = Math.round(foot - tall * k)
      reed(c, [cx + from, foot], [cx + to, top], 1.3, ripe ? 'palha' : 'folha-clara', tone + 1)
      foxtail(
        c,
        [cx + to, top],
        to < 0 ? -1 : 1,
        (ripe ? 1 : 0.7) * (k < 0.6 ? 0.6 : 1),
        ripe ? 'milho' : 'grama',
        tone - (ripe ? 1 : 0),
      )
    }
  })
}

function painco(): Stage[] {
  const j = plant(32, 25, (c, cx, foot) => tuft(c, cx, foot, 21, () => ['folha-clara', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('folha-clara')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', foxtails(48, 40, 28, false)),
    stage('maduro', 'Maduro', foxtails(58, 50, 36, true)),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'milheto',
    'Milheto',
    'Crop: pearl millet by stage (seed mound, three blades, tuft, green candles on tall stems, thick greenish gold grain candles standing up). One plant per plot tile.',
    milheto(),
    [...FLAT_CROP, SMALL_GRAINS, RIPE_COLOUR],
  ],
  [
    'painco',
    'Painço',
    'Crop: foxtail millet by stage (seed mound, three blades, tuft, small green foxtails, fat ochre foxtails bowed over). One plant per plot tile.',
    painco(),
    [...FLAT_CROP, SMALL_GRAINS, RIPE_COLOUR],
  ],
]
