/** Crops grown for a hanging fruit, drawn at density 2: jiló, pimentão, berinjela, mamona. */
import { EGG, type LeafShape, broadLeaf } from './broad-leaf'
import { FLAT_CROP, RIPE_COLOUR } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { plant, seedStage, setOff, sprout, stage, stalk, toward } from './fases-kit'
import { type Pt, ball, leaf, line, nudge, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- The bush the jiló, the pepper and the eggplant share: a forked stem, broad leaves out from it ----------

/** A leaf of the bush: where its stalk ends (share of the half width and of the height), where it points, its size
 *  share and tone. Back ones first. */
type BushLeaf = readonly [u: number, v: number, deg: number, size: number, tone: number]
const BUSH_LEAVES: readonly BushLeaf[] = [
  [0.05, 0.8, -84, 0.95, -1],
  [-0.24, 0.72, -132, 1, 0],
  [0.3, 0.7, -40, 1, -1],
  [-0.42, 0.48, -172, 1.05, 0],
  [0.44, 0.46, -4, 1.05, -2],
  [-0.1, 0.58, -112, 0.85, 1],
  [0.14, 0.52, -58, 0.8, 0],
  [-0.34, 0.24, 162, 0.9, 1],
  [0.36, 0.22, 20, 0.9, -1],
]

/** The young plant's leaves, on the same stem. */
const YOUNG_LEAVES: readonly BushLeaf[] = [
  [0.02, 0.72, -86, 1, 0],
  [-0.2, 0.56, -146, 1, 1],
  [0.26, 0.54, -30, 1, -1],
  [-0.3, 0.26, 168, 0.8, 0],
  [0.34, 0.24, 14, 0.8, -1],
]

interface FruitBush {
  leaf: LeafShape
  /** the biggest leaf's length, art px, and its width for its length */
  size: number
  width: number
  family: string
  rib: readonly [family: string, tone: number]
  stemFamily: string
  /** px the leaves hang at their tips */
  bend: number
}

/** A fruit crop's bush, its biggest leaf `size` px long. */
function fruitBush(w: number, h: number, b: FruitBush, leaves = BUSH_LEAVES, size = b.size): Canvas {
  return plant(w, h, (c, cx, foot) => {
    const at = (u: number, v: number): Pt => [cx + (u * w) / 2, foot - v * (foot - size * 0.2)]
    const fork = at(0, 0.34)
    stalk(c, [cx, foot], fork, b.stemFamily, 0)
    for (const [u, v] of leaves) {
      const from: Pt = v < 0.4 ? [cx, at(0, v)[1] + 3] : fork
      line(from, at(u, v), (x, y) => {
        put(c, x, y, b.stemFamily, u < 0 ? 0 : -1)
        put(c, x, y + 1, b.stemFamily, -2)
      })
    }
    for (const [u, v, deg, k, tone] of leaves)
      broadLeaf(c, at(u, v), deg, size * k, size * k * b.width, b.leaf, b.family, {
        base: tone,
        rib: b.rib,
        bend: b.bend,
      })
  })
}

/** The bush before its first flower. */
const youngBush = (b: FruitBush): Canvas => fruitBush(28, 25, b, YOUNG_LEAVES, b.size * 0.8)

/** A fruit's green cap and stalk, hung from (x, y): three px wide, its points over the shoulders. */
function cap(c: Canvas, x: number, y: number, half: number): void {
  for (let dx = -half; dx <= half; dx++) put(c, x + dx, y, 'grama', dx < 0 ? 1 : -1)
  put(c, x - half, y + 1, 'grama', 0)
  put(c, x + half, y + 1, 'grama', -2)
  put(c, x, y + 1, 'grama', -1)
  put(c, x, y - 1, 'grama', 0)
  put(c, x + 1, y - 2, 'grama', -1)
}

/** A five-petal nightshade star, its yellow cone in the middle. */
function nightshadeFlower(c: Canvas, x: number, y: number, petal: string, tone: number): void {
  for (const [dx, dy, t] of [
    [0, -2, 1],
    [-2, -1, 1],
    [2, -1, 0],
    [-1, -1, 1],
    [0, -1, 1],
    [1, -1, 0],
    [-1, 0, 1],
    [1, 0, -1],
    [-1, 1, 0],
    [1, 1, -1],
  ] as const)
    put(c, x + dx, y + dy, petal, tone + t)
  put(c, x, y, 'milho', 1)
  put(c, x, y + 1, 'milho', -1)
}

// ---------- Jiló: an airy light green bush, small egg fruits, green with one turned orange ----------

const JILO_BUSH: FruitBush = {
  leaf: EGG,
  size: 12,
  width: 0.62,
  family: 'folha',
  rib: ['folha-clara', 2],
  stemFamily: 'folha-clara',
  bend: 2,
}

/** A jiló: a small upright egg, pale stripes at the shoulder, its cap on top. */
function jiloFruit(c: Canvas, x: number, y: number, family: string, tone: number): void {
  setOff(c, (layer) => {
    ball(layer, x + 0.5, y + 4, 3, 3.9, family, { base: tone, range: 2, glint: ['algodao', 1] })
    cap(layer, x, y, 1)
  })
}

/** The fruits of the ripe bush: x, y of the cap, family and tone. */
const JILO_FRUIT: readonly (readonly [number, number, string, number])[] = [
  [11, 20, 'grama', 2],
  [29, 19, 'laranja', 0],
  [20, 25, 'grama', 2],
  [32, 29, 'grama', 1],
  [9, 31, 'laranja', -1],
]

function jilo(): Stage[] {
  const f = fruitBush(40, 40, JILO_BUSH)
  for (const [x, y] of [
    [12, 21],
    [28, 20],
    [21, 27],
    [32, 30],
  ] as const)
    nightshadeFlower(f, x, y, 'algodao', 0)
  const m = fruitBush(42, 42, JILO_BUSH)
  for (const [x, y, family, tone] of JILO_FRUIT) jiloFruit(m, x, y, family, tone)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 4)),
    stage('jovem', 'Jovem', youngBush(JILO_BUSH)),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Pimentão: a dark glossy bush, big blocky lobed fruits, green then red ----------

