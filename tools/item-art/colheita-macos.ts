/** Harvest icons of the herbs and leaf crops (fases-ervas.ts, fases-rosetas.ts), one canvas px = one art px. */
import { broadLeaf } from './broad-leaf'
import { MINT_LEAF, corianderLeaf, mintSpike, parsleyFrond } from './fases-ervas'
import { setOff, toward } from './fases-kit'
import { CHICORY_LEAF, SPOON, arrowLeaf, chicoryFlower, cressLeaf } from './fases-rosetas'
import { type Pt, canvas, line, put, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** Two turns of twine round a bunch, its knot in front. */
function twine(c: Canvas, cx: number, y: number, half: number): void {
  for (let dx = -half; dx <= half; dx++) {
    put(c, cx + dx, y, 'fruta', dx < 0 ? 1 : 0)
    put(c, cx + dx, y + 1, 'fruta', dx < 0 ? -1 : -2)
  }
  put(c, cx, y, 'fruta', 3)
}

/** A thin stalk, two px (lit, shaded). */
function stalkLine(c: Canvas, from: Pt, to: Pt, family: string, tone = 0): void {
  line(from, to, (x, y) => {
    put(c, x, y, family, tone + 1)
    put(c, x + 1, y, family, tone - 1)
  })
}

/** Where a bunch is tied, and how far its cut stalks spread under the tie. */
const TIE = { x: 16, y: 25, half: 3, foot: 30 } as const

/** A bunch's stalks: each from its leaf's end to the tie, then flaring to its cut end. */
function bunch(c: Canvas, ends: readonly Pt[], family: string): void {
  for (const [x, y] of ends) {
    const u = (x - TIE.x) / 12
    const at: Pt = [TIE.x + u * TIE.half, TIE.y]
    stalkLine(c, [x, y], at, family)
    stalkLine(c, at, [TIE.x - u * 5, TIE.foot], family)
  }
  twine(c, TIE.x, TIE.y, TIE.half)
}

/** The leaves of the coriander bunch, back ones first: x and y of the stalk's end, tone. */
const CORIANDER: readonly (readonly [x: number, y: number, tone: number])[] = [
  [16, 9, -1],
  [7, 13, 0],
  [25, 12, -1],
  [12, 18, 1],
  [21, 19, 0],
]

function coentro(): Canvas {
  const c = canvas()
  bunch(
    c,
    CORIANDER.map(([x, y]) => [x, y] as const),
    'grama',
  )
  for (const [x, y, tone] of CORIANDER) corianderLeaf(c, [x, y], tone, 'big')
  return c
}

const PARSLEY: readonly (readonly [x: number, y: number, tone: number])[] = [
  [16, 13, -1],
  [8, 19, 1],
  [24, 18, 0],
  [16, 23, 1],
]

function salsa(): Canvas {
  const c = canvas()
  bunch(
    c,
    PARSLEY.map(([x, y]) => [x, y] as const),
    'folha-clara',
  )
  for (const [x, y, tone] of PARSLEY) parsleyFrond(c, [x, y], tone, 'big')
  return c
}

/** The chives' hollow leaves: x of the white foot, x and y of the tip, tone. Back ones first. */
const CHIVES: readonly (readonly [foot: number, x: number, y: number, tone: number])[] = [
  [15, 14, 2, -1],
  [18, 23, 2, -2],
  [12, 6, 5, 0],
  [20, 28, 7, -1],
  [16.5, 18, 5, 1],
]
/** Where the chives' white feet end and the green starts (y). */
const CHIVE_WHITE = 22

function cebolinha(): Canvas {
  const c = canvas()
  for (const [foot, x, y, tone] of CHIVES)
    setOff(
      c,
      (layer) => {
        const waist: Pt = [foot, CHIVE_WHITE]
        tube(layer, waist, [x, y], 1.9, 0.9, 'folha', { base: tone + 1, range: 2, dither: false })
      },
      ['pinho', -4],
    )
  for (const [foot] of CHIVES)
    setOff(
      c,
      (layer) => {
        tube(layer, [foot, 28.5], [foot, CHIVE_WHITE - 1], 2.2, 1.7, 'algodao', { base: 1, range: 2, round: true })
        put(layer, foot - 1, 30, 'palha', 0) // its roots
      },
      ['algodao', -4],
    )
  twine(c, 16, 19, 5)
  return c
}

/** The mint sprig's leaves by pairs, from its top down: y on the stem, length, degrees over the level. */
const MINT_PAIRS: readonly (readonly [y: number, len: number, rise: number])[] = [
  [11, 9, 40],
  [17, 12, 22],
  [24, 13, 4],
]

function hortela(): Canvas {
  const c = canvas()
  stalkLine(c, [16, 30], [16, 8], 'grama')
  for (const [y, len, rise] of [...MINT_PAIRS].reverse())
    for (const side of [-1, 1] as const)
      setOff(
        c,
        (layer) =>
          broadLeaf(layer, [16 + side, y], side < 0 ? 180 + rise : -rise, len, len * 0.62, MINT_LEAF, 'folha-fria', {
            base: side < 0 ? 1 : -1,
            rib: ['grama', 2],
          }),
        ['pinho', -4],
      )
  mintSpike(c, 16, 1)
  return c
}

/** The cress sprig's leaves: where each leaves the stem, its tip, the size of its round leaflet, tone. Back ones first. */
const CRESS: readonly (readonly [from: Pt, tip: Pt, r: number, tone: number])[] = [
  [[15, 25], [5, 18], 3.1, 1],
  [[17, 24], [26.5, 17], 3.1, -1],
  [[16, 22], [16, 7], 4.8, 0],
]

function agriao(): Canvas {
  const c = canvas()
  stalkLine(c, [15, 30], [16, 20], 'grama')
  for (const [from, tip, r, tone] of CRESS) {
    stalkLine(c, from, tip, 'grama')
    cressLeaf(c, from, tip, r, tone)
  }
  return c
}

/** One big arrow-shaped taioba leaf on its thick stalk. */
function taioba(): Canvas {
  const c = canvas()
  arrowLeaf(c, [16, 11], 96, 18, 0, 1.2)
  tube(c, [22, 1], [16, 11], 1.2, 1.5, 'grama', { base: 1, range: 2 })
  return c
}

/** Three long toothed chicory leaves off one root, a blue flower with them. */
function almeirao(): Canvas {
  const c = canvas()
  for (const [deg, len, tone] of [
    [-122, 26, 0],
    [-62, 25, -2],
    [-92, 28, 1],
  ] as const)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, [16, 30], deg, len, len * 0.3, CHICORY_LEAF, 'folha', { base: tone, rib: ['folha-clara', 3] }),
      ['pinho', -4],
    )
  chicoryFlower(c, 25, 22)
  return c
}

