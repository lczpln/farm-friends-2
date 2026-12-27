/**
 * Broad leaves drawn from a profile (taro, arrowroot, eggplant, castor): `leaf` of the icon kit is a plain blade, this
 * one may have lobes behind its stalk, a notch between them, a bent midrib and side veins, so a big leaf reads as its
 * own plant's.
 */
import { type Pt, castShadow, line, put } from './icon-kit'
import type { Canvas } from './painter'

/** The outline of a leaf along its length: t is 0 where the stalk joins, 1 at the tip, below 0 in the lobes behind. */
export interface LeafShape {
  /** half width at t, as a share of the leaf's width */
  half: (t: number) => number
  /** how far the lobes reach behind the stalk, as a share of the length (0: none) */
  back?: number
  /** half width of the notch between the two lobes at t < 0, as a share of the width */
  notch?: (t: number) => number
  /** side veins: where each leaves the midrib, and how far along it reaches the edge */
  veins?: readonly (readonly [from: number, to: number])[]
}

export interface BroadLeafOptions {
  /** tone of the blade */
  base?: number
  /** the midrib's and the veins' family and tone (none when undefined) */
  rib?: readonly [family: string, tone: number]
  /** art px the tip is pushed sideways: down the screen when positive, so a long leaf hangs */
  bend?: number
  /** steps of the contact shadow it casts on what was painted before */
  shadow?: number
  /** repaints a px by its place (along 0..1, across -1..1): a dry tip, a coloured edge */
  recolour?: (t: number, s: number) => readonly [family: string, tone: number] | undefined
}

/** Which side of a leaf faces the light (upper left), for a leaf pointing along (ux, uy): the sign of its lit half. */
const litSide = (ux: number, uy: number): number => (-uy * -0.55 + ux * -0.65 > 0 ? 1 : -1)
/** Art px of a leaf's rim that catch the light or fall in shade. */
const RIM = 1

/** A leaf from its stalk end `at` toward `deg` (0 right, 90 down), `len` long and `width` across, art px. */
export function broadLeaf(
  c: Canvas,
  at: Pt,
  deg: number,
  len: number,
  width: number,
  shape: LeafShape,
  family: string,
  o: BroadLeafOptions = {},
): void {
  const { base = 0, rib, bend = 0, shadow = 1, recolour } = o
  const a = (deg * Math.PI) / 180
  const [ux, uy] = [Math.cos(a), Math.sin(a)]
  const back = shape.back ?? 0
  const lit = litSide(ux, uy)
  const mine = new Set<string>()
  const reach = Math.ceil(Math.max(len, width) + Math.abs(bend)) + 1
  /** the midrib at t, bent down the screen */
  const spine = (t: number): Pt => [at[0] + ux * len * t, at[1] + uy * len * t + bend * Math.max(0, t) ** 2]
  for (let y = Math.floor(at[1] - reach); y <= at[1] + reach; y++) {
    for (let x = Math.floor(at[0] - reach); x <= at[0] + reach; x++) {
      const qx = x + 0.5 - at[0]
      let qy = y + 0.5 - at[1]
      // two steps are enough to undo the bend: it is a few px over the leaf's length
      let t = (qx * ux + qy * uy) / len
      for (let k = 0; k < 2; k++) {
        qy = y + 0.5 - at[1] - bend * Math.max(0, t) ** 2
        t = (qx * ux + qy * uy) / len
      }
      if (t < -back || t > 1) continue
      const s = -qx * uy + qy * ux // across, art px
      const half = (shape.half(t) * width) / 2
      if (Math.abs(s) > half) continue
      if (t < 0 && shape.notch && Math.abs(s) < (shape.notch(t) * width) / 2) continue
      const bright = Math.sign(s) === lit
      const rim = Math.abs(s) > half - RIM
      const own = recolour?.(t, half ? s / half : 0)
      const tone = (own ? own[1] : base) + (bright ? 1 : -1) + (rim ? (bright ? 1 : -1) : 0)
      put(c, x, y, own ? own[0] : family, tone)
      mine.add(`${x},${y}`)
    }
  }
  if (rib) {
    const paint = (x: number, y: number) => mine.has(`${x},${y}`) && put(c, x, y, rib[0], rib[1])
    for (const [from, to] of shape.veins ?? [])
      for (const side of [-1, 1]) {
        const [fx, fy] = spine(from)
        const [tx, ty] = spine(to)
        const out = side * ((shape.half(to) * width) / 2 - RIM)
        // the vein on the shaded half is a step darker, so the fold still shows
        const step = side === lit ? 0 : -1
        line([fx, fy], [tx - uy * out, ty + ux * out], (x, y) => {
          if (mine.has(`${x},${y}`)) put(c, x, y, rib[0], rib[1] - 1 + step)
        })
      }
    for (let t = 0; t < 0.94; t += 0.5 / len) {
      const [x, y] = spine(t)
      paint(Math.floor(x), Math.floor(y))
    }
  }
  if (shadow) castShadow(c, mine, shadow)
}

/** Half width of an ellipse-like blade: widest at `at`, closing to the stalk and to a pointed tip. */
export const ovate =
  (at = 0.4, point = 1): LeafShape['half'] =>
  (t) =>
    t < 0 ? 0 : t < at ? Math.sqrt(1 - ((at - t) / at) ** 2) : Math.cos(((t - at) / (1 - at)) * (Math.PI / 2)) ** point

/** A heart: two round lobes behind the stalk, widest just past it, a drawn-out tip (taro, yam). */
export const HEART: LeafShape = {
  back: 0.32,
  half: (t) => (t < 0 ? Math.sqrt(Math.max(0, 1 - (t / 0.34) ** 2)) * 0.96 : Math.cos(t * (Math.PI / 2)) ** 0.85),
  notch: (t) => 0.05 + Math.min(0.32, -t * 1.1),
  veins: [
    [0.02, 0.22],
    [0.25, 0.5],
    [0.5, 0.74],
  ],
}

/** A long lance blade, widest below its middle (arrowroot, turmeric). */
export const LANCE: LeafShape = { half: ovate(0.38, 0.9) }
/** A broad egg-shaped blade with a few veins (eggplant, pepper). */
export const EGG: LeafShape = {
  half: ovate(0.36, 0.8),
  veins: [
    [0.15, 0.42],
    [0.42, 0.7],
  ],
}
