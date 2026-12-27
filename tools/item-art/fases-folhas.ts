/** Low leafy crops by stage, drawn at density 2: morango, cenoura, rabanete, alface, couve, feijão, amendoim, batata. */
import type { Stage } from './crop-piece'
import {
  blade,
  blossom,
  bud,
  buriedStage,
  bush,
  fan,
  mound,
  plant,
  seedStage,
  sprout,
  stage,
  stalk,
  stem,
  toward,
  trifoliate,
  yellowing,
} from './fases-kit'
import { MOUND_FRONT, heavedSoil } from './heaved-soil'
import { type Pt, ball, canvas, leaf, line, nudge, paste, put, toneOf, tube } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Morango: a rosette of three-part leaves, white flowers, berries hanging over the edge ----------

/** The strawberry rosette: petioles from the crown out to leaves, back ones darker. */
function rosette(c: Canvas, cx: number, foot: number, spread: number, size: number): void {
  const leaves: readonly (readonly [number, number, number, number])[] = [
    [-spread, -size * 0.9, -1, -20],
    [spread, -size * 0.9, -1, 20],
    [0, -size * 1.5, 0, 0],
    [-spread * 0.6, -size * 0.3, 1, -10],
    [spread * 0.6, -size * 0.3, 1, 10],
  ]
  for (const [dx, dy, tone, turn] of leaves) {
    const tip: Pt = [cx + dx, foot - size + dy]
    stem(c, [cx, foot - 2], tip)
    trifoliate(c, tip, size, tone, turn)
  }
}

/** A ripe berry hanging from a short stalk: tapered, lit, seeded, a green cap. */
function berry(c: Canvas, x: number, y: number): void {
  for (let j = 0; j < 6; j++) {
    const w = j < 2 ? 2 : j < 4 ? 1.5 : j < 5 ? 1 : 0.5
    for (let i = Math.round(-w); i <= Math.round(w); i++) {
      put(c, x + i, y + j, 'fruta', toneOf([i / 2.2, (j - 2) / 4, 0.8], x + i, y + j, { base: 0, range: 2 }))
    }
  }
  put(c, x - 1, y + 2, 'milho', 1)
  put(c, x + 1, y + 3, 'milho', 0)
  put(c, x - 1, y, 'grama', 1)
  put(c, x, y - 1, 'grama', 0)
  put(c, x + 1, y, 'grama', -1)
}

