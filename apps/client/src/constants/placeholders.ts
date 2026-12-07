import { atDensity } from '@ff2/shared'

/**
 * Plain boxes standing where village buildings go until their art exists (Lucas, 2026-12-07: art and map in
 * parallel, boxes first). Throwaway: each box goes when its building's piece is placed on the map.
 */
export const PLACEHOLDER_BOX = {
  /** Height per tile of the box's shorter side, capped (art px; designed at density 1). */
  heightPerTile: atDensity(10),
  maxHeight: atDensity(30),
  minHeight: atDensity(8),
  /** Earthy tones lit from the upper left: lit top, left face, shaded right face, tone outline. */
  topColour: 0xd9c7a0,
  leftColour: 0xb09a72,
  rightColour: 0x8a7556,
  outlineColour: 0x4f3e2c,
  outlineWidth: atDensity(1),
} as const
