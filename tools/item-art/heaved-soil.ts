/**
 * The soil over a ripe root crop. What grows under the ground stays there until it is dug (Lucas 2026-12-27: as the
 * plant is in real life), so the ripe stage says "ready" by what a farmer looks for: a mound raised and cracked by
 * what swelled inside it, and leaves turning yellow and lying down.
 *
 * It is a layer of its own behind the plant (crop-piece `soil`), with no outline: a dark line round it read as a stone
 * (critic). Its tones are the plot's own soil, between the dry bed's and the wet one's, as one picture serves both.
 */
import { type Pt, canvas, line, nudge, put } from './icon-kit'
import type { Canvas } from './painter'

/** A mound's shape. Shares are of its half width (x, to the right) and of its height (up from its foot). */
interface Mound {
  /** its lumps: x off the middle, half width, height */
  lumps: readonly (readonly [x: number, half: number, height: number])[]
  /** its cracks: broken lines from the plant's foot out */
  cracks: readonly (readonly Pt[])[]
  /** loose clods round it: x (share), art px up from the foot, 1 or 2 px wide */
  clods: readonly (readonly [x: number, up: number, wide: 1 | 2])[]
}
export type MoundLook = 'twoLumps' | 'leftLump' | 'threeLumps'

const MOUNDS: Readonly<Record<MoundLook, Mound>> = {
  twoLumps: {
    lumps: [
      [-0.38, 0.6, 0.9],
      [0.34, 0.64, 1],
    ],
    cracks: [
      [
        [-0.08, 0.8],
        [-0.3, 0.62],
        [-0.4, 0.3],
        [-0.66, 0.12],
      ],
      [
        [0.1, 0.76],
        [0.16, 0.44],
        [0.34, 0.3],
        [0.38, -0.08],
      ],
      [
        [0.16, 0.44],
        [0.02, 0.2],
      ],
    ],
    clods: [
      [-1.14, 0, 2],
      [-0.92, -2, 1],
      [0.5, -4, 2],
      [1.12, 1, 1],
      [1.02, -2, 2],
    ],
  },
  leftLump: {
    lumps: [
      [0.42, 0.56, 0.74],
      [-0.24, 0.74, 1],
    ],
    cracks: [
      [
        [-0.06, 0.78],
        [-0.14, 0.4],
        [-0.34, 0.24],
        [-0.36, -0.06],
      ],
      [
        [0.1, 0.8],
        [0.4, 0.54],
        [0.52, 0.3],
        [0.78, 0.2],
      ],
    ],
    clods: [
      [-1.08, -1, 1],
      [-0.7, -4, 2],
      [0.16, -5, 1],
      [0.94, -2, 2],
      [1.16, 1, 1],
    ],
  },
  threeLumps: {
    lumps: [
      [-0.54, 0.44, 0.7],
      [0.56, 0.42, 0.76],
      [0.02, 0.52, 1],
    ],
    cracks: [
      [
        [-0.1, 0.84],
        [-0.22, 0.5],
        [-0.5, 0.42],
        [-0.62, 0.14],
      ],
      [
        [0.12, 0.8],
        [0.26, 0.48],
        [0.22, 0.18],
        [0.42, -0.06],
      ],
      [
        [0.26, 0.48],
        [0.56, 0.4],
      ],
    ],
    clods: [
      [-1.12, 1, 1],
      [-1, -2, 2],
      [-0.24, -5, 1],
      [0.74, -4, 2],
      [1.14, 0, 2],
      [1.04, 3, 1],
    ],
  },
}

