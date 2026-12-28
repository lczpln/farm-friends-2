/** Crops grown for leaves and heads, drawn at density 2: brocolis, ora-pro-nobis. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { plant, seedMound, seedStage, sprout, stage, stalk } from './fases-kit'
import { type Pt, ball, line, put } from './icon-kit'
import type { Canvas } from './painter'

// ---------- Brócolis: long blue-green leaves round a thick pale stalk, a big bumpy dark green head ----------

/** A broccoli leaf: long, waved at the edge, a wide pale midrib. */
const BROCCOLI_LEAF: LeafShape = {
  half: (t) => ovate(0.6, 0.6)(t) * (1 - 0.12 * Math.abs(Math.sin(t * 14))),
  veins: [
    [0.25, 0.5],
    [0.5, 0.76],
  ],
}
/** Its leaves round the stalk: degrees, length share, tone. Back ones first. */
export const BROCCOLI_LEAVES: readonly (readonly [deg: number, len: number, tone: number])[] = [
  [-112, 0.95, -1],
  [-66, 0.95, -2],
  [-146, 1.05, 0],
  [-34, 1.05, -1],
  [-168, 0.95, 1],
  [-14, 0.86, -1],
]

export function broccoliLeaves(c: Canvas, at: Pt, size: number, leaves = BROCCOLI_LEAVES): void {
  for (const [deg, k, tone] of leaves)
    broadLeaf(c, at, deg, size * k, size * k * 0.46, BROCCOLI_LEAF, 'couve', {
      base: tone,
      rib: ['couve', 3],
      bend: size * 0.26,
    })
}

/** The head: florets packed in a dome, each a knobbly lump, lit as one round head from the upper left. */
export function broccoliHead(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  // the branches under the head
  for (const u of [-0.55, -0.2, 0.2, 0.55])
    line([cx + u * 3, cy + ry * 1.15], [cx + u * rx, cy + ry * 0.2], (x, y) => {
      put(c, x, y, 'folha-clara', u < 0 ? 2 : 0)
      put(c, x + 1, y, 'folha-clara', u < 0 ? 0 : -1)
    })
  ball(c, cx, cy, rx, ry, 'pinho', { base: -2, range: 1 })
  const florets: { x: number; y: number; r: number; tone: number }[] = []
  for (const [ring, n, off] of [
    [0.82, 9, 0.2],
    [0.45, 6, 0.5],
    [0, 1, 0],
  ] as const)
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * Math.PI * 2
      const [u, v] = [Math.cos(a) * ring, Math.sin(a) * ring]
      florets.push({
        x: cx + u * rx,
        y: cy + v * ry,
        r: rx * (ring ? 0.3 : 0.34),
        tone: Math.round(0.6 - u * 0.9 - v * 1.4),
      })
    }
  const gap = Math.min(0.8, rx * 0.06)
  // the top ones last: they stand in front, as the head is seen from above
  florets.sort((a, b) => b.y - a.y)
  for (const f of florets) {
    ball(c, f.x, f.y, f.r + gap, f.r * 0.9 + gap, 'folha', { base: -3, range: 0 }) // the dark between two florets
    ball(c, f.x, f.y, f.r, f.r * 0.9, 'folha', { base: f.tone, range: 2 })
    // buds: a grain of light and dark px over each floret
    for (let y = Math.ceil(f.y - f.r); y < f.y + f.r; y++)
      for (let x = Math.ceil(f.x - f.r); x < f.x + f.r; x++)
        if ((x * 3 + y * 5) % 7 === 0 && Math.hypot(x + 0.5 - f.x, y + 0.5 - f.y) < f.r - 1.2)
          put(c, x, y, 'folha', f.tone + 2)
  }
}

function brocolis(): Stage[] {
  const j = plant(34, 24, (c, cx, foot) => broccoliLeaves(c, [cx, foot - 3], 16))
  const h = plant(48, 32, (c, cx, foot) => {
    broccoliLeaves(c, [cx, foot - 5], 22, BROCCOLI_LEAVES.slice(0, 4))
    broccoliHead(c, cx, foot - 13, 6.5, 5)
    broccoliLeaves(c, [cx, foot - 3], 21, BROCCOLI_LEAVES.slice(4))
  })
  const m = plant(54, 40, (c, cx, foot) => {
    broccoliLeaves(c, [cx, foot - 7], 25, BROCCOLI_LEAVES.slice(0, 4))
    for (let dx = -3; dx <= 3; dx++)
      for (let y = foot - 12; y <= foot; y++) put(c, cx + dx, y, 'folha-clara', dx < -1 ? 2 : dx < 2 ? 1 : -1)
    broccoliHead(c, cx, foot - 21, 12, 9.5)
    broccoliLeaves(c, [cx, foot - 4], 23, BROCCOLI_LEAVES.slice(4))
  })
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'couve', 4)),
    stage('jovem', 'Jovem', j),
    stage('cabeca', 'Cabeça', h),
    stage('maduro', 'Maduro', m),
  ]
}

// ---------- Ora-pro-nóbis: thorny canes arching out, glossy leaves two by two, white flowers with an orange heart ----------

