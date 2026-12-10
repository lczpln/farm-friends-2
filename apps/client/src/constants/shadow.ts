import { atDensity } from '@ff2/shared'
/** Ground shadows: atelier's pack.json suggests this alpha for its flat `_sombra` masks. */
export const SHADOW_ALPHA = 0.35
export const SHADOW_COLOUR = 0x2b1b0c
/** The character's own round shadow, in art px. */
export const FOOT_SHADOW_WIDTH = atDensity(12)
export const FOOT_SHADOW_HEIGHT = atDensity(5)

/**
 * Ground shadows by the sun's hour (Lucas, 2026-12-10, beauty pass step 3): long and soft in the low morning and
 * evening sun, short and crisp at noon, faint at night. The painted light stays upper left, so a shadow only turns a
 * little either way on its own side (never flips across the piece). `length` stretches it along the ground from the
 * foot, `turn` (degrees) swings it, `strength` scales SHADOW_ALPHA. Interpolated between keys, wrapping at midnight.
 */
export interface SunShadowKey {
  minute: number
  length: number
  turn: number
  strength: number
}
const at = (hour: number, minute = 0): number => hour * 60 + minute
export const SUN_SHADOW_KEYS: readonly SunShadowKey[] = [
  { minute: at(0), length: 1, turn: 0, strength: 0.45 },
  { minute: at(5), length: 1, turn: 0, strength: 0.45 },
  { minute: at(6, 30), length: 1.4, turn: -8, strength: 0.75 },
  { minute: at(9), length: 1.12, turn: -4, strength: 0.95 },
  { minute: at(12), length: 0.85, turn: 0, strength: 1.1 },
  { minute: at(15), length: 1.12, turn: 4, strength: 0.95 },
  { minute: at(17, 30), length: 1.4, turn: 8, strength: 0.75 },
  { minute: at(19, 30), length: 1, turn: 0, strength: 0.45 },
]
/** The shadows are baked again only when the hour moved this many minutes (a slow, unnoticed change). */
export const SUN_SHADOW_STEP_MINUTES = 10
