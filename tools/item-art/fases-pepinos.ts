/** The squash family of the first Níveis, drawn at density 2: abobrinha (a bush), pepino (on a fan of canes), maxixe
 *  (a mat of runners). Abóbora and melancia are in fases-ramas.ts. */
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { type Stamp, plant, seedStage, setOff, sprout, stage, stake, stamp, toward } from './fases-kit'
import { type Pt, leaf, line, put, tube } from './icon-kit'
import type { Canvas } from './painter'

/** The dark line that sets a fruit or a leaf off what is behind it. */
const SHADE = ['pinho', -4] as const

/** The five points of a squash leaf: turn from its line (degrees) and length share. Back ones first. */
const LEAF_POINTS: readonly (readonly [turn: number, len: number])[] = [
  [-112, 0.74],
  [112, 0.74],
  [-56, 0.94],
  [56, 0.94],
  [0, 1.06],
]

/** A broad five-pointed leaf with its heart at `at`: `full` is how far its points are webbed together. */
function vineLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number, family: string, full = 0.8): void {
  setOff(
    c,
    (layer) => {
      for (const [turn, k] of LEAF_POINTS)
        leaf(layer, toward(at, deg + turn, -1), toward(at, deg + turn, size * k), size * full, family, {
          base: tone,
          fullness: 0.9,
          shadow: 0,
        })
      for (const [turn, k] of LEAF_POINTS)
        line(at, toward(at, deg + turn, size * k * 0.72), (x, y) => put(layer, x, y, 'grama', tone + 2))
    },
    SHADE,
  )
}

/** A wide open squash flower seen from the side, a letter a px. */
const SQUASH_FLOWER = {
  rows: ['Y..Y..y', 'YY.YY.y', 'YYYOYyy', '.YYOyy.', '.YYyyo.', '..Yyo..', '..kkk..'],
  legend: { Y: ['milho', 1], y: ['milho', -1], O: ['laranja', 0], o: ['laranja', -1], k: ['grama', 0] },
} as const satisfies Stamp

/** Lays an open squash flower with its middle at (x, y). */
export function squashFlower(c: Canvas, x: number, y: number, flip = false): void {
  setOff(c, (layer) => stamp(layer, SQUASH_FLOWER, x - 3, y - 3, flip), SHADE)
}

/** A small yellow star of a flower (cucumber, gherkin), a letter a px. */
const STAR_FLOWER = {
  rows: ['..Y..', 'YYYyy', '.YOy.', '.Y.y.'],
  legend: { Y: ['milho', 1], y: ['milho', -1], O: ['laranja', -1] },
} as const satisfies Stamp

function starFlower(c: Canvas, x: number, y: number): void {
  setOff(c, (layer) => stamp(layer, STAR_FLOWER, x - 2, y - 2), SHADE)
}

// ---------- Abobrinha: a bush of big leaves on thick pale stalks, long striped fruit lying out from its foot ----------

/** A leaf of the bush: x of its heart off the middle and y above the foot, where it points, size, tone. Back first. */
type BushLeaf = readonly [dx: number, up: number, deg: number, size: number, tone: number]
const COURGETTE_LEAVES: readonly BushLeaf[] = [
  [2, 35, -84, 11, -1],
  [-14, 31, -140, 11, 0],
  [16, 29, -36, 11, -1],
  [-20, 20, 176, 10, 1],
  [21, 18, 6, 10, 0],
  [-3, 22, -100, 10, 1],
]
/** The ripe fruit: where each starts, clear of the stalks, and where its flower end lies, art px off the foot. */
const COURGETTES: readonly (readonly [from: Pt, to: Pt])[] = [
  [
    [13, -7],
    [27, -2],
  ],
  [
    [-12, -5],
    [-26, 0],
  ],
]
/** How far across the courgette its light stripes run (-1 to 1), and half of each one's width. */
const COURGETTE_STRIPES = { at: [-0.5, 0.05, 0.6], half: 0.12 } as const

/** A courgette from its stalk to its flower end: a dark green rod with thin light stripes along it, `r` its half
 *  width. */
export function courgette(c: Canvas, from: Pt, to: Pt, r: number): void {
  setOff(
    c,
    (layer) => {
      tube(layer, from, to, r * 0.8, r, 'folha', { base: -2, range: 3, round: true, dither: false }, (x, y, t, s) => {
        const stripe = COURGETTE_STRIPES.at.some((at) => Math.abs(s - at) < COURGETTE_STRIPES.half)
        if (stripe && t > 0.08 && t < 0.92) put(layer, x, y, 'grama', s < 0 ? 2 : 0)
      })
      const deg = (Math.atan2(from[1] - to[1], from[0] - to[0]) * 180) / Math.PI
      tube(layer, toward(from, deg, r * 0.3), toward(from, deg, r * 1.5), r * 0.62, r * 0.5, 'grama', {
        base: 2,
        range: 2,
      })
    },
    SHADE,
  )
}

