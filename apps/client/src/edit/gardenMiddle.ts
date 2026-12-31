import { tileToWorld, vec2, type MapPiece, type Vec2 } from '@ff2/shared'

/** The middle of a whole garden set down at `position` (world px), with the sign half a tile outside its gate. */
export function gardenMiddle(piece: MapPiece, position: Vec2): Vec2 {
  const far = piece.footprint[2]!
  return tileToWorld(
    position.x + (far.x - piece.position.x) / 2,
    position.y + (far.y - piece.position.y + 0.5) / 2,
    vec2(),
  )
}