/** How far the mound's front reaches below the plant's foot, in art px: seen from above, its foot is a curve. */
export const MOUND_FRONT = 3
/** Its edge, px in or out by column, so neither its top nor its foot is a clean curve. */
const RAGGED = [0, 0, 1, 1, 0, -1, 0, 0, 1, 0, 0, -1, -1, 0] as const
/** Its tones, most lit first, and the least light (about -1 to 1) each one takes. */
const TONES: readonly (readonly [light: number, family: string, tone: number])[] = [
  [0.78, 'terra', -2],
  [0.34, 'terra-arada', 1],
  [-0.2, 'terra-arada', 0],
  [-0.62, 'terra-arada', -1],
  [-9, 'terra-arada', -2],
]
/** The light on the mound's crest, down from its top edge, a little lighter than the dry bed: without it a mound
 *  darker than the bed reads as a hole (critic). Up to where along the mound (share of its half width) each row of it goes. */
const CREST: readonly (readonly [family: string, tone: number, until: number])[] = [
  ['terra', 2, 0.55],
  ['terra', 0, 0.3],
  ['terra', -1, 0],
]
const CRACK = ['terra-arada', -3] as const
/** The mound's crumbs: every so many px along a row a lit one with its shade beside it, each row shifted. */
const CRUMBS = { every: 7, rows: 2, shift: 4 } as const

/** The raised, cracked soil round the foot (middle, `MOUND_FRONT` px above the bottom row) of a canvas `w` x `h`:
 *  `half` its width and `height`, in art px. */
export function heavedSoil(w: number, h: number, half: number, height: number, look: MoundLook): Canvas {
  const c = canvas(w, h)
  const { lumps, cracks, clods } = MOUNDS[look]
  const cx = w / 2
  const foot = h - 1 - MOUND_FRONT
  const inside = new Set<number>()
  for (let x = Math.ceil(cx - half); x < cx + half; x++) {
    const u = (x + 0.5 - cx) / half
    const rag = RAGGED[(((x * 5) % RAGGED.length) + RAGGED.length) % RAGGED.length]!
    const top = Math.max(...lumps.map(([lx, lw, lh]) => Math.sqrt(Math.max(0, 1 - ((u - lx) / lw) ** 2)) * lh))
    const y0 = Math.round(foot - top * height)
    const y1 = Math.round(foot + Math.sqrt(1 - u * u) * MOUND_FRONT + (Math.abs(u) > 0.9 ? 0 : rag * 0.6))
    for (let y = y0; y <= y1; y++) {
      const v = (y - y0) / Math.max(1, height + MOUND_FRONT)
      const slope = lumps.reduce((s, [lx, lw]) => (Math.abs(u - lx) < Math.abs(s) ? (u - lx) / lw : s), 1)
      const light = 0.95 - v * 1.5 - slope * 0.5
      const crest = CREST[y - y0]
      const lit = crest && u < crest[2] ? crest : TONES.find(([least]) => light >= least)!.slice(1)
      put(c, x, y, lit[0] as string, lit[1] as number)
      inside.add(y * w + x)
    }
  }
  const has = (x: number, y: number) => inside.has(y * w + x)
  for (let y = foot + 1, row = 0; y > foot - height; y -= CRUMBS.rows, row++)
    for (let x = Math.ceil(cx - half) + ((row * CRUMBS.shift) % CRUMBS.every); x < cx + half; x += CRUMBS.every) {
      if (!has(x, y) || !has(x + 1, y)) continue
      nudge(c, x, y, 1)
      nudge(c, x + 1, y, -1)
    }
  const at = ([x, up]: Pt): Pt => [Math.round(cx + x * half), Math.round(foot - up * height)]
  for (const crack of cracks)
    crack.slice(1).forEach((to, i) => {
      line(at(crack[i]!), at(to), (x, y) => {
        if (!has(Math.round(x), Math.round(y))) return
        put(c, x, y, CRACK[0], CRACK[1])
        nudge(c, x - 1, y + 1, 1) // the lip below it catches the light
      })
    })
  for (const [x, up, wide] of clods) {
    const [px, py] = [Math.round(cx + x * half), foot - up]
    put(c, px, py, 'terra-arada', 1)
    if (wide === 2) put(c, px + 1, py, 'terra-arada', 0)
    for (let k = 0; k < wide; k++) put(c, px + k, py + 1, 'terra-arada', -2)
  }
  return c
}