function courgetteBush(w: number, h: number, k: number, leaves: readonly BushLeaf[], flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = ([dx, up]: BushLeaf): Pt => [cx + dx * k, foot - up * k]
    for (const l of leaves) tube(c, [cx + l[0] * 0.16, foot], at(l), 1.6, 1.2, 'grama', { base: l[4] + 1, range: 2 })
    for (const l of leaves) vineLeaf(c, at(l), l[2], l[3] * k, l[4], 'folha', 0.86)
    if (!flowers) return
    squashFlower(c, cx - 8, foot - 6)
    squashFlower(c, cx + 9, foot - 7, true)
  })
}

function abobrinha(): Stage[] {
  const m = courgetteBush(62, 50, 1, COURGETTE_LEAVES)
  for (const [from, to] of COURGETTES) courgette(m, [31 + from[0], m.H - 3 + from[1]], [31 + to[0], m.H - 5 + to[1]], 4)
  squashFlower(m, 31 - 27, m.H - 7)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', courgetteBush(38, 28, 0.6, COURGETTE_LEAVES.slice(1))),
    stage('flor', 'Flor', courgetteBush(62, 50, 1, COURGETTE_LEAVES, true)),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Pepino: a vine up three canes that open like a fan, long dark cucumbers hanging clear of it ----------

/** The fan's canes: how far off the middle each one's top is, the heights of its two strings (shares), and the room
 *  over it for the top leaves (art px). */
const FAN = { half: 19, strings: [0.86, 0.5], room: 6 } as const
/** The vine's leaves: which cane (-1, 0, 1), how far up it, how far off it (art px), degrees, size, tone. Back first. */
type FanLeaf = readonly [cane: -1 | 0 | 1, up: number, off: number, deg: number, size: number, tone: number]
const CUCUMBER_LEAVES: readonly FanLeaf[] = [
  [0, 0.94, 0, -90, 8, 0],
  [-1, 0.9, 1, -110, 8, 1],
  [1, 0.88, -1, -70, 8, -1],
  [0, 0.68, -4, 200, 7.5, 0],
  [0, 0.6, 5, -20, 7.5, -1],
  [-1, 0.62, -3, 170, 8, 1],
  [1, 0.6, 3, 10, 8, 0],
  [0, 0.36, -4, 160, 7.5, 1],
  [0, 0.28, 5, 20, 7.5, 0],
]
/** The cucumbers: x off the middle, y above the foot of their stalk, length, how far their tips swing. */
const CUCUMBERS: readonly (readonly [dx: number, up: number, len: number, swing: number])[] = [
  [-10, 45, 14, -1],
  [10, 43, 14, 1],
  [-24, 32, 15, -1],
  [24, 31, 15, 1],
  [-1, 26, 14, 1],
  [-15, 20, 13, -1],
  [15, 19, 13, 1],
]
/** Half the width of a cucumber down its length, art px a step (0 at its stalk, 1 at its tip). */
const cucumberHalf = (t: number): number => (t < 0.1 ? 1 : t > 0.92 ? 1 : 2)

/** A cucumber hanging from (x, y): dark, warted, its tip paling. */
export function cucumber(c: Canvas, x: number, y: number, len: number, swing: number): void {
  setOff(
    c,
    (layer) => {
      put(layer, x, y - 2, 'grama', 2)
      put(layer, x, y - 1, 'grama', 1)
      for (let i = 0; i <= len; i++) {
        const t = i / len
        const px = Math.round(x + swing * t ** 2 * 2)
        const half = cucumberHalf(t)
        const pale = t > 0.8
        for (let dx = -half; dx <= half; dx++) {
          const light = dx < 0 ? (dx === -half ? 1 : 2) : dx === half ? -2 : 0
          put(layer, px + dx, y + i, pale ? 'grama' : 'folha-fria', (pale ? 1 : 0) + light)
        }
        // its warts, set by turns down the lit and the shaded side
        if (i % 3 === 1 && !pale) put(layer, px + (i % 2 ? -1 : 1), y + i, 'grama', i % 2 ? 3 : 1)
      }
    },
    SHADE,
  )
}

function cucumberFan(w: number, h: number, size: number, leaves: readonly FanLeaf[], flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const half = Math.min(FAN.half, w / 2 - 6)
    const at = (cane: number, up: number): Pt => [cx + cane * (3 + up * (half - 3)), foot - up * (foot - FAN.room)]
    for (const cane of [-1, 1, 0] as const) stake(c, at(cane, 0), at(cane, 1))
    for (const up of FAN.strings) line(at(-1, up), at(1, up), (x, y, k) => put(c, x, y, 'palha', k % 3 ? 1 : -1))
    for (const [cane, up, off, deg, k, tone] of leaves) {
      const [x, y] = at(cane, up)
      line([x, y], [x + off, y], (px, py) => put(c, px, py, 'folha-clara', 1))
      vineLeaf(c, [x + off, y], deg, k * size, tone, 'folha-clara', 0.84)
    }
    if (flowers) for (const [dx, up] of CUCUMBERS) starFlower(c, cx + dx, foot - up)
  })
}

