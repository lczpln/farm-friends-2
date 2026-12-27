/** Vine crops by stage, drawn at density 2: runners lying on the soil with leaves standing up from them. */
import type { Stage } from './crop-piece'
import { buriedStage, plant, seedStage, sprout, stage, stem, toward } from './fases-kit'
import { MOUND_FRONT, heavedSoil } from './heaved-soil'
import { type Pt, ball, canvas, leaf, line, put, tube } from './icon-kit'
import type { Canvas } from './painter'

/** How a vine crop's leaf is drawn: from its stalk end, pointing toward `deg`. */
type LeafPainter = (c: Canvas, at: Pt, deg: number, size: number, tone: number, family?: string) => void

interface Runner {
  /** where the runner ends, from the foot, in art px */
  to: Pt
  /** leaves along it (the first at a third of the way) */
  leaves: number
  /** a flower after the leaf of this index (none when undefined) */
  flowerAt?: number
}

/** Size shares a vine's leaves take in turn, so no two neighbours are the same stamp. */
const VINE_LEAF_SIZES = [1, 0.8, 1.15, 0.9, 1.05] as const

/** A runner along the soil from the foot to its end, waving a little, with leaves standing up from it. */
function runner(c: Canvas, foot: Pt, r: Runner, o: VineOptions, flowers: boolean): void {
  const end: Pt = [foot[0] + r.to[0], foot[1] + r.to[1]]
  const points: Pt[] = []
  line(foot, end, (x, y, k, n) => {
    const wave = Math.round(Math.sin((k / Math.max(n, 1)) * Math.PI * 2) * 0.8)
    points.push([x, y + wave])
  })
  for (const p of points) put(c, p[0], p[1], o.stemFamily, o.stemTone)
  const side = Math.sign(r.to[0]) || 1
  for (let i = 0; i < r.leaves; i++) {
    const at = points[Math.floor(((i + 1) / (r.leaves + 0.5)) * (points.length - 1))]!
    // leaning out the way the runner goes, each its own size and angle; every third one turned right over
    const turned = i % 3 === 2
    const deg = -90 + side * (25 + (i % 2) * 20) + (turned ? side * 40 : ((i * 13 + r.leaves) % 21) - 10)
    const size = o.size * VINE_LEAF_SIZES[(i + Math.round(Math.abs(r.to[0]))) % VINE_LEAF_SIZES.length]!
    const tone = (side < 0 ? 1 : -1) + (i % 2) + (turned ? 1 : 0)
    stem(c, at, toward(at, deg, 2), o.stemFamily, o.stemTone)
    o.leaf(c, toward(at, deg, 2), deg, size, tone)
    if (flowers && r.flowerAt === i) o.flower(c, at[0] + side * 2, at[1] - 2)
  }
}

interface VineOptions {
  leaf: LeafPainter
  size: number
  stemFamily: string
  stemTone: number
  flower: (c: Canvas, x: number, y: number) => void
}

/** A vine stage: runners out from the foot, leaves up from them, the mound over their start. */
function vine(w: number, h: number, runners: readonly Runner[], o: VineOptions, flowers = false): Canvas {
  return plant(w, h, (c, cx, foot) => {
    // the plant's own crown of leaves over the foot
    o.leaf(c, [cx, foot - 1], -100, o.size * 0.9, 1)
    for (const r of runners) runner(c, [cx, foot], r, o, flowers)
  })
}

/** A wide-open yellow flower of the squash family: five pointed petals round an orange heart. */
function squashFlower(c: Canvas, x: number, y: number): void {
  for (const [dx, dy, t] of [
    [0, -2, 2],
    [-2, -1, 2],
    [2, -1, 0],
    [-1, 1, 1],
    [1, 1, -1],
    [-1, -1, 2],
    [1, -1, 1],
    [0, 0, 1],
    [-1, 0, 2],
    [1, 0, 0],
  ] as const)
    put(c, x + dx, y + dy, 'milho', t)
  put(c, x, y - 1, 'laranja', 0)
}

// ---------- Melancia: deeply cut leaves, a striped melon on the soil ----------

/** A watermelon leaf: three narrow lobes. */
const melonLeaf: LeafPainter = (c, at, deg, size, tone) => {
  for (const [turn, k] of [
    [-40, 0.75],
    [40, 0.75],
    [0, 1],
  ] as const)
    leaf(c, at, toward(at, deg + turn, size * k), size * 0.45, 'folha', { base: tone, fullness: 0.6, shadow: 1 })
}

