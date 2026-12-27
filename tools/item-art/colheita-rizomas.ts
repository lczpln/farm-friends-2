/** Harvest icons of the rhizomes and yams (fases-rizomas.ts, fases-caras.ts), one canvas px = one art px. */
import { HEART, broadLeaf } from './broad-leaf'
import { setOff } from './fases-kit'
import { type Pt, ball, canvas, line, nudge, put, tiltedBall, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A finger of a rhizome: from its joint to its tip, the radius at each end, its tone. Back ones first. */
type Finger = readonly [from: Pt, to: Pt, joint: number, tip: number, tone: number]

/** Rings across a finger every so many art px. */
const RING_STEP = 4

/** A ringed finger of `family`, a dark line where it lies over the others. */
function finger(c: Canvas, [from, to, joint, tip, tone]: Finger, family: string): void {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1])
  setOff(
    c,
    (layer) =>
      tube(layer, from, to, joint, tip, family, { base: tone, range: 2, round: true, dither: false }, (x, y, t, s) => {
        const along = t * len + s * s * 1.6
        if (along > 2 && along < len - 0.5 && along % RING_STEP < 1) nudge(layer, x, y, -2)
      }),
    [family, -4],
  )
}

/** A cut face: the skin's rim, the flesh, a paler or darker ring in it. */
function cutFace(
  c: Canvas,
  [x, y]: Pt,
  [rx, ry]: Pt,
  turn: number,
  [skin, flesh, heart]: readonly [string, readonly [string, number], readonly [string, number]],
): void {
  tiltedBall(c, x, y, rx + 1, ry + 1, turn, skin, { base: -2, range: 1, dither: false })
  tiltedBall(c, x, y, rx, ry, turn, flesh[0], { base: flesh[1], range: 0 })
  tiltedBall(c, x, y, rx * 0.55, ry * 0.55, turn, heart[0], { base: heart[1], range: 0 })
}

const GINGER_FINGERS: readonly Finger[] = [
  [[20, 13], [27, 5], 3.8, 2.9, -1],
  [[11, 16], [8, 6], 4, 3.1, 1],
  [[17, 19], [22, 27], 4, 3.2, -1],
  [[8, 20], [6, 27], 3.4, 2.6, 0],
  [[7, 20], [25, 16], 5.2, 4.6, 0],
]

/** A ginger hand: short ringed fingers off one body, one snapped on its pale yellow flesh. */
function gengibre(): Canvas {
  const c = canvas()
  for (const f of GINGER_FINGERS) finger(c, f, 'palha')
  cutFace(c, [27, 15.5], [2.6, 3.8], 0.1, ['palha', ['milho', 2], ['milho', 1]])
  for (const [x, y] of [
    [8, 3],
    [28, 3],
  ] as const)
    put(c, x, y, 'rabanete', 1) // the pink buds at the tips
  return c
}

const TURMERIC_FINGERS: readonly Finger[] = [
  [[14, 11], [27, 4], 3.6, 2.5, -1],
  [[8, 11], [4, 4], 3.4, 2.4, 1],
  [[5, 14], [20, 15], 5, 4.2, 0],
]

/** Turmeric: slim fingers in a brown skin, cut on bright orange, two orange slices in front. */
function curcuma(): Canvas {
  const c = canvas()
  for (const f of TURMERIC_FINGERS) finger(c, f, 'madeira')
  cutFace(c, [21.5, 15], [2.6, 3.8], 0.1, ['madeira', ['laranja', 0], ['laranja', -1]])
  for (const [x, y] of [
    [10, 24.5],
    [21, 25.5],
  ] as const)
    setOff(c, (layer) => {
      cutFace(layer, [x, y + 1], [5, 3], 0, ['madeira', ['laranja', 0], ['laranja', 0]])
      cutFace(layer, [x, y], [5, 3], 0, ['madeira', ['laranja', 0], ['laranja', -1]])
    })
  return c
}

/** The rough skin's marks on the yam: [along 0..1, across -1..1]. */
const YAM_ROOTLETS: readonly (readonly [Pt, Pt])[] = [
  [
    [9, 11],
    [6, 9],
  ],
  [
    [5, 18],
    [2, 17],
  ],
  [
    [17, 24],
    [18, 27],
  ],
  [
    [10, 27],
    [10, 30],
  ],
]

/** A yam: a long thick root in rough dark brown skin, cut on plain white flesh, a slice of it in front. */
function cara(): Canvas {
  const c = canvas()
  for (const [from, to] of YAM_ROOTLETS) line(from, to, (x, y) => put(c, x, y, 'terra', -2))
  tube(c, [24, 7], [9, 21], 5.6, 7, 'terra', { base: -1, range: 2, round: true }, (x, y) => {
    if ((x * 7 + y * 3) % 11 === 0) {
      nudge(c, x, y, -2)
      nudge(c, x + 1, y, -1)
    }
    if ((x * 5 + y * 11) % 17 === 0) nudge(c, x, y, 2)
  })
  cutFace(c, [25, 6.4], [3, 5], 0.74, ['terra', ['algodao', 1], ['algodao', 2]])
  setOff(c, (layer) => {
    ball(layer, 23, 25.4, 7, 4.8, 'terra', { base: -2, range: 1, dither: false })
    cutFace(layer, [23, 24], [6, 3.8], 0, ['terra', ['algodao', 1], ['algodao', 2]])
  })
  return c
}

/** An aerial yam: two lobes of grey brown, smooth, a few dark eyes. */
function airYam(c: Canvas, x: number, y: number, r: number, tone: number, eyes: readonly Pt[]): void {
  setOff(c, (layer) => {
    tiltedBall(layer, x + r * 0.4, y + r * 0.5, r * 0.9, r * 0.75, 0.6, 'terra', { base: tone, range: 2 })
    tiltedBall(layer, x - r * 0.2, y - r * 0.2, r, r * 0.85, 0.5, 'terra', { base: tone + 1, range: 2 })
    for (const [dx, dy] of eyes) {
      put(layer, x + dx, y + dy, 'terra', -3)
      put(layer, x + dx + 1, y + dy, 'terra', -2)
      put(layer, x + dx, y + dy - 1, 'terra', 3)
    }
  })
}

/** Air yams still on their vine under a heart leaf: they hang, they are not dug up. */
function caraDoAr(): Canvas {
  const c = canvas()
  line([2, 4], [30, 7], (x, y) => {
    put(c, x, y, 'grama', 1)
    put(c, x, y + 1, 'grama', -2)
  })
  line([10, 5], [10, 13], (x, y) => put(c, x, y, 'grama', 0))
  line([23, 6], [23, 17], (x, y) => put(c, x, y, 'grama', -1))
  airYam(c, 10, 19, 7.4, 1, [
    [-4, 1],
    [2, -3],
    [1, 4],
  ])
  airYam(c, 23, 22, 5.6, 0, [
    [-2, 1],
    [2, 3],
  ])
  broadLeaf(c, [18, 5], 68, 14, 13, HEART, 'folha', { base: 1, rib: ['grama', 2], shadow: 2, bend: 1 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['gengibre', 'Gengibre', gengibre],
  ['curcuma', 'Cúrcuma', curcuma],
  ['cara-do-ar', 'Cará-do-ar', caraDoAr],
  ['cara', 'Cará', cara],
]
