/** Harvest icons of the crops grown for what is under the soil (fases-raizes.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
import { setOff, toward } from './fases-kit'
import { type Pt, ball, canvas, line, nudge, put, tiltedBall, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A taro corm: a ringed brown lump cut across, its white flesh specked with purple. */
function inhame(): Canvas {
  const c = canvas()
  const [cx, cy, turn] = [15, 17, -0.7]
  tiltedBall(c, cx, cy, 14, 10, turn, 'terra', { base: 0, range: 2 })
  // the rings of its old leaves, across the lump
  const [ux, uy] = [Math.cos(turn), Math.sin(turn)]
  for (const along of [-10, -6.5, -3, 0.5])
    for (let across = -10; across <= 10; across += 0.5) {
      const bow = along + 2 - (across / 10) ** 2 * 3
      const [x, y] = [Math.round(cx + ux * bow - uy * across - 0.5), Math.round(cy + uy * bow + ux * across - 0.5)]
      nudge(c, x, y, -1)
      if (!(Math.round(across * 2) % 5)) nudge(c, x + 1, y + 1, -1)
    }
  // the cut face
  const face: Pt = [cx + ux * 6.6, cy + uy * 6.6]
  tiltedBall(c, face[0], face[1], 5.4, 8.6, turn, 'terra', { base: -2, range: 1 })
  tiltedBall(c, face[0] + 0.4, face[1] - 0.4, 4.4, 7.4, turn, 'algodao', { base: 1, range: 1, dome: 0.3 })
  for (const [dx, dy] of [
    [-1, -4],
    [2, -3],
    [-3, -1],
    [0, -1],
    [1, 2],
    [3, 1],
    [-1, 1],
    [3, 4],
    [4, -1],
  ] as const)
    put(c, Math.round(face[0] + dx), Math.round(face[1] + dy), 'flor', -1)
  // the stub of the stalks
  line([5, 27], [3, 29], (x, y) => put(c, x, y, 'terra', -2))
  return c
}

/** The garlic head's cloves, back ones first: x off its middle, half width, tone. */
const CLOVES: readonly (readonly [dx: number, half: number, tone: number])[] = [
  [-7, 5, 0],
  [7, 5, -1],
  [-3.2, 5, 0],
  [3.6, 5, 0],
]

/** A garlic head, purple down its skin, one clove fallen off. */
function alho(): Canvas {
  const c = canvas()
  const [cx, cy] = [14, 18]
  // the dry neck, then the skin spreading over the cloves
  tube(c, [cx + 2, 2], [cx, 12], 1.6, 3, 'algodao', { base: -1, range: 2 })
  for (const [dx, half, tone] of CLOVES) {
    const tall = 9.5 - Math.abs(dx) * 0.22
    ball(c, cx + dx, cy + 0.4, half + 0.9, tall + 0.6, 'flor', { base: -1, range: 1 })
    ball(c, cx + dx, cy, half, tall, 'algodao', { base: tone, range: 2 })
  }
  // the skin gathered at the neck
  for (let k = 0; k < 5; k++)
    for (let dx = -2 - k; dx <= 2 + k; dx++)
      if (k < 3 || Math.abs(dx) < 5) put(c, cx + dx, 8 + k, 'algodao', dx < -k * 0.4 ? 1 : dx > k * 0.6 ? -2 : 0)
  // purple streaks running down
  for (const [dx] of CLOVES)
    for (let j = -3; j < 6; j++)
      if (j % 4 !== 0) put(c, Math.round(cx + dx * (1 - (j / 14) ** 2)), cy + j, 'flor', dx < 0 ? 1 : 0)
  for (const dx of [-3, -1, 1, 3])
    line([cx + dx, 27], [cx + dx * 1.3, 29], (x, y) => put(c, x, y, 'palha', dx < 0 ? 0 : -2))
  // the loose clove, leaning on the head
  tiltedBall(c, 25.5, 24.5, 6, 3.8, -1.1, 'flor', { base: -1, range: 1 })
  tiltedBall(c, 25, 24.5, 5.4, 3.2, -1.1, 'algodao', { base: 0, range: 2 })
  put(c, 28, 18, 'palha', 0)
  put(c, 27, 19, 'palha', 1)
  return c
}

