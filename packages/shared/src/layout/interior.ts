import { CollisionGrid } from '../collision/CollisionGrid'
import { FOOTPRINT_HALF_SIZE_TILES } from '../constants/movement'
import { HOUSE_PIECE } from '../constants/reach'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { barnSize, barnStations } from '../barn/room'
import { coopStations, roomSize } from '../coop/room'
import { INTERIOR_MAP, MAP_SPAWN } from '../maps/mapIds'
import { reachableCells, reachesNear } from '../pathfinding/reachable'
import type { FarmLayout } from '../player/PlayerDoc'
import { cellsUnder } from '../wilds/growthGround'
import { isPlaceableId } from './decoration'
import { layoutWith, placedMapPiece, type MoveRef } from './layout'
import type { PlacementFarm } from './placementFarm'
import { PLACEMENT_REFUSAL, type PlacementRefusal } from './placementRefusal'
import { refusalOn } from './takenGround'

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

/** A room with something in hand in it. */
interface RoomSite {
  room: GameMap
  /** Where one comes in. */
  door: Vec2
  /** What the owner has in the room, the piece in hand among them. */
  pieces: MapPiece[]
  moving: MapPiece
  /** The room's ground with the piece in hand where it is held, and as if it was not there. */
  ground: CollisionGrid
  without: CollisionGrid
}

function roomSite(farm: PlacementFarm, ref: MoveRef, position: Vec2): RoomSite | undefined {
  const { interior: room, doc } = farm
  const yard = farm.wilds.map
  const door = room?.spawns.get(MAP_SPAWN.houseFromFarm)
  if (!yard || !room || !door || !('placed' in ref)) return undefined
  const layout = layoutWith(doc.layout, ref, position)
  const pieces = roomPlaced(yard, layout, doc.location.mapId)
  const moving = pieces.find((piece) => piece.id === ref.placed)
  if (!moving?.footprint.length) return undefined
  const rest = { ...layout, placed: layout.placed.filter(({ id }) => id !== ref.placed) }
  return {
    room,
    door,
    pieces,
    moving,
    ground: roomCollision(room, yard, layout),
    without: roomCollision(room, yard, rest),
  }
}

/** The squares of the doors and of where one comes in, which stay free. */
function roomWay(room: GameMap, door: Vec2, area: string): CollisionGrid {
  const way = new CollisionGrid(room.widthTiles, room.heightTiles)
  const u = Math.floor(door.x)
  const v = Math.floor(door.y)
  // One comes into the barn by a double door.
  way.blockTiles(area === INTERIOR_MAP.barn ? u - 1 : u, v, u + 1, v + 1)
  for (const { area: step } of room.doors)
    for (const cell of cellsUnder(step)) way.blockTiles(cell.u, cell.v, cell.u + 1, cell.v + 1)
  return way
}

/** Whether there is room in the room for it, by the farm's own rule, and nobody where it goes. */
export function checkRoomSpot(farm: PlacementFarm, ref: MoveRef, position: Vec2): PlacementRefusal | null {
  const site = roomSite(farm, ref, position)
  if (!site) return PLACEMENT_REFUSAL.occupied
  const { room, door, moving, ground, without } = site
  const area = farm.doc.location.mapId
  const refusal = refusalOn({ taken: without, wayIn: roomWay(room, door, area) }, [moving.footprint])
  if (refusal) return refusal
  const isOnSomeone = occupantsIn(farm, area).some(({ x, y }) =>
    ground.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES),
  )
  return isOnSomeone ? PLACEMENT_REFUSAL.occupied : null
}

/** Whether everyone in the room, and everything one uses there, is still reached from the door. */
export function checkRoomWays(farm: PlacementFarm, ref: MoveRef, position: Vec2): PlacementRefusal | null {
  const site = roomSite(farm, ref, position)
  if (!site) return PLACEMENT_REFUSAL.occupied
  const { room, door, pieces, ground } = site
  const reached = reachableCells(ground, door)
  const isReached = ({ at, reach }: RoomPoint) => reachesNear(ground, reached, at, reach)
  const points = [
    ...occupantsIn(farm, farm.doc.location.mapId).map((at) => ({ at, reach: 0.25 })),
    ...roomUsePoints(room),
    ...pieces.map(({ position: at }) => ({ at, reach: 1 })),
  ]
  return points.every(isReached) ? null : PLACEMENT_REFUSAL.path
}

const occupantsIn = ({ occupants = [] }: PlacementFarm, room: string) =>
  [...occupants].filter(({ area }) => !area || area === room)

/** Where one stands in a room to use something, and how near one must come to it (tiles). */
interface RoomPoint {
  at: Vec2
  reach: number
}

function roomUsePoints(room: GameMap): RoomPoint[] {
  const barn = barnSize(room)
  if (barn) return barnStations(barn).map(({ approach }) => ({ at: approach, reach: 0.25 }))
  const coop = roomSize(room)
  if (coop) return coopStations(coop).flatMap(({ nest, feeder }) => [nest, feeder].map((at) => ({ at, reach: 1.5 })))
  const cooks = room.pieces.some(({ piece }) => piece === HOUSE_PIECE.stove)
  return [{ at: BED_SIDE, reach: 0.5 }, ...(cooks ? [{ at: STOVE_SIDE, reach: STOVE_SIDE_SLACK }] : [])]
}
