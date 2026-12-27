import { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { HOUSE_PIECE } from '../constants/reach'
import { FARM_REFUSAL } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import { barnSize, barnStations } from '../barn/room'
import { coopStations, roomSize } from '../coop/room'
import { INTERIOR_MAP, MAP_SPAWN } from '../maps/mapIds'
import { reachableCells, reachesNear } from '../pathfinding/reachable'
import type { FarmLayout } from '../player/PlayerDoc'
import { cellsUnder, cellsOfPiece } from '../wilds/growthGround'
import { isPlaceableId } from './decoration'
import { layoutWith, placedMapPiece, type MoveRef } from './layout'
import type { PlacementFarm } from './placement'

/** Same approach point used by the sleep action. The mat may be reachable only on its far side. */
export const BED_SIDE = { x: 1.5, y: 2.5 }
/** Where the farmer cooks from (#803): before the fire, whose mouth and pan stay in sight beside him. */
export const STOVE_SIDE = { x: 7.875, y: 1.5 }
/** This near it (tiles) he still stands before the fire: a machine may stand right beside him. */
const STOVE_SIDE_SLACK = 0.3

/** The machines and decorations the owner put in this room. */
export function roomPlaced(yard: GameMap, layout: FarmLayout, area: string = INTERIOR_MAP.house) {
  return layout.placed.filter((p) => p.map === area && isPlaceableId(p.frame)).map((p) => placedMapPiece(yard, p))
}

/** Room maps omit the farm tileset. Reuse the farm's machine footprints, never the yard's moved props. */
export function roomCollision(room: GameMap, yard: GameMap, layout: FarmLayout) {
  const grid = new CollisionGrid(room.widthTiles, room.heightTiles)
  for (const polygon of room.blockers) grid.blockPolygon(polygon)
  for (const piece of [
    ...room.pieces,
    ...roomPlaced(
      yard,
      layout,
      barnSize(room) ? INTERIOR_MAP.barn : roomSize(room) ? INTERIOR_MAP.coop : INTERIOR_MAP.house,
    ),
  ])
    if (piece.footprint.length) grid.blockPolygon(piece.footprint)
  return grid
}

export function checkInteriorPlacement(farm: PlacementFarm, ref: MoveRef, position: Vec2) {
  const room = farm.interior,
    yard = farm.wilds.map
  const door = room?.spawns.get(MAP_SPAWN.houseFromFarm)
  if (!yard || !room || !door || !('placed' in ref)) return FARM_REFUSAL.spotTaken
  const layout = layoutWith(farm.doc.layout, ref, position)
  const area = farm.doc.location.mapId
  const pieces = roomPlaced(yard, layout, area)
  const moving = pieces.find((p) => p.id === ref.placed)
  if (!moving?.footprint.length) return FARM_REFUSAL.spotTaken
  const cells = cellsOfPiece(moving)
  const overlaps = ({ u, v }: { u: number; v: number }) => cells.some((c) => c.u === u && c.v === v)
  if (cells.some((c) => c.u < 0 || c.v < 0 || c.u >= room.widthTiles || c.v >= room.heightTiles))
    return FARM_REFUSAL.spotTaken
  if (
    (area === INTERIOR_MAP.barn && overlaps({ u: door.x - 1, v: Math.floor(door.y) })) ||
    overlaps({ u: Math.floor(door.x), v: Math.floor(door.y) }) ||
    room.doors.some((d) => cellsUnder(d.area).some(overlaps))
  )
    return FARM_REFUSAL.nearGate
  if (
    room.blockers.some((b) => cellsUnder(b).some(overlaps)) ||
    room.pieces.some((p) => cellsUnder(p.footprint).some(overlaps)) ||
    pieces.some((p) => p !== moving && cellsOfPiece(p).some(overlaps))
  )
    return FARM_REFUSAL.spotTaken
  const grid = roomCollision(room, yard, layout)
  const reached = reachableCells(grid, door)
  for (const player of farm.occupants ?? []) {
    if (player.area && player.area !== area) continue
    if (grid.isSquareBlocked(player.x, player.y, FOOTPRINT_HALF_SIZE_TILES)) return FARM_REFUSAL.spotTaken
    if (!reachesNear(grid, reached, player, 0.25)) return FARM_REFUSAL.cutsPath
  }
  const barn = barnSize(room)
  const size = roomSize(room)
  const cooks = room.pieces.some(({ piece }) => piece === HOUSE_PIECE.stove)
  if (
    barn
      ? barnStations(barn).some(({ approach }) => !reachesNear(grid, reached, approach, 0.25))
      : size
        ? coopStations(size).some(
            ({ nest, feeder }) => !reachesNear(grid, reached, nest, 1.5) || !reachesNear(grid, reached, feeder, 1.5),
          )
        : !reachesNear(grid, reached, BED_SIDE, 0.5) ||
          (cooks && !reachesNear(grid, reached, STOVE_SIDE, STOVE_SIDE_SLACK))
  )
    return FARM_REFUSAL.cutsPath
  if (pieces.some((p) => !reachesNear(grid, reached, p.position, 1))) return FARM_REFUSAL.cutsPath
  return null
}