/** The arrowroot's ring marks, broken and uneven, as [along 0..1, from, to] across it (-1 lit side .. 1): never a whole
 *  ring, or the root reads as a grub. */
const RHIZOME_MARKS: readonly (readonly [t: number, from: number, to: number])[] = [
  [0.1, -0.9, 0.1],
  [0.2, 0.1, 0.9],
  [0.33, -0.8, -0.1],
  [0.45, -0.1, 0.8],
  [0.57, -0.9, 0],
  [0.72, -0.2, 0.7],
]
/** Its rootlets, one px wide. */
const ROOTLETS: readonly (readonly [Pt, Pt])[] = [
  [
    [19, 20],
    [21, 24],
  ],
  [
    [10, 19],
    [7, 18],
  ],
  [
    [11, 25],
    [13, 28],
  ],
  [
    [18, 11],
    [15, 9],
  ],
]

/** The rhizome's shape with its two crown leaves; `each` paints over the root by its place along and across. */
export function arrowrootShape(c: Canvas, each?: (x: number, y: number, t: number, s: number) => void): void {
  tube(c, [25, 8], [14, 18], 3.6, 5.4, 'algodao', { base: 0, range: 2, round: true }, (x, y, t, s) =>
    each?.(x, y, t * 0.55, s),
  )
  tube(c, [14, 18], [3, 29], 5.4, 0.8, 'algodao', { base: 0, range: 2 }, (x, y, t, s) =>
    each?.(x, y, 0.55 + t * 0.45, s),
  )
  broadLeaf(c, [24, 8], -128, 10, 5.4, LANCE, 'folha-clara', { base: 1, rib: ['grama', 3], shadow: 2 })
  broadLeaf(c, [25, 8], 58, 10, 5.4, LANCE, 'folha-clara', { base: -1, rib: ['grama', 2], shadow: 2 })
  tube(c, [25, 8], [30, 2], 1.8, 0.9, 'grama', { base: 1, range: 2 })
}

/** An arrowroot rhizome: a white spindle marked by the edges of its papery scales, its leaves still on. */
function araruta(): Canvas {
  const c = canvas()
  for (const [from, to] of ROOTLETS) line(from, to, (x, y) => put(c, x, y, 'terra', 1))
  arrowrootShape(c, (x, y, t, s) => {
    for (const [at, from, to] of RHIZOME_MARKS)
      if (s >= from && s <= to && Math.abs(t - at - s * s * 0.03) < 0.018) put(c, x, y, 'terra', 3)
  })
  return c
}

/** The rings of a cut beet from its rim to its heart: share of the radius and tone. */
const BEET_RINGS: readonly (readonly [r: number, tone: number])[] = [
  [1, -2],
  [0.82, 1],
  [0.62, -2],
  [0.46, 1],
  [0.24, -2],
]

/** A deep red beet with its stalks and tail, a cut slice showing its rings in front. */
function beterraba(): Canvas {
  const c = canvas()
  for (const [deg, tone] of [
    [-122, 0],
    [-58, -1],
    [-90, 1],
  ] as const) {
    const heart = toward([13, 11], deg, 3)
    line([13, 11], heart, (x, y) => {
      put(c, x, y, 'rabanete', 1)
      put(c, x + 1, y, 'rabanete', -1)
    })
    broadLeaf(c, heart, deg, 8, 5.4, LANCE, 'folha', { base: tone, rib: ['rabanete', 1] })
  }
  tube(c, [12, 24], [8, 30], 2.6, 0.5, 'rabanete', { base: -2, range: 2 })
  ball(c, 13, 18, 9.4, 8, 'rabanete', { base: -2, range: 2, glint: ['rabanete', 3] })
  setOff(c, (layer) => {
    for (const [r, tone] of BEET_RINGS) ball(layer, 23, 23.5, 6.8 * r, 6 * r, 'rabanete', { base: tone, range: 0 })
  })
  return c
}

export const ICONS: readonly Icon[] = [
  ['inhame', 'Inhame', inhame],
  ['alho', 'Alho', alho],
  ['araruta', 'Araruta', araruta],
  ['beterraba', 'Beterraba', beterraba],
]
