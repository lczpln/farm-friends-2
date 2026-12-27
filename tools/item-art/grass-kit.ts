/** What every grass of the crops shares, drawn at density 2: a tuft of blades and thin stems leaning out of it. */
import { blade, plant } from './fases-kit'
import { type Pt, put } from './icon-kit'
import type { Canvas } from './painter'

/** A blade of the tuft: degrees it rises (from -90 upright), length share, droop share, tone. Back ones first. */
export type TuftBlade = readonly [deg: number, len: number, droop: number, tone: number]
const TUFT: readonly TuftBlade[] = [
  [-100, 1, 0.1, -2],
  [-76, 0.95, 0.12, -2],
  [-124, 0.95, 0.35, -1],
  [-54, 0.9, 0.38, -2],
  [-140, 0.85, 0.6, 0],
  [-38, 0.85, 0.62, -1],
  [-108, 0.7, 0.18, 0],
  [-68, 0.66, 0.2, -1],
  [-156, 0.62, 0.55, 1],
  [-24, 0.6, 0.55, 0],
]

/** A grass tuft from (cx, foot), its longest blade `len` px. */
export function tuft(
  c: Canvas,
  cx: number,
  foot: number,
  len: number,
  family: (i: number) => readonly [string, number],
  blades = TUFT,
): void {
  blades.forEach(([deg, k, droop, tone], i) => {
    const [f, shift] = family(i)
    blade(c, [cx + Math.cos((deg * Math.PI) / 180) * 3, foot], deg, len * k, len * k * droop, 4, f, tone + shift)
  })
}

/** The sprout of a grass: three thin blades. */
export const grassSprout = (family: string): Canvas =>
  plant(
    14,
    13,
    (c, cx, foot) => {
      blade(c, [cx - 1, foot], -114, 9, 1, 2, family, 1)
      blade(c, [cx, foot], -88, 10, 0, 2, family, 0)
      blade(c, [cx + 1, foot], -62, 8, 1.5, 2, family, -1)
    },
    5,
  )

/** A thin stem bowing out: from the foot to its top, two px (lit, shaded). Returns the point at t (0 foot .. 1 top). */
export function reed(c: Canvas, foot: Pt, top: Pt, bow: number, family: string, tone: number): (t: number) => Pt {
  const at = (t: number): Pt => [foot[0] + (top[0] - foot[0]) * t ** bow, foot[1] + (top[1] - foot[1]) * t]
  const n = Math.ceil(foot[1] - top[1])
  for (let k = 0; k <= n; k++) {
    const [x, y] = at(k / n)
    put(c, x, y, family, tone)
    put(c, x + 1, y, family, tone - 2)
  }
  return at
}
