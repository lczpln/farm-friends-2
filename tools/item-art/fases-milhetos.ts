/** The two millets, drawn at density 2: milheto (heads standing like candles), painco (heads nodding like foxtails). */
import { FLAT_CROP, RIPE_COLOUR, SMALL_GRAINS } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { blade, plant, seedStage, setOff, stage } from './fases-kit'
import { grassSprout, reed, tuft } from './grass-kit'
import { type Pt, ball, put } from './icon-kit'
import type { Canvas } from './painter'

/** The families a head wears once ripe. */
const RIPE_HEADS: readonly string[] = ['capacho', 'milho']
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
/** A candle of grains: its length and half width, and how wide and tall one grain is (art px). */
const CANDLE = { len: 20, half: 3, grain: [3, 2] } as const

/** A grain candle standing on (x, y): a thick rod with a round top, packed with grains, lit from the left. */
export function grainCandle(
  c: Canvas,
  [x, y]: Pt,
  [len, half]: readonly [len: number, half: number],
  family: string,
  tone = 0,
): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i < len; i++) {
        const left = len - 1 - i
        const reach = left < half ? half - Math.round(((half - left) ** 2 / half) * 0.7) : i === 0 ? half - 1 : half
        // grains set like bricks: a dark gap between two in a row, each row a step over
        const row = Math.floor(i / CANDLE.grain[1])
        for (let dx = -reach; dx <= reach; dx++) {
          const u = dx / half
          const light = u < -0.4 ? 2 : u > 0.5 ? -1 : 1
          const gap = (dx + half + row * 2) % CANDLE.grain[0] === 0
          put(layer, x + dx, y - i, family, tone + (gap ? light - 3 : light))
        }
      }
    },
    shadeOf(family),
  )
}

function millet(w: number, h: number, tall: number, stems: readonly Stem[], ripe: boolean): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const [stemFamily, head] = ripe ? (['palha', 'capacho'] as const) : (['grama', 'folha-clara'] as const)
    const len = ripe ? CANDLE.len : CANDLE.len * 0.7
    tuft(c, cx, foot, tall * 0.5, (i) => (ripe && i % 3 === 0 ? ['palha', 0] : ['grama', 0]))
    for (const [from, to, k, tone] of stems) {
      const top = Math.round(foot - tall * k)
      const at = reed(c, [cx + from, foot], [cx + to, top], 1.3, stemFamily, tone + 1)
      const side = Math.sign(to)
      const node = at(0.56)
      blade(c, node, side < 0 ? -150 : -30, 13, 6, 4, ripe ? 'palha' : 'grama', tone)
      grainCandle(c, [cx + to, top + 1], [Math.round(len), ripe ? CANDLE.half : 2], head, tone + 1)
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
 *  the middle, one side then the other, the dark between them showing. */
export function tuftedHead(
  c: Canvas,
  path: (t: number) => Pt,
  [n, r, sway]: readonly [n: number, r: number, sway: number],
  family: string,
  tone = 0,
): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const [x, y] = path(t)
        const size = r * (1 - t * 0.35)
        const off = (i % 2 ? 1 : -1) * sway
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
    'Crop: pearl millet by stage (seed mound, three blades, tuft, green candles on tall stems, thick tan grain candles standing up). One plant per plot tile.',
    milheto(),
    [...FLAT_CROP, SMALL_GRAINS],
  ],
  [
    'painco',
    'Painço',
    'Crop: foxtail millet by stage (seed mound, three blades, tuft, small green foxtails, fat ochre foxtails bowed over). One plant per plot tile.',
    painco(),
    [...FLAT_CROP, SMALL_GRAINS, RIPE_COLOUR],
  ],
]