function pepino(): Stage[] {
  const m = cucumberFan(64, 60, 1, CUCUMBER_LEAVES)
  for (const [dx, up, len, swing] of CUCUMBERS) cucumber(m, 32 + dx, m.H - 2 - up, len, swing)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 4)),
    stage('jovem', 'Jovem', cucumberFan(42, 36, 0.8, CUCUMBER_LEAVES.slice(5))),
    stage('flor', 'Flor', cucumberFan(64, 60, 1, CUCUMBER_LEAVES, true)),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Maxixe: a low mat of runners with small cut leaves, spiny pale eggs lying round its edge ----------

/** A runner's leaf: where its heart lies (shares of the half width and of the height), degrees, tone. Back first. */
type MatLeaf = readonly [u: number, v: number, deg: number, tone: number]
const GHERKIN_LEAVES: readonly MatLeaf[] = [
  [0.1, 1, -84, -1],
  [-0.42, 0.92, -118, 0],
  [0.56, 0.86, -52, -1],
  [-0.84, 0.6, -160, 1],
  [0.92, 0.54, -16, 0],
  [-0.16, 0.56, -104, 1],
  [0.36, 0.5, -60, 0],
  [-0.56, 0.24, 176, 1],
  [0.7, 0.18, 8, 0],
]
/** The ripe gherkins: x off the middle and y above the foot. Back ones first. */
const GHERKINS: readonly (readonly [dx: number, up: number])[] = [
  [-9, 11],
  [11, 10],
  [-23, 1],
  [23, 0],
]
/** A gherkin, a letter a px: a pale yellowish egg, its soft spines standing out round it and dotting it. */
const GHERKIN = {
  rows: [
    '......k......',
    '..s..kk...s..',
    '...sLLLLms...',
    '..LLLLLLMmm..',
    's.LLsLLLMmm.s',
    '.LLLsLLsMMmm.',
    '.LLLLLLsMMmm.',
    'sLLLLLLLMMmms',
    '.LLsLLLLMsmm.',
    '.LLsLLsLMsmm.',
    's.LLLLsLMmm.s',
    '..LLLLLMMmm..',
    '...sLLMMms...',
    '..s...s...s..',
  ],
  legend: {
    k: ['folha', 1],
    s: ['folha-clara', -1],
    L: ['grama', 3],
    M: ['grama', 2],
    m: ['grama', 1],
  },
} as const satisfies Stamp

/** Lays a gherkin with its middle at (x, y). */
export function gherkin(c: Canvas, x: number, y: number, flip = false): void {
  setOff(
    c,
    (layer) => {
      stamp(layer, GHERKIN, x - 6, y - 7, flip)
    },
    SHADE,
  )
}

function gherkinMat(
  w: number,
  h: number,
  size: number,
  leaves: readonly MatLeaf[],
  shade = 0,
  flowers = false,
): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = ([u, v]: MatLeaf): Pt => [cx + u * (w / 2 - size * 0.9), foot - 4 - v * (foot - 5 - size)]
    for (const l of leaves) line([cx, foot - 1], at(l), (x, y) => put(c, x, y, 'grama', l[3]))
    leaves.forEach((l, i) => {
      vineLeaf(c, at(l), l[2], size, l[3] - shade, 'folha', 0.7)
      if (flowers && i % 2 === 0) starFlower(c, Math.round(at(l)[0]) + 3, Math.round(at(l)[1]) - 3)
    })
  })
}

function maxixe(): Stage[] {
  // the leaves a tone darker under the pale fruit
  const m = gherkinMat(66, 30, 7.5, GHERKIN_LEAVES, 1)
  GHERKINS.forEach(([dx, up], i) => gherkin(m, 33 + dx, m.H - 7 - up, i % 2 === 1))
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', gherkinMat(38, 22, 6, GHERKIN_LEAVES.slice(3))),
    stage('flor', 'Flor', gherkinMat(66, 30, 7.5, GHERKIN_LEAVES, 0, true)),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'abobrinha',
    'Abobrinha',
    'Crop: courgette by stage (seed mound, sprout, young bush, big leaves with yellow flowers, long striped fruit lying out from the foot). One plant per plot tile.',
    abobrinha(),
    FLAT_CROP,
  ],
  [
    'pepino',
    'Pepino',
    'Crop: cucumber by stage (seed mound, sprout, young vine on a fan of canes, the vine in yellow flower, long dark cucumbers hanging). One plant per plot tile.',
    pepino(),
    FLAT_CROP,
  ],
  [
    'maxixe',
    'Maxixe',
    'Crop: West Indian gherkin by stage (seed mound, sprout, small mat, a mat of cut leaves in yellow flower, spiny pale eggs round it). One plant per plot tile.',
    maxixe(),
    FLAT_CROP,
  ],
]