export function morango(): Stage[] {
  const b = canvas(16, 12)
  mound(b, 8, 5)
  stalk(b, [8, 9], [6, 5])
  stalk(b, [8, 9], [10, 4])
  trifoliate(b, [6, 5], 4, 1, -15)
  trifoliate(b, [10, 4], 4, 0, 15)

  const grown = (w: number, h: number, spread: number, size: number) =>
    plant(w, h, (c, cx) => rosette(c, cx, h - 1, spread, size))
  const j = grown(28, 20, 8, 6)
  const f = grown(32, 23, 9, 7)
  for (const [x, y] of [
    [6, 10],
    [24, 8],
    [15, 12],
    [20, 15],
  ] as const)
    blossom(f, x, y)
  const m = grown(36, 26, 11, 7.5)
  for (const [x, y] of [
    [4, 17],
    [31, 16],
    [10, 20],
    [26, 20],
    [17, 18],
  ] as const)
    berry(m, x, y)
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Cenoura: feathery fronds, the orange shoulder showing when ripe ----------

/** Px along a carrot frond between its leaflets, read in turn, so they never fall in a regular zigzag. */
const FROND_STEPS = [3, 4, 2, 4, 3, 5] as const
/** A carrot leaflet: its length and width (art px) and how many degrees it leaves the petiole, out and up. */
/** Share of a frond's length above which its leaflets are a step lighter. */
const FROND_LIT_ABOVE = 0.7
const FROND_LEAFLET = { len: 4, width: 2.2, turn: 55 } as const

/**
 * A carrot frond: a thin petiole from `from` to `to` with small narrow leaflets angled out and up, alternating
 * sides, lit on the upper left; a leaflet crowns the tip. The gaps between them keep it fine and feathery.
 */
function frond(c: Canvas, from: Pt, to: Pt, tone: number): void {
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
  const leaflets: [Pt, number, number][] = []
  let next = 0
  line(from, to, (x, y, k, n) => {
    put(c, x, y, 'folha', tone)
    if (k < n * 0.3 || k < next) return
    const side = leaflets.length % 2 === 0 ? -1 : 1
    leaflets.push([[x, y], deg + side * FROND_LEAFLET.turn + (leaflets.length % 3) * 8, k / n])
    next = k + FROND_STEPS[leaflets.length % FROND_STEPS.length]!
  })
  leaflets.push([to, deg, 1])
  // the higher leaflets catch more light, so the tuft has volume
  for (const [at, d, up] of leaflets)
    leaf(c, at, toward(at, d, FROND_LEAFLET.len), FROND_LEAFLET.width, 'folha', {
      base: tone + 1 + (up > FROND_LIT_ABOVE ? 1 : 0),
      fullness: 0.6,
    })
}

/** A root's lit shoulder out of the soil, its leaf crown on top. */
function shoulder(c: Canvas, cx: number, top: number, rx: number, ry: number, family: string): void {
  ball(c, cx, top + ry, rx, ry, family, { base: 0, range: 2, cut: (_x, y) => y > c.H - 3, glint: [family, 2] })
}

export function cenoura(): Stage[] {
  const b = canvas(14, 12)
  mound(b, 7, 5)
  leaf(b, [7, 9], [3, 2], 2.5, 'grama', { base: 1 })
  leaf(b, [7, 9], [11, 3], 2.5, 'grama', { base: 0 })

  const j = plant(22, 20, (c, cx, foot) => {
    for (const [to, tone] of [
      [[4, 4], -1],
      [[18, 4], -1],
      [[11, 1], 0],
    ] as const)
      frond(c, [cx, foot], to, tone)
  })

  const m = plant(
    34,
    32,
    (c, cx, foot) => {
      for (const [to, tone] of [
        [[3, 12], -1],
        [[31, 12], -1],
        [[7, 3], 0],
        [[27, 3], 0],
        [[17, 0], 1],
      ] as const)
        frond(c, [cx, foot - 4], to, tone)
    },
    9,
  )
  shoulder(m, 17, 25, 6, 3.5, 'laranja')
  for (const x of [15, 16, 17, 18, 19]) put(m, x, 25, 'grama', x < 17 ? 0 : -1)
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Rabanete: a rosette of rough oval leaves, the pink root out of the soil ----------

const radishLeaf = (c: Canvas, from: Pt, to: Pt, tone: number) =>
  leaf(c, from, to, 6, 'folha', { base: tone, rib: 'grama', veins: 2, fullness: 0.9, shadow: 1 })

export function rabanete(): Stage[] {
  const j = plant(22, 16, (c, cx, foot) =>
    fan(
      c,
      [cx, foot],
      [
        { deg: -150, len: 7, width: 6, tone: 0, petiole: 3 },
        { deg: -30, len: 7, width: 6, tone: -1, petiole: 3 },
        { deg: -100, len: 8, width: 6, tone: 1, petiole: 3 },
        { deg: -70, len: 7, width: 6, tone: 0, petiole: 3 },
      ],
      'folha',
      { rib: 'grama', veins: 2, fullness: 0.9 },
    ),
  )
  const m = plant(
    30,
    28,
    (c, cx, foot) => bush(c, cx, foot - 5, { rx: 13, ry: 18, leaves: 6, len: 9, width: 6, draw: radishLeaf }),
    8,
  )
  shoulder(m, 15, 20, 5, 4.5, 'rabanete')
  for (const x of [13, 14, 15, 16, 17]) put(m, x, 20, 'grama', x < 15 ? 0 : -1)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Alface: a loose rosette that closes into a ruffled head ----------

/** A lettuce leaf: a broad round blade with a pale rib, its far edge ruffled with light (every other px a step
 *  paler round the tip, so the rim waves). */
function lettuceLeaf(c: Canvas, from: Pt, to: Pt, tone: number, width = 8): void {
  leaf(c, from, to, width, 'grama', { base: tone, rib: 'grama', fullness: 1.1, shadow: 1 })
  const deg = Math.atan2(to[1] - from[1], to[0] - from[0])
  for (let k = -3; k <= 3; k++) {
    const a = deg + k * 0.32
    const x = Math.round(
      from[0] + Math.cos(a) * Math.hypot(to[0] - from[0], to[1] - from[1]) * (1 - Math.abs(k) * 0.08),
    )
    const y = Math.round(
      from[1] + Math.sin(a) * Math.hypot(to[0] - from[0], to[1] - from[1]) * (1 - Math.abs(k) * 0.08),
    )
    // a 2 px wavy rim: the edge px and the one inside it
    put(c, x, y, 'grama', tone + (k % 2 === 0 ? 4 : 3))
    put(c, x - Math.round(Math.cos(a)), y - Math.round(Math.sin(a)), 'grama', tone + (k % 2 === 0 ? 3 : 2))
  }
}

/** A lettuce rosette's leaves, back to front: direction, length and width (shares of the size), tone. The outer
 *  ones lie low and dark, the heart's stand up lighter. */
const LETTUCE_ROSETTE: readonly (readonly [deg: number, len: number, width: number, tone: number])[] = [
  [-150, 0.95, 0.6, -4],
  [-30, 0.95, 0.6, -4],
  [-105, 0.9, 0.55, -3],
  [-70, 0.85, 0.55, -3],
  [-178, 0.9, 0.55, -3],
  [2, 0.9, 0.55, -4],
  [-125, 0.6, 0.5, 0],
  [-55, 0.6, 0.5, -1],
  [160, 0.7, 0.5, -1],
  [20, 0.7, 0.5, -1],
  [-90, 0.45, 0.55, 2],
]

/** How many of the rosette's leaves are the outer ring, and the directions of the dark gaps between them. */
const LETTUCE_OUTER = 6
const LETTUCE_GAPS = [-128, -88, -50, -165, -15] as const

/** The lettuce rosette round (cx, y): its leaves from LETTUCE_ROSETTE, `size` px long at most. */
function lettuceRosette(c: Canvas, cx: number, y: number, size: number, leaves = LETTUCE_ROSETTE.length): void {
  LETTUCE_ROSETTE.slice(0, leaves).forEach(([deg, len, width, tone], i) => {
    lettuceLeaf(c, [cx, y], toward([cx, y], deg, size * len), tone, size * width)
    // dark gaps between the outer leaves, so the rosette reads as leaves at game zoom
    if (i === LETTUCE_OUTER - 1)
      for (const g of LETTUCE_GAPS)
        line(toward([cx, y], g, size * 0.45), toward([cx, y], g, size * 0.9), (x, gy) => put(c, x, gy, 'folha', -3))
  })
}

export function alface(): Stage[] {
  const b = plant(
    16,
    12,
    (c, cx, foot) =>
      fan(
        c,
        [cx, foot],
        [
          { deg: -150, len: 5, width: 4, tone: 1 },
          { deg: -30, len: 5, width: 4, tone: 0 },
          { deg: -90, len: 6, width: 4, tone: 1 },
        ],
        'grama',
        { fullness: 1 },
      ),
    5,
  )
  const j = plant(24, 14, (c, cx, foot) => lettuceRosette(c, cx, foot - 2, 8, 6))
  const m = plant(30, 20, (c, cx, foot) => lettuceRosette(c, cx, foot - 3, 12), 9)
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Couve: a blue-green fan, then a bare stem with a crown of big leaves ----------

/** The kale crown: leaves set one above the other along the stem's top, the lower (older) ones wider and drooping. */
function kaleCrown(c: Canvas, top: Pt, size: number): void {
  const leaves: readonly (readonly [dy: number, deg: number, k: number, tone: number])[] = [
    [-1, -112, 0.8, 0],
    [-1, -62, 0.85, -1],
    [0, -150, 0.95, 1],
    [0, -28, 0.95, -1],
    [2, 160, 1, 0],
    [2, 18, 1, -2],
  ]
  for (const [dy, deg, k, tone] of leaves) {
    const at: Pt = [top[0], top[1] + dy]
    fan(c, at, [{ deg, len: size * k, width: size * k * 0.62, tone, petiole: 2 }], 'couve', {
      rib: 'grama',
      veins: 3,
      fullness: 0.9,
    })
  }
}

export function couve(): Stage[] {
  const j = plant(26, 18, (c, cx, foot) => kaleCrown(c, [cx, foot - 4], 8))
  const m = plant(
    40,
    30,
    (c, cx, foot) => {
      const top = foot - 7
      stalk(c, [cx, foot], [cx, top], 'grama', 0)
      for (let y = foot - 3; y > top; y -= 4) put(c, cx + 1, y, 'grama', 1) // scars of picked leaves
      kaleCrown(c, [cx, top], 13)
    },
    6,
  )
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'couve', 4)),
    stage('jovem', 'Jovem', j),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Feijão: heart leaves, then a bush of three-part leaves, lilac flowers, drying pods ----------

/** Where a low bush's leaves sit, laid by hand: across (-1 left .. 1 right), up (0 foot .. -1 top), tone. The back
 *  ones first, darker; the front ones last, lighter, so each leaf stays a shape of its own. */
const LEAF_SPRAY: readonly (readonly [u: number, v: number, tone: number])[] = [
  [-0.8, -0.55, -1],
  [0.8, -0.55, -1],
  [-0.3, -1, 0],
  [0.35, -0.95, 0],
  [-0.6, -0.15, 1],
  [0.6, -0.15, 0],
  [0, -0.45, 1],
]

type SprayLeaf = (c: Canvas, from: Pt, tip: Pt, tone: number, u: number, i: number) => void

/** The leaves of a low bush filling the canvas from its foot (cx, foot). */
function spray(c: Canvas, cx: number, foot: number, size: number, draw: SprayLeaf): void {
  const rx = c.W / 2 - size
  const ry = c.H - size * 1.6
  LEAF_SPRAY.forEach(([u, v, tone], i) => {
    const tip: Pt = [cx + u * rx, foot - size * 0.6 + v * ry]
    stem(c, [cx, foot], tip)
    draw(c, [cx, foot], tip, tone, u, i)
  })
}

/** A low bush: a stem from the foot to each LEAF_SPRAY place, a leaf drawn there by `draw` (i counts the leaves). */
function leafSpray(w: number, h: number, size: number, draw: SprayLeaf): Canvas {
  return plant(w, h, (c, cx, foot) => spray(c, cx, foot, size, draw))
}

/** Degrees each bean leaf is turned beyond its lean, so no leaf repeats the one beside it. */
const BEAN_TURNS = [12, -18, 24, -10, 6, -22, 16] as const

function beanBush(
  w: number,
  h: number,
  size: number,
  family: (i: number) => string,
  extra?: (c: Canvas, tip: Pt, i: number) => void,
): Canvas {
  return leafSpray(w, h, size, (c, _from, tip, tone, u, i) => {
    trifoliate(c, tip, size, tone + 1, u * 20 + BEAN_TURNS[i % BEAN_TURNS.length]!, family(i))
    extra?.(c, tip, i)
  })
}

/** A bean pod hanging from (x, y): a slim curved tube with the beans' bumps on its lit side. */
function pod(c: Canvas, x: number, y: number, family: string, tone: number, len = 6): void {
  tube(c, [x, y], [x + 0.5, y + len], 1.1, 0.9, family, { base: tone, range: 1, round: true })
  for (let k = 2; k < len - 1; k += 3) put(c, x - 1, y + k, family, tone + 2) // the beans inside
  put(c, x, y - 1, 'grama', -1) // its stalk
}

/** Bean pods hang in pairs: x, y of the pair's stalk. */
const BEAN_PODS: readonly Pt[] = [
  [9, 20],
  [23, 18],
  [15, 24],
]
/** A bean pod's length in art px: long and slim. */
const BEAN_POD_LENGTH = 9

export function feijao(): Stage[] {
  const b = plant(
    16,
    13,
    (c, cx, foot) => {
      stalk(c, [cx, foot], [cx, foot - 5])
      for (const [deg, tone] of [
        [-150, 1],
        [-30, 0],
      ] as const)
        leaf(c, [cx, foot - 5], toward([cx, foot - 5], deg, 6), 5, 'folha', { base: tone, rib: 'grama', fullness: 0.9 })
    },
    5,
  )
  // upright and taller than the other low crops, a mid green
  const j = beanBush(24, 28, 6, () => 'folha')
  const f = beanBush(
    28,
    34,
    7,
    () => 'folha',
    (c, tip, i) => {
      if (i % 2 === 0) return
      bud(c, Math.round(tip[0]) + 3, Math.round(tip[1]) + 1, 'flor', 1)
      put(c, Math.round(tip[0]) + 4, Math.round(tip[1]), 'flor', 2)
    },
  )
  const m = beanBush(32, 36, 7, (i) => (yellowing(i) ? 'palha' : 'folha'))
  for (const [x, y] of BEAN_PODS) {
    // tan green and straw, darker than the leaves round them
    pod(m, x, y, 'grama', -1, BEAN_POD_LENGTH)
    pod(m, x + 2, y + 1, 'palha', -2, BEAN_POD_LENGTH - 1)
  }
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Amendoim: a low clover bush, small yellow flowers, yellowing over the soil its pods raise ----------

/** A peanut leaf: two pairs of small oval leaflets on a short stalk. */
/** A peanut leaf at `tip`: two pairs of oval leaflets, the far pair at the tip, the near pair a little back. */
function peanutLeaf(c: Canvas, from: Pt, tip: Pt, tone: number, family = 'grama'): void {
  const deg = (Math.atan2(tip[1] - from[1], tip[0] - from[0]) * 180) / Math.PI
  for (const [back, side] of [
    [3, -1],
    [3, 1],
    [0, -1],
    [0, 1],
  ] as const) {
    const at = toward(tip, deg + 180, back)
    leaf(c, at, toward(at, deg + side * 52, 4.5), 3.4, family, { base: tone - 1, fullness: 0.9, shadow: 1 })
  }
}

/** The room a peanut leaf takes round its tip, in art px. */
const PEANUT_LEAF = 5

function peanutBush(
  w: number,
  h: number,
  family: (i: number) => string,
  extra?: (c: Canvas, tip: Pt, i: number) => void,
): Canvas {
  return leafSpray(w, h, PEANUT_LEAF, (c, from, tip, tone, _u, i) => {
    peanutLeaf(c, from, tip, tone, family(i))
    extra?.(c, tip, i)
  })
}

/** Which of the ripe peanut's leaves (LEAF_SPRAY) have turned yellow. */
const PEANUT_YELLOW: readonly number[] = [0, 2, 3, 4, 6]
/** The ripe peanut's mound (half its width, its height) and how far up it the bush stands, in art px. */
const PEANUT_MOUND = { half: 15, height: 7, crown: 4 } as const

/** The ripe peanut: a round, yellowing bush over the raised, cracked soil that hides the pods. */
function ripePeanut(): Stage {
  const [w, h] = [36, 17]
  const bushed = canvas(w, h + PEANUT_MOUND.crown + MOUND_FRONT)
  const tops = canvas(w, h)
  spray(tops, w / 2, h - 2, PEANUT_LEAF, (c, from, tip, tone, _u, i) =>
    peanutLeaf(c, from, tip, tone, PEANUT_YELLOW.includes(i) ? 'palha' : 'grama'),
  )
  paste(bushed, tops, 0, 0)
  const soil = heavedSoil(bushed.W, bushed.H, PEANUT_MOUND.half, PEANUT_MOUND.height, 'threeLumps')
  return buriedStage('maduro', 'Maduro', bushed, soil)
}

export function amendoim(): Stage[] {
  // low and wide, almost a mat, yellow green
  const j = peanutBush(32, 14, () => 'grama')
  const f = peanutBush(
    36,
    16,
    () => 'grama',
    (c, tip, i) => {
      if (i % 2 === 1) return
      bud(c, Math.round(tip[0]) + 2, Math.round(tip[1]) - 1, 'milho', 1)
    },
  )
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    ripePeanut(),
  ]
}

// ---------- Batata: a leafy bush, white flowers, yellow and fallen over the soil its potatoes raise ----------

/** A potato leaf: a blade with a pair of small leaflets below the tip. */
function potatoLeaf(c: Canvas, from: Pt, to: Pt, tone: number, family = 'folha'): void {
  leaf(c, from, to, 5, family, { base: tone, rib: family === 'palha' ? 'palha' : 'grama', fullness: 0.8, shadow: 1 })
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
  const at: Pt = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]
  for (const side of [-1, 1]) leaf(c, at, toward(at, deg + side * 70, 3.5), 3, family, { base: tone + 1, fullness: 1 })
}

function potatoBush(w: number, h: number, family: (i: number) => string): Canvas {
  return leafSpray(w, h, 7, (c, _from, tip, tone, u, i) => {
    const deg = -90 + u * 50
    potatoLeaf(c, toward(tip, deg + 180, 4), toward(tip, deg, 5), tone, family(i))
  })
}

/** A stem of the ripe potato, off the crown (up is negative): how high it still stands on its way, where its end has
 *  fallen, its leaves and whether they are still green. Back ones first. */
interface FallenStem {
  bend: Pt
  end: Pt
  leaves: number
  green?: boolean
}
const FALLEN_STEMS: readonly FallenStem[] = [
  { bend: [-3, -9], end: [-8, -11], leaves: 3, green: true },
  { bend: [4, -9], end: [10, -9], leaves: 3 },
  { bend: [-10, -8], end: [-18, 1], leaves: 4 },
  { bend: [10, -7], end: [18, 2], leaves: 4 },
  { bend: [1, -4], end: [2, -6], leaves: 1, green: true },
]
/** The ripe potato's mound (half its width, its height) and how far up it the stems leave the soil, in art px. */
const POTATO_MOUND = { half: 16, height: 8, crown: 6 } as const
/** Degrees a leaf hangs to each side of its fallen stem, and its length in art px. */
const FALLEN_LEAF = { turn: 40, len: 6.5 } as const

/** The point `t` (0..1) along a stem that rises to `bend` and falls to `end`. */
const alongStem = ({ bend, end }: FallenStem, t: number): Pt => [
  2 * t * (1 - t) * bend[0] + t * t * end[0],
  2 * t * (1 - t) * bend[1] + t * t * end[1],
]

/** The ripe potato: its tops yellow and fallen over the raised, cracked soil that hides the potatoes. */
function fallenPotato(): Stage {
  const c = canvas(48, 28)
  const crown: Pt = [c.W / 2, c.H - 1 - MOUND_FRONT - POTATO_MOUND.crown]
  const from = (p: Pt): Pt => [crown[0] + p[0], crown[1] + p[1]]
  for (const s of FALLEN_STEMS) {
    for (let t = 0; t < 1; t += 0.1)
      stem(c, from(alongStem(s, t)), from(alongStem(s, t + 0.1)), s.green ? 'grama' : 'palha', -2)
    for (let i = 0; i < s.leaves; i++) {
      const t = 0.4 + (0.6 * (i + 1)) / s.leaves
      const at = from(alongStem(s, Math.min(1, t)))
      const before = from(alongStem(s, t - 0.2))
      const deg = (Math.atan2(at[1] - before[1], at[0] - before[0]) * 180) / Math.PI
      const side = (i % 2 === 0 ? 1 : -1) * Math.sign(s.end[0])
      const tone = (s.end[0] < 0 ? 0 : -1) - (i % 2)
      potatoLeaf(c, at, toward(at, deg + side * FALLEN_LEAF.turn, FALLEN_LEAF.len), tone, s.green ? 'couve' : 'palha')
    }
  }
  return buriedStage('maduro', 'Maduro', c, heavedSoil(c.W, c.H, POTATO_MOUND.half, POTATO_MOUND.height, 'twoLumps'))
}

export function batata(): Stage[] {
  // darker and bluer than the bean and the peanut
  const j = potatoBush(28, 20, () => 'couve')
  const f = potatoBush(32, 24, () => 'couve')
  for (const [x, y] of [
    [8, 6],
    [16, 3],
    [24, 6],
    [12, 11],
    [21, 12],
  ] as const)
    blossom(f, x, y)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f),
    fallenPotato(),
  ]
}

