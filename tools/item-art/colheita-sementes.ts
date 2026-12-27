/** Harvest icons of the small dried seeds (fases-sementes.ts), one canvas px = one art px. */
import { type Stamp, setOff, stamp } from './fases-kit'
import { ball, canvas, line, put, tiltedBall } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

/** The heap of flax seeds, back ones first: x, y and turn. */
const FLAX_SEEDS: readonly (readonly [x: number, y: number, turn: number])[] = [
  [13, 21, 0.4],
  [20, 20.5, -0.5],
  [8, 24.5, -0.3],
  [16, 25, 0.1],
  [24, 24.5, 0.5],
  [6, 28.5, 0.5],
  [13, 29, -0.3],
  [20.5, 29, 0.2],
  [27, 28.5, -0.4],
]
/** The flax flower of the icon, a letter a px: five sky-blue petals round a pale heart. */
const FLAX_FLOWER: Stamp = {
  rows: [
    '...BBb.....',
    '..BBBbb....',
    'BB.BBb.bb..',
    'BBBBvbbbbb.',
    'BBBvWvbbbb.',
    '.BBWYWvbb..',
    '..BvWvb....',
    '.BBBvbbb...',
    '.BBb.bbb...',
    '..bb..b....',
  ],
  legend: { B: ['diamante', 2], b: ['diamante', 0], v: ['diamante', -2], W: ['algodao', 2], Y: ['milho', 1] },
}

/** Shiny brown flax seeds, drops with a point, under one blue flower and a golden seed ball. */
function linhaca(): Canvas {
  const c = canvas()
  line([12, 18], [12, 9], (x, y) => put(c, x, y, 'folha-clara', 0))
  line([13, 17], [23, 9], (x, y) => put(c, x, y, 'folha-clara', -1))
  stamp(c, FLAX_FLOWER, 6, 2)
  setOff(c, (layer) => {
    ball(layer, 24, 9, 4, 4.2, 'palha', { base: 1, range: 2, dither: false })
    line([24, 5], [24, 3], (x, y) => put(layer, x, y, 'palha', 0))
    line([24, 6], [24, 12], (x, y) => put(layer, x, y, 'palha', -2))
  })
  for (const [x, y, turn] of FLAX_SEEDS)
    setOff(c, (layer) => {
      tiltedBall(layer, x, y, 3.8, 2.3, turn, 'madeira-escura', { base: 1, range: 2, dither: false })
      put(layer, Math.round(x + Math.cos(turn) * 4), Math.round(y + Math.sin(turn) * 4 - 0.5), 'madeira-escura', 0)
      put(layer, Math.round(x - 2), Math.round(y - 1.5), 'palha', 3)
    })
  return c
}

/** A chickpea, a letter a px: a round pale pea, the cleft from its top down one side, its small beak over it. */
export const CHICKPEA: Stamp = {
  rows: [
    '..........MM.',
    '...LLLL..LMD.',
    '.LLLLLLL.LMD.',
    '.LWWLLLLLgMDD',
    'LLWLLLLLMMgDD',
    'LLLLLLLLMMgDD',
    'LLLLLLLMMMgDD',
    'LLLLLLMMMMgDD',
    'LLLLLMMMMgDDD',
    '.LLMMMMMMMDD.',
    '.MMMMMMMMDDD.',
    '..MMMMMMDDD..',
    '....DDDDD....',
  ],
  legend: {
    W: ['algodao', 3],
    L: ['palha', 3],
    M: ['palha', 2],
    D: ['palha', 0],
    g: ['palha', -2],
  },
}

/** Three chickpeas heaped, a dry leaf-capped pod behind them. */
function graoDeBico(): Canvas {
  const c = canvas()
  tiltedBall(c, 22.5, 8.5, 6.4, 5, 0.9, 'palha', { base: -1, range: 2 })
  line([27, 14], [28, 16], (x, y) => put(c, x, y, 'palha', -2))
  for (const [x, y, tone] of [
    [16, 5, 1],
    [20, 2, 1],
    [24, 2, 0],
  ] as const)
    line([19, 5], [x, y], (px, py) => put(c, px, py, 'folha-clara', tone))
  setOff(c, (layer) => stamp(layer, CHICKPEA, 5, 4))
  setOff(c, (layer) => stamp(layer, CHICKPEA, 1, 16))
  setOff(c, (layer) => stamp(layer, CHICKPEA, 15, 16))
  return c
}

/** The lentils, back ones first: x, y, turn, and whether it is one of the brown ones. */
const LENTILS: readonly (readonly [x: number, y: number, turn: number, brown?: boolean])[] = [
  [12, 14.5, -0.3],
  [21, 15, 0.3, true],
  [7, 19.5, 0.2, true],
  [16, 20, 0],
  [25, 20.5, -0.3],
  [9.5, 25.5, -0.2],
  [19, 26, 0.25, true],
  [26, 27, 0],
]

/** A flat lentil: a lens lit at its upper rim, its lower rim in shade. */
export function lentil(c: Canvas, x: number, y: number, r: number, turn: number, family: string): void {
  setOff(c, (layer) => {
    tiltedBall(layer, x, y + r * 0.1, r, r * 0.66, turn, family, { base: -2, range: 0 })
    tiltedBall(layer, x, y - r * 0.08, r * 0.96, r * 0.56, turn, family, { base: 2, range: 0 })
    tiltedBall(layer, x + r * 0.08, y, r * 0.8, r * 0.44, turn, family, { base: 0, range: 0 })
    tiltedBall(layer, x - r * 0.16, y - r * 0.08, r * 0.4, r * 0.2, turn, family, { base: 2, range: 0 })
  })
}

/** A heap of flat lentils, orange and brown, under an open pod with two. */
function lentilha(): Canvas {
  const c = canvas()
  for (const [x, y, turn, brown] of LENTILS) lentil(c, x, y, 5, turn, brown ? 'madeira' : 'laranja')
  setOff(c, (layer) => {
    tiltedBall(layer, 16, 7, 10, 4.4, -0.12, 'palha', { base: 1, range: 2 })
    tiltedBall(layer, 16.4, 7.2, 8.4, 3, -0.12, 'palha', { base: -4, range: 0 })
    for (const x of [12, 20.4])
      ball(layer, x, 7.4 - (x - 16) * 0.12, 3.4, 2.7, 'laranja', { base: 1, range: 2, dither: false })
    line([25, 6], [29, 3], (x, y) => put(layer, x, y, 'palha', -1))
  })
  return c
}

export const ICONS: readonly Icon[] = [
  ['linhaca', 'Linhaça', linhaca],
  ['grao-de-bico', 'Grão-de-bico', graoDeBico],
  ['lentilha', 'Lentilha', lentilha],
]
