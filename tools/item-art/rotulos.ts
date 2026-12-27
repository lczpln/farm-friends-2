/**
 * Pictures drawn at the seed packet's label size (icon cell px, inside the label's window) for the crops whose harvest
 * icon turns to noise when it is shrunk: one big thing each.
 */
import { LANCE, broadLeaf } from './broad-leaf'
import { quinoaPlume } from './colheita-espigas'
import { BIG_CHICKPEA, lentil } from './colheita-sementes'
import { type Bunch, grainHead } from './fases-espigas'
import { bigWheatEar } from './colheita-graos'
import { type Curve, okra, roundPod } from './colheita-trepadeiras'
import { parsleyFrond } from './fases-ervas'
import { type Stamp, setOff, stamp } from './fases-kit'
import { RIPE_GRAINS, grainCandle } from './fases-milhetos'
import { type Pt, ball, canvas, line, put, tiltedBall, tube } from './icon-kit'
import type { Canvas } from './painter'

/** One bowed panicle: its stem, and its grains from the stem to the tip as [x, y, tone]. */
const RICE_STEM: readonly Pt[] = [
  [11, 22],
  [11, 16],
  [12, 12],
  [15, 10],
  [18, 11],
  [20, 14],
]
const RICE_GRAINS: readonly (readonly [x: number, y: number, tone: number])[] = [
  [13, 14, 1],
  [16, 13, 1],
  [19, 14, 0],
  [14, 17, 0],
  [17, 16.5, 0],
  [20, 17.5, -1],
  [18, 20, -1],
  [21, 20.5, -1],
]

function arroz(): Canvas {
  const c = canvas()
  RICE_STEM.slice(1).forEach((to, i) => line(RICE_STEM[i]!, to, (x, y) => put(c, x, y, 'folha', 0)))
  for (const [x, y, tone] of RICE_GRAINS)
    tiltedBall(c, x, y, 2, 1.4, 1.2, 'milho', { base: tone - 1, range: 2, dither: false })
  return c
}

/** One soy pod open on two beans. */
function soja(): Canvas {
  const c = canvas()
  tube(c, [10.5, 19], [21, 12], 3.4, 2.8, 'terra', { base: -1, range: 2, round: true, dither: false })
  line([21, 11], [22, 9], (x, y) => put(c, x, y, 'terra', -3))
  for (const [x, y] of [
    [13, 17.2],
    [18, 14],
  ] as const) {
    ball(c, x, y, 2.6, 2.4, 'terra', { base: -4, range: 0 })
    ball(c, x, y, 2, 1.9, 'milho', { base: 1, range: 2, dither: false })
  }
  return c
}

/** An arrowroot rhizome: its bare fat shape lying across the label, a tuft of leaves at its thick end. */
function araruta(): Canvas {
  const c = canvas()
  tube(c, [17, 14.5], [14, 17.5], 3.2, 3.2, 'algodao', { base: -1, range: 2, round: true, dither: false })
  tube(c, [14, 17.5], [9.5, 22], 3.2, 0.7, 'algodao', { base: -1, range: 2, dither: false })
  for (const deg of ARROWROOT_LEAVES) broadLeaf(c, [18, 13.5], deg, 5.5, 3, LANCE, 'folha', { base: deg < -60 ? 1 : 0 })
  return c
}
/** How the arrowroot's leaves spread on the label (degrees). */
const ARROWROOT_LEAVES: readonly number[] = [-100, 10, -45]

/** A broccoli crown: a round bumpy top on a pale stalk. */
function brocolis(): Canvas {
  const c = canvas()
  for (let y = 16; y <= 22; y++)
    for (let x = 14; x <= 17; x++) put(c, x, y, 'folha-clara', x < 16 ? 2 : x < 17 ? 1 : -1)
  for (const [x, y, r, tone] of [
    [12, 16, 2.4, -1],
    [19.5, 16, 2.4, -2],
    [15.8, 16, 2.6, -1],
    [12, 12.8, 2.6, 0],
    [19.5, 12.8, 2.6, -1],
    [15.8, 11.6, 2.9, 1],
  ] as const)
    ball(c, x, y, r, r, 'folha', { base: tone, range: 2, shadow: 1, dither: false })
  return c
}

/** The label's sorghum head: its bunches as x and height off its foot, radius. */
const SORGHUM_BUNCHES: readonly Bunch[] = [
  [1, 10, 0.8],
  [-1.6, 7.8, 1],
  [2.4, 7, 1],
  [-3.8, 4.8, 1],
  [0.4, 4.8, 1.2],
  [4.2, 3.6, 1],
  [-2, 1.6, 1],
  [1.6, 1.4, 1],
]

/** A loose sorghum head on its cane, with one leaf. */
function sorgo(): Canvas {
  const c = canvas()
  for (let y = 18; y <= 22; y++) for (const dx of [0, 1]) put(c, 15 + dx, y, 'folha-clara', dx ? -1 : 1)
  broadLeaf(c, [15, 22], -155, 6, 3, LANCE, 'folha-clara', { base: 1 })
  grainHead(c, 15.5, 20, SORGHUM_BUNCHES, 'tijolo', -1)
  return c
}