// ---------- Cebola: a tuft of hollow blue-green tubes, the bulb's shoulder, tops bent over a round copper bulb ----------

/** The onion's skin: a copper brown, lit gold at the top left. */
const ONION_SKIN = 'madeira'
/** An onion leaf: degrees it rises (from -90 upright), length, droop and tone. */
type OnionLeaf = readonly [deg: number, len: number, droop: number, tone: number]
/** The tuft, back leaves first: upright tubes fanning a little. */
const ONION_TUFT: readonly OnionLeaf[] = [
  [-112, 1, 0.12, -1],
  [-70, 1, 0.15, -1],
  [-98, 0.9, 0.08, 0],
  [-84, 0.95, 0.1, 0],
  [-122, 0.75, 0.2, 1],
  [-58, 0.7, 0.22, 0],
  [-92, 0.65, 0.05, 1],
]
/** The ripe tops, fallen over to both sides, back ones first: they lie low and wide, the left ones longer and lower
 *  so the two sides never mirror. */
const ONION_FALLEN: readonly OnionLeaf[] = [
  [-135, 0.95, 0.75, -1],
  [-45, 1, 0.8, -1],
  [-165, 1.2, 0.6, 0],
  [-25, 0.75, 0.35, 0],
  [-178, 1.05, 0.45, 1],
  [-10, 0.65, 0.2, 0],
]
/** The onion leaves' width: thin tubes, 2 px (lit side, shaded side). */
const ONION_LEAF_WIDTH = 2