export const BARBADOS_LEAF: LeafShape = { half: ovate(0.48, 0.8) }

/** A cane: how far out its tip goes (share of the half width), how high its crest (share), tone. Back ones first. */
interface Cane {
  out: number
  up: number
  tone: number
}
const CANES: readonly Cane[] = [
  { out: 0.18, up: 1, tone: -1 },
  { out: -0.62, up: 0.92, tone: 0 },
  { out: 0.8, up: 0.84, tone: -1 },
  { out: -0.98, up: 0.56, tone: 1 },
  { out: 1, up: 0.5, tone: 0 },
]

/** The bush of canes; returns the tips, where the flowers open. */
function caneBush(
  w: number,
  h: number,
  canes: readonly Cane[],
  size: number,
  nodes: number,
): { c: Canvas; tips: Pt[] } {
  const tips: Pt[] = []
  const c = plant(w, h, (c, cx, foot) => {
    for (const cane of canes) {
      const half = w / 2 - size * 0.55
      const tall = foot - size * 0.8
      // up fast, then over: the tip hangs a little under the crest
      const at = (t: number): Pt => [
        cx + cane.out * half * t ** 1.5,
        foot - tall * cane.up * Math.sin(t * Math.PI * 0.62),
      ]
      for (let i = 0; i <= 60; i++) {
        const [x, y] = at(i / 60)
        put(c, x, y, 'grama', cane.tone)
        put(c, x + 1, y, 'grama', cane.tone - 2)
      }
      // leaves by turns to either side of the cane, a thorn where each one leaves it
      const way = cane.out < 0 ? -1 : 1
      for (let i = 0; i < nodes; i++) {
        const t = 0.3 + (0.7 * i) / (nodes - 1)
        const p = at(t)
        const over = i % 2 === nodes % 2
        const lean = Math.abs(cane.out) * 40
        const deg = over ? -90 + way * (lean - 30) : 90 - way * (90 - lean * 0.6)
        put(c, p[0] - way * 2, p[1], 'palha', 2)
        broadLeaf(c, p, i === nodes - 1 ? -90 + way * (30 + lean) : deg, size, size * 0.56, BARBADOS_LEAF, 'folha', {
          base: cane.tone + (over ? 1 : -1),
          rib: ['folha-clara', cane.tone + 1],
          shadow: 2,
        })
      }
      tips.push(at(1))
    }
  })
  return { c, tips }
}

/** An open flower, 7 px across at size 1: white petals round an orange heart. */
export function barbadosFlower(c: Canvas, x: number, y: number, tone = 0, size = 1): void {
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 - Math.PI / 2
    ball(c, x + 0.5 + Math.cos(a) * 2.3 * size, y + 0.5 + Math.sin(a) * 2 * size, 1.5 * size, 1.4 * size, 'algodao', {
      base: tone + 1,
      range: 2,
      dither: false,
    })
  }
  if (size > 1) ball(c, x + 0.5, y + 0.5, size + 0.6, size + 0.4, 'laranja', { base: 0, range: 2, shadow: 1 })
  for (const [dx, dy, t] of [
    [0, -1, 2],
    [-1, 0, 1],
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, -1],
  ] as const)
    put(c, x + dx, y + dy, 'laranja', t)
}

/** The cutting it is planted from: a thorny piece of cane with one leaf. */
function cutting(): Stage {
  const c = plant(
    18,
    11,
    (c, cx, foot) => {
      stalk(c, [cx - 1, foot], [cx + 1, foot - 7], 'madeira', 0)
      broadLeaf(c, [cx + 1, foot - 6], -28, 6, 4, BARBADOS_LEAF, 'folha', { base: 1 })
    },
    seedMound().W / 2 - 1,
  )
  return stage('semente', 'Estaca', c)
}

function oraProNobis(): Stage[] {
  const b = caneBush(20, 18, [CANES[0]!], 7, 3)
  const j = caneBush(36, 28, CANES.slice(0, 3), 8, 4)
  const g = caneBush(50, 42, CANES, 10, 5)
  const m = caneBush(54, 46, CANES, 10, 5)
  m.tips.forEach(([x, y], i) => barbadosFlower(m.c, Math.round(x), Math.round(y) - 1, i % 2 ? 0 : -1))
  return [
    cutting(),
    stage('broto', 'Broto', b.c),
    stage('jovem', 'Jovem', j.c),
    stage('crescida', 'Crescida', g.c),
    stage('maduro', 'Maduro', m.c),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'brocolis',
    'Brócolis',
    'Crop: broccoli by stage (seed mound, blue-green sprout, rosette of long leaves, small head in the leaves, big bumpy dark green head on its pale stalk). One plant per plot tile.',
    brocolis(),
    FLAT_CROP,
  ],
  [
    'ora-pro-nobis',
    'Ora-pro-nóbis',
    'Crop: ora-pro-nóbis (leaf cactus) by stage (thorny cutting, first cane, three canes, full bush of arching canes, the same bush in white flowers with an orange heart). One plant per plot tile.',
    oraProNobis(),
    FLAT_CROP,
  ],
]
