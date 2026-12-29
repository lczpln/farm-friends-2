import { MAP_ID } from '../maps/mapIds'
import type { GameMap } from '../maps/GameMap'
import type { FarmLayout } from '../player/PlayerDoc'
import { isTiedToGate } from './footAnchor'
import { gatePieces } from './placement'

/** What is tied to each piece of a farm's gate, left to right on the screen; null on a bare one. */
export type GateDecorations = readonly (string | null)[]

/** What the farm's gate wears, for the same gate out on the trail (Lucas 2026-12-29). `map` is the farm's own. */
export function gateDecorationsOf(layout: FarmLayout, map: GameMap): GateDecorations {
  const tied = layout.placed.filter(({ frame, map: area }) => area === MAP_ID.farm && isTiedToGate(frame))
  return gatePieces(map)
    .map(({ position }) => position)
    .sort((one, other) => one.x - other.x)
    .map(({ x, y }) => tied.find(({ position }) => position.x === x && position.y === y)?.frame ?? null)
}
