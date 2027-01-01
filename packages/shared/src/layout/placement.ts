import { gardenSizeFor } from '../farming/garden'
import { FARM_PIECE } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { isInteriorMap, MAP_ID } from '../maps/mapIds'
import type { FarmLayout } from '../player/PlayerDoc'
import { stationAsBuilt } from '../repairs/repairPieces'
import { isTiedToGate } from './footAnchor'
import { checkGardenSpot, checkGardenWays } from './gardenPlacement'
import { keepsEveryPath, keepsUseSides, walksFromGate } from './gateWalks'
import { checkRoomSpot, checkRoomWays } from './interior'
import { layoutWith, pieceOf, type MoveRef, type PieceRef } from './layout'
import { buildingSite, type PlacementFarm } from './placementFarm'
import { PLACEMENT_REFUSAL, type PlacementRefusal } from './placementRefusal'
import { gateWay, groundKeptBy, refusalOn, takenGround } from './takenGround'

/** Judges `ref` standing at `position` (its foot, tiles), with everything else where the doc has it; null when it may. */
export type PlacementCheck = (farm: PlacementFarm, ref: MoveRef, position: Vec2) => PlacementRefusal | null

/** The whole rule, the server's on every move (#257): there is room for it, and it shuts no way. */
export const checkPlacement: PlacementCheck = (farm, ref, position) =>
  checkSpot(farm, ref, position) ?? checkWays(farm, ref, position)

/** The quick half, for each step of a drag: whether there is room for it there. */
export const checkSpot: PlacementCheck = (farm, ref, position) => {
  const map = farm.wilds.map
  if (!map) return PLACEMENT_REFUSAL.occupied
  if (isInteriorMap(farm.doc.location.mapId)) return checkRoomSpot(farm, ref, position)
  if ('garden' in ref) return checkGardenSpot(farm, position, ...gardenOf(farm, ref))
  const { layout, piece } = standingAt(farm, map, ref, position)
  if (!piece) return PLACEMENT_REFUSAL.occupied
  if (isTiedToGate(piece.piece)) return gateSpotRefusal(map, layout, piece)
  if (farm.occupants && buildingSite(map, piece, position)?.(farm.occupants)) return PLACEMENT_REFUSAL.occupied
  const taken = takenGround(farm, map, layout, { pieceId: piece.id })
  return refusalOn({ taken, wayIn: gateWay(map), fence: layout.fence }, groundKeptBy(farm.doc, piece))
}

/** The slow half, once the finger rests: whether everything on the farm is still reached with it there. */
export const checkWays: PlacementCheck = (farm, ref, position) => {
  const map = farm.wilds.map
  if (!map) return PLACEMENT_REFUSAL.occupied
  if (isInteriorMap(farm.doc.location.mapId)) return checkRoomWays(farm, ref, position)
  if ('garden' in ref) return checkGardenWays(farm, position, ...gardenOf(farm, ref))
  const { layout, piece } = standingAt(farm, map, ref, position)
  if (!piece || isTiedToGate(piece.piece)) return null
  const walks = walksFromGate(farm, map, layout)
  if (!keepsEveryPath(farm, walks, () => walksFromGate(farm, map, farm.doc.layout), piece.id))
    return PLACEMENT_REFUSAL.path
  return keepsUseSides(walks, () => walksFromGate(farm, map, layout, piece.id)) ? null : PLACEMENT_REFUSAL.front
}

function gardenOf({ doc }: PlacementFarm, { garden }: { garden: true | 'second' }) {
  const id = garden === 'second' ? garden : 'first'
  return [gardenSizeFor(doc, id), id] as const
}

/** The layout with a piece at a position, and that piece with all the ground it covers there. */
function standingAt({ doc }: PlacementFarm, map: GameMap, ref: PieceRef, position: Vec2) {
  const layout = layoutWith(doc.layout, ref, position)
  const piece = pieceOf(map, layout, ref)
  return { layout, piece: piece && stationAsBuilt(map, piece, doc) }
}

/** What the gate wears goes on a piece of it, one on each. */
function gateSpotRefusal(map: GameMap, layout: FarmLayout, { id, position }: MapPiece): PlacementRefusal | null {
  const sameSpot = (at: Vec2) => at.x === position.x && at.y === position.y
  if (!gatePieces(map).some((gate) => sameSpot(gate.position))) return PLACEMENT_REFUSAL.onlyOnGate
  const isWorn = layout.placed.some((other) => other.id !== id && other.map === MAP_ID.farm && sameSpot(other.position))
  return isWorn ? PLACEMENT_REFUSAL.occupied : null
}

/** The pieces of the farm's gate. */
export function gatePieces(map: GameMap): MapPiece[] {
  return map.pieces.filter((piece) => piece.piece === FARM_PIECE.gate)
}
