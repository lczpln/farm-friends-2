/** Harvest icons of the crops grown for leaves and heads (fases-verdes.ts), one canvas px = one art px. */
import { broadLeaf } from './broad-leaf'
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

export const ICONS: readonly Icon[] = [
  ['brocolis', 'Brócolis', brocolis],
  ['ora-pro-nobis', 'Ora-pro-nóbis', oraProNobis],
]
