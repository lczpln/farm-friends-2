/** Tall crops by stage, drawn at density 2: girassol, milho, tomate, mandioca, cana, café. */
import type { Stage } from './crop-piece'
import {
  type Stamp,
  blade,
  blossom,
  bud,
  buriedStage,
  fan,
  mound,
  plant,
  seedMound,
  seedStage,
  sprout,
  stage,
  stalk,
  stamp,
  stem,
  toward,
} from './fases-kit'
import { MOUND_FRONT, heavedSoil } from './heaved-soil'
import { type LeafOptions, type Pt, ball, canvas, leaf, line, put, tube } from './icon-kit'
import type { Canvas } from './painter'

/** The ripe sunflower's height: the most a drawn piece may be (one ground tile, 64 art px). */
const GIRASSOL_HEIGHT = 64

// ---------- Girassol: a bowed thick stalk, heart leaves each hung its own way, a closed bud, the big open head ----------

/** Leaf tones: lit rim, light, body, shade, core; the rib a pale green. */
const LEAF_LEGEND = {
  H: ['folha', 2],
  L: ['folha', 1],
  m: ['folha', 0],
  d: ['folha', -1],
  D: ['folha', -2],
  r: ['grama', 1],
} as const

/** Where a bowed stalk is at height y: it curves over by `lean` px toward its top. */
function stalkX(cx: number, foot: number, top: number, lean: number, y: number): number {
  const t = (foot - y) / Math.max(1, foot - top)
  return Math.round(cx + lean * t * t)
}

/** A thick stalk (3 px: lit, body, shade) from the foot up to `top`, bowing over by `lean` px at the top. */
function thickStalk(c: Canvas, cx: number, foot: number, top: number, lean = 0, family = 'grama'): void {
  for (let y = foot; y >= top; y--) {
    const x = stalkX(cx, foot, top, lean, y)
    put(c, x - 1, y, family, 1)
    put(c, x, y, family, 0)
    put(c, x + 1, y, family, -2)
  }
}

/** Petal tones of the bud's tip. */
const PETAL_LEGEND = { P: ['milho', 2], p: ['milho', 1], q: ['milho', 0], Q: ['milho', -1], Z: ['milho', -2] } as const

/** Petal lengths round the head (art px past the disc), uneven like a real flower. */
const PETAL_LENGTHS = [5, 4, 6, 4, 5, 3, 5, 6, 4, 5, 3, 6, 4, 5] as const
/** How narrow the head looks across: it is turned a little to the right of the camera. */
const HEAD_TURN = 0.84

/** One petal from the disc's rim outward at angle `a` (radians), lit by where it points. */
function petal(c: Canvas, cx: number, cy: number, r: number, a: number, len: number, tone: number): void {
  const out = (d: number): Pt => [cx + Math.cos(a) * d * HEAD_TURN, cy + Math.sin(a) * d]
  const toLight = -Math.cos(a + Math.PI / 4) // 1 toward the upper left
  leaf(c, out(r - 1), out(r + len), 3, 'milho', { base: tone + Math.round(toLight * 0.8), fullness: 0.6 })
}

/** The open head: a back row of darker petals, a front row of uneven petals in two tones, the seeded disc. */
function sunflowerHead(c: Canvas, cx: number, cy: number, r = 6): void {
  const n = PETAL_LENGTHS.length
  for (let i = 0; i < n; i++) petal(c, cx, cy, r, ((i + 0.5) / n) * 2 * Math.PI, PETAL_LENGTHS[(i + 5) % n]! - 1, -2)
  for (let i = 0; i < n; i++) petal(c, cx, cy, r, (i / n) * 2 * Math.PI + 0.12, PETAL_LENGTHS[i]!, i % 3 === 0 ? -1 : 0)
  ball(c, cx + 1, cy, r * HEAD_TURN, r * 0.95, 'madeira-escura', { base: -1, range: 2, dither: false })
  for (let y = Math.round(cy - r + 3); y <= cy + r - 3; y += 2)
    for (let x = Math.round(cx - r + 4) + (y % 4 === 0 ? 0 : 2); x <= cx + r - 4; x += 4) {
      put(c, x, y, 'madeira', -2)
      put(c, x + 1, y, 'madeira', -2)
    }
  // the disc's sheen on its upper left
  for (const [dx, dy] of [
    [-3, -3],
    [-2, -3],
    [-3, -2],
  ] as const)
    put(c, cx + dx, cy + dy, 'madeira', 0)
}

/** The closed bud: a green ball wrapped in pointed sepals, yellow showing at the tip. */
const BUD: Stamp = {
  rows: ['...pP...', '..pPPq..', '.HLqpdm.', 'HLLmmmdd', 'LLmmmmdD', '.Lmmmdd.', '..mddD..', '...dD...'],
  legend: { ...LEAF_LEGEND, ...PETAL_LEGEND },
}

/** A sunflower leaf, from the foot up: its side, its size (shrinking up the stalk), how many degrees it hangs below
 *  level, and whether it is turned to show its paler underside. */
