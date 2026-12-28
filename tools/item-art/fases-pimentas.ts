/** Crops picked for their long fruit, drawn at density 2: quiabo, pimenta. */
import { LANCE, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, blossom, plant, seedStage, setOff, sprout, stage, stalk, stamp, toward } from './fases-kit'
import { type Pt, leaf, line, put } from './icon-kit'
import type { Canvas } from './painter'

/** The dark line that sets a fruit off its leaves. */
const SHADE = ['pinho', -4] as const

// ---------- Quiabo: a tall stalk with hand-shaped leaves, ridged green pods pointing up at its joints ----------

/** The okra leaf's points: turn from its line (degrees) and length share. */
const OKRA_POINTS: readonly (readonly [number, number])[] = [
  [-104, 0.66],
  [104, 0.66],
  [-52, 0.94],
  [52, 0.94],
  [0, 1.1],
]

function okraLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number): void {
  for (const [turn, k] of OKRA_POINTS)
    leaf(c, toward(at, deg + turn, -1), toward(at, deg + turn, size * k), size * 0.5, 'folha', {
      base: tone,
      fullness: 0.8,
      shadow: 1,
    })
  for (const [turn, k] of OKRA_POINTS)
    line(at, toward(at, deg + turn, size * k * 0.7), (x, y) => put(c, x, y, 'grama', tone + 1))
}

/** The okra's leaves, by their hearts: x off the stalk, y above the foot, where they point, size, tone. Back first. */
type StalkLeaf = readonly [dx: number, up: number, deg: number, size: number, tone: number]
const OKRA_LEAVES: readonly StalkLeaf[] = [
  [9, 40, -20, 8, -1],
  [-10, 34, 200, 9, 0],
  [13, 24, 5, 10, -1],
  [-13, 17, 175, 11, 1],
  [10, 9, 20, 10, 0],
]
/** The okra pods: x and y of their stalk's end off the foot, how far their tips lean out, length. */
const OKRA_PODS: readonly (readonly [dx: number, up: number, lean: number, len: number])[] = [
  [3, 44, 2, 12],
  [-4, 37, -3, 13],
  [5, 29, 4, 14],
  [-5, 23, -4, 13],
]
/** Half the width of an okra pod from its cap to its tip (art px). */
const okraHalf = (t: number): number => (t < 0.12 ? 1.5 : t < 0.4 ? 2 : 2 * (1 - (t - 0.4) / 0.62) + 0.2)

/** A ridged pod standing on its cap at (x, y), pointing up. */
export function okraPod(c: Canvas, x: number, y: number, lean: number, len: number, tone = 0): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= len; i++) {
        const t = i / len
        const px = Math.round(x + lean * t ** 1.4)
        const half = Math.round(okraHalf(t))
        for (let dx = -half; dx <= half; dx++) {
          // pale ridges with darker furrows between them
          const light = dx === -half ? 3 : dx === half && half ? -1 : dx === 0 ? 2 : dx < 0 ? 1 : 0
          put(layer, px + dx, y - i, 'grama', tone + light)
        }
      }
      for (const dx of [-2, -1, 0, 1, 2]) put(layer, x + dx, y + 1, 'folha', dx < 0 ? 0 : -2)
      put(layer, x, y + 2, 'folha', -1)
    },
    SHADE,
  )
}

/** A wide yellow bell opening upward off its stalk, a letter a px, dark crimson deep in its throat (h). */
const OKRA_FLOWER = {
  rows: ['...AAA...', '.AACAACB.', 'AAACABCBB', 'AAAAhBBBC', '.CAhhhBC.', 'AAACACBBC', '.AA.kkBC.'],
  legend: {
    A: ['milho', 1],
    B: ['milho', 0],
    C: ['milho', -2],
    h: ['rabanete', -3],
    k: ['grama', -1],
  },
} as const satisfies Stamp

function okraFlower(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) => stamp(layer, OKRA_FLOWER, x - 4, y - 3), SHADE)
}

function okra(w: number, h: number, tall: number, leaves: readonly StalkLeaf[], k = 1): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (let y = foot; y >= foot - tall; y--) {
      put(c, cx, y, 'grama', 0)
      put(c, cx + 1, y, 'grama', -1)
      if (y > foot - tall * 0.6) put(c, cx - 1, y, 'grama', 1)
    }
    for (const [dx, up, deg, size, tone] of leaves) {
      const heart: Pt = [cx + dx * k, foot - up * k]
      line([cx, foot - up * k + 5 * k], heart, (x, y) => put(c, x, y, 'grama', -1))
      okraLeaf(c, heart, deg, size * k, tone)
    }
  })
}

