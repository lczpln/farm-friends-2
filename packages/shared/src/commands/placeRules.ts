import { isPointInPolygon } from '../collision/polygon'
import { FARM_PIECE, FISHING_REACH_TILES, PIECE_REACH_TILES, WORK_REACH_TILES, ZONE_KIND } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { FARM_COMMAND, type PlayerCommand } from './farmCommand'

/** Offset from a cell's corner to its centre, in tiles. */
const CELL_CENTRE = 0.5

export const PLACE_REFUSAL = {
  notInField: 'not-in-field',
  tooFar: 'too-far',
} as const
export type PlaceRefusal = (typeof PLACE_REFUSAL)[keyof typeof PLACE_REFUSAL]

/** Whether a cell's centre lies in a zone of this kind. */
export function cellInZone(map: GameMap, u: number, v: number, kind: string): boolean {
  const cu = u + CELL_CENTRE
  const cv = v + CELL_CENTRE
  return map.zones.some((zone) => zone.kind === kind && isPointInPolygon(cu, cv, zone.area))
}

/** Whether a farm cell can be worked at all: inside the field and not under something solid. */
export function isWorkableCell(map: GameMap, u: number, v: number): boolean {
  return cellInZone(map, u, v, ZONE_KIND.plot) && !map.collision.isBlockedAt(u + CELL_CENTRE, v + CELL_CENTRE)
}

/**
 * Where a command may happen (the server's check; the farm rules check the rest): plot work inside the field and
 * within the farmer's reach, the well and the shipping box only standing by them. `slack` widens every reach (the
 * server passes POSITION_SLACK_TILES for a position that arrives a little late).
 */
export function checkPlace(map: GameMap, farmer: Vec2, command: PlayerCommand, slack = 0): PlaceRefusal | null {
  switch (command.type) {
    case FARM_COMMAND.till:
    case FARM_COMMAND.plant:
    case FARM_COMMAND.water:
    case FARM_COMMAND.harvest: {
      if (!isWorkableCell(map, command.u, command.v)) return PLACE_REFUSAL.notInField
      const reach = WORK_REACH_TILES + slack
      const far = Math.hypot(command.u + CELL_CENTRE - farmer.x, command.v + CELL_CENTRE - farmer.y) > reach
      return far ? PLACE_REFUSAL.tooFar : null
    }
    case FARM_COMMAND.refill:
      return isNearPiece(map, farmer, FARM_PIECE.well, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.ship:
    case FARM_COMMAND.unship:
      return isNearPiece(map, farmer, FARM_PIECE.shippingBox, slack) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.cast:
      return isNearPiece(map, farmer, FARM_PIECE.water, slack, FISHING_REACH_TILES) ? null : PLACE_REFUSAL.tooFar
    case FARM_COMMAND.reel:
      // The fight already started where the line was cast; the client keeps the farmer still until it ends.
      return null
    case FARM_COMMAND.buySeed:
      // Provisional seed tab in the bag (Lucas, 2026-12-06): buys anywhere until the village shop exists.
      return null
  }
}

/** Whether the farmer stands within reach (`pieceReach`, from the piece's foot) of a piece of this kind. */
export function isNearPiece(
  map: GameMap,
  farmer: Vec2,
  piece: string,
  slack = 0,
  pieceReach = PIECE_REACH_TILES,
): boolean {
  const reach = pieceReach + slack
  return map.pieces.some(
    (p) => p.piece === piece && Math.hypot(p.position.x - farmer.x, p.position.y - farmer.y) <= reach,
  )
}
