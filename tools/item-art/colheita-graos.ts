/** Harvest icons of the grains (fases-graos.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
import { plume } from './fases-graos'
import { setOff } from './fases-kit'
import { type Pt, canvas, line, put, tiltedBall } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A point of the curve a -> b bent by `ctrl`, at t (0..1). */
const curve = (a: Pt, ctrl: Pt, b: Pt, t: number): Pt => [
  a[0] * (1 - t) ** 2 + 2 * ctrl[0] * t * (1 - t) + b[0] * t * t,
  a[1] * (1 - t) ** 2 + 2 * ctrl[1] * t * (1 - t) + b[1] * t * t,
]

/** A bent stem, two px thick, lit on its upper left. */
function bentStem(c: Canvas, a: Pt, ctrl: Pt, b: Pt, family: string, tone: number): void {
  for (let i = 0; i <= 80; i++) {
    const [x, y] = curve(a, ctrl, b, i / 80)
    put(c, x, y, family, tone + 1)
    put(c, x + 1, y + 1, family, tone - 1)
  }
}

/** The rice panicle's grains, small and clear of each other so the line runs round each one: how far along the bow, how
 *  far they hang under it, tone. */
const RICE_GRAINS: readonly (readonly [t: number, hang: number, tone: number])[] = [
  [0.42, 3.5, 1],
  [0.55, 3.5, 1],
  [0.68, 3.5, 0],
  [0.81, 3.5, 0],
  [0.94, 3.5, -1],
  [0.36, 9.5, 1],
  [0.49, 9.5, 1],
  [0.62, 9.5, 0],
  [0.75, 9.5, 0],
  [0.88, 9.5, -1],
  [1, 9.5, -1],
]
/** The polished grains under it, long and thin, lying every way: x, y and turn. */
const WHITE_RICE: readonly (readonly [x: number, y: number, turn: number])[] = [
  [20.5, 20.5, 0.35],
  [27, 23.5, -0.9],
  [14, 23.5, -0.45],
  [20.5, 25.5, -0.1],
  [13.5, 28.5, 0.4],
  [21.5, 29.5, -0.3],
  [28, 29, 0.5],
]

/** A golden rice panicle bowed over a few long polished white grains. */
function arroz(): Canvas {
  const c = canvas()
  const [a, ctrl, b]: [Pt, Pt, Pt] = [
    [4, 30],
    [2, -9],
    [29, 9],
  ]
  broadLeaf(c, [5, 26], -34, 7, 3, LANCE, 'grama', { base: 0 })
  bentStem(c, a, ctrl, b, 'palha', 0)
  for (const [t, hang, tone] of RICE_GRAINS) {
    const [x, top] = curve(a, ctrl, b, t)
    line([x, top], [x, top + hang - 1], (px, py) => put(c, px, py, 'palha', -1))
    tiltedBall(c, x, top + hang, 2.4, 1.5, 1.4, 'milho', { base: tone, range: 2, dither: false })
  }
  for (const [x, y, turn] of WHITE_RICE)
    setOff(c, (layer) => tiltedBall(layer, x, y, 3.3, 1.5, turn, 'algodao', { base: 1, range: 2, dither: false }))
  return c
}

/** An oat's drop: two long husks closed on the grain, a seam between them, hanging by a thread. */
function oatDrop(c: Canvas, from: Pt, x: number, y: number, tone: number): void {
  line(from, [x, y - 4], (px, py) => put(c, px, py, 'palha', -1))
  tiltedBall(c, x + 0.5, y, 4.6, 2.3, 1.45, 'palha', { base: tone + 1, range: 2, shadow: 2 })
  for (let k = -3; k <= 2; k++) put(c, x + 1, y + k, 'palha', tone - 2)
  put(c, x, y + 5, 'palha', tone)
}

/** An open oat panicle bowing to the right, its drops dangling clear of each other. */
function aveia(): Canvas {
  const c = canvas()
  const [a, ctrl, b]: [Pt, Pt, Pt] = [
    [9, 30],
    [9, 3],
    [24, 3],
  ]
  bentStem(c, a, ctrl, b, 'grama', 0)
  for (const [t, x, y, tone] of [
    [0.98, 28, 11, -1],
    [0.84, 22, 13, 0],
    [0.6, 4, 12, 0],
    [0.6, 16, 18, 1],
    [0.4, 3, 21, 1],
    [0.34, 20, 25, 0],
  ] as const)
    oatDrop(c, curve(a, ctrl, b, t), x, y, tone)
  return c
}

/** An amaranth plume cut with two of its red-ribbed leaves. */
function amaranto(): Canvas {
  const c = canvas()
  line([16, 30], [16, 18], (x, y) => {
    put(c, x - 1, y, 'rabanete', 1)
    put(c, x, y, 'rabanete', -1)
    put(c, x + 1, y, 'rabanete', -3)
  })
  plume(c, 16, 3, 0.8, 'rabanete')
  for (const [side, tone] of [
    [-1, 1],
    [1, 0],
  ] as const)
    broadLeaf(c, [16 + side * 2, 29], side < 0 ? -158 : -22, 13, 7, LANCE, 'folha', {
      base: tone,
      rib: ['rabanete', 1],
      shadow: 2,
    })
  return c
}

/** Art px between two pairs of grains up a big wheat ear. */
const WHEAT_STEP = 4.5
/** The pairs' reach to each side, from the foot of the ear up: full in the middle, narrow at both ends. */
const WHEAT_REACH = [3, 4, 3.8, 2.8] as const

/** A plump beardless ear standing on (x, y), its grains two by two in a plait; `k` is its size, `line` parts them. */
export function bigWheatEar(
  c: Canvas,
  x: number,
  y: number,
  k = 1,
  reach: readonly number[] = WHEAT_REACH,
  between: readonly [string, number] = ['madeira', -4],
): void {
  const grain = (gx: number, gy: number, turn: number, tone: number): void =>
    setOff(
      c,
      (layer) => tiltedBall(layer, gx, gy, 3.8 * k, 2.2 * k, turn, 'milho', { base: tone, range: 2, dither: false }),
      between,
    )
  grain(x, y - (reach.length * WHEAT_STEP + 0.6) * k, -Math.PI / 2, 0)
  for (let i = reach.length - 1; i >= 0; i--)
    for (const side of [1, -1] as const)
      grain(
        x + side * reach[i]! * k,
        y - (i * WHEAT_STEP + 1.6) * k,
        -Math.PI / 2 + side * (0.5 + reach[i]! * 0.08),
        side < 0 ? 0 : -1,
      )
}

/** One big ear of wheat on its straw, a dry blade curling off it. */
function trigo(): Canvas {
  const c = canvas()
  bentStem(c, [13, 29], [15, 28], [15, 21], 'milho', 0)
  broadLeaf(c, [15, 27.5], -30, 13, 3.6, LANCE, 'palha', { base: 0, bend: 3 })
  bigWheatEar(c, 15.5, 24)
  return c
}

export const ICONS: readonly Icon[] = [
  ['arroz', 'Arroz', arroz],
  ['amaranto', 'Amaranto', amaranto],
  ['aveia', 'Aveia', aveia],
  ['trigo', 'Trigo', trigo],
]
