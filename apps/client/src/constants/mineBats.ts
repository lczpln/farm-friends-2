import { atDensity } from '@ff2/shared'
import { DEPTH } from './depth'

/** The slate ridge just over the deep galleries' first torch. Relative offsets in design pixels. */
export const ROOST = {
  tile: { x: 10.8, y: 1.8 },
  above: atDensity(29),
  approachTiles: 3.4,
  breakTiles: 6.4,
  albinoChance: 1 / 1000,
  firstFloor: 16,
  groupFloor: 21,
  flockFloor: 26,
  shadow: 0x080613,
  shadowOffset: atDensity(2),
  shadowDrop: atDensity(27),
  depth: DEPTH.flyers,
  alertMs: 205,
  releaseFrameMs: 67,
  release: ['solta', 'salto', 'mergulho', 'ergue'],
  beat: ['sobe', 'alto', 'abre', 'plana', 'desce', 'baixo', 'dobra'],
  foldAt: 0.91,
  fall: atDensity(12),
  flutter: atDensity(1),
  sleepFrame: 'sono',
  alertFrame: 'alerta',
  prefix: 'morcego_',
  palePrefix: 'morcego_albino-',
  /** The rare white one is drawn cream: cooled, it reads white in the mine's light. */
  paleTint: 0xaad4ff,
} as const

/** Perches and the narrow seams between the slabs. Each swoop banks back to the wall on a different arc. */
export const BAT_PATHS = [
  { x: 0, y: 0, delay: 0, flight: 1750, beat: 43, reach: 48, dive: 68, endX: -69, endY: -27 },
  { x: -15, y: -10, delay: 184, flight: 1540, beat: 39, reach: 23, dive: 54, endX: -86, endY: -44 },
  { x: 12, y: 14, delay: 85, flight: 2050, beat: 46, reach: 79, dive: 87, endX: 24, endY: 3 },
  { x: -32, y: -5, delay: 298, flight: 1800, beat: 42, reach: 47, dive: 48, endX: -40, endY: -25 },
  { x: 29, y: 20, delay: 405, flight: 1650, beat: 37, reach: -6, dive: 42, endX: -69, endY: -27 },
  { x: -43, y: -25, delay: 495, flight: 2040, beat: 45, reach: 11, dive: 78, endX: -86, endY: -44 },
] as const
