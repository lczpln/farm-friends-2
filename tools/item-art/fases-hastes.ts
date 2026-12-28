/** Crops of straight upright stems, drawn at density 2: trigo, gergelim. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR, SMALL_GRAINS } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stamp } from './fases-kit'
import { grassSprout, reed, tuft } from './grass-kit'
import { type Pt, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Trigo: a thick sheaf of straight stems, plump beardless ears standing upright, all gold ----------

/** A stem: x of its foot and of its top off the middle, height share, tone. Back ones first. */
type Stem = readonly [foot: number, top: number, height: number, tone: number]
const WHEAT_STEMS: readonly Stem[] = [
  [-2, -9, 0.95, -1],
  [2, 10, 0.92, -1],
  [-5, -19, 0.76, 0],
  [5, 19, 0.72, -1],
  [0, 0, 1, 0],
]
/** The top of a wheat ear and one pair of its plump grains under it (repeated down the ear), a letter a px: each side
 *  grain leans up and out, a dark line between it and the next, so the edge is knobbly. */
const EAR_TOP = ['....A....', '...AAB...', '...ABC...', '...ABC...'] as const
const EAR_PAIR = ['A.DABDD.B', 'AADABDDBC', 'BAAABDBBC', '.BADDDBC.'] as const
/** Pairs of grains in an ear: green and ripe. */
const EAR_PAIRS = { green: 3, ripe: 4 } as const

/** An ear standing on its stem's top (x, y), `lean` px over at its tip. */
export function wheatEar(c: Canvas, x: number, y: number, lean: number, pairs: number, family: string, tone = 0): void {
  const tones: Readonly<Record<string, number>> = { A: 2, B: 1, C: 0, D: -3 }
  const rows = [...EAR_TOP, ...Array.from({ length: pairs }, () => EAR_PAIR).flat()]
  setOff(
    c,
    (layer) =>
      rows.forEach((row, j) => {
        const shift = Math.round(lean * (1 - j / rows.length))
        ;[...row].forEach((letter, i) => {
          const t = tones[letter]
          if (t !== undefined) put(layer, x - 4 + i + shift, y - rows.length + 1 + j, family, tone + t)
        })
      }),
    ['madeira-escura', -1],
  )
}

function wheat(w: number, h: number, tall: number, ripe: boolean): Canvas {
  const [stemFamily, earFamily] = ripe ? (['milho', 'milho'] as const) : (['grama', 'folha-clara'] as const)
  return plant(w, h, (c, cx, foot) => {
    tuft(c, cx, foot, tall * 0.55, (i) => (ripe && i % 3 ? ['palha', 0] : ['grama', 0]))
    for (const [from, to, k, tone] of WHEAT_STEMS) {
      const top = Math.round(foot - tall * k)
      reed(c, [cx + from, foot], [cx + to, top], 1.3, stemFamily, tone)
      const pairs = EAR_PAIRS[ripe ? 'ripe' : 'green']
      wheatEar(c, cx + to, top, Math.sign(to) * (Math.abs(to) > 15 ? 3 : 1), pairs, earFamily, tone + (ripe ? 0 : 1))
    }
  })
}

function trigo(): Stage[] {
  const j = plant(32, 25, (c, cx, foot) => tuft(c, cx, foot, 21, () => ['grama', 0]))
  return [
    seedStage(),
    stage('broto', 'Broto', grassSprout('grama')),
    stage('jovem', 'Jovem', j),
    stage('espiga', 'Espiga', wheat(52, 44, 27, false)),
    stage('maduro', 'Maduro', wheat(54, 50, 29, true)),
  ]
}

// ---------- Gergelim: three straight stems, narrow closed capsules standing against each, the one at the tip split over its white seeds ----------

const SESAME_STEMS: readonly Stem[] = [
  [-3, -15, 0.8, 0],
  [3, 15, 0.76, -1],
  [0, 0, 1, 0],
]
/** Art px between two pairs of capsules, how much of the stem (from its top) bears them, and how far left of the stem
 *  the left one starts. */