const PEPPER_BUSH: FruitBush = {
  leaf: { half: EGG.half },
  size: 11,
  width: 0.62,
  family: 'pinho',
  rib: ['pinho', 3],
  stemFamily: 'grama',
  bend: 2,
}

/** A bell pepper, 11 px wide: two lobes with a dark groove between, a shine down the left one, the foot narrower than
 *  the shoulders ('W' shine, 'R' lit, 'r' its own tone, 's' shaded, 'd' deep; 'G', 'g' the green stalk and its star). */
const BELL_PEPPER: readonly string[] = [
  '....Gg.....',
  '....Gg.....',
  '.rrGGgg.ss.',
  'rRRrGgrrrss',
  'RWRrrdrrrsd',
  'RWRrrdrrrsd',
  'RWRrrdrrrsd',
  'rRrrrdrrssd',
  '.Rrrrdrrsd.',
  '.rrrrdrrsd.',
  '..rrs.dsd..',
  '...rs..d...',
]
const PEPPER_TONES: Readonly<Record<string, number>> = { R: 1, r: 0, s: -1, d: -3 }

/** Hangs a pepper with its stalk's top at (x, y). */
function bellPepper(
  c: Canvas,
  x: number,
  y: number,
  family: string,
  tone: number,
  shine: readonly [string, number],
): void {
  const left = x - Math.floor(BELL_PEPPER[0]!.length / 2)
  setOff(c, (layer) =>
    BELL_PEPPER.forEach((row, j) =>
      [...row].forEach((ch, i) => {
        if (ch === 'W') put(layer, left + i, y + j, shine[0], shine[1])
        else if (ch === 'G' || ch === 'g') put(layer, left + i, y + j, 'grama', ch === 'G' ? 2 : 0)
        else if (ch !== '.') put(layer, left + i, y + j, family, tone + PEPPER_TONES[ch]!)
      }),
    ),
  )
}

/** Where the pepper bush's fruits hang: the top of each stalk. */
const PEPPERS: readonly Pt[] = [
  [33, 14],
  [10, 15],
  [21, 24],
]