/** The label's barley: its grains up the ear as x, y (each with its pair to the other side), and three bristles. */
const BARLEY_STEM: readonly [Pt, Pt] = [
  [10.5, 22],
  [17, 15],
]
const BARLEY_BRISTLES: readonly Pt[] = [
  [16, 9],
  [21, 9],
  [22, 15],
]

/** One big barley ear with three bristles. */
function cevada(): Canvas {
  const c = canvas()
  const [foot, top] = BARLEY_STEM
  for (const tip of BARLEY_BRISTLES) line(top, tip, (x, y) => put(c, x, y, 'palha', 0))
  line(foot, top, (x, y) => put(c, x, y, 'palha', -2))
  const turn = Math.atan2(top[1] - foot[1], top[0] - foot[0])
  for (let i = 2; i >= 0; i--) {
    const [x, y] = [foot[0] + 1.6 + i * 2, foot[1] - 1.8 - i * 2.2]
    for (const side of [1, -1])
      setOff(
        c,
        (layer) =>
          tiltedBall(
            layer,
            x - Math.sin(turn) * 1.7 * side,
            y + Math.cos(turn) * 1.7 * side,
            2.3,
            1.5,
            turn + side * 0.5,
            'palha',
            {
              base: side < 0 ? 1 : 0,
              range: 1,
              dither: false,
            },
          ),
        ['palha', -4],
      )
  }
  return c
}

/** One chickpea, as big as the label takes. */
function graoDeBico(): Canvas {
  const c = canvas()
  stamp(c, BIG_CHICKPEA, 9, 10)
  return c
}

/** Three flat lentils. */
function lentilha(): Canvas {
  const c = canvas()
  lentil(c, 16, 12, 4.6, 0, 'laranja')
  lentil(c, 13, 17, 4.4, -0.2, 'madeira')
  lentil(c, 18.6, 19, 4.4, 0.2, 'laranja')
  return c
}

/** One quinoa plume aslant, a leaf at its foot. */
function quinoa(): Canvas {
  const c = canvas()
  line([9, 22], [12, 19], (x, y) => put(c, x, y, 'folha-clara', 0))
  broadLeaf(c, [11, 21], 0, 7, 4, LANCE, 'folha', { base: 0 })
  quinoaPlume(c, [12, 18.5], -52, 0.95)
  return c
}

/** One parsley frond. */
function salsa(): Canvas {
  const c = canvas()
  parsleyFrond(c, [16, 21], 1, 'big')
  line([16, 21], [16, 22], (x, y) => put(c, x, y, 'folha-clara', 1))
  return c
}

/** One small bunch of spring onions, a letter a px: green leaves out of a red ribbon, white feet under it. */
const LABEL_SPRING_ONIONS = {
  rows: [
    '....g......',
    'g...gG...g.',
    'gG..gG..gG.',
    '.gG.gG..gG.',
    '.gGggGGgG..',
    '..gGgGGgG..',
    '..gGgGGG...',
    '..RRRRRr...',
    '..WWwWWv...',
    '..WWwWWv...',
    '..WWwWWv...',
    '..vWvWv....',
  ],
  legend: {
    g: ['folha', 2],
    G: ['folha', -1],
    R: ['fruta', 1],
    r: ['fruta', -1],
    W: ['algodao', 1],
    w: ['algodao', -2],
    v: ['algodao', -4],
  },
} as const satisfies Stamp

function cebolinha(): Canvas {
  const c = canvas()
  stamp(c, LABEL_SPRING_ONIONS, 11, 10)
  return c
}

/** One long bowed cowpea pod and a black-eyed bean. */
function feijaoDeCorda(): Canvas {
  const c = canvas()
  const curve: Curve = [
    [21.5, 10],
    [8, 9],
    [11, 22],
  ]
  roundPod(c, curve, (t) => (t > 0.92 ? 0.7 : 1.5), 'palha', 0)
  tiltedBall(c, 18, 18, 5.2, 4.2, -0.3, 'madeira-escura', { base: 0, range: 0 })
  tiltedBall(c, 18, 18, 3.9, 2.9, -0.3, 'algodao', { base: 1, range: 1, dither: false })
  for (const x of [16, 17, 18]) put(c, x, 16, 'madeira-escura', -3)
  return c
}

/** One okra pod aslant. */
function quiabo(): Canvas {
  const c = canvas()
  okra(c, [18.5, 13], [9.5, 21.5], 0.86)
  return c
}

/** A cauliflower: a few big lumps over its leaves. */
function couveFlor(): Canvas {
  const c = canvas()
  for (const [deg, tone] of [
    [-155, 1],
    [-25, -1],
  ] as const)
    broadLeaf(c, [16, 21.5], deg, 7.5, 5, LANCE, 'couve', { base: tone })
  ball(c, 16, 14.6, 5.9, 4.9, 'algodao', { base: -3, range: 0 })
  for (const [x, y, tone] of [
    [13.4, 12.6, 1],
    [18.6, 12.6, 0],
    [12.6, 16.6, 0],
    [19.4, 16.6, -1],
    [16, 15, 1],
  ] as const)
    ball(c, x, y, 2.3, 2, 'algodao', { base: tone, range: 1, dither: false })
  broadLeaf(c, [16, 23], -90, 6, 6, LANCE, 'couve', { base: 0, rib: ['couve', 3] })
  return c
}

