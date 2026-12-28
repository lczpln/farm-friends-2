/** Harvest icons of the crops picked green off a vine or a stalk (fases-trepadeiras.ts, fases-pimentas.ts), one canvas
 *  px = one art px. */
import { pod } from './colheita-vagens'
import { type Stamp, setOff, stamp } from './fases-kit'
import { chayoteFruit } from './fases-trepadeiras'
import { type Pt, ball, canvas, line, nudge, put, tiltedBall, toneOf, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** The dark line between two green pods. */
const GREEN_LINE = ['pinho', -4] as const

export type Curve = readonly [Pt, Pt, Pt]

/** A round pod along `curve` in one family, lit from the upper left. */
export function roundPod(c: Canvas, curve: Curve, half: (t: number) => number, family: string, base: number): void {
  pod(c, curve, half, (x, y, _t, s) =>
    put(c, x, y, family, toneOf([s * 0.5, s * -0.8, Math.sqrt(1 - Math.min(1, s * s))], x, y, { base, range: 2 })),
  )
}

/** A short stalk with its little cap at a pod's end. */
function podCap(c: Canvas, [x, y]: Pt, to: Pt): void {
  tiltedBall(c, x, y, 2, 2, 0, 'folha', { base: 0, range: 2 })
  line([x, y], to, (px, py) => put(c, px, py, 'folha', 1))
}

/** The snap beans, back one first. */
const SNAP_BEANS: readonly Curve[] = [
  [
    [27, 4],
    [16, 4],
    [2, 15],
  ],
  [
    [28, 10],
    [19, 9],
    [4, 23],
  ],
  [
    [28, 17],
    [22, 16],
    [9, 29],
  ],
]

/** Three long round green beans lying together. */
function vagem(): Canvas {
  const c = canvas()
  for (const curve of SNAP_BEANS)
    setOff(
      c,
      (layer) => {
        const half = (t: number) => (t > 0.86 ? 2 * (1 - (t - 0.86) / 0.14) + 0.4 : 2 + 0.25 * Math.sin(t * 22))
        roundPod(layer, curve, half, 'grama', 1)
        podCap(layer, curve[0], [curve[0][0] + 2, curve[0][1] - 2])
      },
      GREEN_LINE,
    )
  return c
}

/** The cowpea pods, very long and thin, bowed like rope. Back one first. */
const COWPEA_PODS: readonly Curve[] = [
  [
    [27, 3],
    [-6, 2],
    [6, 30],
  ],
  [
    [28, 5],
    [6, 7],
    [12, 27],
  ],
]
/** The black-eyed beans beside them, back ones first: x, y and turn. */
const BLACK_EYED: readonly (readonly [x: number, y: number, turn: number])[] = [
  [22, 15, 0.4],
  [26.5, 20.5, -0.5],
  [19, 21.5, -0.3],
  [23.5, 26.5, 0.2],
]

/** A black-eyed bean: a cream kidney, the dark eye on its bowed side. */
export function blackEyedBean(c: Canvas, x: number, y: number, turn: number): void {
  setOff(c, (layer) => {
    tiltedBall(layer, x, y, 4, 2.9, turn, 'algodao', { base: 0, range: 2, dither: false })
    const [ex, ey] = [Math.round(x + Math.sin(turn) * 1.6), Math.round(y - Math.cos(turn) * 1.6)]
    for (const dx of [-1, 0, 1]) put(layer, ex + dx, ey, 'madeira-escura', -3)
  })
}

/** Two rope-long straw pods, black-eyed beans beside them. */
function feijaoDeCorda(): Canvas {
  const c = canvas()
  for (const curve of COWPEA_PODS)
    setOff(c, (layer) => {
      const half = (t: number) => (t > 0.94 ? 0.6 : 1.5 + 0.5 * Math.abs(Math.sin(t * 24)))
      roundPod(layer, curve, half, 'palha', 1)
      podCap(layer, curve[0], [curve[0][0] + 2, curve[0][1] - 1])
    })
  for (const [x, y, turn] of BLACK_EYED) blackEyedBean(c, x, y, turn)
  return c
}

/** The snow peas, back one first, with where their peas swell. */
const SNOW_PEAS: readonly Curve[] = [
  [
    [27, 4],
    [18, 16],
    [3, 11],
  ],
  [
    [28, 14],
    [20, 29],
    [4, 24],
  ],
]
/** Where the peas swell along a snow pea. */
const PEA_BUMPS = [0.2, 0.36, 0.52, 0.68, 0.82] as const

/** Two broad flat pods, the small peas showing through them. */
function ervilhaTorta(): Canvas {
  const c = canvas()
  for (const curve of SNOW_PEAS)
    setOff(
      c,
      (layer) => {
        const half = (t: number) => 5.2 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)) ** 0.55
        pod(layer, curve, half, (x, y, _t, s) => put(layer, x, y, 'grama', s < -0.7 ? 3 : s > 0.72 ? -1 : 1))
        for (const t of PEA_BUMPS) {
          const [a, k, b] = curve
          const x = a[0] * (1 - t) ** 2 + 2 * k[0] * t * (1 - t) + b[0] * t * t
          const y = a[1] * (1 - t) ** 2 + 2 * k[1] * t * (1 - t) + b[1] * t * t
          ball(layer, x, y, 1.9, 1.9, 'grama', { base: 1, range: 2, dither: false })
        }
        podCap(layer, curve[0], [curve[0][0] + 2, curve[0][1] - 2])
      },
      GREEN_LINE,
    )
  return c
}

