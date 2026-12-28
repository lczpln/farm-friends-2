/** Round roots that stand half out of the soil as the real plants do, drawn at density 2: beterraba, nabo. */
import { type LeafShape, broadLeaf, ovate } from './broad-leaf'
import { FLAT_CROP } from './crop-accept'
import type { CropPiece, Stage } from './crop-piece'
import { plant, seedStage, sprout, stage, toward } from './fases-kit'
import { type Pt, ball, line, put, repaint } from './icon-kit'
import type { Canvas } from './painter'

/** A leaf out of the root's crown: degrees it rises (-90 upright), petiole and blade length (art px), tone. */
export type CrownLeaf = readonly [deg: number, petiole: number, len: number, tone: number]

/** How a round root's leaves look. */
export interface CrownLook {
  shape: LeafShape
  /** the blade's width for its length */
  width: number
  family: string
  stem: readonly [family: string, tone: number]
  rib: readonly [family: string, tone: number]
}

/** The leaves out of (x, y): thick petioles first, each blade on its own. */
export function crown(c: Canvas, [x, y]: Pt, leaves: readonly CrownLeaf[], look: CrownLook, k = 1): void {
  for (const [deg, petiole, len, tone] of leaves) {
    const from: Pt = [x + Math.cos((deg * Math.PI) / 180) * 2, y]
    const heart = toward(from, deg, petiole * k)
    line(from, heart, (px, py) => {
      put(c, px, py, look.stem[0], look.stem[1] + (tone > 0 ? 1 : 0))
      put(c, px + 1, py, look.stem[0], look.stem[1] - 2)
    })
    broadLeaf(c, heart, deg, len * k, len * k * look.width, look.shape, look.family, {
      base: tone,
      rib: look.rib,
      bend: Math.abs(deg + 90) > 35 ? 3 * k : 1,
    })
  }
}

/** A round root half out of the soil: its lit shoulder, the scar where the leaves leave it. */
export function roundRoot(c: Canvas, cx: number, top: number, rx: number, ry: number, family: string, base = 0): void {
  ball(c, cx, top + ry, rx, ry, family, {
    base,
    range: 2,
    cut: (_x, y) => y > c.H - 3,
    glint: [family, base + 3],
  })
}

// ---------- Beterraba: glossy dark leaves on crimson stalks, the deep red root half out of the soil ----------

const BEET_LOOK: CrownLook = {
  shape: {
    half: (t) => ovate(0.4, 0.8)(t) * (0.9 + 0.1 * Math.cos(t * 24)), // a slightly wavy edge
  },
  width: 0.56,
  family: 'folha',
  stem: ['rabanete', 0],
  rib: ['rabanete', 1],
}
const BEET_LEAVES: readonly CrownLeaf[] = [
  [-104, 10, 17, -1],
  [-74, 9, 16, -2],
  [-142, 11, 15, 0],
  [-38, 11, 15, -1],
  [-122, 8, 15, 1],
  [-56, 8, 14, 0],
  [-90, 6, 14, 1],
]

const BEET_SPROUT: readonly CrownLeaf[] = [
  [-122, 3, 7, 1],
  [-56, 3, 7, 0],
]

function beterraba(): Stage[] {
  const b = plant(16, 13, (c, cx, foot) => crown(c, [cx, foot], BEET_SPROUT, BEET_LOOK), 5)
  const j = plant(30, 22, (c, cx, foot) => crown(c, [cx, foot], BEET_LEAVES.slice(2), BEET_LOOK, 0.66))
  const m = plant(50, 40, (c, cx, foot) => crown(c, [cx, foot - 8], BEET_LEAVES, BEET_LOOK), 11)
  roundRoot(m, 25, 30, 8.5, 7, 'rabanete', -2)
  return [seedStage(), stage('broto', 'Broto', b), stage('jovem', 'Jovem', j), stage('maduro', 'Maduro', m)]
}

// ---------- Nabo: rough light leaves cut in lobes, a white root half out of the soil, its shoulder purple ----------

export const TURNIP_LOOK: CrownLook = {
  shape: {
    // small lobes down the stalk, one big round blade past them
    half: (t) => (t < 0.42 ? 0.24 + 0.34 * Math.abs(Math.sin(t * 15)) : ovate(0.5, 0.5)((t - 0.2) / 0.8)),
    veins: [
      [0.44, 0.66],
      [0.62, 0.84],
    ],
  },
  width: 0.56,
  family: 'folha-clara',
  stem: ['grama', 2],
  rib: ['grama', 3],
}
const TURNIP_LEAVES: readonly CrownLeaf[] = [
  [-100, 5, 26, 0],
  [-72, 5, 24, -1],
  [-136, 5, 23, 1],
  [-44, 5, 23, 0],
  [-118, 3, 20, 2],
  [-60, 3, 19, 1],
]
/** The turnip's shoulder: how far down its visible part it is purple (share), and the wave of its edge (art px). */
const SHOULDER = { down: 0.56, wave: 1 } as const

/** A white root half out of the soil, purple over its shoulder. */
export function turnipRoot(c: Canvas, cx: number, top: number, rx: number, ry: number): void {
  roundRoot(c, cx, top, rx, ry, 'algodao')
  for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const edge = top + 2 * ry * SHOULDER.down * 0.6 + Math.round(Math.sin(x * 1.3) * SHOULDER.wave)
    for (let y = Math.floor(top); y < edge; y++)
      repaint(c, x, y, (p) => (p[0] === 'algodao' ? ['flor', p[1] - 2] : undefined))
  }
}

function nabo(): Stage[] {
  const j = plant(34, 25, (c, cx, foot) => crown(c, [cx, foot], TURNIP_LEAVES.slice(2), TURNIP_LOOK, 0.72))
  const m = plant(54, 46, (c, cx, foot) => crown(c, [cx, foot - 9], TURNIP_LEAVES, TURNIP_LOOK), 11)
  turnipRoot(m, 27, 34, 9.5, 8)
  return [
    seedStage(),
    stage('broto', 'Broto', sprout(14, 12, 'folha-clara', 4)),
    stage('jovem', 'Jovem', j),
    stage('maduro', 'Maduro', m),
  ]
}

export const CROPS: readonly CropPiece[] = [
  [
    'beterraba',
    'Beterraba',
    'Crop: beetroot by stage (seed mound, red-stemmed sprout, rosette, glossy dark leaves with crimson ribs over the deep red root half out of the soil). One plant per plot tile.',
    beterraba(),
    FLAT_CROP,
  ],
  [
    'nabo',
    'Nabo',
    'Crop: turnip by stage (seed mound, sprout, rosette, rough lobed leaves over the white root half out of the soil, its shoulder purple). One plant per plot tile.',
    nabo(),
    FLAT_CROP,
  ],
]