interface SunLeaf {
  side: -1 | 1
  size: number
  hang: number
  under?: boolean
}
const SUNFLOWER_LEAVES: readonly SunLeaf[] = [
  { side: -1, size: 13, hang: 32 },
  { side: 1, size: 12, hang: 16 },
  { side: -1, size: 11, hang: 10, under: true },
  { side: 1, size: 10, hang: 36 },
  { side: -1, size: 8, hang: 22 },
  { side: 1, size: 7, hang: 6 },
]

/** How a heart leaf's two lobes sit at its petiole: degrees off the leaf's line, length and width as shares of it. */
const HEART_LOBE = { turn: 42, len: 0.42, width: 0.42 } as const

/** A broad heart leaf hanging out and down from `at`: two round lobes at the petiole, behind, then the blade with its
 *  point at the tip; the rib pale, the right side a step darker, an underside paler. */
function heartLeaf(c: Canvas, at: Pt, deg: number, size: number, family: string, o: LeafOptions): void {
  for (const side of [-1, 1]) {
    const tip = toward(at, deg + side * HEART_LOBE.turn, size * HEART_LOBE.len)
    leaf(c, at, tip, size * HEART_LOBE.width, family, { base: (o.base ?? 0) - 1, fullness: 0.6 })
  }
  leaf(c, at, toward(at, deg, size), size * 0.85, family, o)
}

/** The sunflower stalk with its first `count` leaves, sized by `scale`; returns where the stalk's top is. */
function sunflowerStalk(c: Canvas, cx: number, foot: number, top: number, count: number, lean: number, scale = 1): Pt {
  thickStalk(c, cx, foot, top, lean)
  const every = (foot - top - 6) / count
  SUNFLOWER_LEAVES.slice(0, count).forEach((l, i) => {
    const y = Math.round(foot - 5 - i * every - (i % 2) * 2)
    const x = stalkX(cx, foot, top, lean, y)
    const size = Math.round(l.size * scale)
    const at: Pt = [x + l.side * 2, y]
    stem(c, [x, y], at, 'grama', 0)
    heartLeaf(c, at, l.side < 0 ? 180 - l.hang : l.hang, size, l.under ? 'grama' : 'folha', {
      base: l.under ? -1 : l.side < 0 ? 0 : -1,
      rib: l.under ? 'folha' : 'grama',
      veins: 3,
      fullness: 0.7,
      shadow: 1,
    })
  })
  return [stalkX(cx, foot, top, lean, top), top]
}

