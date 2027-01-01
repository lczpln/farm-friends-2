import { atDensity } from '@ff2/shared'
/** The blocks the ground shadows are drawn by (px): only those with a shadow in them. */
export const SHADOW_BLOCK = { width: 64, height: 32 } as const

/** Ground shadows: atelier's pack.json suggests this alpha for its flat `_sombra` masks. */
export const SHADOW_ALPHA = 0.35
export const SHADOW_COLOUR = 0x2b1b0c
/**
 * A piece lying on the grass (a storm's trunk, #305) has almost no drawn shadow, all of it under the picture (critic r1:
 * it floated): it casts its own silhouette in the shadow colour, dropped this far away from the painted upper-left
 * light, and stands this tall for the low sun's sweep.
 */
export const LYING_SHADOW = { drop: { x: atDensity(3), y: atDensity(2) }, height: atDensity(6) } as const
/** How wide a tree's shadow is once it tipped over, as a share of the standing one's: its crown lies on its side then. */
export const TIPPED_SHADOW_WIDTH = 0.55
/** The character's own round shadow, in art px. */
export const FOOT_SHADOW_WIDTH = atDensity(12)
export const FOOT_SHADOW_HEIGHT = atDensity(5)

/**
 * Ground shadows by the sun's hour (Lucas, 2026-12-10, beauty pass step 3): long and crisp in the low morning and
 * evening sun, as drawn at noon and at night (faint). The painted light stays upper left, so a shadow only turns a
 * little either way on its own side (never flips across the piece). `length` is how long the shadow lies past the
 * piece, 1 = as atelier drew it (never shorter: the drawn mask is what touches the piece's base), `turn` (degrees)
 * swings the extra length, `strength` scales SHADOW_ALPHA. Interpolated between keys, wrapping at midnight.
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
  { minute: at(6, 30), length: 1.6, turn: -8, strength: 1 },
  { minute: at(9), length: 1.2, turn: -4, strength: 1.05 },
  { minute: at(12), length: 1, turn: 0, strength: 1.1 },
  { minute: at(15), length: 1.2, turn: 4, strength: 1.05 },
  { minute: at(17, 30), length: 1.6, turn: 8, strength: 1 },
  { minute: at(19, 30), length: 1, turn: 0, strength: 0.45 },
]
/**
 * How strong the night's shadows (SUN_SHADOW_KEYS) are under the darkest sky and under a full moon: one that lights the
 * ground casts them, a night with no moon hardly any.
 */
export const MOON_SHADOW = { dark: 0.55, moonlit: 1.7 } as const
/** The sky's say on the shadows moves in this many steps, so dusk does not lay them again every frame. */
export const SHADOW_SKY_STEPS = 32
/** The shadows are baked again only when the hour moved this many minutes (a slow, unnoticed change). */
export const SUN_SHADOW_STEP_MINUTES = 10

/**
 * Which way a shadow grows on screen as the sun sinks, in degrees below the screen's x axis: away from the painted
 * upper-left light, measured on the atlas's `_sombra` masks (they lie 10-28 degrees down). Kept under the iso
 * ground's 26.6 degrees even after the evening `turn`, so a longer shadow never slides out in front of a piece's lit
 * front-left wall.
 */
export const SHADOW_CAST_ANGLE_DEG = 18
/**
 * How far a low-sun shadow grows past the drawn one for each art px of the piece's height, times `length - 1`. The
 * drawn masks reach about a quarter of a piece's height; the golden-hour signature (critic, step 3) wants about 0.6, so
 * at 17:30 the well's shadow reaches past the bucket again.
 */
export const SHADOW_REACH_PER_HEIGHT = 0.6
/**
 * How far a drawn `_sombra` mask reaches past its piece for each art px of the piece's height (measured on the atlas):
 * a walking figure's sun shadow lies this long at noon, so the farmer matches the props beside it.
 */
export const DRAWN_SHADOW_REACH_PER_HEIGHT = 0.25
/** The registry key GroundShadows writes the sun it last baked under (a SunShadowKey), for moving figures to follow. */
export const SUN_SHADOW_REGISTRY_KEY = 'sun-shadow'
