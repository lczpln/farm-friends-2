import { atDensity } from '@ff2/shared'
import { LIGHT_MAP_DEPTH, NIGHT_EFFECT_OVER_MAP } from './lighting'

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
  /** Over the light map: the bats take the light their own way (BAT_LIGHT), or a torch would turn them salmon. */
  depth: LIGHT_MAP_DEPTH + NIGHT_EFFECT_OVER_MAP,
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
} as const

/**
 * How the mine's light falls on a bat (critic 2026-12-30: a lilac bat under a warm light, never a pink one, and still
 * found asleep in the dark).
 */
export const BAT_LIGHT = {
  /** How much brighter than the stone round it a bat reads. */
  gain: 1.1,
  /** The most light it takes, as a share of its own drawn brightness. */
  cap: 0.82,
  /** How much of the light's colour it takes; the rest falls as plain brightness. */
  colourShare: 0.35,
  /** The rare white one is drawn cream: less light, and cooler, keeps it white in the dark and off the torch's glare. */
  pale: { r: 0.62, g: 0.77, b: 0.93 },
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
