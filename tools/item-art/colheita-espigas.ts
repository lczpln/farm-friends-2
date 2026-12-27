/** Harvest icons of the late grains (fases-espigas.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
import { type Bunch, grainHead } from './fases-espigas'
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

/** The bunches of the icon's sorghum head, widest halfway up: x and height off its foot, radius. Back ones first. */
const SORGHUM_BUNCHES: readonly Bunch[] = [
  [3.4, 23.6, 1.4],
  [0.2, 20.6, 1.9],
  [5.6, 18.4, 1.8],
  [-3, 16.6, 2],
  [2.2, 14.8, 2.3],
  [8, 13.2, 2],
  [-6.4, 11.2, 2.1],
  [-1, 9.8, 2.4],
  [4.8, 8.6, 2.3],
  [-5.4, 5, 2.1],
  [0.4, 4, 2.3],
  [5.4, 3, 1.9],
]

/** A loose sorghum head on its bare cane, one strap leaf hanging from it. */
function sorgo(): Canvas {
  const c = canvas()
  stalkUp(c, [13, 30], [15, 20], 'folha-clara')
  broadLeaf(c, [14, 29], -30, 15, 4.6, LANCE, 'folha-clara', { base: 0, rib: ['grama', 3], bend: 5 })
  grainHead(c, 14.5, 24.8, SORGHUM_BUNCHES, 'tijolo', 1)
  return c
}

/** The quinoa plume's seeds, set by rows along it: how many in each, from its foot to its tip. */
const PLUME_ROWS: readonly number[] = [2, 3, 4, 3, 4, 3, 4, 3, 2, 3, 2, 1]
/** Which of its seeds are the pale ones, one in so many. */
const PALE_SEED = 6

/** One quinoa plume from `foot` along `deg`, its round seeds `r` art px in radius. */
export function quinoaPlume(c: Canvas, foot: Pt, deg: number, r: number): void {
  const across = (deg + 90) * (Math.PI / 180)
  setOff(c, (layer) => {
    let count = 0
    PLUME_ROWS.forEach((n, row) => {
      const [x, y] = toward(foot, deg, row * r * 1.22)
      for (let i = 0; i < n; i++) {
        const off = (i - (n - 1) / 2) * r * 1.9
        const pale = count++ % PALE_SEED === 3
        const [gx, gy] = [x + Math.cos(across) * off, y + Math.sin(across) * off]
        ball(layer, gx, gy, r + 0.5, r + 0.5, 'laranja', { base: -4, range: 0 })
        ball(layer, gx, gy, r, r, pale ? 'milho' : 'laranja', {
          base: off < 0 ? 1 : off > 0 ? -1 : 0,
          range: 2,
          dither: false,
        })
      }
    })
  })
}

/** A quinoa plume lying aslant, its round orange seeds packed along it, two green leaves at its foot. */
function quinoa(): Canvas {
  const c = canvas()
  stalkUp(c, [4, 30], [10, 23], 'folha-clara')
  broadLeaf(c, [8, 26], -170, 9, 6, LANCE, 'folha', { base: 1, rib: ['grama', 1], shadow: 2 })
  broadLeaf(c, [9, 26], 8, 14, 8, LANCE, 'folha', { base: 0, rib: ['grama', 1], shadow: 2 })
  quinoaPlume(c, [10.5, 22], -52, 1.75)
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
