import { atDensity } from '@ff2/shared'

/** One half of the footbridge to the Rio da estrada, as drawn (art/models/ponte.py), from its landing to its cut. */
export interface BridgeHalf {
  /** Which way along v the deck runs from its landing: up the farm's top edge, or down the river's front edge. */
  toCut: 1 | -1
  /** The deck's length (tiles); its landing is a tile from the piece's foot. */
  tiles: number
}

/** The bridge's halves by the piece name their map carries (#275). */
export const BRIDGE_HALVES: Readonly<Record<string, BridgeHalf>> = {
  ponte_ruina: { toCut: -1, tiles: 2 },
  ponte_chegada: { toCut: 1, tiles: 5 },
}

/** The deck's drawn height over the ground (world px): half an arch from the landing up to the cut. */
export const BRIDGE_DECK = {
  /** The first plank, one step up from the grass. */
  landingPx: atDensity(2),
  /** How much higher the cut is than the landing. */
  risePx: atDensity(6.5),
  /** The step up onto the first plank is taken over this last bit of ground (tiles). */
  stepTiles: 0.25,
  /** Half the deck's width (tiles). */
  halfWidthTiles: 0.55,
} as const
