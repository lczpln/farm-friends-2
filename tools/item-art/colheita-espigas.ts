/** Harvest icons of the late grains (fases-espigas.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
import { setOff, toward } from './fases-kit'
import { type Pt, ball, canvas, line, put, tiltedBall } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A stalk two px thick, lit on its left. */
function stalkUp(c: Canvas, from: Pt, to: Pt, family: string): void {
  line(from, to, (x, y) => {
    put(c, x - 1, y, family, 1)
    put(c, x, y, family, -1)
  })
}

/** A round grain with the dark line that parts it from what lies behind. */
const grain = (c: Canvas, [x, y]: Pt, r: number, family: string, base: number): void =>
  setOff(c, (layer) => ball(layer, x, y, r, r * 0.92, family, { base, range: 2, dither: false }))

/** The sorghum head's grains by row, from its tip down, and the art px between grains and between rows. */
const SORGHUM_HEAD: readonly number[] = [1, 2, 3, 4, 3, 4, 3, 2]
const SORGHUM_GRAIN = { across: 4, down: 2.6 } as const
/** The head's grains that are still pale, by row and place in it. */
const PALE_GRAINS: ReadonlySet<string> = new Set(['1:0', '2:2', '3:1', '4:0', '5:3', '5:1', '6:2'])

/** A sorghum head on its long cane between two strap leaves: round rust grains, some still pale. */
function sorgo(): Canvas {
  const c = canvas()
  stalkUp(c, [16, 30], [16, 20], 'folha-clara')
  broadLeaf(c, [15, 27], -142, 15, 4.4, LANCE, 'folha-clara', { base: 1, rib: ['grama', 3], bend: 8 })
  broadLeaf(c, [17, 25], -38, 15, 4.4, LANCE, 'folha-clara', { base: 0, rib: ['grama', 3], bend: 8 })
  const { across, down } = SORGHUM_GRAIN
  setOff(c, (layer) => {
    tiltedBall(layer, 16, 12, 10.6, 7.6, Math.PI / 2, 'tijolo', { base: -4, range: 0 })
    SORGHUM_HEAD.forEach((n, row) => {
      for (let i = 0; i < n; i++) {
        const off = i - (n - 1) / 2
        const pale = PALE_GRAINS.has(`${row}:${i}`)
        const base = off < -0.6 ? 1 : off > 0.6 ? -1 : 0
        const at: Pt = [16 + off * across, 3 + row * down]
        ball(layer, at[0], at[1], 2, 1.8, pale ? 'palha' : 'tijolo', {
          base: base + (pale ? 0 : 1),
          range: 2,
          dither: false,
        })
      }
    })
  })
  return c
}

/** Quinoa plumes: x and y of the foot, how many rows of seed, tone. Back ones first. */
const QUINOA_PLUMES: readonly (readonly [x: number, y: number, rows: number, tone: number])[] = [
  [7, 20, 6, 0],
  [22.5, 19, 6, -1],
  [14.5, 24, 10, 0],
]
/** How many seeds in each of a plume's rows, from its tip down. */
const PLUME_ROWS: readonly number[] = [1, 1, 2, 1, 2, 3, 2, 3, 2, 1]
/** The pale seeds heaped at the plume's foot. */
const QUINOA_SEEDS: readonly Pt[] = [
  [24.5, 23],
  [20.8, 26],
  [28, 26],
  [17, 29],
  [24.2, 29],
]

/** Quinoa plumes, orange with yellow tips, on their stalk with a leaf; pale round seeds at their foot. */
function quinoa(): Canvas {
  const c = canvas()
  stalkUp(c, [14, 30], [14, 22], 'folha-clara')
  broadLeaf(c, [13, 29], -158, 11, 7, LANCE, 'folha', { base: 1, rib: ['grama', 1], shadow: 2 })
  for (const [x, y, rows, tone] of QUINOA_PLUMES)
    for (let row = 0; row < rows; row++) {
      const n = PLUME_ROWS[rows < PLUME_ROWS.length ? row + 1 : row]!
      for (let i = 0; i < n; i++) {
        const off = i - (n - 1) / 2
        const at: Pt = [x + off * 3.2, y - (rows - 1 - row) * 2.3]
        ball(c, at[0], at[1], 2.1, 2, row < rows * 0.3 ? 'milho' : 'laranja', {
          base: tone + (off < 0 ? 1 : off > 0 ? -1 : 0) - (row % 2),
          range: 2,
          dither: false,
        })
      }
    }
  for (const at of QUINOA_SEEDS) grain(c, at, 2.4, 'algodao', 0)
  return c
}

/** An ear's grains from its foot: how many pairs, art px between two of them. */
const EAR = { pairs: 5, step: 3.2 } as const
/** The bristles past the ear, by how far off its middle each leaves and ends (px) and its length: a brush, its hairs
 *  apart enough for the line round each. */
const BRISTLES: readonly (readonly [from: number, to: number, len: number])[] = [
  [-3, -9, 14],
  [-1.5, -4.5, 17],
  [0, 0, 18],
  [1.5, 4.5, 17],
  [3, 9, 14],
]

/** A barley ear lying aslant: two rows of plump grains, a brush of long bristles past them. */
export function barleyIcon(c: Canvas, foot: Pt, deg: number, k: number): void {
  const a = (deg * Math.PI) / 180
  const beside = (along: number, off: number): Pt => {
    const [x, y] = toward(foot, deg, along * k)
    return [x - Math.sin(a) * off * k, y + Math.cos(a) * off * k]
  }
  line(beside(-6, 0), foot, (x, y) => {
    put(c, x, y, 'palha', 1)
    put(c, x + 1, y, 'palha', -2)
  })
  const top = (EAR.pairs - 1) * EAR.step
  for (const [from, to, len] of BRISTLES)
    line(beside(top, from), beside(top + len, to), (x, y) => put(c, x, y, 'palha', from < 0 ? 2 : 0))
  for (let i = EAR.pairs - 1; i >= 0; i--)
    for (const side of [1, -1]) {
      const [x, y] = beside((i + 0.4) * EAR.step, side * 2.6)
      const tone = side < 0 ? 1 : 0
      setOff(
        c,
        (layer) =>
          tiltedBall(layer, x, y, 3.9 * k, 2.5 * k, a + side * 0.5, 'palha', { base: tone, range: 2, dither: false }),
        ['palha', -4],
      )
    }
}

function cevada(): Canvas {
  const c = canvas()
  barleyIcon(c, [6, 25], -46, 1)
  return c
}

export const ICONS: readonly Icon[] = [
  ['sorgo', 'Sorgo', sorgo],
  ['quinoa', 'Quinoa', quinoa],
  ['cevada', 'Cevada', cevada],
]
