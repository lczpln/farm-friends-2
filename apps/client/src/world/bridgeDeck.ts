import type { GameMap } from '@ff2/shared'
import { BRIDGE_DECK, BRIDGE_HALVES } from '../constants/bridge'

/** How high something drawn stands over the flat ground at a point (tiles), in world px. */
export type GroundRise = (u: number, v: number) => number

/** From a bridge piece's foot, the middle of its two cells, back to its landing (tiles). */
const FOOT_TO_LANDING_TILES = 1

/** The rise of the map's footbridge (#275): whoever crosses is drawn on its planks. Flat on a map without one. */
export function bridgeRise(map: GameMap): GroundRise {
  const piece = map.pieces.find((candidate) => candidate.piece in BRIDGE_HALVES)
  if (!piece) return () => 0
  const { toCut, tiles } = BRIDGE_HALVES[piece.piece]!
  const landing = piece.position.y - toCut * FOOT_TO_LANDING_TILES
  return (u, v) => {
    const along = (v - landing) * toCut
    if (Math.abs(u - piece.position.x) > BRIDGE_DECK.halfWidthTiles || along > tiles) return 0
    if (along < 0) return BRIDGE_DECK.landingPx * Math.max(0, 1 + along / BRIDGE_DECK.stepTiles)
    return BRIDGE_DECK.landingPx + BRIDGE_DECK.risePx * Math.sin(((Math.PI / 2) * along) / tiles)
  }
}