/** Onion leaves from (x, y), each `size` px long at length 1; `family(i)` colours leaf i. */
function onionLeaves(
  c: Canvas,
  at: Pt,
  leaves: readonly OnionLeaf[],
  size: number,
  family: (i: number) => string = () => 'couve',
): void {
  leaves.forEach(([deg, len, droop, tone], i) =>
    blade(c, at, deg, size * len, size * len * droop, ONION_LEAF_WIDTH + 1, family(i), tone + 1),
  )
}

/** The bulb's dome out of the soil: lit copper skin with the fine dry lines of its layers. */
function onionBulb(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, ONION_SKIN, {
    base: 0,
    range: 2,
    cut: (_x, y) => y > c.H - 2,
    glint: ['palha', 2],
  })
  // the skin's lines run from the neck down round the dome
  for (const dx of [-Math.round(rx * 0.5), Math.round(rx * 0.5)])
    for (let y = Math.round(cy - ry * 0.4); y <= cy + ry * 0.5; y++)
      nudge(c, cx + dx + (y > cy ? Math.sign(dx) : 0), y, -1)
}

export function cebola(): Stage[] {
  const b = plant(14, 14, (c, cx, foot) => onionLeaves(c, [cx, foot - 1], ONION_TUFT.slice(0, 3), 9), 5)
  const j = plant(20, 22, (c, cx, foot) => onionLeaves(c, [cx, foot - 1], ONION_TUFT, 17), 6)
  const u = plant(22, 26, (c, cx, foot) => onionLeaves(c, [cx, foot - 4], ONION_TUFT, 20), 8)
  onionBulb(u, 11, 22, 5, 3.5)
  const m = plant(
    46,
    22,
    (c, cx, foot) => onionLeaves(c, [cx, foot - 11], ONION_FALLEN, 18, (i) => (i % 2 ? 'palha' : 'grama')),
    9,
  )
  onionBulb(m, 23, 16, 6.5, 5.5)
  // the neck tapering up into the broken tops, dry straw
  for (const [x, y, t] of [
    [22, 10, 1],
    [23, 10, 0],
    [24, 10, -1],
    [22, 9, 1],
    [23, 9, -1],
    [23, 8, 0],
  ] as const)
    put(m, x, y, 'palha', t)
  return [
    seedStage(),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', j),
    stage('bulbo', 'Bulbo', u),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Algodão: a shrub of broad lobed leaves, cream flowers turning pink, open white bolls on a reddening bush ----------

/** A cotton leaf: a hand of three pointed lobes from the petiole's tip, the middle one longest and painted last. */
function cottonLeaf(c: Canvas, at: Pt, deg: number, size: number, tone: number, family: string): void {
  for (const [turn, k, shift] of [
    [-58, 0.8, 1],
    [58, 0.8, -1],
    [0, 1.1, 0],
  ] as const)
    leaf(c, at, toward(at, deg + turn, size * k), size * 0.62, family, {
      base: tone + shift,
      fullness: 0.45,
      shadow: 1,
    })
}

/** A leaf's family and how many tone steps it shifts (a reddening leaf is a darker red). */
type LeafLook = readonly [family: string, shift: number]
/** A deep green, darker than the potato's and the bean's bushes. */
const GREEN_LEAF: LeafLook = ['folha', -1]
/** The ripe shrub's turned leaves: a deep wine red, darker than any fruit, so they never read as fruit. */
const RED_LEAF: LeafLook = ['rabanete', -2]

/** The cotton shrub's leaf nodes, foot up: how far up the stalk (share), the side, the leaf's size (share of the
 *  biggest) and its tone. Leaves shrink toward the top, so the shrub is an upright cone. */
const COTTON_NODES: readonly (readonly [up: number, side: -1 | 1, size: number, tone: number])[] = [
  [0.08, -1, 1, 0],
  [0.2, 1, 1, -1],
  [0.38, -1, 0.9, 1],
  [0.5, 1, 0.9, 0],
  [0.66, -1, 0.8, 1],
  [0.76, 1, 0.75, 0],
]
/** Degrees a side leaf points: out and a little up. */
const COTTON_LEAF_DEG = { left: -140, right: -40 } as const
/** How steeply a side branch climbs: px up for each px out. */
const COTTON_BRANCH_RISE = 0.7

interface CottonShrub {
  c: Canvas
  /** where each side branch ends (flowers and bolls sit there), foot up, then the stalk's top */
  tips: Pt[]
}

/**
 * An upright cotton shrub: a stalk (green young, red-brown and woody later) with a lobed leaf at the end of a side
 * branch at each node, alternating sides, a leaf crowning it. Painted top first, so the lower (nearer) leaves lie over.
 */
function cottonShrub(
  w: number,
  h: number,
  nodes: number,
  size: number,
  stemFamily: string,
  look: (i: number) => LeafLook,
): CottonShrub {
  const tips: Pt[] = []
  const c = plant(w, h, (c, cx, foot) => {
    const top = Math.round(size * 0.9)
    stalk(c, [cx, foot], [cx, top], stemFamily, 0)
    const placed = COTTON_NODES.slice(0, nodes).map(([up, side, k, tone], i) => {
      const y = foot - (foot - top) * up - 2
      const reach = (w / 2 - size) * (1 - up * 0.45)
      const at: Pt = [cx + side * reach, y - reach * COTTON_BRANCH_RISE]
      return { i, from: [cx + (side > 0 ? 1 : 0), y] as Pt, at, side, k, tone }
    })
    for (const p of placed) tips.push(p.at)
    tips.push([cx, top])
    const [crownFamily, crownShift] = look(nodes)
    cottonLeaf(c, [cx, top + 2], -90, size * 0.8, 1 + crownShift, crownFamily)
    for (const p of [...placed].reverse()) {
      stem(c, p.from, p.at, stemFamily, -1)
      const [family, shift] = look(p.i)
      cottonLeaf(c, p.at, p.side < 0 ? COTTON_LEAF_DEG.left : COTTON_LEAF_DEG.right, size * p.k, p.tone + shift, family)
    }
  })
  return { c, tips }
}

/** A cotton flower's petals by branch: cream on a young flower, pink on one a day older. */
const COTTON_FLOWER_PETALS = ['algodao', 'rabanete', 'algodao', 'algodao', 'rabanete', 'algodao', 'algodao'] as const
/** An open boll's radius by branch, foot up then the top. */
const COTTON_BOLL_RADII = [3, 3, 3.2, 3, 3, 2.8, 3.2] as const

/** An open boll: a white puff of fibre in three locks, the dry brown bracts showing under it. */
function boll(c: Canvas, x: number, y: number, r: number): void {
  for (const dx of [-2, 0, 2]) put(c, x + dx, y + r - 0.5, 'madeira-escura', dx < 0 ? 0 : -1)
  ball(c, x, y, r, r * 0.85, 'algodao', { base: 1, range: 2, glint: ['algodao', 3] })
  nudge(c, x, y + 1, -2) // the seam between the locks
  nudge(c, x - 1, y - 1, -1)
}

/** The biggest cotton leaf by stage (art px): the shrub grows its leaves as it grows. */
const COTTON_LEAF_SIZE = { jovem: 6, flor: 7, maduro: 7 } as const

export function algodao(): Stage[] {
  const j = cottonShrub(22, 26, 4, COTTON_LEAF_SIZE.jovem, 'grama', () => GREEN_LEAF)
  const f = cottonShrub(30, 32, 6, COTTON_LEAF_SIZE.flor, 'madeira-escura', () => GREEN_LEAF)
  f.tips.forEach(([x, y], i) => blossom(f.c, x, y - 2, COTTON_FLOWER_PETALS[i]!, ['milho', 0]))
  // the ripe shrub reddens as it dries: one leaf in three turns
  const m = cottonShrub(32, 34, 6, COTTON_LEAF_SIZE.maduro, 'madeira-escura', (i) =>
    yellowing(i) ? RED_LEAF : GREEN_LEAF,
  )
  m.tips.forEach(([x, y], i) => boll(m.c, Math.round(x), Math.round(y) - 2, COTTON_BOLL_RADII[i]!))
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j.c),
    stage('flor', 'Flor', f.c),
    stage('maduro', 'Maduro', m.c),
  ]
}
