import { SUN_SHADOW_KEYS, type SunShadowKey } from '../constants/shadow'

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
