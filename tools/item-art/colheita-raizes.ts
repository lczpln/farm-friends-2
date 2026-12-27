/** Harvest icons of the crops grown for what is under the soil (fases-raizes.ts), one canvas px = one art px. */
import { LANCE, broadLeaf } from './broad-leaf'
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

/** Rings along the arrowroot's rhizome. */
const RHIZOME_RINGS = 7

/** An arrowroot rhizome: a white spindle ringed by the edges of its papery brown scales. */
function araruta(): Canvas {
  const c = canvas()
  const rings = (x: number, y: number, t: number, s: number): void => {
    const at = t * RHIZOME_RINGS + s * s * 0.5
    const into = at - Math.floor(at)
    if (into < 0.2) put(c, x, y, 'terra', s < 0 ? 1 : -1)
    else if (into > 0.82) nudge(c, x, y, -1)
  }
  tube(c, [27, 6], [14, 18], 3.2, 5.2, 'algodao', { base: 0, range: 2, round: true }, (x, y, t, s) =>
    rings(x, y, t * 0.55, s),
  )
  tube(c, [14, 18], [3, 29], 5.2, 0.8, 'algodao', { base: 0, range: 2 }, (x, y, t, s) =>
    rings(x, y, 0.55 + t * 0.45, s),
  )
  // two lance leaves of its crown, so it is a root and not a grub
  broadLeaf(c, [26, 7], -128, 10, 5, LANCE, 'folha-clara', { base: 1, rib: ['grama', 3], shadow: 2 })
  broadLeaf(c, [27, 7], 62, 10, 5, LANCE, 'folha-clara', { base: -1, rib: ['grama', 2], shadow: 2 })
  tube(c, [26, 7], [30, 2], 1.8, 0.9, 'grama', { base: 1, range: 2 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['inhame', 'Inhame', inhame],
  ['alho', 'Alho', alho],
  ['araruta', 'Araruta', araruta],
]
