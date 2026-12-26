import type { CollisionGrid } from '../collision/CollisionGrid'
import type { GroundPolygon } from '../collision/polygon'
import type { GameMap, MapPiece } from '../maps/GameMap'
import type { WildPlace } from '../player/PlayerDoc'
import { SECOND_BICA_ID } from '../layout/gardenLayout'
import { bicaAtLevel, BRIDGE_ZONE_KIND } from '../repairs/repairPieces'

/**
 * Where a wild piece stands now: gone (cleared away), or at the map's own spot (`at` null) or a place the doc chose;
 * `piece` when what stands there has a footprint of its own (a tree blown down, #305, standingPieceOf).
 */
export type WildStanding = { cleared: true } | { cleared: false; at: WildPlace | null; piece?: MapPiece }

/**
 * A farm's own collision is the map's minus the footprints of wild pieces the player cleared away (a pulled stump),
 * with a piece the doc moved blocking where it stands now (its footprint shifted by the move). A cut tree's stump
 * keeps the tree's footprint and weeds block nothing, so only clearing and moving change it.
 *
 * Things that grew by themselves (#147) block their footprints too (`grown`, from grownPieces), and so does the garden
 * fence at the doc's size (`fence`, from gardenFencePieces, #139). The bridge's deck (zones of `BRIDGE_ZONE_KIND`) is
 * water the farmer crosses only once the bridge is repaired (#272): blocked unless `bridgeOpen`.
 *
 * Blocks `grid` again from the map: call on loading a farm and after a cut leaves clear ground, a piece moves or
 * something grows (the server from the doc, a visitor's screen from the room).
 */
export function blockFarmGround(
  grid: CollisionGrid,
  map: GameMap,
  standing: (piece: MapPiece) => WildStanding,
  grown: readonly MapPiece[] = [],
  fence: readonly GroundPolygon[] = [],
  bridgeOpen = false,
  bicaLevel = 0,
  secondLevel = 0,
): void {
  grid.clear()
  for (const area of map.blockers) grid.blockPolygon(area)
  if (!bridgeOpen) for (const zone of map.zones) if (zone.kind === BRIDGE_ZONE_KIND) grid.blockPolygon(zone.area)
  for (const drawn of map.pieces) {
    const piece = bicaAtLevel(map, drawn, drawn.id === SECOND_BICA_ID ? secondLevel : bicaLevel)
    if (piece.footprint.length === 0) continue
    const state = standing(piece)
    if (state.cleared) continue
    if (state.piece) {
      grid.blockPolygon(state.piece.footprint)
      continue
    }
    if (!state.at) {
      grid.blockPolygon(piece.footprint)
      continue
    }
    grid.blockPolygon(pieceAt(piece, state.at).footprint)
  }
  for (const piece of grown) if (piece.footprint.length > 0) grid.blockPolygon(piece.footprint)
  for (const footprint of fence) grid.blockPolygon(footprint)
}

/** The map piece standing at `at` (its foot and footprint moved by the same step); the piece itself when `at` is null. */
export function pieceAt(piece: MapPiece, at: WildPlace | null): MapPiece {
  if (!at) return piece
  const du = at.u - piece.position.x
  const dv = at.v - piece.position.y
  return {
    ...piece,
    position: { x: at.u, y: at.v },
    footprint: piece.footprint.map((corner) => ({ x: corner.x + du, y: corner.y + dv })),
  }
}