function pimentao(): Stage[] {
  const v = fruitBush(44, 41, PEPPER_BUSH)
  for (const [x, y] of PEPPERS) bellPepper(v, x, y, 'folha-clara', 1, ['grama', 3])
  const m = fruitBush(44, 41, PEPPER_BUSH)
  for (const [x, y] of PEPPERS) bellPepper(m, x, y, 'fruta', 0, ['algodao', 1])
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', youngBush(PEPPER_BUSH)),
    stage('verde', 'Verde', v),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Berinjela: soft grey-green leaves ribbed purple, lilac stars, long glossy purple fruits ----------

const EGGPLANT_BUSH: FruitBush = {
  leaf: EGG,
  size: 14,
  width: 0.72,
  family: 'folha-fria',
  rib: ['flor', -3],
  stemFamily: 'uva',
  bend: 3,
}

/** An eggplant hung from (x, y): a long drop, nearly black in its shade, one long shine down its lit side. */
function eggplant(c: Canvas, x: number, y: number, len: number): void {
  setOff(c, (layer) => {
    for (const [down, rx, ry] of [
      [0.68, 3.9, 0.34],
      [0.34, 2.8, 0.36],
      [0.62, 3.5, 0.34],
    ] as const)
      ball(layer, x + 0.5, y + len * down, rx, len * ry, 'uva', { base: -1, range: 2 })
    for (let j = Math.round(len * 0.3); j < len * 0.72; j++) put(layer, x - 2, y + j, 'flor', j < len * 0.55 ? 1 : -1)
    cap(layer, x, y, 2)
  })
}

const EGGPLANTS: readonly (readonly [number, number, number])[] = [
  [33, 19, 15],
  [12, 20, 16],
  [23, 26, 17],
]

function berinjela(): Stage[] {
  const f = fruitBush(46, 42, EGGPLANT_BUSH)
  for (const [x, y] of [
    [13, 23],
    [32, 22],
    [23, 29],
  ] as const)
    nightshadeFlower(f, x, y, 'flor', 1)
  const m = fruitBush(48, 46, EGGPLANT_BUSH)
  for (const [x, y, len] of EGGPLANTS) eggplant(m, x, y, len)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', youngBush(EGGPLANT_BUSH)),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Mamona: a tall red-stemmed shrub of star leaves, a spike of spiny red capsules ----------

/** The castor leaf's points: turn from its line (degrees) and length share. */
const CASTOR_POINTS: readonly (readonly [number, number])[] = [
  [-140, 0.55],
  [140, 0.55],
  [-96, 0.8],
  [96, 0.8],
  [-50, 0.95],
  [50, 0.95],
  [0, 1.05],
]

/** A castor leaf round its heart `at`: seven toothed points, pale ribs meeting at the red stalk. */
export function castorLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number, family = 'folha-fria'): void {
  for (const [turn, k] of CASTOR_POINTS)
    leaf(c, toward(at, deg + turn, -1), toward(at, deg + turn, size * k), size * 0.46, family, {
      base: tone,
      fullness: 0.72,
      shadow: 1,
    })
  for (const [turn, k] of CASTOR_POINTS)
    line(at, toward(at, deg + turn, size * k * 0.7), (x, y) => put(c, x, y, 'grama', tone + 1))
  put(c, at[0], at[1], 'fruta', 0)
}

/** The castor's leaves: where each heart sits (share of the half width and height), where it points, size, tone. */
const CASTOR_LEAVES: readonly BushLeaf[] = [
  [0.45, 0.8, -35, 0.85, -1],
  [-0.5, 0.74, -150, 0.95, 0],
  [0.58, 0.46, 10, 1, -1],
  [-0.56, 0.38, 170, 1, 1],
]

/** A spiny capsule: a round lump with points all round. */
function capsule(c: Canvas, x: number, y: number, r: number, tone: number): void {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2
    put(c, x + Math.cos(a) * (r + 1), y + Math.sin(a) * (r + 1), 'fruta', tone + (Math.sin(a) < 0 ? 1 : -1))
  }
  ball(c, x + 0.5, y + 0.5, r, r, 'fruta', { base: tone, range: 2, shadow: 1 })
  for (const [dx, dy] of [
    [-1, 0],
    [1, 1],
    [0, -2],
  ] as const)
    nudge(c, x + dx, y + dy, 1)
}