/** The spinach leaves: degrees, stalk and blade length, tone. Back ones first. */
const SPINACH: readonly (readonly [deg: number, stalk: number, len: number, tone: number])[] = [
  [-90, 12, 14, -1],
  [-128, 10, 13, 0],
  [-52, 10, 13, -2],
  [-108, 6, 13, 1],
  [-70, 6, 12, 0],
]

/** Dark spoon leaves on pink-footed stalks. */
function espinafre(): Canvas {
  const c = canvas()
  const foot: Pt = [16, 28]
  for (const [deg, stalk, len, tone] of SPINACH) {
    const heart = toward(foot, deg, stalk)
    stalkLine(c, foot, heart, 'grama')
    setOff(
      c,
      (layer) => broadLeaf(layer, heart, deg, len, len * 0.62, SPOON, 'pinho', { base: tone + 1, rib: ['grama', 1] }),
      ['pinho', -4],
    )
  }
  tube(c, [16, 26], [16, 30], 2.4, 0.8, 'rabanete', { base: 0, range: 2 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['coentro', 'Coentro', coentro],
  ['salsa', 'Salsa', salsa],
  ['cebolinha', 'Cebolinha', cebolinha],
  ['hortela', 'Hortelã', hortela],
  ['agriao', 'Agrião', agriao],
  ['taioba', 'Taioba', taioba],
  ['almeirao', 'Almeirão', almeirao],
  ['espinafre', 'Espinafre', espinafre],
]
