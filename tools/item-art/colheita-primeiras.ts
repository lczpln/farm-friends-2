/** Harvest icons of the crops of Nível 2 to 5 (fases-saladas.ts, fases-pepinos.ts, fases-milhetos.ts and the turnip of
 *  fases-redondas.ts), one canvas px = one art px. */
import { type LeafShape, broadLeaf } from './broad-leaf'
import { type Curve, roundPod } from './colheita-trepadeiras'
import { type Stamp, setOff, stamp, toward } from './fases-kit'
import { tuftedHead } from './fases-milhetos'
import { courgette, squashFlower } from './fases-pepinos'
import { TURNIP_LOOK } from './fases-redondas'
import { basilLeaf, mustardFlowers, mustardLeaf, rocketLeaf } from './fases-saladas'
import { type Pt, ball, canvas, line, put, repaint, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A millet's leaf: widest at its foot. */
const MILLET_LEAF: LeafShape = { half: (t) => 1 - t }
/** The dark line between two green things. */
const GREEN_LINE = ['pinho', -4] as const

/** One big striped courgette, its yellow flower still on. */
function abobrinha(): Canvas {
  const c = canvas()
  courgette(c, [23, 9], [9, 23], 5.4)
  squashFlower(c, 6, 26)
  return c
}

/** The grains fallen beside the spike's foot. */
const LOOSE_GRAINS: readonly Pt[] = [
  [20, 29],
  [24, 26],
  [27, 29],
]
/** A millet spike: the share of its length from which it narrows to its tip, the tones from its lit side to its
 *  shaded one. */
const SPIKE = { narrows: 0.4, tones: [0, -2, -2, -3] } as const

/** Which px of seven, along a row, are the dark between two grains. */
const SPIKE_PITS: readonly number[] = [0, 3]

/** A slim millet spike in one olive gold, from its foot up to its thin tip, its sides rough with 1 px bristles. */
export function milletSpike(c: Canvas, from: Pt, to: Pt, half: number): void {
  const rows = from[1] - to[1]
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= rows; i++) {
        const t = i / rows
        const middle = Math.round(from[0] + (to[0] - from[0]) * t)
        const narrow = Math.max(0, (t - SPIKE.narrows) / (1 - SPIKE.narrows))
        const reach = Math.round(half * (1 - narrow ** 1.7) * (i ? 1 : 0.6))
        // bristles by turns down its two sides
        const [left, right] = [reach + (i % 3 === 0 ? 1 : 0), reach + (i % 3 === 1 ? 1 : 0)]
        for (let dx = -left; dx <= right; dx++) {
          const across = Math.min(0.999, Math.max(0, (dx + half) / (2 * half + 1)))
          // the dark between the grains, never in line with the row below
          const pit = SPIKE_PITS.includes((dx * 2 + i * 3 + 40) % 7) && Math.abs(dx) < reach ? 1 : 0
          put(layer, middle + dx, from[1] - i, 'milho', SPIKE.tones[Math.floor(across * SPIKE.tones.length)]! - pit)
        }
      }
    },
    ['madeira-escura', -2],
  )
}

/** One slim spike of millet on a long stalk, three round grains fallen. */
function milheto(): Canvas {
  const c = canvas()
  tube(c, [9, 31], [13, 20], 1.3, 1.1, 'palha', { base: 1, range: 2 })
  broadLeaf(c, [11, 27], -146, 9, 3.4, MILLET_LEAF, 'grama', { base: 1 })
  milletSpike(c, [13, 21], [18, 1], 3)
  for (const [x, y] of LOOSE_GRAINS) ball(c, x, y, 1.5, 1.5, 'milho', { base: -1, range: 2, dither: false })
  return c
}

/** The basil sprig's leaves: where each leaves the stem, degrees, size, tone. Back ones first. */
const BASIL: readonly (readonly [at: Pt, deg: number, size: number, tone: number])[] = [
  [[16, 13], -90, 13, 0],
  [[17, 15], -30, 13, -1],
  [[15, 15], -150, 13, 1],
  [[17, 24], -12, 14, -1],
  [[15, 24], -168, 14, 1],
  [[16, 15], 84, 10, 1],
]

function manjericao(): Canvas {
  const c = canvas()
  tube(c, [16, 30], [16, 14], 1.4, 1, 'grama', { base: 1, range: 2 })
  for (const [at, deg, size, tone] of BASIL) basilLeaf(c, at, deg, size, tone + 1, 0.08)
  return c
}

