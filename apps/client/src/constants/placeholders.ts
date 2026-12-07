import { atDensity, PLACEHOLDER_TYPE, type PlaceholderType } from '@ff2/shared'

/** A box's faces, lit from the upper left: top, left face, shaded right face. */
interface BoxColours {
  top: number
  left: number
  right: number
}

/**
 * Plain boxes standing where village buildings go until their art exists (Lucas, 2026-12-07: art and map in
 * parallel, boxes first). Throwaway: each box goes when its building's piece is placed on the map.
 */
export const PLACEHOLDER_BOX = {
  /** Height per tile of the box's shorter side, capped (art px; designed at density 1). */
  heightPerTile: atDensity(10),
  maxHeight: atDensity(30),
  minHeight: atDensity(8),
  outlineColour: 0x4f3e2c,
  outlineWidth: atDensity(1),
  /** The name sits this far above the box's front foot (art px). */
  labelLift: atDensity(3),
} as const

/** Tinted by kind so the layout reads before the art (critic, 2026-12-07): shops, homes, ruins, street props. */
export const PLACEHOLDER_COLOURS: Readonly<Record<PlaceholderType, BoxColours>> = {
  [PLACEHOLDER_TYPE.shop]: { top: 0xe2b98a, left: 0xbf8f62, right: 0x9a6d47 },
  [PLACEHOLDER_TYPE.home]: { top: 0xd9c7a0, left: 0xb09a72, right: 0x8a7556 },
  [PLACEHOLDER_TYPE.ruin]: { top: 0xb7b4a8, left: 0x948f82, right: 0x726d62 },
  [PLACEHOLDER_TYPE.prop]: { top: 0xb9c9a0, left: 0x94a67c, right: 0x72835d },
}
