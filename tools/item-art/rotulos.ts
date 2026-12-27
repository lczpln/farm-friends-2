/**
 * Pictures drawn at the seed packet's label size (icon cell px, inside the label's window) for the crops whose harvest
 * icon turns to noise when it is shrunk: one big thing each.
 */
import { LANCE, broadLeaf } from './broad-leaf'
import { barleyIcon } from './colheita-espigas'
import { CHICKPEA, lentil } from './colheita-sementes'
import { stamp } from './fases-kit'
import { type Pt, ball, canvas, line, put, tiltedBall, tube } from './icon-kit'
import type { Canvas } from './painter'

/** One bowed panicle: its stem, and its grains from the stem to the tip as [x, y, tone]. */
const RICE_STEM: readonly Pt[] = [
  [11, 22],
  [11, 16],
  [12, 12],
  [15, 10],
  [18, 11],
  [20, 14],
]
const RICE_GRAINS: readonly (readonly [x: number, y: number, tone: number])[] = [
  [13, 14, 1],
  [16, 13, 1],
  [19, 14, 0],
  [14, 17, 0],
  [17, 16.5, 0],
  [20, 17.5, -1],
  [18, 20, -1],
  [21, 20.5, -1],
]

function arroz(): Canvas {
  const c = canvas()
  RICE_STEM.slice(1).forEach((to, i) => line(RICE_STEM[i]!, to, (x, y) => put(c, x, y, 'folha', 0)))
  for (const [x, y, tone] of RICE_GRAINS)
    tiltedBall(c, x, y, 2, 1.4, 1.2, 'milho', { base: tone - 1, range: 2, dither: false })
  return c
}

/** One soy pod open on two beans. */
function soja(): Canvas {
  const c = canvas()
  tube(c, [10.5, 19], [21, 12], 3.4, 2.8, 'terra', { base: -1, range: 2, round: true, dither: false })
  line([21, 11], [22, 9], (x, y) => put(c, x, y, 'terra', -3))
  for (const [x, y] of [
    [13, 17.2],
    [18, 14],
  ] as const) {
    ball(c, x, y, 2.6, 2.4, 'terra', { base: -4, range: 0 })
    ball(c, x, y, 2, 1.9, 'milho', { base: 1, range: 2, dither: false })
  }
  return c
}

/** An arrowroot rhizome: its bare fat shape lying across the label, a tuft of leaves at its thick end. */
function araruta(): Canvas {
  const c = canvas()
  tube(c, [17, 14.5], [14, 17.5], 3.2, 3.2, 'algodao', { base: -1, range: 2, round: true, dither: false })
  tube(c, [14, 17.5], [9.5, 22], 3.2, 0.7, 'algodao', { base: -1, range: 2, dither: false })
  for (const deg of ARROWROOT_LEAVES) broadLeaf(c, [18, 13.5], deg, 5.5, 3, LANCE, 'folha', { base: deg < -60 ? 1 : 0 })
  return c
}
/** How the arrowroot's leaves spread on the label (degrees). */
const ARROWROOT_LEAVES: readonly number[] = [-100, 10, -45]

/** A broccoli crown: a round bumpy top on a pale stalk. */
function brocolis(): Canvas {
  const c = canvas()
  for (let y = 16; y <= 22; y++)
    for (let x = 14; x <= 17; x++) put(c, x, y, 'folha-clara', x < 16 ? 2 : x < 17 ? 1 : -1)
  for (const [x, y, r, tone] of [
    [12, 16, 2.4, -1],
    [19.5, 16, 2.4, -2],
    [15.8, 16, 2.6, -1],
    [12, 12.8, 2.6, 0],
    [19.5, 12.8, 2.6, -1],
    [15.8, 11.6, 2.9, 1],
  ] as const)
    ball(c, x, y, r, r, 'folha', { base: tone, range: 2, shadow: 1, dither: false })
  return c
}

/** A sorghum head on its cane, its grains in rows, with one leaf. */
function sorgo(): Canvas {
  const c = canvas()
  for (let y = 18; y <= 22; y++) for (const dx of [0, 1]) put(c, 15 + dx, y, 'folha-clara', dx ? -1 : 1)
  broadLeaf(c, [15, 22], -155, 6, 3, LANCE, 'folha-clara', { base: 1 })
  ball(c, 16, 14, 3.8, 5, 'tijolo', { base: -3, range: 0 })
  ;[1, 2, 3, 2, 3, 2].forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = [15 + (i - (n - 1) / 2) * 3, 9 + row * 2]
      for (const [dx, dy, tone] of [
        [0, 0, 2],
        [1, 0, 1],
        [0, 1, 1],
        [1, 1, 0],
      ] as const)
        put(c, Math.floor(x) + dx, y + dy - (row > 3 ? 1 : 0), 'tijolo', tone)
    }
  })
  return c
}

/** One barley ear with its brush of bristles. */
function cevada(): Canvas {
  const c = canvas()
  barleyIcon(c, [11.5, 20.5], -50, 0.48)
  return c
}

/** One chickpea, as big as the label takes. */
function graoDeBico(): Canvas {
  const c = canvas()
  stamp(c, CHICKPEA, 9, 9)
  return c
}

/** Three flat lentils. */
function lentilha(): Canvas {
  const c = canvas()
  lentil(c, 16, 12, 4.6, 0, 'laranja')
  lentil(c, 13, 17, 4.4, -0.2, 'madeira')
  lentil(c, 18.6, 19, 4.4, 0.2, 'laranja')
  return c
}

/** The label's quinoa plumes: x, y of the foot, how many lumps up, tone. Back ones first. */
const QUINOA_PLUMES: readonly (readonly [x: number, y: number, lumps: number, tone: number])[] = [
  [11.6, 17.5, 3, 0],
  [20, 17.5, 3, -1],
  [15.8, 19.5, 5, 0],
]

/** Three upright quinoa plumes, yellow at their tips, on one stalk. */
function quinoa(): Canvas {
  const c = canvas()
  for (let y = 18; y <= 22; y++) put(c, 15, y, 'folha-clara', 0)
  line([15, 21], [12, 18], (x, y) => put(c, x, y, 'folha-clara', 0))
  line([16, 21], [19, 18], (x, y) => put(c, x, y, 'folha-clara', -1))
  for (const [x, y, lumps, tone] of QUINOA_PLUMES)
    for (let i = 0; i < lumps; i++)
      ball(c, x + (i % 2 ? 0.4 : -0.4), y - i * 2.2, 2.1 - i * 0.16, 1.8, i === lumps - 1 ? 'milho' : 'laranja', {
        base: tone + (i % 2 ? 0 : 1),
        range: 2,
        dither: false,
      })
  return c
}

export const LABEL_PICTURES: Readonly<Record<string, () => Canvas>> = {
  arroz,
  soja,
  araruta,
  brocolis,
  sorgo,
  cevada,
  'grao-de-bico': graoDeBico,
  lentilha,
  quinoa,
}