/** A striped watermelon lying on the soil: dark rind with wavy light stripes, lit on top. */
function melon(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, 'folha', { base: -1, range: 2, shadow: 1 })
  for (let x = Math.ceil(cx - rx) + 1; x < cx + rx - 1; x++) {
    for (let y = Math.ceil(cy - ry) + 1; y < cy + ry; y++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / ry
      if (u * u + v * v > 0.85) continue
      // stripes run round the melon from end to end, bowing with its curve
      const stripe = Math.round((x - cx) / 3 + v * v * u * 1.5 + Math.sin(y * 1.3) * 0.4)
      if (stripe % 2 === 0) put(c, x, y, 'grama', v < 0 ? 0 : -1)
    }
  }
  put(c, Math.round(cx - rx * 0.4), Math.round(cy - ry * 0.55), 'grama', 2) // glint
}

const MELON: VineOptions = {
  leaf: melonLeaf,
  size: 8,
  stemFamily: 'grama',
  stemTone: -1,
  flower: (c, x, y) => {
    put(c, x, y, 'milho', 2)
    put(c, x + 1, y, 'milho', 0)
    put(c, x, y - 1, 'milho', 1)
  },
}

/** Three runners for a canvas w x h: back left and back right along the iso diagonals, a short one to the left. */
const spread = (w: number, h: number, leaves: number, flowerAt?: number): Runner[] => [
  { to: [-w * 0.42, -h * 0.55], leaves, flowerAt },
  { to: [w * 0.42, -h * 0.4], leaves, flowerAt: flowerAt === undefined ? undefined : flowerAt + 1 },
  { to: [-w * 0.4, -2], leaves: Math.max(1, leaves - 1) },
]

export function melancia(): Stage[] {
  const rama = vine(40, 22, spread(40, 22, 2), MELON)
  const flor = vine(48, 26, spread(48, 26, 3, 0), MELON, true)
  const m = vine(52, 28, spread(52, 28, 3), MELON)
  melon(m, 33, m.H - 7, 10, 6.5)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('rama', 'Rama', rama),
    stage('flor', 'Flor', flor),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Abóbora: big round leaves, a yellow flower, a ribbed orange pumpkin ----------

const pumpkinLeaf: LeafPainter = (c, at, deg, size, tone) =>
  leaf(c, at, toward(at, deg, size), size * 1.05, 'folha', {
    base: tone,
    rib: 'grama',
    veins: 2,
    fullness: 1,
    shadow: 1,
  })

/** A ribbed pumpkin on the soil: lit lobes with dark grooves between them, a woody stalk on top. */
function pumpkin(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, 'laranja', { base: 0, range: 2, shadow: 1 })
  for (const k of [-0.55, 0, 0.55]) {
    // a groove bows outward with the pumpkin's curve
    for (let y = Math.ceil(cy - ry * 0.8); y < cy + ry * 0.85; y++) {
      const v = (y + 0.5 - cy) / ry
      const x = Math.round(cx + k * rx * Math.sqrt(Math.max(0, 1 - v * v)))
      put(c, x, y, 'laranja', -2)
    }
  }
  tube(c, [cx, cy - ry - 2], [cx + 1, cy - ry + 1], 1, 1, 'madeira', { base: 0, range: 1 })
}

const PUMPKIN: VineOptions = {
  leaf: pumpkinLeaf,
  size: 9,
  stemFamily: 'grama',
  stemTone: -1,
  flower: squashFlower,
}

