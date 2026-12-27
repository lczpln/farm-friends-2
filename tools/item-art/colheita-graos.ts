/** Harvest icons of the grains (fases-graos.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
import { plume } from './fases-graos'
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

/** The rice panicle's grains, clear of each other so the line runs round each one: how far along the bow, how far
 *  they hang under it, tone. */
const RICE_GRAINS: readonly (readonly [t: number, hang: number, tone: number])[] = [
  [0.46, 5, 1],
  [0.63, 5, 0],
  [0.79, 5, 0],
  [0.96, 5, -1],
  [0.53, 12.5, 1],
  [0.7, 12.5, 0],
  [0.87, 12.5, -1],
]
/** The polished grains heaped under it, back ones first: x, y and turn. */
const WHITE_RICE: readonly (readonly [x: number, y: number, turn: number])[] = [
  [18, 23.5, 0.5],
  [24, 24, -0.4],
  [14, 27, -0.6],
  [20.5, 27, 0.1],
  [27, 27.5, 0.7],
  [17, 30, 0.3],
  [24, 30, -0.2],
]

/** A golden rice panicle bowed over a small heap of polished white grains. */
function arroz(): Canvas {
  const c = canvas()
  const [a, ctrl, b]: [Pt, Pt, Pt] = [
    [4, 30],
    [2, -9],
    [30, 9],
  ]
  broadLeaf(c, [5, 28], -30, 9, 3.6, LANCE, 'grama', { base: 0 })
  bentStem(c, a, ctrl, b, 'palha', 0)
  for (const [t, hang, tone] of RICE_GRAINS) {
    const [x, top] = curve(a, ctrl, b, t)
    const y = top + hang
    line([x, top], [x, y - 2], (px, py) => put(c, px, py, 'palha', -1))
    tiltedBall(c, x, y, 3.6, 2.1, 1.4, 'milho', { base: tone, range: 2 })
  }
  for (const [x, y, turn] of WHITE_RICE) {
    tiltedBall(c, x, y, 4, 2.5, turn, 'palha', { base: -3, range: 0 }) // the dark between two grains
    tiltedBall(c, x, y, 3.4, 1.8, turn, 'algodao', { base: 0, range: 2 })
  }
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

export const ICONS: readonly Icon[] = [
  ['arroz', 'Arroz', arroz],
  ['amaranto', 'Amaranto', amaranto],
  ['aveia', 'Aveia', aveia],
]