const SESAME = { step: 9, bearing: 0.74, off: { flower: 4, ripe: 4 } } as const
/** A closed ripe capsule standing against its stem, narrow, a letter a px. */
const SESAME_CLOSED = {
  rows: ['.P..', 'PM..', 'PMS.', 'PMS.', 'PMS.', 'PMS.', '.MS.', '..kk'],
  legend: { P: ['palha', 3], M: ['palha', 1], S: ['palha', -2], k: ['palha', -3] },
} as const satisfies Stamp
/** The capsule at a stem's tip, split open in two points, white seeds between them. */
const SESAME_OPEN = {
  rows: ['P...S', 'PW.WS', 'PWWWS', 'PMWMS', 'PMkMS', '.MkM.', '.MkS.', '..k..'],
  legend: { W: ['algodao', 3], P: ['palha', 3], M: ['palha', 1], S: ['palha', -1], k: ['palha', -3] },
} as const satisfies Stamp
/** A sesame bell hanging off its stem, a letter a px. */
const SESAME_BELL = {
  rows: ['..kk', '.AAk', 'AAB.', 'ABB.', 'P.P.'],
  legend: { k: ['grama', 0], A: ['algodao', 3], B: ['flor', 2], P: ['flor', 0] },
} as const satisfies Stamp

type SesameLook = 'young' | 'flower' | 'ripe'
/** The leaves on each stem, by look: how far up, the side, degrees over the level, length. Back ones first. */
const SESAME_LEAVES: Readonly<
  Record<SesameLook, readonly (readonly [up: number, side: -1 | 1, rise: number, len: number])[]>
> = {
  young: [
    [0.92, -1, 60, 9],
    [0.94, 1, 62, 9],
    [0.64, 1, 38, 12],
    [0.56, -1, 36, 12],
    [0.3, 1, 18, 13],
    [0.22, -1, 16, 13],
  ],
  flower: [
    [0.97, -1, 62, 9],
    [0.98, 1, 64, 9],
    [0.2, 1, 28, 12],
    [0.14, -1, 24, 12],
    [0.03, 1, 8, 11],
  ],
  ripe: [
    [0.1, 1, 14, 11],
    [0.06, -1, 10, 11],
  ],
}

function sesame(w: number, h: number, tall: number, look: SesameLook): Canvas {
  const ripe = look === 'ripe'
  return plant(w, h, (c, cx, foot) => {
    for (const [from, to, k, tone] of look === 'young' ? SESAME_STEMS.slice(2) : SESAME_STEMS) {
      const height = tall * k
      const at = reed(
        c,
        [cx + from, foot],
        [cx + to, foot - height],
        1.2,
        ripe ? 'palha' : 'grama',
        tone + (ripe ? 1 : 0),
      )
      for (const [up, side, rise, len] of SESAME_LEAVES[look]) {
        if (up < 0.5 && to && side !== Math.sign(to)) continue // the side stems lean over their inner leaves
        broadLeaf(c, at(up), side < 0 ? 180 + rise : -rise, len, 4.4, LANCE, ripe ? 'palha' : 'folha', {
          base: side < 0 ? 1 : -1,
          rib: ['grama', 1],
          bend: 3,
        })
      }
      if (look === 'young') continue
      const art = ripe ? SESAME_CLOSED : SESAME_BELL
      for (let down = ripe ? 10 : 6; down < height * SESAME.bearing; down += SESAME.step)
        for (const side of [-1, 1] as const) {
          const [x, y] = at(1 - (down + (side > 0 && !ripe ? 4 : 0)) / height)
          const left: Pt = [Math.round(x) + (side < 0 ? -SESAME.off[look] : 2), Math.round(y) - (ripe ? 5 : 0)]
          setOff(c, (layer) => stamp(layer, art, left[0], left[1], side > 0), ['madeira-escura', -1])
        }
      if (!ripe) continue
      const [x, y] = at(1)
      setOff(c, (layer) => stamp(layer, SESAME_OPEN, Math.round(x) - 2, Math.round(y) - 4), ['madeira-escura', -1])
    }
  })
}

function gergelim(): Stage[] {
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', sesame(28, 32, 24, 'young')),
    stage('flor', 'Flor', sesame(46, 56, 44, 'flower')),
    stage('maduro', 'Maduro', sesame(46, 54, 47, 'ripe')),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'trigo',
    'Trigo',
    'Crop: wheat by stage (seed mound, three blades, tuft, green ears standing, a gold sheaf of straight stems with plump beardless ears). One plant per plot tile.',
    trigo(),
    [...FLAT_CROP, SMALL_GRAINS],
  ],
  [
    'gergelim',
    'Gergelim',
    'Crop: sesame by stage (seed mound, sprout, leafy stem, three stems of white and pink bells, straw stems of narrow capsules, the top ones split over white seeds). One plant per plot tile.',
    gergelim(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