export function abobora(): Stage[] {
  const rama = vine(42, 22, spread(42, 22, 2), PUMPKIN)
  const flor = vine(48, 26, spread(48, 26, 2, 0), PUMPKIN, true)
  const m = vine(52, 30, spread(52, 30, 2), PUMPKIN)
  pumpkin(m, 33, m.H - 8, 9, 7)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('rama', 'Rama', rama),
    stage('flor', 'Flor', flor),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Batata-doce: heart leaves on purple stems, the rose-purple root out of the soil ----------

const heartLeaf: LeafPainter = (c, at, deg, size, tone, family = 'folha') =>
  leaf(c, at, toward(at, deg, size), size * 0.95, family, { base: tone, rib: 'grama', fullness: 0.45, shadow: 1 })

/** The golden angle (radians): leaves placed by it fill the mat evenly with no rows. */
const GOLDEN_ANGLE = 2.39996

/**
 * The sweet potato's spreading leaves: `count` heart leaves overlapping over an oval `rx` x `ry` round the foot, each
 * at its own angle and size, the back ones darker, drawn back to front; a purple stem peeks under a few.
 */
function sweetPotatoLeaves(
  c: Canvas,
  cx: number,
  foot: number,
  rx: number,
  ry: number,
  count: number,
  dry: (i: number) => boolean = () => false,
): void {
  const leaves = Array.from({ length: count }, (_, i) => {
    const r = Math.sqrt((i + 0.5) / count)
    const a = i * GOLDEN_ANGLE
    const at: Pt = [cx + Math.cos(a) * rx * r, foot - 1 - ry - Math.sin(a) * ry * r]
    return { at, i, back: Math.sin(a) * r }
  }).sort((p, q) => p.at[1] - q.at[1])
  for (const { at, i, back } of leaves) {
    // each leaf leans out from the middle, turned its own way, lying low
    const deg = -90 + ((at[0] - cx) / rx) * 65 + (((i * 47) % 50) - 25)
    const size = 6 + ((i * 3) % 3)
    if (i % 3 === 0) stem(c, [at[0], at[1] + 2], toward([at[0], at[1] + 2], deg + 180, 3), 'uva', 0)
    heartLeaf(c, at, deg, size, (back > 0.3 ? -1 : 0) + (at[0] < cx ? 1 : 0), dry(i) ? 'palha' : 'folha')
  }
}

/** The growing sweet potato: its leaves on the common mound. */
const sweetPotatoMat = (w: number, h: number, rx: number, ry: number, count: number): Canvas =>
  plant(w, h, (c, cx, foot) => sweetPotatoLeaves(c, cx, foot, rx, ry, count))

/** The ripe sweet potato's mound (half its width, its height) and how far up it the vine leaves the soil, in art px. */
const SWEET_POTATO_MOUND = { half: 17, height: 8, crown: 5 } as const
/** Its two runners, lying out over the soil to both sides: broken lines off the crown (up is negative), and the leaves
 *  along them: where (0..1), degrees, size, yellow or not. */
const SWEET_POTATO_RUNNERS: readonly {
  path: readonly Pt[]
  leaves: readonly (readonly [t: number, deg: number, size: number, dry: boolean])[]
}[] = [
  {
    path: [
      [-3, 0],
      [-10, 1],
      [-17, 5],
      [-22, 6],
    ],
    leaves: [
      [0.42, -120, 8, false],
      [0.78, -80, 8, true],
      [1, -145, 8, false],
    ],
  },
  {
    path: [
      [3, 0],
      [10, 1],
      [16, 5],
      [22, 7],
    ],
    leaves: [
      [0.42, -60, 8, true],
      [0.74, -100, 8, false],
      [1, -40, 8, false],
    ],
  },
]

/** The point `t` (0..1) along a broken line. */
function alongPath(path: readonly Pt[], t: number): Pt {
  const at = Math.min(t, 0.999) * (path.length - 1)
  const [a, b] = [path[Math.floor(at)]!, path[Math.floor(at) + 1]!]
  const k = at - Math.floor(at)
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
}

/** The ripe sweet potato: a low, yellowing crown with runners lying over the raised, cracked soil that hides the
 *  roots. */
function ripeSweetPotato(): Stage {
  const c = canvas(60, 28)
  const crown: Pt = [c.W / 2, c.H - 1 - MOUND_FRONT - SWEET_POTATO_MOUND.crown]
  sweetPotatoLeaves(c, crown[0], crown[1], 12, 4, 11, (i) => i % 4 === 1)
  for (const { path, leaves } of SWEET_POTATO_RUNNERS) {
    const on = ([x, y]: Pt): Pt => [crown[0] + x, crown[1] + y]
    path.slice(1).forEach((to, i) => stem(c, on(path[i]!), on(to), 'uva', 0))
    for (const [t, deg, size, dry] of leaves)
      heartLeaf(c, on(alongPath(path, t)), deg, size, path[1]![0] < 0 && !dry ? 1 : 0, dry ? 'palha' : 'folha')
  }
  const soil = heavedSoil(c.W, c.H, SWEET_POTATO_MOUND.half, SWEET_POTATO_MOUND.height, 'leftLump')
  return buriedStage('maduro', 'Maduro', c, soil)
}

export function batataDoce(): Stage[] {
  const j = sweetPotatoMat(26, 16, 8, 3, 6)
  const rama = sweetPotatoMat(40, 22, 14, 5, 12)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('rama', 'Rama', rama),
    ripeSweetPotato(),
  ]
}