/** The whole cucumber's bow, from its stalk to its tip. */
const CUCUMBER: Curve = [
  [28, 5],
  [18, 7],
  [4, 21],
]
/** Its warts: how far along and how far across (-1 to 1). */
const WARTS: readonly (readonly [t: number, s: number])[] = [
  [0.14, -0.3],
  [0.26, 0.4],
  [0.36, -0.5],
  [0.48, 0.2],
  [0.58, -0.4],
  [0.68, 0.5],
  [0.78, -0.2],
]
/** The inside of a cut cucumber: rings from its skin to its heart, share of the radius, family and tone. */
const CUCUMBER_RINGS: readonly (readonly [r: number, family: string, tone: number])[] = [
  [1, 'folha-fria', -1],
  [0.86, 'grama', 3],
  [0.58, 'grama', 2],
]
/** Its seeds, in a ring round the heart: how many and how far out (share of the radius). */
const CUCUMBER_SEEDS = { count: 6, out: 0.42 } as const

/** A dark warted cucumber, a cut slice in front. */
function pepino(): Canvas {
  const c = canvas()
  const [a, k, b] = CUCUMBER
  const half = (t: number) => 4.4 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.7)) ** 0.5
  setOff(
    c,
    (layer) => {
      roundPod(layer, CUCUMBER, half, 'folha-fria', -1)
      for (const [t, s] of WARTS) {
        const x = a[0] * (1 - t) ** 2 + 2 * k[0] * t * (1 - t) + b[0] * t * t
        const y = a[1] * (1 - t) ** 2 + 2 * k[1] * t * (1 - t) + b[1] * t * t + s * 4
        put(layer, x, y, 'grama', 3)
        put(layer, x + 1, y, 'grama', 1)
      }
      tube(layer, [27, 5], [30, 3], 1.4, 1.2, 'grama', { base: 1, range: 2 })
    },
    GREEN_LINE,
  )
  const [cx, cy, r] = [22.5, 23, 6.6]
  setOff(
    c,
    (layer) => {
      for (const [k, family, tone] of CUCUMBER_RINGS)
        ball(layer, cx, cy, r * k, r * k, family, { base: tone, range: 0 })
      for (let i = 0; i < CUCUMBER_SEEDS.count; i++) {
        const deg = (i * 360) / CUCUMBER_SEEDS.count
        line(
          toward([cx - 0.5, cy - 0.5], deg, r * CUCUMBER_SEEDS.out * 0.7),
          toward([cx - 0.5, cy - 0.5], deg, r * CUCUMBER_SEEDS.out * 1.2),
          (x, y) => put(layer, x, y, 'algodao', 3),
        )
      }
      put(layer, cx - 0.5, cy - 0.5, 'grama', 0)
    },
    GREEN_LINE,
  )
  return c
}

/** Three frilled mustard leaves with a cluster of yellow flowers. */
function mostarda(): Canvas {
  const c = canvas()
  for (const [deg, len, tone] of [
    [-120, 25, 0],
    [-58, 24, -2],
    [-92, 28, 1],
  ] as const)
    mustardLeaf(c, [16, 30], deg, len, tone)
  line([22, 28], [25, 20], (x, y) => put(c, x, y, 'grama', 1))
  mustardFlowers(c, 25, 23)
  return c
}

/** A turnip: a white globe with a purple shoulder and a thin tail, three of its leaves on. */
function nabo(): Canvas {
  const c = canvas()
  for (const [deg, len, tone] of [
    [-132, 13, 1],
    [-48, 13, -1],
    [-90, 13, 0],
  ] as const)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, [16, 14], deg, len, len * 0.5, TURNIP_LOOK.shape, 'folha-clara', {
          base: tone + 1,
          rib: ['grama', 3],
        }),
      GREEN_LINE,
    )
  setOff(c, (layer) => {
    tube(layer, [16, 27], [19, 31], 2, 0.5, 'algodao', { base: -1, range: 2 })
    ball(layer, 16, 20.5, 10, 8.2, 'algodao', { base: 0, range: 2, glint: ['algodao', 3] })
    for (let x = 5; x <= 27; x++) {
      const edge = 20 + Math.round(Math.sin(x * 1.1))
      for (let y = 10; y < edge; y++) repaint(layer, x, y, (p) => (p[0] === 'algodao' ? ['flor', p[1] - 2] : undefined))
    }
  })
  return c
}

