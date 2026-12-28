/** Harvest icons of the pulses (fases-vagens.ts), one canvas px = one art px. */
import { setOff } from './fases-kit'
import { type Pt, ball, canvas, line, nudge, put, tiltedBall, toneOf } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** A pod along the curve a -> b bent by `ctrl`: `half(t)` px to each side; `each` may repaint a px by its place. */
export function pod(
  c: Canvas,
  [a, ctrl, b]: readonly [Pt, Pt, Pt],
  half: (t: number) => number,
  paint: (x: number, y: number, t: number, s: number) => void,
): void {
  const at = (t: number): Pt => [
    a[0] * (1 - t) ** 2 + 2 * ctrl[0] * t * (1 - t) + b[0] * t * t,
    a[1] * (1 - t) ** 2 + 2 * ctrl[1] * t * (1 - t) + b[1] * t * t,
  ]
  const N = 60
  for (let y = 0; y < c.H; y++)
    for (let x = 0; x < c.W; x++) {
      let best = { d: Infinity, t: 0, s: 0 }
      for (let i = 0; i <= N; i++) {
        const t = i / N
        const [px, py] = at(t)
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py)
        if (d >= best.d) continue
        const [qx, qy] = at(Math.min(1, t + 0.02))
        const [ux, uy] = [qx - px, qy - py]
        best = { d, t, s: Math.sign(ux * (y + 0.5 - py) - uy * (x + 0.5 - px)) * d }
      }
      const w = half(best.t)
      if (w > 0 && best.d <= w) paint(x, y, best.t, best.s / w)
    }
}

/** A dry pea pod split along its seam, the round green peas still in it, two rolled out. */
function ervilhaSeca(): Canvas {
  const c = canvas()
  const shape = [
    [3, 8],
    [13, 22],
    [28, 10],
  ] as const satisfies readonly [Pt, Pt, Pt]
  pod(
    c,
    shape,
    (t) => 7 * Math.sin(Math.PI * (0.06 + t * 0.88)) ** 0.7,
    (x, y, _t, s) =>
      // the husk, open like a boat: its near half pale outside, the dark inside above the peas
      put(c, x, y, 'palha', s > 0.1 ? toneOf([0, s * 0.8, 0.6], x, y, { base: 2, range: 2 }) : s < -0.72 ? 2 : -3),
  )
  for (const [x, y, r] of [
    [7.5, 11.5, 2.6],
    [12.5, 13.6, 3.2],
    [18.6, 13.4, 3.2],
    [24, 11, 2.7],
  ] as const)
    ball(c, x, y, r, r, 'grama', { base: 1, range: 2, glint: ['algodao', 1], shadow: 1 })
  line([3, 8], [1, 5], (x, y) => put(c, x + 1, y, 'madeira', 0))
  // two that rolled out, one in front of the other
  for (const [x, y] of [
    [22, 24],
    [17.5, 26],
  ] as const)
    setOff(c, (layer) => ball(layer, x, y, 3.4, 3.4, 'grama', { base: 1, range: 2, glint: ['algodao', 1] }))
  return c
}

/** The soybeans heaped in front of the pod, back ones first: x, y and turn. */
const SOYBEANS: readonly (readonly [x: number, y: number, turn: number])[] = [
  [19, 20, 0.3],
  [26, 21, -0.4],
  [14, 25.5, -0.3],
  [21.5, 25.5, 0.2],
  [28, 26.5, 0.5],
  [17, 28.4, 0.1],
  [25, 28.6, -0.2],
]

/** A slim fuzzy tan pod with three beans bulging in it, over a heap of round cream soybeans. */
function soja(): Canvas {
  const c = canvas()
  const mine: Pt[] = []
  const curve = [
    [27, 5],
    [9, 5],
    [4, 23],
  ] as const satisfies readonly [Pt, Pt, Pt]
  // three bulges between a stalk end and a drawn-out tip
  const half = (t: number): number =>
    t > 0.86 ? 1.9 * (1 - (t - 0.86) / 0.14) + 0.5 : 2.7 + 1.5 * Math.abs(Math.sin((t / 0.86) * Math.PI * 3))
  pod(
    c,
    curve,
    (t) => half(t) * Math.min(1, 0.35 + t * 8),
    (x, y, _t, s) => {
      put(
        c,
        x,
        y,
        'palha',
        toneOf([s * 0.6, s * -0.65, Math.sqrt(1 - Math.min(1, s * s))], x, y, { base: -1, range: 2 }),
      )
      mine.push([x, y])
    },
  )
  // the fuzz: hairs lying along it, two px long
  for (const [x, y] of mine)
    if ((x * 5 + y * 3) % 13 === 0) {
      nudge(c, x, y, -2)
      nudge(c, x - 1, y + 1, -1)
    }
  line([27, 5], [30, 3], (x, y) => {
    put(c, x, y, 'madeira', 0)
    put(c, x, y + 1, 'madeira', -2)
  })
  for (const [x, y, turn] of SOYBEANS)
    setOff(c, (layer) => {
      tiltedBall(layer, x, y, 3.4, 2.7, turn, 'milho', { base: 1, range: 2, dither: false })
      put(layer, Math.round(x), Math.round(y), 'milho', -3) // the bean's eye
    })
  return c
}

export const ICONS: readonly Icon[] = [
  ['ervilha-seca', 'Ervilha seca', ervilhaSeca],
  ['soja', 'Soja', soja],
]
