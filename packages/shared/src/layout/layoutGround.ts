import { fenceBlockers } from './fences'
import { gardenOrigin } from './gardenLayout'
import type { CollisionGrid } from '../collision/CollisionGrid'
import { GARDEN_START, type FieldOrigin } from '../farming/garden'
import { gardenFencePieces } from '../farming/gardenFence'
import type { Ground } from '../ground/Ground'
import type { GameMap } from '../maps/GameMap'
import type { EpochMs, GardenSize, PlayerDoc } from '../player/PlayerDoc'
import { isBridgeOpen, hasWeatherStationSite, repairsView } from '../repairs/repairPieces'
import { blockFarmGround } from '../wilds/wildCollision'
import { grownPieces, placeOfWild, standingPieceOf, wildNow, type WildSpots } from '../wilds/wildSpots'

/** What blocking a farm's ground needs from it. */
export interface FarmGroundSource {
  doc: PlayerDoc
  ground: Ground
  wilds: WildSpots
  fieldOrigin?: FieldOrigin
  now: EpochMs
}

/**
 * Blocks a farm's ground again from its doc: `map` as the layout lays it out (withLayout), wild things cleared away
 * or moved as the doc has them, what grew by itself, and the garden fence at `garden`'s size (the doc's by default).
 * The server's room and the placement check (#257) both block the ground through this.
 */
export function blockLaidOutGround(
  grid: CollisionGrid,
  farm: FarmGroundSource,
  map: GameMap,
  garden: GardenSize = farm.doc.garden ?? GARDEN_START,
  secondSize: GardenSize = farm.doc.layout.secondGarden?.size ?? GARDEN_START,
): void {
  const { doc, ground, wilds, fieldOrigin, now } = farm
  const fence = fieldOrigin
    ? gardenFencePieces(gardenOrigin(doc.layout, fieldOrigin), garden).map((piece) => piece.footprint)
    : []
  const second = doc.layout.secondGarden
  if (second) fence.push(...gardenFencePieces(second, secondSize).map((p) => p.footprint))
  fence.push(...fenceBlockers(doc.layout.fence))
  blockFarmGround(
    grid,
    map,
    (piece) => {
      if (piece.piece === 'estacao' && !hasWeatherStationSite(repairsView(doc, now))) return { cleared: true }
      const spot = wilds.get(piece.id)
      if (!spot) return { cleared: false, at: null }
      const stage = wildNow(doc, ground, spot, now).stage
      if (stage === null) return { cleared: true }
      const at = placeOfWild(doc, piece.id)
      return { cleared: false, at, piece: standingPieceOf(wilds, piece, at, stage) }
    },
    grownPieces(doc, wilds, now),
    fence,
    isBridgeOpen(doc.repairs),
    doc.repairs.bica,
    second?.bica,
  )
}