/** One wheat ear on its straw. */
function trigo(): Canvas {
  const c = canvas()
  line([15, 19], [15, 22], (x, y) => put(c, x, y, 'milho', -2))
  bigWheatEar(c, 15.5, 20.5, 0.66, [2.8, 3.4, 2.6], ['milho', -4])
  return c
}

/** One split sesame capsule, a letter a px: its points P, the seeds W in its mouth, its side S in shade. */
const LABEL_SESAME = {
  rows: [
    '.P....S...',
    '.PP..MS...',
    '.PWWWMS...',
    '.PWWWMS...',
    '.PMWMMS...',
    '.PMkMMS...',
    '.PMkMMSww.',
    '.PMkMMwWWw',
    '.PMkMMwWWw',
    '..PkMSwwW.',
    '..PkMwWWw.',
    '...kSwWWw.',
    '...kk.ww..',
  ],
  legend: {
    P: ['palha', 2],
    p: ['palha', -2],
    M: ['palha', 0],
    S: ['palha', -2],
    k: ['palha', -4],
    W: ['algodao', 3],
  },
} as const satisfies Stamp

function gergelim(): Canvas {
  const c = canvas()
  stamp(c, LABEL_SESAME, 11, 10)
  return c
}

/** One lobed rocket leaf, a letter a px, its rib light. */
const LABEL_ROCKET = {
  rows: [
    '...GGGGg...',
    '..GGGrggd..',
    '..GGGrggd..',
    '...GGrgd...',
    '....Grg....',
    '.GG.Grg.gg.',
    '.GGGGrgggd.',
    '..GGGrggd..',
    '....Grg....',
    'GGG.Grg.ggd',
    'GGGGGrggggd',
    '.GGG.r.ggd.',
    '.....r.....',
  ],
  legend: { G: ['folha', 1], g: ['folha', 0], d: ['folha', -2], r: ['grama', 3] },
} as const satisfies Stamp

function rucula(): Canvas {
  const c = canvas()
  stamp(c, LABEL_ROCKET, 10, 10)
  return c
}

/** The tip of a basil sprig, a letter a px: a pointed top leaf over two broad ones that cup down. */
const LABEL_BASIL = {
  rows: [
    '......G......',
    '.....GGg.....',
    '....GGrgg....',
    '....GGrgg....',
    '....GGrgg....',
    '..GG.Grg.gg..',
    '.GGGG.r.gggg.',
    'GGGrrGrgrrggd',
    'GGrGGGrgggrgd',
    'GGGGG.r.ggggd',
    '.GGG..r..ggd.',
    '..G...r...d..',
    '......r......',
  ],
  legend: { G: ['folha-clara', 1], g: ['folha-clara', 0], d: ['folha-clara', -2], r: ['grama', 3] },
} as const satisfies Stamp

function manjericao(): Canvas {
  const c = canvas()
  stamp(c, LABEL_BASIL, 9, 10)
  return c
}

/** One grain candle on its stem, a leaf to each side. */
function milheto(): Canvas {
  const c = canvas()
  tube(c, [15.5, 19], [15.5, 23], 1, 1, 'palha', { base: 0, range: 0 })
  for (const side of [-1, 1]) broadLeaf(c, [15.5, 23], side < 0 ? -155 : -25, 6, 2.4, LANCE, 'palha', { base: 0 })
  grainCandle(c, [15.5, 21], [15.5, 9], 2.6, ...RIPE_GRAINS)
  return c
}

/** A bowed foxtail on its stem, a letter a px, a leaf beside it. */
const LABEL_FOXTAIL = {
  rows: [
    '....sss......',
    '...s..sM.....',
    '...s..MMm....',
    '...s..MmMm...',
    '...s.MMMmm...',
    'l..s.MmMMmd..',
    'l..s.MMMmMd..',
    '.l.s.MMmMmd..',
    '.l.s..MMmmd..',
    '..ls..MmMd...',
    '..ls...Mmd...',
    '...s...Md....',
    '...s....d....',
  ],
  legend: {
    s: ['palha', 0],
    l: ['folha', 0],
    M: ['milho', 0],
    m: ['milho', -2],
    d: ['milho', -3],
  },
} as const satisfies Stamp

function painco(): Canvas {
  const c = canvas()
  stamp(c, LABEL_FOXTAIL, 9, 10)
  return c
}

export const LABEL_PICTURES: Readonly<Record<string, () => Canvas>> = {
  arroz,
  soja,
  araruta,
  brocolis,
  sorgo,
  cevada,
  'grao-de-bico': graoDeBico,
  lentilha,
  quinoa,
  salsa,
  cebolinha,
  'feijao-de-corda': feijaoDeCorda,
  quiabo,
  'couve-flor': couveFlor,
  trigo,
  gergelim,
  rucula,
  manjericao,
  milheto,
  painco,
}
