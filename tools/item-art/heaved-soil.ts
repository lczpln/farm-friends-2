/**
 * The soil over a ripe root crop. What grows under the ground stays there until it is dug (Lucas 2026-12-27: as the
 * plant is in real life), so the ripe stage says "ready" by what a farmer looks for: a mound raised and cracked by
 * what swelled inside it, and leaves turning yellow and lying down.
 */
import { type Pt, ball, line, nudge, put } from './icon-kit'
import type { Canvas } from './painter'

/** The mound's lumps, back ones first: x off its middle, half width and height, as shares of the whole mound's. */
const LUMPS: readonly (readonly [x: number, half: number, height: number])[] = [
  [0.05, 0.62, 1],
  [-0.46, 0.54, 0.78],
  [0.5, 0.5, 0.7],
]
/** The cracks, as shares of the mound's half width (x) and height (up from the foot): each a broken line from the
 *  crown out, the first two open wider at their start. */
const CRACKS: readonly (readonly Pt[])[] = [
  [
    [-0.1, 0.72],
    [-0.3, 0.5],
    [-0.42, 0.52],
    [-0.62, 0.2],
  ],
  [
    [0.12, 0.7],
    [0.3, 0.42],
    [0.44, 0.44],
    [0.66, 0.16],
  ],
  [
    [-0.02, 0.46],
    [0.06, 0.22],
    [0, 0.06],
  ],
]
/** The mound's clods, so it reads as dug soil and not as a stone: every so many px along a row a lit crumb with its
 *  shade below, each row shifted from the one above. */
const CLOD = { every: 7, rows: 2, shift: 4 } as const
const SOIL = 'terra-arada'
const CRACK_TONE = -5

/** Which of CRACKS open, and whether the mound is mirrored, so two crops side by side don't crack alike. */
export interface HeavedLook {
  cracks?: readonly number[]
  mirrored?: boolean
}

/** The raised, cracked soil at the foot (cx, the canvas's bottom row): `half` its width and `height`, in art px. */
export function heavedSoil(c: Canvas, cx: number, half: number, height: number, look: HeavedLook = {}): void {
  const base = c.H - 1
  const { cracks = CRACKS.keys(), mirrored = false } = look
  const side = mirrored ? -half : half
  const soil = { base: 1, range: 2, cut: (_x: number, y: number) => y > base }
  for (const [x, w, h] of LUMPS) ball(c, cx + x * side, base + 0.5, w * half, h * height, SOIL, soil)
  for (let y = base - 1, row = 0; y > base - height + 1; y -= CLOD.rows, row++)
    for (let x = Math.round(cx - half) + 2 + ((row * CLOD.shift) % CLOD.every); x < cx + half - 2; x += CLOD.every) {
      nudge(c, x, y, 2)
      nudge(c, x + 1, y, 1)
      nudge(c, x + 1, y + 1, -1)
    }
  const at = ([x, up]: Pt): Pt => [Math.round(cx + x * side), Math.round(base - up * height)]
  for (const crack of [...cracks].map((i) => CRACKS[i]!))
    crack.slice(1).forEach((to, i) => {
      line(at(crack[i]!), at(to), (x, y) => {
        put(c, x, y, SOIL, CRACK_TONE)
        if (i === 0) put(c, x, y + 1, SOIL, CRACK_TONE + 1)
        nudge(c, x, y - 1, 1) // the lip over the crack catches the light
      })
    })
}
