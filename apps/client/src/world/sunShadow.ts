import {
  MOON_SHADOW,
  SHADOW_SKY_STEPS,
  DRAWN_SHADOW_REACH_PER_HEIGHT,
  SHADOW_CAST_ANGLE_DEG,
  SHADOW_REACH_PER_HEIGHT,
  SUN_SHADOW_KEYS,
  type SunShadowKey,
} from '../constants/shadow'
import { STORM_LIGHT } from '../constants/weather'

const MINUTES_PER_DAY = 24 * 60

/** How the ground shadows lie at a minute of the Brasília day: SUN_SHADOW_KEYS, mixed linearly, wrapping at midnight. */
export function sunShadowAt(minute: number, keys: readonly SunShadowKey[] = SUN_SHADOW_KEYS): SunShadowKey {
  const day = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  let next = keys.findIndex((key) => key.minute > day)
  if (next === -1) next = 0
  const after = keys[next]!
  const before = keys[(next - 1 + keys.length) % keys.length]!
  const span = (after.minute - before.minute + MINUTES_PER_DAY) % MINUTES_PER_DAY || MINUTES_PER_DAY
  const t = ((day - before.minute + MINUTES_PER_DAY) % MINUTES_PER_DAY) / span
  const mix = (a: number, b: number): number => a + (b - a) * t
  return {
    minute: day,
    length: mix(before.length, after.length),
    turn: mix(before.turn, after.turn),
    strength: mix(before.strength, after.strength),
  }
}

/** What the sky does to the ground shadows, each 0..1: WorldLighting's hour. */
export interface ShadowSky {
  /** How far a storm hides the sun. */
  storm: number
  /** How far it is night, and how much of a full moon's light reaches the ground then. */
  lights: number
  moonlight: number
}

/** A place with no sky (the mine): the shadows as SUN_SHADOW_KEYS has them. */
export const NO_SKY: ShadowSky = { storm: 0, lights: 0, moonlight: 0 }

/** The share of their strength the sky leaves the shadows: less in a storm; at night as much as the moon lights. */
export function skyShadowShare({ storm, lights, moonlight }: ShadowSky): number {
  const { dark, moonlit } = MOON_SHADOW
  const night = 1 + (dark + (moonlit - dark) * moonlight - 1) * lights
  const share = night * (1 - (1 - STORM_LIGHT.sunShadow) * storm)
  return Math.round(share * SHADOW_SKY_STEPS) / SHADOW_SKY_STEPS
}

/** One place a piece's `_sombra` mask is stamped, in art px from where it lies as drawn. */
export interface ShadowOffset {
  x: number
  y: number
}

/**
 * Where to stamp a piece's drawn shadow so it lies `length` long and still touches the piece (Lucas, 2026-12-10).
 * The drawn mask always stays where atelier put it: it is what meets the piece's base. A longer shadow is that mask
 * swept away from the light, one art px at a time, so the stamps join into one shadow with no gap; it never moves up
 * or left, where it would show on the lit side. The sweep grows with the piece's height above its footprint, as a
 * real shadow does, and `turn` swings it a little.
 */
export function shadowSweep(height: number, { length, turn }: Pick<SunShadowKey, 'length' | 'turn'>): ShadowOffset[] {
  const reach = Math.max(0, length - 1) * Math.max(0, height) * SHADOW_REACH_PER_HEIGHT
  const angle = ((SHADOW_CAST_ANGLE_DEG + turn) * Math.PI) / 180
  const steps = Math.ceil(reach)
  const offsets: ShadowOffset[] = [{ x: 0, y: 0 }]
  for (let step = 1; step <= steps; step++) {
    const along = (reach * step) / steps
    const offset = { x: Math.round(along * Math.cos(angle)), y: Math.round(along * Math.sin(angle)) }
    const last = offsets[offsets.length - 1]!
    if (offset.x !== last.x || offset.y !== last.y) offsets.push(offset)
  }
  return offsets
}

/** How long a moving figure's shadow lies, as a share of its height: as far as a piece's drawn plus swept shadow. */
export function figureShadowReach({ length }: Pick<SunShadowKey, 'length'>): number {
  return DRAWN_SHADOW_REACH_PER_HEIGHT + SHADOW_REACH_PER_HEIGHT * Math.max(0, length - 1)
}

/** Where the shadow of a point `height` px over the ground falls from right under it. */
export function shadowCast(height: number, sun: Pick<SunShadowKey, 'length' | 'turn'>): ShadowOffset {
  const angle = ((SHADOW_CAST_ANGLE_DEG + sun.turn) * Math.PI) / 180
  const reach = height * figureShadowReach(sun)
  return { x: Math.round(reach * Math.cos(angle)), y: Math.round(reach * Math.sin(angle)) }
}

/**
 * How far the shadow of a crown `height` px over its foot has moved on the ground once its tree tipped over by `degrees`
 * (as it turns on the screen, more than 0 clockwise; `scale`: shortened by this much). `cast` is where the
 * standing crown's shadow lies from the foot (shadowCast): it comes nearer the lower the crown is, until that lies right on it.
 */
export function tippedShadowShift(height: number, degrees: number, scale: number, cast: ShadowOffset): ShadowOffset {
  const tip = (degrees * Math.PI) / 180
  // Past level the crown comes down nearer the viewer: it lies on the ground, lower on the screen than the foot.
  const rise = height * scale * Math.cos(tip)
  const lost = 1 - Math.max(0, rise) / height
  return {
    x: Math.round(height * scale * Math.sin(tip) - cast.x * lost),
    y: Math.round(Math.max(0, -rise) - cast.y * lost),
  }
}