/** A gherkin at the icon's size, a letter a px: a pale egg set with soft spines (s), each lit beside its root. */
const BIG_GHERKIN = {
  rows: [
    '.......kk.......',
    '....s..kk..s....',
    '.....sLLMMs.....',
    '..s.LLLLMMMm.s..',
    '...sLLsMMMsms...',
    '..LLLssLMMssmm..',
    '.LLLLLLMMMMMmm..',
    's.LLLLLLMMMMmmms',
    '.sLsLLLsMMMsmms.',
    '.LssLLssMMssmmm.',
    '.LLLLLLMMMMMmmd.',
    'ssLLLLLMMMMMmmss',
    '.LLLsLLLMsMMmmd.',
    '.LLssLLMssMmmmd.',
    's.LLLLLMMMMmmd.s',
    '.sLLLsMMMsmmds..',
    '...LssMMssmmd...',
    '..s.LMMMMmmd.s..',
    '.....smmmms.....',
    '....s..ss..s....',
  ],
  legend: {
    k: ['folha', 1],
    s: ['folha-clara', -1],
    L: ['grama', 3],
    M: ['grama', 2],
    m: ['grama', 1],
    d: ['grama', 0],
  },
} as const satisfies Stamp

/** Two spiny gherkins, one leaning behind the other. */
function maxixe(): Canvas {
  const c = canvas()
  setOff(c, (layer) => stamp(layer, BIG_GHERKIN, 15, 2, true), GREEN_LINE)
  setOff(c, (layer) => stamp(layer, BIG_GHERKIN, 1, 10), GREEN_LINE)
  return c
}

/** Three lobed rocket leaves off one root. */
function rucula(): Canvas {
  const c = canvas()
  for (const [deg, len, tone] of [
    [-119, 26, 0],
    [-61, 25, -2],
    [-90, 29, 1],
  ] as const)
    rocketLeaf(c, [16, 31], deg, len, tone)
  return c
}

/** The foxtail's way off its stem: over the bend, then straight down to its tip. */
const FOXTAIL_WAY: readonly Pt[] = [
  [12, 5],
  [16, 3.5],
  [20, 6],
  [22, 12],
  [23, 20],
  [23.5, 28],
]

/** The rows where the dark between two tufts cuts into the foxtail's outer side. */
const FOXTAIL_NOTCHES: readonly number[] = [7, 11, 15, 19, 23]

/** One ochre foxtail hanging off a tall stem that bends only at its top, a long leaf beside it. */
function painco(): Canvas {
  const c = canvas()
  tube(c, [9, 31], [9, 9], 1.3, 1.1, 'palha', { base: 1, range: 2 })
  tube(c, [9, 9], [12, 4.5], 1.1, 1, 'palha', { base: 1, range: 2 })
  broadLeaf(c, [9, 27], -112, 17, 4.6, MILLET_LEAF, 'palha', { base: 1, bend: 2 })
  const path = (t: number): Pt => {
    const at = Math.min(t * (FOXTAIL_WAY.length - 1), FOXTAIL_WAY.length - 1.001)
    const [a, b] = [FOXTAIL_WAY[Math.floor(at)]!, FOXTAIL_WAY[Math.floor(at) + 1]!]
    const k = at % 1
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
  }
  const thick = (t: number) => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.8
  tuftedHead(c, path, [24, 3.4, 2.4], 'milho', -1, thick)
  for (const y of FOXTAIL_NOTCHES) {
    // the head's outermost px on this row goes, the two inside it fall in the dark
    const rim = c.px[y]!.map((p) => p?.[0]).lastIndexOf('milho')
    c.px[y]![rim] = undefined
    for (const dx of [1, 2]) put(c, rim - dx, y, 'milho', -4)
  }
  return c
}

export const ICONS: readonly Icon[] = [
  ['abobrinha', 'Abobrinha', abobrinha],
  ['milheto', 'Milheto', milheto],
  ['manjericao', 'Manjericão', manjericao],
  ['pepino', 'Pepino', pepino],
  ['mostarda', 'Mostarda', mostarda],
  ['nabo', 'Nabo', nabo],
  ['maxixe', 'Maxixe', maxixe],
  ['rucula', 'Rúcula', rucula],
  ['painco', 'Painço', painco],
]