/** The deep folds of the chayote, from its puckered end up: where each starts, bends and ends. */
const CHAYOTE_FOLDS: readonly Curve[] = [
  [
    [15, 28],
    [15, 24],
    [16, 19],
  ],
  [
    [12, 28],
    [8, 23],
    [12, 14],
  ],
  [
    [19, 28],
    [23, 23],
    [19, 14],
  ],
]

/** One big chayote, a wrinkled pale pear. */
function chuchu(): Canvas {
  const c = canvas()
  chayoteFruit(c, 16, 3, 9.6)
  for (const curve of CHAYOTE_FOLDS)
    pod(
      c,
      curve,
      () => 0.6,
      (x, y) => {
        put(c, x, y, 'grama', -1)
        nudge(c, x - 1, y, 1)
      },
    )
  line([16, 4], [18, 1], (x, y) => {
    put(c, x, y, 'folha', 1)
    put(c, x + 1, y, 'folha', -1)
  })
  return c
}

/** An okra pod from its cap to its point, ridged along; `k` is its size. */
export function okra(c: Canvas, cap: Pt, tip: Pt, k = 1): void {
  const len = Math.hypot(cap[0] - tip[0], cap[1] - tip[1])
  const [ux, uy] = [(cap[0] - tip[0]) / len, (cap[1] - tip[1]) / len]
  setOff(
    c,
    (layer) => {
      tube(layer, cap, tip, 4 * k, 0.6, 'grama', { base: 1, range: 2, dither: false }, (x, y, t, s) => {
        if (t < 0.86 && Math.abs(Math.abs(s) - 0.42) < 0.16) nudge(layer, x, y, -2)
      })
      tiltedBall(layer, cap[0], cap[1], 2 * k, 4.4 * k, Math.atan2(uy, ux), 'folha', { base: 0, range: 2 })
      tube(layer, cap, [cap[0] + ux * 4 * k, cap[1] + uy * 4 * k], 1.6 * k, 1.4 * k, 'folha', { base: 1, range: 2 })
    },
    GREEN_LINE,
  )
}

/** The inside of a cut okra, a letter a px: five seeds W in a star, each in its little chamber d. */
const OKRA_STAR = {
  rows: [
    '...ppp...',
    '..ppWpp..',
    '.ppdWdpp.',
    'pWppdppWp',
    'pWdpcpdWp',
    'pppdcdppp',
    '.pdWpWdp.',
    '..pWpWp..',
    '...ppp...',
  ],
  legend: { p: ['grama', 3], c: ['grama', 1], d: ['grama', -1], W: ['algodao', 3] },
} as const satisfies Stamp

/** Two ridged okra pods, a cut slice with its star of seeds in front. */
function quiabo(): Canvas {
  const c = canvas()
  okra(c, [23, 6], [3, 17])
  okra(c, [26, 13], [8, 28])
  setOff(
    c,
    (layer) => {
      ball(layer, 24.5, 24.5, 5.6, 5.6, 'grama', { base: 0, range: 1 })
      stamp(layer, OKRA_STAR, 20, 20)
    },
    GREEN_LINE,
  )
  return c
}

/** One long curved red chilli with its green cap and stalk. */
function pimenta(): Canvas {
  const c = canvas()
  const curve: Curve = [
    [21, 11],
    [25, 28],
    [3, 27],
  ]
  roundPod(c, curve, (t) => 5 * (1 - t) ** 0.62 + 0.4, 'fruta', 0)
  // the wet shine down its back
  line([19, 11], [18, 19], (x, y, k) => put(c, x, y, k < 5 ? 'algodao' : 'fruta', k < 5 ? 1 : 3))
  tiltedBall(c, 21.6, 8, 5.4, 3.2, 0.1, 'grama', { base: 0, range: 2 })
  for (const dx of [-3, 0, 3]) put(c, 21 + dx, 11, 'grama', dx < 0 ? 1 : -1)
  tube(c, [22, 7], [26, 2], 1.5, 1.2, 'grama', { base: 1, range: 2 })
  return c
}

export const ICONS: readonly Icon[] = [
  ['vagem', 'Vagem', vagem],
  ['feijao-de-corda', 'Feijão-de-corda', feijaoDeCorda],
  ['ervilha-torta', 'Ervilha-torta', ervilhaTorta],
  ['chuchu', 'Chuchu', chuchu],
  ['quiabo', 'Quiabo', quiabo],
  ['pimenta', 'Pimenta', pimenta],
]
