/** Harvest icons of the crops grown for leaves and heads (fases-verdes.ts), one canvas px = one art px. */
import { broadLeaf } from './broad-leaf'
import { cabbageHead, curd } from './fases-cabecas'
import { setOff } from './fases-kit'
import { BARBADOS_LEAF, barbadosFlower, broccoliHead } from './fases-verdes'
import { canvas, line, put, tube } from './icon-kit'
import type { Icon } from './icons-build'
import type { Canvas } from './painter'

function brocolis(): Canvas {
  const c = canvas()
  // the cut stalk, its paler core showing at the foot
  tube(c, [16, 17], [16, 30], 5.5, 4, 'folha-clara', { base: 1, range: 2 })
  for (let x = 13; x <= 19; x++) put(c, x, 29, 'folha-clara', x < 17 ? 3 : 2)
  broccoliHead(c, 16, 11, 13, 9)
  return c
}

/** The sprig's leaves up its stem: where they leave it, degrees, length, tone. */
const SPRIG: readonly (readonly [x: number, y: number, deg: number, len: number, tone: number])[] = [
  [18, 13, -14, 12, -1],
  [14, 17, -168, 12, 1],
  [13, 21, 14, 13, -1],
  [10, 24, -176, 9, 0],
]

function oraProNobis(): Canvas {
  const c = canvas()
  line([8, 29], [20, 8], (x, y) => {
    put(c, x, y, 'grama', 1)
    put(c, x + 1, y, 'grama', -1)
  })
  for (const [x, y, deg, len, tone] of SPRIG)
    broadLeaf(c, [x, y], deg, len, len * 0.6, BARBADOS_LEAF, 'folha', { base: tone, rib: ['folha-clara', tone + 2] })
  barbadosFlower(c, 19, 8, 0, 2)
  return c
}

/** A white cauliflower curd sitting in its blue-green leaves. */
function couveFlor(): Canvas {
  const c = canvas()
  for (const [deg, tone] of [
    [-128, 0],
    [-52, -1],
    [-156, 1],
    [-24, 0],
  ] as const)
    broadLeaf(c, [16, 25], deg, 16.5, 9, BARBADOS_LEAF, 'couve', { base: tone, rib: ['couve', 3] })
  curd(c, 16, 14, 12, 9.5)
  for (const [deg, tone] of [
    [-146, 1],
    [-34, -1],
    [-90, 0],
  ] as const)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, [16, 29], deg, deg === -90 ? 9 : 14, 8, BARBADOS_LEAF, 'couve', {
          base: tone,
          rib: ['couve', 3],
        }),
      ['folha', -4],
    )
  return c
}

/** A tight pale cabbage in its last two wrapper leaves. */
function repolho(): Canvas {
  const c = canvas()
  cabbageHead(c, 16, 14.5, 12.5)
  for (const [deg, tone] of [
    [-162, 1],
    [-18, -1],
  ] as const)
    setOff(
      c,
      (layer) =>
        broadLeaf(layer, [16, 26], deg, 15, 11, BARBADOS_LEAF, 'couve', { base: tone, rib: ['couve', 3], bend: -3 }),
      ['couve', -4],
    )
  return c
}

export const ICONS: readonly Icon[] = [
  ['brocolis', 'Brócolis', brocolis],
  ['ora-pro-nobis', 'Ora-pro-nóbis', oraProNobis],
  ['couve-flor', 'Couve-flor', couveFlor],
  ['repolho', 'Repolho', repolho],
]
