/** Harvest icons of the crops grown for a fruit (fases-frutos.ts), one canvas px = one art px. */
import { type Pt, ball, canvas, line, nudge, put, tiltedBall, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** The green star left on a fruit where its stalk was, points hanging over the shoulders, a bent stalk on top. */
function calyx(c: Canvas, x: number, y: number, half: number, stalkTo: Pt): void {
  for (let dx = -half; dx <= half; dx++) {
    const point = (dx + half) % 3 === 0 ? 2 : 1
    for (let j = 0; j < point + (Math.abs(dx) < half ? 1 : 0); j++)
      put(c, x + dx, y + j, 'grama', (dx < 0 ? 1 : -1) - j)
  }
  line([x, y - 1], stalkTo, (px, py) => {
    put(c, px, py, 'grama', 1)
    put(c, px + 1, py, 'grama', -1)
  })
}

/** Two jilós: an unripe green one in front, a ripe orange one behind it. */
function jilo(): Canvas {
  const c = canvas()
  const fruit = (x: number, y: number, family: string, base: number) => {
    ball(c, x + 0.5, y, 6.8, 9, family, { base, range: 2, shadow: 2, glint: ['algodao', 1] })
    // pale stripes fading down from the shoulder
    for (const k of [-0.45, 0.1, 0.6])
      for (let j = -7; j < 0; j += 1)
        if (j % 3) nudge(c, Math.round(x + k * 6.8 * Math.sqrt(1 - (j / 9) ** 2)), y + j, 1)
  }
  fruit(22, 14, 'laranja', 0)
  calyx(c, 22, 5, 3, [24, 2])
  fruit(9, 20, 'grama', 1)
  calyx(c, 9, 11, 3, [8, 7])
  return c
}

/** A red bell pepper: blocky, three lobes, a stout green stalk in the dimple. */
function pimentao(): Canvas {
  const c = canvas()
  for (const [x, w, tone] of [
    [8.5, 6, 0],
    [23.5, 6, -1],
  ] as const) {
    ball(c, x, 13, w, 6.5, 'fruta', { base: tone, range: 2 })
    ball(c, x + (16 - x) * 0.15, 21, w - 0.6, 8, 'fruta', { base: tone, range: 2 })
    ball(c, x, 17, w, 8, 'fruta', { base: tone, range: 2 })
  }
  ball(c, 16, 14.5, 6, 6, 'fruta', { base: 0, range: 2 })
  ball(c, 16, 21, 5.8, 9, 'fruta', { base: 0, range: 2 })
  // the grooves between the lobes
  for (let y = 11; y < 27; y++) {
    const out = Math.round(5 + 1.2 * Math.sin(((y - 9) / 20) * Math.PI))
    put(c, 16 - out, y, 'fruta', -2)
    nudge(c, 16 - out + 1, y, 1)
    put(c, 15 + out, y, 'fruta', -3)
  }
  // the wet shine
  for (const [x, y] of [
    [6, 12],
    [6, 13],
    [5, 14],
    [5, 15],
    [5, 16],
    [14, 13],
    [14, 14],
    [14, 15],
  ] as const)
    put(c, x, y, x === 14 ? 'fruta' : 'algodao', x === 14 ? 3 : 1)
  for (let dx = -4; dx <= 4; dx++) put(c, 16 + dx, 9, 'fruta', -3)
  ball(c, 16, 8.5, 4, 1.8, 'grama', { base: -1, range: 1 })
  tube(c, [16, 8], [19, 2], 1.8, 1.4, 'grama', { base: 0, range: 2 })
  put(c, 19, 2, 'grama', 3)
  put(c, 20, 2, 'grama', 2)
  return c
}

/** An eggplant lying across the cell, nearly black, one long shine down its back. */
function berinjela(): Canvas {
  const c = canvas()
  tiltedBall(c, 12, 20, 10, 8.4, -0.75, 'uva', { base: -1, range: 2 })
  tube(c, [11, 21], [22, 9], 7.4, 4.4, 'uva', { base: -1, range: 2, round: true })
  line([7, 16], [17, 6], (x, y, k, n) => {
    if (k < 2 || k > n - 2) return
    put(c, x + 1, y + 1, 'flor', k < n * 0.7 ? 2 : 0)
    put(c, x + 1, y + 2, 'flor', -1)
  })
  // the cap: a green sleeve with points running down the fruit
  tiltedBall(c, 24, 7.6, 3.6, 5.6, -0.8, 'grama', { base: 0, range: 2, shadow: 2 })
  for (const [from, to] of [
    [
      [20, 6],
      [17, 7],
    ],
    [
      [22, 9],
      [19, 12],
    ],
    [
      [25, 12],
      [24, 15],
    ],
  ] as const)
    line(from, to, (x, y) => {
      put(c, x, y, 'grama', 1)
      put(c, x + 1, y, 'grama', -1)
    })
  tube(c, [25, 7], [30, 2], 1.6, 1.3, 'grama', { base: 0, range: 2 })
  return c
}

/** A castor capsule: a red ball bristling with soft spines, a seam down its middle. */
function spinyCapsule(c: Canvas, cx: number, cy: number, r: number, tone: number): void {
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.13
    line(
      [cx + Math.cos(a) * r, cy + Math.sin(a) * r],
      [cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2)],
      (x, y) => put(c, x, y, 'fruta', tone + (Math.sin(a) + Math.cos(a) < 0 ? 2 : -1)),
    )
  }
  ball(c, cx + 0.5, cy + 0.5, r, r, 'fruta', { base: tone, range: 2 })
  for (let j = -r + 2; j < r - 1; j += 2)
    for (let i = -r + 2 + (j % 4 ? 1 : 0); i < r - 1; i += 3) nudge(c, Math.round(cx + i), Math.round(cy + j), 1)
}

/** A castor bean: a mottled oval with its pale bump at one end. */
function castorBean(c: Canvas, cx: number, cy: number): void {
  tiltedBall(c, cx, cy, 5.2, 3.8, -0.5, 'terra', { base: -2, range: 2, shadow: 2 })
  for (const [dx, dy] of [
    [-2, 1],
    [-1, 1],
    [0, -1],
    [1, -1],
    [-3, 0],
    [2, 1],
    [2, -2],
    [0, 2],
  ] as const)
    put(c, Math.round(cx + dx), Math.round(cy + dy), 'algodao', dx + dy < 0 ? 0 : -1)
  ball(c, cx + 5, cy - 3, 1.5, 1.4, 'algodao', { base: 0, range: 1 })
}

/** A cluster of castor capsules on its red stalk, a bean out of one beside it. */
function mamona(): Canvas {
  const c = canvas()
  line([17, 2], [13, 30], (x, y) => {
    put(c, x, y, 'fruta', -1)
    put(c, x + 1, y, 'fruta', -3)
  })
  spinyCapsule(c, 21, 7, 4, -1)
  spinyCapsule(c, 9, 9, 4.6, 0)
  spinyCapsule(c, 18, 17, 4.8, 0)
  spinyCapsule(c, 8, 22, 4.4, 0)
  castorBean(c, 22.5, 26)
  return c
}

export const ICONS: readonly Icon[] = [
  ['jilo', 'Jiló', jilo],
  ['pimentao', 'Pimentão', pimentao],
  ['berinjela', 'Berinjela', berinjela],
  ['mamona', 'Mamona', mamona],
]