/** The spike's capsules, foot up: x off the stalk, y down from its top, radius. */
const CASTOR_SPIKE: readonly (readonly [number, number, number])[] = [
  [-4, 17, 2.6],
  [4, 15, 2.6],
  [0, 13, 2.8],
  [-4, 10, 2.5],
  [4, 8, 2.4],
  [0, 5, 2.3],
]

/** The spines that stand clear of the ripe spike, one from each outer side: which capsule, and its angle (degrees). */
const CASTOR_SPINES: readonly (readonly [capsule: number, deg: number])[] = [
  [0, 165],
  [0, 120],
  [1, 20],
  [1, 65],
  [3, 200],
  [4, -25],
  [5, -125],
  [5, -60],
]

function castor(w: number, h: number, count: number, size: number, top: number): Canvas {
  return plant(w, h, (c, cx, foot) => {
    for (let y = foot; y >= top; y--) {
      put(c, cx - 1, y, 'tijolo', 1)
      put(c, cx, y, 'tijolo', 0)
      put(c, cx + 1, y, 'tijolo', -2)
      if ((foot - y) % 9 === 8) for (const dx of [-1, 0, 1]) put(c, cx + dx, y, 'tijolo', -2) // the joints
    }
    const leaves = CASTOR_LEAVES.slice(CASTOR_LEAVES.length - count)
    const at = (u: number, v: number): Pt => [cx + (u * w) / 2, foot - v * (foot - size * 0.4)]
    for (const [u, v] of leaves)
      line([cx, at(0, v)[1] + 5], at(u, v), (x, y) => {
        put(c, x, y, 'fruta', -1)
        put(c, x, y + 1, 'fruta', -3)
      })
    for (const [u, v, deg, k, tone] of leaves) castorLeaf(c, at(u, v), deg, size * k, tone)
  })
}

function mamona(): Stage[] {
  const j = castor(34, 30, 2, 10, 10)
  castorLeaf(j, [17, 10], -90, 9, 0)
  const f = castor(46, 50, 4, 12, 12)
  // the young spike: small pale flowers with red tips
  for (let i = 0; i < 6; i++) {
    const [x, y] = [23 + (i % 2 ? 2 : -2), 14 - i * 2]
    ball(f, x, y, 2, 1.8, 'grama', { base: 1, range: 2 })
    put(f, x, y - 1, 'rabanete', 1)
  }
  const m = castor(48, 62, 4, 13, 18)
  for (const [dx, dy, r] of CASTOR_SPIKE) capsule(m, 24 + dx, 4 + dy, r, 0)
  for (const [i, deg] of CASTOR_SPINES) {
    const [dx, dy, r] = CASTOR_SPIKE[i]!
    const from: Pt = [24.5 + dx, 4.5 + dy]
    line(toward(from, deg, r - 0.5), toward(from, deg, r + 2), (x, y) => put(m, x, y, 'fruta', dy < 12 ? 1 : 0))
  }
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-fria', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'jilo',
    'Jiló',
    'Crop: jiló (scarlet eggplant) by stage (seed mound, sprout, young bush, bush in white flower, small egg fruits, green and turning orange). One plant per plot tile.',
    jilo(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
  [
    'pimentao',
    'Pimentão',
    'Crop: bell pepper by stage (seed mound, sprout, young dark bush, green peppers, big blocky red peppers). One plant per plot tile.',
    pimentao(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
  [
    'berinjela',
    'Berinjela',
    'Crop: eggplant by stage (seed mound, sprout, young bush, bush in lilac flower with purple-ribbed leaves, long glossy purple fruits). One plant per plot tile.',
    berinjela(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
  [
    'mamona',
    'Mamona',
    'Crop: castor by stage (seed mound, sprout, young shrub, tall red-stemmed shrub of star leaves with a pale flower spike, spike of spiny red capsules). One plant per plot tile.',
    mamona(),
    [...FLAT_CROP, RIPE_COLOUR],
  ],
]