export function girassol(): Stage[] {
  const j = plant(26, 26, (c, cx, foot) => {
    const [x] = sunflowerStalk(c, cx, foot, 4, 3, 1, 0.75)
    stamp(c, { rows: ['.HH.', 'HLLm', 'LLmd', '.md.'], legend: LEAF_LEGEND }, x - 2, 0) // the top's young leaves
  })
  const b = plant(30, 46, (c, cx, foot) => {
    const [x] = sunflowerStalk(c, cx, foot, 8, 5, 2)
    stamp(c, BUD, x - 4, 0)
  })
  const m = plant(36, GIRASSOL_HEIGHT, (c, cx, foot) => {
    const [x, y] = sunflowerStalk(c, cx, foot, 20, 6, 3)
    sunflowerHead(c, x + 1, y - 8)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('botao', 'Botão', b),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Milho: blades laid one by one up a jointed stalk, the tassel, green ears in their husks ----------

/** A corn blade, from the foot up: its side, how many degrees it rises at the sheath, its length and droop (shares
 *  of the plant's height and of its length), and `cross` when it arches back over the stalk. */
interface CornBlade {
  side: -1 | 1
  rise: number
  len: number
  droop: number
  cross?: boolean
}
const CORN_BLADES: readonly CornBlade[] = [
  { side: -1, rise: 14, len: 0.5, droop: 0.75 },
  { side: 1, rise: 32, len: 0.44, droop: 0.6 },
  { side: -1, rise: 42, len: 0.42, droop: 0.72 },
  { side: 1, rise: 20, len: 0.5, droop: 0.88 },
  { side: -1, rise: 30, len: 0.34, droop: 0.6 },
  { side: 1, rise: 68, len: 0.36, droop: 1.1, cross: true },
  { side: 1, rise: 48, len: 0.28, droop: 0.5 },
  { side: -1, rise: 58, len: 0.22, droop: 0.42 },
]
/** Art px between the nodes of a corn stalk. */
const CORN_NODE = 7
/** The ripe plant's one drying blade: the lowest, shorter, a pale tan green. */
const DRY_BLADE = { len: 0.7, family: 'grama', tone: 2 } as const

/** How a corn plant has dried: not at all, its lowest blade (ripe milho), or every blade and the stalk (ripe popcorn
 *  corn, left standing to dry). */
type CornDry = false | 'lowest' | 'all'
/** The fully dried plant: straw blades, a step apart so the leaves still read one by one. */
const STRAW_BLADE = { family: 'palha', lit: 0, shade: -2 } as const

interface CornLook {
  /** how the plant has dried */
  dry?: CornDry
  /** blades this many times their length (a young plant is all blade) */
  reach?: number
  /** a stocky plant (popcorn corn): a 4 px stalk and broader blades */
  stout?: boolean
}
/** Blade width at the sheath (art px): milho's, and a stout plant's. */
const CORN_BLADE_WIDTH = { plain: 5, stout: 6 } as const

/** The corn stalk and its first `count` blades, spread up the stalk. Returns the top. */
function cornPlant(c: Canvas, cx: number, foot: number, height: number, count: number, look: CornLook = {}): number {
  const { dry = false, reach = 1, stout = false } = look
  const top = foot - height
  const straw = dry === 'all'
  const family = straw ? STRAW_BLADE.family : 'grama'
  thickStalk(c, cx, foot, top, 0, family)
  if (stout) for (let y = foot; y >= top + 3; y--) put(c, cx + 2, y, family, -3) // a fourth, shaded column
  for (let y = foot - 6; y > top + 2; y -= CORN_NODE)
    for (const dx of [-1, 0, 1]) put(c, cx + dx, y, straw ? 'palha' : 'grama', (dx < 1 ? -1 : -3) - (straw ? 1 : 0)) // nodes
  const blades = CORN_BLADES.slice(0, count).map((b, i) => ({ ...b, i }))
  // blades that cross the stalk go last, over it
  for (const b of [...blades.filter((b) => !b.cross), ...blades.filter((b) => b.cross)]) {
    const y = Math.round(foot - 5 - (b.i * (height - 10)) / count - (b.i % 3))
    const dried = dry === 'lowest' && b.i === 0
    const len = Math.max(7, height * b.len * reach * (dried ? DRY_BLADE.len : 1))
    const toward = b.cross ? -b.side : b.side
    blade(
      c,
      [cx + (b.side > 0 && stout ? 2 : b.side), y],
      toward < 0 ? -180 + b.rise : -b.rise,
      len,
      len * b.droop,
      stout ? CORN_BLADE_WIDTH.stout : CORN_BLADE_WIDTH.plain,
      straw ? STRAW_BLADE.family : dried ? DRY_BLADE.family : 'grama',
      straw ? (b.side < 0 ? STRAW_BLADE.lit : STRAW_BLADE.shade) : dried ? DRY_BLADE.tone : b.side < 0 ? 0 : -1,
    )
  }
  return top
}

/** The tassel: golden branches spraying out and down from the stalk's top, uneven (the stalk at column 5). */
const TASSEL: Stamp = {
  rows: [
    '.....P....',
    '..q..P....',
    '.q...Pq...',
    'q...qP.qq.',
    'Q..q.P...q',
    '..Q..P...Q',
    '.Q...P....',
    '.....P....',
  ],
  legend: { P: ['milho', 1], q: ['palha', 1], Q: ['palha', -1] },
}
/** The ripe plant's tassel: dried to a tan brown, the harvest signal seen from afar. */
const TASSEL_RIPE: Stamp = {
  rows: TASSEL.rows,
  legend: { P: ['palha', -1], q: ['madeira', 1], Q: ['madeira', -1] },
}
function tassel(c: Canvas, cx: number, top: number, s = TASSEL): void {
  stamp(c, s, cx - 5, top - s.rows.length + 1)
}

/** An ear leaning out from the stalk, its husk opened down the front so the yellow kernels show, a tuft of dry silk at
 *  its tip (its foot at the bottom, towards the stalk). */
const EAR: Stamp = {
  rows: [
    '.ss.....',
    'sSs.....',
    '.kYk....',
    'kYkYy...',
    'hkYkyH..',
    'hYkYyH..',
    'hhYkyGH.',
    '.hkYyGH.',
    '.hLhygGH',
    '..hLgGGH',
    '..hhgGGH',
    '...hgGH.',
    '....gGG.',
    '.....GG.',
  ],
  legend: {
    s: ['madeira', 1],
    S: ['madeira', -2],
    k: ['milho', 1],
    Y: ['milho', -1],
    y: ['milho', -2],
    h: ['folha', 2],
    L: ['grama', 1],
    g: ['folha', 0],
    G: ['folha', -1],
    H: ['folha', -2],
  },
}
/** The ripe plant's big ear, its husk open lower. */
const EAR_BIG: Stamp = {
  rows: [
    '..ss......',
    '.sSsS.....',
    '..sSs.....',
    '..kYk.....',
    '.kYkYy....',
    '.YkYky....',
    '.kYkYyy...',
    'hYkYkYyH..',
    'hkYkYkyHH.',
    'hhYkYkyGH.',
    '.hkYkYyGH.',
    '.hhYkYyGGH',
    '.hLkYkygGH',
    '..hhYkygGH',
    '..hLhYygGH',
    '..hLLhggGH',
    '...hLggGGH',
    '...hhgGGH.',
    '....hgGGH.',
    '.....gGG..',
    '......GGG.',
  ],
  legend: EAR.legend,
}
function ear(c: Canvas, x: number, y: number, side: number, s = EAR): void {
  const w = s.rows[0]!.length
  stamp(c, s, x - Math.floor(w / 2) + side * 5, y - s.rows.length + 1, side > 0)
}

export function milho(): Stage[] {
  const j = plant(34, 26, (c, cx, foot) => {
    cornPlant(c, cx, foot, 20, 3, { reach: 1.5 })
  })
  const p = plant(40, 64, (c, cx, foot) => tassel(c, cx, cornPlant(c, cx, foot, 52, 8)))
  const m = plant(40, 64, (c, cx, foot) => {
    tassel(c, cx, cornPlant(c, cx, foot, 52, 8, { dry: 'lowest' }), TASSEL_RIPE)
    ear(c, cx - 1, foot - 12, -1)
    ear(c, cx + 1, foot - 24, 1, EAR_BIG)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('pendao', 'Pendao', p),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Milho-pipoca: a shorter corn, left standing until it dries to straw, short deep orange-red ears ----------

/** The popcorn plant's heights (art px): shorter than milho's 52, so the two read apart in a field. */
const PIPOCA_HEIGHT = { jovem: 14, pendao: 40 } as const
/** Blades shorter than milho's, so the stocky plant keeps a tidy silhouette. */
const PIPOCA_REACH = { jovem: 1.25, grown: 0.85 } as const
/** Blades on the grown plant: one fewer than milho. */
const PIPOCA_BLADES = 7

/** A ripe popcorn ear: short and plump, its straw husk peeled down, the deep orange-red kernels in a checker (its foot
 *  at the bottom middle). */
const EAR_PIPOCA: Stamp = {
  rows: ['..kk..', '.gKKr.', 'kKKKKr', 'jjjjrr', 'kKKKKr', 'jjjjrr', 'kKKKKr', 'jjjjrr', '.kKKr.', 'hhhHHG', '.hH.G.'],
  legend: {
    g: ['laranja', 2],
    k: ['laranja', 0],
    K: ['fruta', 0],
    j: ['fruta', -1],
    r: ['fruta', -2],
    h: ['palha', 1],
    H: ['palha', -1],
    G: ['palha', -2],
  },
}

export function milhoPipoca(): Stage[] {
  const j = plant(30, 22, (c, cx, foot) => {
    cornPlant(c, cx, foot, PIPOCA_HEIGHT.jovem, 3, { reach: PIPOCA_REACH.jovem, stout: true })
  })
  const p = plant(36, 54, (c, cx, foot) =>
    tassel(
      c,
      cx,
      cornPlant(c, cx, foot, PIPOCA_HEIGHT.pendao, PIPOCA_BLADES, { reach: PIPOCA_REACH.grown, stout: true }),
    ),
  )
  const m = plant(36, 54, (c, cx, foot) => {
    tassel(
      c,
      cx,
      cornPlant(c, cx, foot, PIPOCA_HEIGHT.pendao, PIPOCA_BLADES, {
        dry: 'all',
        reach: PIPOCA_REACH.grown,
        stout: true,
      }),
      TASSEL_RIPE,
    )
    ear(c, cx - 1, foot - 10, -1, EAR_PIPOCA)
    ear(c, cx + 1, foot - 19, 1, EAR_PIPOCA)
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'grama', 4)),
    stage('jovem', 'Jovem', j),
    stage('pendao', 'Pendao', p),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Tomate: a bush, then tied to a stake: yellow flowers, green fruit, ripe red fruit ----------

/** A tomato leaf: a blade with small leaflets in pairs along it. */
function tomatoLeaf(c: Canvas, from: Pt, to: Pt, tone: number): void {
  stem(c, from, to)
  const deg = (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI
  for (const t of [0.45, 0.8]) {
    const at: Pt = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
    for (const side of [-1, 1])
      leaf(c, at, toward(at, deg + side * 65, 4.5), 4, 'folha', {
        base: tone + (side < 0 ? 1 : 0),
        fullness: 0.7,
        shadow: 1,
      })
  }
  leaf(c, to, toward(to, deg - 20, 5), 4.5, 'folha', { base: tone + 1, fullness: 0.7, shadow: 1 })
}

/** The staked tomato: a stake taller than the plant, branches tied up it, leaves out both sides. */
function stakedTomato(w: number, h: number): { c: Canvas; branches: Pt[] } {
  const branches: Pt[] = []
  const c = plant(w, h, (cv, cx, foot) => {
    tube(cv, [cx + 1, foot], [cx + 1, 1], 1.2, 1, 'madeira', { base: 0, range: 1 })
    stalk(cv, [cx, foot], [cx - 1, 6], 'grama', 0)
    for (let y = foot - 5, i = 0; y > 6; y -= 5, i++) {
      const side = i % 2 === 0 ? -1 : 1
      const to: Pt = [cx + side * (w / 2 - 4 - (i % 3)), y - 7 + (i % 2) * 2]
      tomatoLeaf(cv, [cx, y], to, side < 0 ? 0 : -1)
      branches.push([cx + side * (w / 4), y - 1])
      put(cv, cx + 1, y, 'algodao', -1) // the tie on the stake
    }
  })
  return { c, branches }
}

export function tomate(): Stage[] {
  const j = plant(20, 18, (c, cx, foot) =>
    fan(
      c,
      [cx, foot],
      [
        { deg: -140, len: 7, width: 5, tone: 0, petiole: 2 },
        { deg: -40, len: 7, width: 5, tone: -1, petiole: 2 },
        { deg: -90, len: 8, width: 5, tone: 1, petiole: 3 },
      ],
      'folha',
      { rib: 'grama', veins: 2 },
    ),
  )
  const f = stakedTomato(30, 44)
  for (const [x, y] of f.branches) bud(f.c, x, y + 2, 'milho', 1)
  const v = stakedTomato(32, 46)
  for (const [x, y] of v.branches) {
    // a dark ring first, so the pale green fruit stands off the leaves
    ball(v.c, x, y + 3, 3.4, 3.2, 'folha', { base: -2, range: 0 })
    ball(v.c, x, y + 3, 2.6, 2.4, 'grama', { base: 2, range: 2, glint: ['algodao', 0] })
  }
  const m = stakedTomato(32, 46)
  m.branches.forEach(([x, y], i) => {
    ball(m.c, x, y + 3, 2.6, 2.4, 'fruta', { base: 0, range: 2, glint: ['fruta', 3] })
    if (i % 2 === 0) ball(m.c, x + 3, y + 5, 2.2, 2, 'fruta', { base: -1, range: 2 })
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha', 4)),
    stage('jovem', 'Jovem', j),
    stage('flor', 'Flor', f.c),
    stage('verde', 'Verde', v.c),
    stage('maduro', 'Maduro', m.c),
  ]
}

// ---------- Mandioca: a stem cutting, a woody shrub with hand-shaped leaves on red stalks ----------

/** A cassava leaf's leaflets: turn from the petiole's line (degrees) and length share. */
const CASSAVA_LEAFLETS: readonly (readonly [number, number])[] = [
  [-78, 0.62],
  [76, 0.58],
  [-46, 0.88],
  [50, 0.84],
  [-16, 1],
  [18, 0.96],
]
/** How far a leaflet's tip hangs, as a share of its length: they are long and limp. */
const CASSAVA_HANG = 0.5
/** Tone steps the cassava leaves sit above the base tones: light enough to part from the tilled soil. */
const CASSAVA_LIFT = 1

/** A cassava leaf: long narrow leaflets radiating from a red petiole's tip and hanging, a blue green. */
function palmLeaf(
  c: Canvas,
  at: Pt,
  deg: number,
  size: number,
  tone: number,
  petiole = size * 0.5,
  family = 'couve',
): void {
  const tip = toward(at, deg, petiole)
  line(at, tip, (x, y) => {
    put(c, x, y, 'fruta', -1)
  })
  for (const [turn, k] of CASSAVA_LEAFLETS) {
    const from = toward(tip, deg + turn, 1)
    const [ex, ey] = toward(tip, deg + turn, size * k)
    const end: Pt = [ex, ey + size * k * CASSAVA_HANG]
    leaf(c, from, end, 2.4, family, {
      base: tone + CASSAVA_LIFT + (turn < 0 ? 0 : -1),
      rib: family,
      fullness: 0.55,
      shadow: 1,
    })
  }
  put(c, tip[0], tip[1], 'fruta', 0) // where the leaflets meet
}

/** A knotty woody stem from `from` to `to`, 3 px, with a leaf scar every few px. */
function woodyStem(c: Canvas, from: Pt, to: Pt): void {
  line(from, to, (x, y, k) => {
    put(c, x - 1, y, 'madeira', 1)
    put(c, x, y, 'madeira', 0)
    put(c, x + 1, y, 'madeira', -2)
    if (k % CASSAVA_SCAR === CASSAVA_SCAR - 1) put(c, x + 1, y, 'madeira-escura', -1)
  })
}
/** Art px between the leaf scars of a cassava stem. */
const CASSAVA_SCAR = 4

/** A cassava shrub's leaves up its stem below the fork: share of the way down to the foot, side, dry on the ripe one. */
type StemLeaf = readonly [down: number, side: -1 | 1, dry?: boolean]
const CASSAVA_GREEN: readonly StemLeaf[] = [
  [0.3, -1],
  [0.52, 1],
]
/** The ripe shrub: its lower leaves yellow and hang. */
const CASSAVA_RIPE: readonly StemLeaf[] = [
  [0.1, 1, true],
  [0.32, -1, true],
  [0.58, 1, true],
]

/**
 * The cassava shrub from its foot (cx, foot): a woody stem forking unevenly near the top (the left arm longer and
 * higher), a leaf at each branch tip and leaves out along the stem, the lower ones darker; `size` is a leaflet's length.
 */
function cassava(c: Canvas, cx: number, foot: number, size: number, fork: boolean, below = CASSAVA_GREEN): void {
  const top: Pt = [cx, Math.round(size * 1.2)]
  const forkAt: Pt = [cx + 1, Math.round(top[1] + (foot - top[1]) * 0.32)]
  woodyStem(c, [cx, foot], fork ? forkAt : top)
  const tips: Pt[] = fork
    ? [
        [cx - Math.round(c.W * 0.24), top[1]],
        [cx + Math.round(c.W * 0.14), top[1] + 7],
      ]
    : [top]
  if (fork) for (const t of tips) woodyStem(c, forkAt, t)
  // the leaves along the stem first (behind), then the crown
  for (const [down, side, dry] of fork ? below : below.slice(0, 1)) {
    const y = Math.round(forkAt[1] + (foot - forkAt[1]) * down)
    const tone = dry ? side * -1 : -2
    palmLeaf(c, [cx, y], side < 0 ? 200 : -25, size * 0.8, tone, undefined, dry ? 'palha' : 'couve')
  }
  tips.forEach((t, i) => palmLeaf(c, t, -90 + (i === 0 ? -30 : 20) * (fork ? 1 : 0), size, i === 0 ? 0 : -1))
  if (fork) palmLeaf(c, [forkAt[0], forkAt[1] - 2], -80, size * 0.8, -1)
}

const cassavaPlant = (w: number, h: number, size: number, fork: boolean): Canvas =>
  plant(w, h, (c, cx, foot) => cassava(c, cx, foot, size, fork))

/** The ripe shrub: its roots stay in the soil they raise. */
function ripeCassava(): Stage {
  const [w, h] = [48, 64]
  const c = canvas(w, h)
  cassava(c, w / 2, h - 1 - MOUND_FRONT - CASSAVA_CROWN, 12, true, CASSAVA_RIPE)
  return buriedStage('madura', 'Madura', c, heavedSoil(w, h, 18, 9, 'threeLumps'))
}
/** Art px from the mound's front up to where the cassava stands on it. */
const CASSAVA_CROWN = 6

export function mandioca(): Stage[] {
  const maniva = seedMound()
  tube(maniva, [9, 4], [9, 0], 1.2, 1.2, 'madeira', { base: 0, range: 1 })
  put(maniva, 9, 2, 'madeira', -2)
  const b = plant(14, 14, (c, cx, foot) => {
    tube(c, [cx, foot], [cx, foot - 5], 1.2, 1.2, 'madeira', { base: 0, range: 1 })
    palmLeaf(c, [cx, foot - 5], -90, 5, 0, 1)
  })
  return [
    stage('semente', 'Maniva', maniva),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', cassavaPlant(30, 30, 10, false)),
    stage('crescida', 'Crescida', cassavaPlant(42, 50, 11, true)),
    ripeCassava(),
  ]
}

// ---------- Cana: a cutting laid in the soil, a clump of round jointed canes, ripe canes purple with a wax bloom ----------

/** Px between the canes' feet in a clump: wide enough for soil to show between them. */
const CANE_GAP = 6
/** Px between a cane's joints, read in turn from a different start on each cane, so no two canes line up: few
 *  joints, so each stays visible at game zoom. */
const CANE_JOINTS = [10, 8, 11, 9, 12] as const
/** A cane's tones across its 4 px, from the lit left to the shaded right: it reads round. */
const CANE_ROUND = [1, 0, -1, -2] as const

/** A round cane 4 px wide from its foot up to `top`, leaning `lean` px at the top and narrowing at its tip, its
 *  joints uneven: each a 2 px dark ring with a pale wax line under it. Returns its joints from the top down. */
function cane(
  c: Canvas,
  x: number,
  foot: number,
  top: number,
  lean: number,
  family: string,
  base: number,
  turn: number,
): Pt[] {
  const at = (y: number) => Math.round(x + (lean * (foot - y)) / Math.max(1, foot - top))
  for (let y = foot; y >= top; y--) {
    const tip = y - top < 3 // the last px narrow to the leaf sheath
    CANE_ROUND.forEach((t, k) => !(tip && (k === 0 || k === 3)) && put(c, at(y) - 1 + k, y, family, base + t))
  }
  const joints: Pt[] = []
  let y = foot - 7 - ((turn * 3) % 5) // each cane's first joint at its own height
  for (let j = turn; y > top + 3; j++) {
    const cx = at(y)
    CANE_ROUND.forEach((t, k) => {
      put(c, cx - 1 + k, y, family, base + t - 2) // the joint's ring, 2 px
      put(c, cx - 1 + k, y - 1, family, base + t - 1)
      put(c, cx - 1 + k, y + 1, 'algodao', t > 0 ? 0 : -1) // the pale wax line under it
    })
    joints.unshift([cx, y])
    y -= CANE_JOINTS[j % CANE_JOINTS.length]!
  }
  return joints
}

/** The blades of a cane's crown: degrees they rise from level toward their side (negative: the other side), length
 *  and droop as shares of the plant's height and of the length. Long thin blades in a fountain, drooping past. */
const CANE_CROWN: readonly (readonly [rise: number, len: number, droop: number])[] = [
  [28, 0.5, 0.72],
  [55, 0.42, 0.78],
  [-48, 0.34, 0.8],
  [80, 0.2, 0.3],
]

/** One cane of a clump: x offset from the middle, height share, lean, and the joint pattern's start. */
interface CaneAt {
  dx: number
  height: number
  lean: number
}
const CANE_CLUMP: readonly CaneAt[] = [
  { dx: 0, height: 1, lean: 1 },
  { dx: -1, height: 0.86, lean: -3 },
  { dx: 1, height: 0.8, lean: 3 },
  { dx: -2, height: 0.66, lean: -4 },
  { dx: 2, height: 0.72, lean: 4 },
]

/** A clump of `count` canes, the middle tallest, long blades arching from each top; a ripe clump is purple and its
 *  lower leaves hang dry. */
function caneClump(w: number, h: number, count: number, ripe: boolean): Canvas {
  return plant(
    w,
    h,
    (c, cx, foot) => {
      const canes = CANE_CLUMP.slice(0, count).sort((a, b) => Math.abs(b.dx) - Math.abs(a.dx)) // the outer ones behind
      const reach = foot - Math.round(h * 0.28)
      for (const [i, k] of canes.entries()) {
        const x = cx + k.dx * CANE_GAP - 1
        const top = foot - Math.round(reach * k.height)
        const joints = cane(c, x, foot, top, k.lean, ripe ? 'uva' : 'grama', ripe ? 1 : -1, i * 2)
        const tx = Math.round(x + k.lean)
        const side = k.dx < 0 || (k.dx === 0 && i % 2 === 0) ? -1 : 1
        if (ripe) {
          // a dry leaf: a broad straw strip hanging from a lower joint down along the cane
          const j = joints[Math.min(joints.length - 1, 1)]
          if (j)
            leaf(c, [j[0] + 1 + side * 2, j[1]], [j[0] + 1 + side * 3, j[1] + h * 0.28], 2.2, 'palha', { base: -1 })
        }
        // lower blades leave from the joints below the crown, thin, drooping down the clump's side
        joints.slice(1, 3).forEach(([jx, jy], n) => {
          const dir = n % 2 === 0 ? side : -side
          const l = h * (0.3 - n * 0.06)
          blade(c, [jx + 1 + dir * 2, jy], dir < 0 ? -160 : -20, l, l * 0.8, 2, 'grama', dir < 0 ? 0 : -1)
        })
        // the crown: each blade springs from the sheath at the cane's tip, the far ones a step darker
        CANE_CROWN.forEach(([rise, len, droop], b) => {
          const dir = rise < 0 ? -side : side
          const l = h * len * (b === 3 ? 1 + ((i * 5) % 3) * 0.35 : 1) // the upright blade's height varies: an uneven top
          const from: Pt = [tx + 1 + dir, top + 1 + b]
          blade(
            c,
            from,
            dir < 0 ? -180 + Math.abs(rise) : -Math.abs(rise),
            l,
            l * droop,
            b === 0 ? 3 : 2,
            'grama',
            dir < 0 ? 1 : -1,
          )
        })
      }
    },
    Math.max(6, (count * CANE_GAP) / 2 + 2),
  )
}

export function cana(): Stage[] {
  const tolete = seedMound()
  tube(tolete, [4, 3], [14, 3], 1.4, 1.4, 'palha', { base: 0, range: 1 })
  for (const x of [7, 11]) put(tolete, x, 3, 'palha', -2)
  const b = plant(
    14,
    14,
    (c, cx, foot) => {
      blade(c, [cx - 1, foot - 1], -105, 9, 1, 2, 'grama', 1)
      blade(c, [cx + 1, foot - 1], -70, 8, 2, 2, 'grama', -1)
    },
    5,
  )
  return [
    stage('semente', 'Tolete', tolete),
    stage('broto', 'Broto', b),
    stage('jovem', 'Jovem', caneClump(40, 28, 2, false)),
    stage('crescida', 'Crescida', caneClump(60, 50, 4, false)),
    stage('madura', 'Madura', caneClump(72, 64, 5, true)),
  ]
}

// ---------- Café: a seedling, then a shrub with tiers of glossy leaves, white flowers, red cherries ----------

/** Art px between a coffee shrub's tiers of branches. */
const COFFEE_TIER = 7
/** Px the coffee trunk leans at its top. */
const COFFEE_LEAN = 2
/** The branches in turn, left and right per tier: reach share and px of extra droop at the tip. */
const COFFEE_BRANCHES: readonly { reach: number; droop: number }[] = [
  { reach: 0.85, droop: 0 },
  { reach: 1, droop: 1 },
  { reach: 1.15, droop: 4 },
  { reach: 0.75, droop: 0 },
  { reach: 0.95, droop: 2 },
  { reach: 0.9, droop: 0 },
  { reach: 1.05, droop: 1 },
]
/** The leader's young leaves: direction, length, tone. */
const COFFEE_LEADER: readonly (readonly [deg: number, len: number, tone: number])[] = [
  [-128, 4, 1],
  [-78, 5, 0],
  [-104, 3, 2],
]
/** Where along a branch (share of its reach) a pair of leaves grows, the node where flowers and cherries cluster. */
const COFFEE_NODES = [0.15, 0.5, 0.88] as const

/** The coffee shrub: a dark trunk with tiers of branches drooping a little, each with pairs of glossy leaves at its
 *  nodes, the shrub an oval narrow at the top; returns the nodes, where flowers and cherries cluster. */
function coffeeShrub(w: number, h: number): { c: Canvas; spots: Pt[] } {
  const spots: Pt[] = []
  const c = plant(w, h, (cv, cx, foot) => {
    const tiers = Math.floor((h - 10) / COFFEE_TIER)
    const top = foot - 5 - (tiers - 1) * COFFEE_TIER - 3
    // the trunk leans a little, so the shrub is no cone round a pole
    const trunkAt = (y: number) => Math.round(cx + (COFFEE_LEAN * (foot - y)) / (foot - top))
    tube(cv, [cx, foot], [trunkAt(top), top], 1.1, 0.8, 'madeira-escura', { base: 0, range: 1 })
    for (let i = tiers - 1; i >= 0; i--) {
      const y = foot - 5 - i * COFFEE_TIER
      const reach = (w / 2 - 4) * Math.sqrt(Math.max(0.15, 1 - ((i + 0.5) / tiers - 0.3) ** 2 * 2.2))
      const tx = trunkAt(y)
      for (const side of [-1, 1]) {
        const dark = side < 0 ? 0 : -1
        // each branch its own length and droop: the outline breaks, one branch hangs long
        const k = COFFEE_BRANCHES[(i * 2 + (side + 1) / 2) % COFFEE_BRANCHES.length]!
        const r = reach * k.reach
        const end: Pt = [tx + side * r, y + 2 + k.droop]
        stem(cv, [tx, y], end, 'madeira-escura', 0)
        COFFEE_NODES.forEach((t, n) => {
          const at: Pt = [tx + side * r * t, y + (2 + k.droop) * t * t]
          // a pair of leaves at the node, rising and hanging; the inner node only hangs one, so the branch shows
          if (n > 0)
            leaf(cv, at, [at[0] + side * 3, at[1] - 5], 3.4, 'pinho', {
              base: dark + 1,
              rib: 'grama',
              fullness: 0.6,
              shadow: 1,
            })
          leaf(cv, at, [at[0] + side * 4, at[1] + 3], 3.2, 'pinho', { base: dark + 1, fullness: 0.6, shadow: 1 })
          put(cv, Math.round(at[0] + side * 2), Math.round(at[1] - 3), 'folha', 2) // the gloss
          if (i < tiers - 1 && n === 1) spots.push([Math.round(at[0]), Math.round(at[1])])
        })
      }
    }
    // the leader: a small uneven tuft of young leaves
    const lx = trunkAt(top)
    for (const [deg, len, tone] of COFFEE_LEADER)
      leaf(cv, [lx, top], toward([lx, top], deg, len), 2.8, 'folha', { base: tone, fullness: 0.6 })
  })
  return { c, spots }
}

/** Where a cluster's cherries sit, tight along the branch under its node. */
const COFFEE_CLUSTER: readonly Pt[] = [
  [-2, 1],
  [0, 1],
  [2, 1],
  [-1, 3],
  [1, 3],
]

/** A cluster of coffee cherries at a node: three round berries, lit on the upper left; `ripe` picks red over green. */
function cherries(c: Canvas, x: number, y: number, family: string): void {
  for (const [dx, dy] of COFFEE_CLUSTER) ball(c, x + dx, y + dy, 1.3, 1.3, family, { base: 0, range: 2, dither: false })
}

export function cafe(): Stage[] {
  const muda = plant(14, 16, (c, cx, foot) => {
    stem(c, [cx, foot], [cx, foot - 9], 'grama', 0)
    for (const y of [foot - 4, foot - 9])
      for (const side of [-1, 1])
        leaf(c, [cx, y], [cx + side * 4, y - 4], 2.6, 'pinho', { base: side < 0 ? 2 : 1, fullness: 0.6 })
  })
  const j = coffeeShrub(26, 30)
  const f = coffeeShrub(34, 42)
  f.spots.forEach(([x, y]) => blossom(f.c, x, y + 1, 'algodao', ['algodao', 0]))
  const m = coffeeShrub(36, 44)
  m.spots.forEach(([x, y], i) => cherries(m.c, x, y, i % 4 === 3 ? 'laranja' : 'fruta'))
  return [
    seedStage(),
    stage('muda', 'Muda', muda),
    stage('jovem', 'Jovem', j.c),
    stage('flor', 'Flor', f.c),
    stage('maduro', 'Maduro', m.c),
  ]
}
