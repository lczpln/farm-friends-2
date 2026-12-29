/**
 * What the dish icons are served in and drawn with, so every recipe reads as one set: bowls, plates, pans and trays seen
 * from a little above, and heaps of food lit as one lump.
 */
import { type Pt, ball, box, line, put, speck, toneOf, tube } from './icon-kit'
import { type Stamp } from './fases-kit'
import type { Canvas, Pixel } from './painter'

/** Paints the food inside a vessel's rim: (x, y) the px, (u, v) its place in the opening (-1..1). */
export type Fill = (x: number, y: number, u: number, v: number) => void

export interface Vessel {
  /** middle of the rim and its half width, the rim's half height (the opening seen from above) and the depth */
  at: Pt
  rx: number
  ry: number
  depth: number
  family: string
  base?: number
  fill: Fill
  /** a painted band round the body, `from` and `to` its place from the rim (0) to the foot (1) */
  band?: { family: string; from: number; to: number; tone?: number }
  /** half the width of the ring it stands on */
  foot?: number
}

/** A bowl or a pot seen from a little above: a rounded body, a lit rim and the food inside. */
export function vessel(c: Canvas, v: Vessel): void {
  const {
    at: [cx, cy],
    rx,
    ry,
    depth,
    family,
    base = 0,
    band,
    foot,
  } = v
  if (foot) ball(c, cx, cy + depth - 0.5, foot, 2, family, { base: base - 1, range: 1 })
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + depth); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const below = (y + 0.5 - cy) / depth
      const across = (y + 0.5 - cy) / ry
      const inRim = u * u + across * across <= 1
      const inBody = y + 0.5 >= cy && u * u + below * below <= 1
      if (!inRim && !inBody) continue
      const inner = (u * rx) ** 2 / (rx - 1.8) ** 2 + (across * ry) ** 2 / Math.max(0.5, ry - 1.2) ** 2 <= 1
      if (inRim && inner) v.fill(x, y, u, across)
      else if (inRim) put(c, x, y, family, base + (across < 0 ? 2 : u > 0.4 ? 0 : 1))
      else {
        const painted = band && below >= band.from && below < band.to
        const lit = { base: painted ? (band.tone ?? 0) : base, range: 2 }
        put(c, x, y, painted ? band.family : family, toneOf([u, Math.min(1, below), 0.6], x, y, lit))
      }
    }
  }
}

/** A flat plate under a dish. */
export function plate(c: Canvas, cx: number, cy: number, rx: number, ry: number): void {
  ball(c, cx, cy, rx, ry, 'algodao', { base: 0, range: 1, dome: 0.25 })
  ball(c, cx, cy - 0.5, rx * 0.72, ry * 0.62, 'algodao', { base: -1, range: 1, dome: 0.1 })
}

/** A cast-iron pan seen from a little above, its handle to the right. */
export function pan(c: Canvas, fill: Fill): void {
  line([27, 16], [31, 14], (x, y) => {
    put(c, x, y, 'ferro', 0)
    put(c, x, y + 1, 'ferro', -2)
  })
  vessel(c, { at: [15, 16], rx: 13, ry: 6, depth: 9, family: 'ferro', base: 0, fill })
}

export interface Heap {
  /** the middle of the line where it meets its bowl or plate */
  at: Pt
  rx: number
  /** how high it rises over that line, and how far its front comes below it */
  up: number
  down: number
  /** how strongly it is lit, in tone steps */
  range?: number
  /** the px at (x, y) for the light's tone there; nothing leaves what was painted before */
  paint: (x: number, y: number, tone: number, u: number, v: number) => Pixel | undefined
}

/** A heap of food lit as one lump, whatever its grains are. */
export function heap(c: Canvas, { at: [cx, cy], rx, up, down, range = 2, paint }: Heap): void {
  for (let y = Math.floor(cy - up); y <= Math.ceil(cy + down); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx
      const v = (y + 0.5 - cy) / (y + 0.5 < cy ? up : down)
      const d = u * u + v * v
      if (d > 1) continue
      const n = [u * 0.85, (y + 0.5 < cy ? v : v * 0.7) * 0.85, Math.sqrt(1 - d * 0.7)] as const
      const p = paint(x, y, toneOf(n, x, y, { range }), u, v)
      if (p) put(c, x, y, p[0], p[1])
    }
  }
}

/** Cooked rice: grains lying every way, each lit at its top left. */
export function rice(x: number, y: number, tone: number, family = 'algodao'): Pixel {
  const grain = (x + (y % 2) * 2 + (speck(x >> 1, y >> 1, 9, 3) ? 1 : 0)) % 4
  return [family, tone + (grain === 0 ? 2 : grain === 3 ? -1 : 1)]
}

/** Small round grains (millet, sorghum, barley) two px wide, laid like bricks, each lit at its top left. */
export function bead(x: number, y: number, tone: number, family: string): Pixel {
  const [i, j] = [(x + (y >> 1)) & 1, y & 1]
  const sunk = speck((x + (y >> 1)) >> 1, y >> 1, 11, 4) ? 1 : 0
  return [family, tone - sunk + (i + j === 0 ? 2 : i + j === 1 ? 0 : -2)]
}

/** A wooden (or metal) spoon standing in the food at `a`, its handle going up to `b`. */
export function spoon(c: Canvas, a: Pt, b: Pt, family = 'madeira'): void {
  tube(c, a, b, 1.3, 1.5, family, { base: 1, range: 2, round: true })
}

/** A roasting tin or an oven dish: a box open at the top, `fill` painting what is seen of the food. */
export function tin(c: Canvas, x: number, y: number, w: number, h: number, depth: number, family: string, fill: Fill) {
  box(c, x, y, w, h, depth, family, { base: 0 })
  for (let k = 1; k < depth - 1; k++)
    for (let i = 1; i < w - 1; i++) {
      const [px, py] = [x + i + k + 1, y - k - 1]
      fill(px, py, (i / (w - 1)) * 2 - 1, 1 - (k / (depth - 1)) * 2)
    }
}

/** A fish's forked tail, its rays: l lit, m the middle, d the shaded ones. */
const TAIL_ROWS = [
  '.....lll',
  '...llmml',
  '..lmmdm.',
  '.lmdmm..',
  'lmmmd...',
  'mmdm....',
  'mmmdm...',
  '.mdmmd..',
  '..mmdmd.',
  '...ddddd',
] as const
export const fishTail = (family: string): Stamp => ({
  rows: TAIL_ROWS,
  legend: { l: [family, 2], m: [family, 0], d: [family, -2] },
})
