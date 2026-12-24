import { TILE_HALF_HEIGHT, TILE_HALF_WIDTH } from '../constants/world'

/** The eight screen directions a character can face, clockwise from screen-down. */
export const FACINGS = ['down', 'down-left', 'left', 'up-left', 'up', 'up-right', 'right', 'down-right'] as const
export type Facing = (typeof FACINGS)[number]

const EIGHTH_OF_TURN = Math.PI / 4

/** The screen facing of a movement on the ground (du, dv); `fallback` when there is no movement. */
export function facingOfTileDelta(du: number, dv: number, fallback: Facing): Facing {
  const screenX = (du - dv) * TILE_HALF_WIDTH
  const screenY = (du + dv) * TILE_HALF_HEIGHT
  if (screenX === 0 && screenY === 0) return fallback
  // Angle measured clockwise from screen-down, so index 0 is 'down'.
  const angle = Math.atan2(-screenX, screenY)
  const index = (Math.round(angle / EIGHTH_OF_TURN) + FACINGS.length) % FACINGS.length
  return FACINGS[index] ?? fallback
}

/** The facing after turning by that many eighths of a turn, clockwise (negative: the other way). */
export function turnedFacing(facing: Facing, eighths: number): Facing {
  const index = (FACINGS.indexOf(facing) + eighths) % FACINGS.length
  return FACINGS.at(index) ?? facing
}

const FACING_SET: ReadonlySet<string> = new Set(FACINGS)

export function isFacing(value: unknown): value is Facing {
  return typeof value === 'string' && FACING_SET.has(value)
}
