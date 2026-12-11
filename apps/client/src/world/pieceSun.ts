import { SUN_SHADOW_KEYS } from '../constants/shadow'
import {
  GOLDEN_SUN,
  LAMP_GAIN_CAP,
  LAMP_TINT_FLOOR,
  LAMP_TINT_SHARE,
  PAINTED_LIGHT,
  type LightDirection,
} from '../constants/pieceLighting'
import { mixColour } from './daylight'
import { sunShadowAt } from './sunShadow'

/** The sun a lit piece takes: where it comes from (unit, normal-map space) and its light (0..1+ per channel). */
export interface PieceSun {
  direction: LightDirection
  /** Colour times intensity, per channel (r, g, b). */
  light: [number, number, number]
}

/** The ground shadows' longest (the golden hours): there the sun is GOLDEN_SUN. */
const LONGEST_SHADOW = Math.max(...SUN_SHADOW_KEYS.map((key) => key.length))
const DEGREES_TO_RADIANS = Math.PI / 180

const channels = (colour: number): [number, number, number] => [
  ((colour >> 16) & 0xff) / 255,
  ((colour >> 8) & 0xff) / 255,
  (colour & 0xff) / 255,
]

/** How low the sun stands at a minute of the Brasília day: 0 at noon (and all night), 1 at the golden hours. */
export function sunLowness(minute: number, nightLights: number): number {
  const { length } = sunShadowAt(minute)
  const low = Math.min(1, Math.max(0, (length - 1) / (LONGEST_SHADOW - 1)))
  // At night the light map darkens the world: the pieces keep the painted sun, so they keep their painted shading.
  return low * (1 - nightLights)
}

/**
 * The sun over the pieces at a minute of the Brasília day. At noon (and at night) it is the painted light, so a piece
 * is its painted picture; towards the golden hours it turns with the ground shadows, sinks, warms and grows.
 */
export function pieceSunAt(minute: number, nightLights: number): PieceSun {
  const low = sunLowness(minute, nightLights)
  const turn = sunShadowAt(minute).turn * DEGREES_TO_RADIANS
  const painted = PAINTED_LIGHT.direction
  const turnedX = painted.x * Math.cos(turn) - painted.y * Math.sin(turn)
  const turnedY = painted.x * Math.sin(turn) + painted.y * Math.cos(turn)
  const golden = GOLDEN_SUN.direction
  const x = turnedX + (golden.x - turnedX) * low
  const y = turnedY + (golden.y - turnedY) * low
  const z = painted.z + (golden.z - painted.z) * low
  const length = Math.hypot(x, y, z)
  const intensity = PAINTED_LIGHT.sun * (1 + GOLDEN_SUN.gain * low)
  const [r, g, b] = channels(mixColour(0xffffff, GOLDEN_SUN.colour, low))
  return {
    direction: { x: x / length, y: y / length, z: z / length },
    light: [r * intensity, g * intensity, b * intensity],
  }
}

/**
 * A lamp colour that still reads as `want` after the world is multiplied by the night `tint`, and the gain to give
 * the lamp for the light the tint takes away (capped at LAMP_GAIN_CAP).
 */
export function lampThroughTint(want: number, tint: number): { colour: number; gain: number } {
  const wanted = channels(want)
  const tinted = channels(tint)
  const out = wanted.map((value, i) => value / Math.max(LAMP_TINT_FLOOR, tinted[i]!) ** LAMP_TINT_SHARE)
  const top = Math.max(...out)
  const [r, g, b] = out.map((value) => Math.round((value / top) * 255))
  return { colour: (r! << 16) | (g! << 8) | b!, gain: Math.min(LAMP_GAIN_CAP, top) }
}