function quiabo(): Stage[] {
  const j = okra(38, 34, 25, OKRA_LEAVES.slice(1), 0.66)
  okraLeaf(j, [19, 7], -90, 6, 1)
  const f = okra(52, 56, 45, OKRA_LEAVES)
  okraFlower(f, 27, 9)
  okraFlower(f, 21, 21)
  blossom(f, 32, 28, 'milho', ['milho', 3])
  const m = okra(52, 60, 45, OKRA_LEAVES)
  for (const [dx, up, lean, len] of OKRA_PODS) okraPod(m, 26 + dx, 58 - up, lean, len, 1)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Pimenta: a low round bush of small pointed leaves, long thin red chillies hanging all round it ----------

/** The chilli bush's leaves: x and y of their stalk's end (shares of the half width and height), where they point,
 *  tone. Back ones first. */
type ChilliLeaf = readonly [u: number, v: number, deg: number, tone: number]
const CHILLI_LEAVES: readonly ChilliLeaf[] = [
  [-0.18, 0.9, -112, -1],
  [0.22, 0.9, -66, -2],
  [-0.5, 0.78, -150, 0],
  [0.54, 0.76, -28, -1],
  [0.02, 0.78, -90, 0],
  [-0.7, 0.54, 176, 0],
  [0.74, 0.52, 2, -1],
  [-0.3, 0.64, -146, 1],
  [0.34, 0.62, -32, 0],
  [-0.62, 0.26, 158, 1],
  [0.66, 0.24, 24, -1],
  [-0.14, 0.42, 160, 1],
  [0.18, 0.4, 20, 0],
]
/** The chillies: x and y of their caps off the foot, how far their tips swing out, length. */
const CHILLIES: readonly (readonly [dx: number, up: number, swing: number, len: number])[] = [
  [-9, 30, -3, 11],
  [9, 29, 3, 11],
  [-19, 21, -2, 11],
  [19, 20, 2, 11],
  [0, 25, 2, 12],
  [-10, 14, -3, 10],
  [9, 13, 3, 10],
]

/** A long thin chilli hanging from its green cap at (x, y), its tip swinging out. */
export function chilli(c: Canvas, x: number, y: number, swing: number, len: number, family = 'fruta', tone = 0): void {
  setOff(
    c,
    (layer) => {
      for (let i = 0; i <= len; i++) {
        const t = i / len
        const px = Math.round(x + swing * t ** 2)
        const wide = t < 0.55 ? 3 : t < 0.85 ? 2 : 1
        for (let k = 0; k < wide; k++) put(layer, px - 1 + k, y + i, family, tone + (k === 0 ? 1 : k === 2 ? -2 : 0))
      }
      put(layer, x - 1, y + 2, family, tone + 4) // the gloss on its shoulder
      put(layer, x - 1, y + 3, family, tone + 3)
      for (const dx of [-1, 0, 1]) put(layer, x + dx, y, 'grama', dx < 1 ? 2 : 0)
      put(layer, x, y - 1, 'grama', 1)
      put(layer, x, y - 2, 'grama', 0)
    },
    SHADE,
  )
}

function chilliBush(w: number, h: number, size: number, leaves = CHILLI_LEAVES): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = (u: number, v: number): Pt => [cx + (u * (w - size)) / 2, foot - v * (foot - size * 0.7)]
    const fork: Pt = [cx, foot - h * 0.2]
    stalk(c, [cx, foot], fork, 'grama', 0)
    for (const [u, v] of leaves) line(fork, at(u, v), (x, y) => put(c, x, y, 'grama', u < 0 ? 0 : -2))
    for (const [u, v, deg, tone] of leaves)
      broadLeaf(c, at(u, v), deg, size, size * 0.46, LANCE, 'folha-fria', { base: tone, rib: ['grama', 0], bend: 2 })
  })
}

function pimenta(): Stage[] {
  const f = chilliBush(50, 40, 11)
  for (const [dx, up] of CHILLIES) blossom(f, 25 + dx, 38 - up, 'algodao', ['milho', 1])
  const m = chilliBush(50, 42, 11)
  for (const [dx, up, swing, len] of CHILLIES) chilli(m, 25 + dx, 40 - up, swing, len)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', chilliBush(30, 24, 8, CHILLI_LEAVES.slice(4))),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'quiabo',
    'Quiabo',
    'Crop: okra by stage (seed mound, sprout, young stalk, tall stalk with pale yellow dark-hearted flowers, ridged green pods pointing up at its joints). One plant per plot tile.',
    quiabo(),
    FLAT_CROP,
  ],
  [
    'pimenta',
    'Pimenta',
    'Crop: chilli by stage (seed mound, sprout, young bush, bush in small white flower, long thin red chillies hanging all round it). One plant per plot tile.',
    pimenta(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
