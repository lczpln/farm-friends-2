import { footAnchor, isTiedToGate, placedShape, placeStep } from './footAnchor'
import { FARM_PIECE, ZONE_KIND } from '../constants/reach'
import { BUILD_ID } from '../constants/builds'
import { GARDEN_START, fieldZoneOrigin } from '../farming/garden'
import { gardenPiece, gardenBica, gardenOrigin, moveFieldZone } from './gardenLayout'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { INTERIOR_MAP, MAP_SPAWN, MAP_ID, type MapId } from '../maps/mapIds'
import type { FarmLayout, PlacedPiece } from '../player/PlayerDoc'
import { pieceAt } from '../wilds/wildCollision'

/** Ids of placed pieces start here: above every Tiled object id and every thing that grew by itself (#147). */
export const PLACED_PIECE_FIRST_ID = 500_000

/**
 * The farm map's pieces the owner may move (#257, owner 2026-12-15): the house, the well, the shipping box, the
 * mailbox, chest (#527), the mended doghouse with its dog, the weather station once built (`canMovePiece`) and the small
 * props. Every placed piece moves too. Never: the gate, the village sign, wild things, ground details, water and the bank.
 */
export const MOVABLE_FRAMES: ReadonlySet<string> = new Set([
  'casa-pedra',
  'poco',
  'caixote',
  'caixa-correio',
  'bau',
  'barril',
  'lenha',
  'balde',
  // The map always carries the broken look (repairs/repairPieces).
  'casinha-cachorro_quebrada',
  // The same frame at every level, and on the empty site too.
  'estacao',
])

/** Which piece a move names: a map piece by its Tiled id, or a placed one by its id. */
export type PieceRef = { map: number } | { placed: number }
export type MoveRef = PieceRef | { garden: true | 'second' }

/** A layout where nothing has moved and nothing is placed. */
export function emptyLayout(): FarmLayout {
  return { moved: {}, placed: [], nextPlacedId: PLACED_PIECE_FIRST_ID }
}

/** Whether the owner changed anything (no change: the map's pieces stand as drawn). */
export function isLayoutEmpty(layout: FarmLayout): boolean {
  return (
    !layout.secondGarden &&
    !layout.fence?.length &&
    !layout.hiddenScenery?.length &&
    layout.placed.length === 0 &&
    Object.keys(layout.moved).length === 0
  )
}

/** Whether a piece standing on a farm may be moved. */
export function isMovablePiece(piece: MapPiece): boolean {
  return piece.id >= PLACED_PIECE_FIRST_ID || MOVABLE_FRAMES.has(piece.piece)
}

/** Where a map piece stands now (tiles): where the owner moved it, or the map's own spot. */
export function piecePosition(layout: FarmLayout, piece: MapPiece): Vec2 {
  return layout.moved[piece.id] ?? piece.position
}

/** A placed piece as a map piece: its frame's footprint (from the map's pieces tileset) around its foot. */
export function placedMapPiece(map: GameMap, placed: PlacedPiece): MapPiece {
  const shape = placedShape(map, placed.frame)
  const { x, y } = placed.position
  return {
    id: placed.id,
    piece: placed.frame,
    position: { x, y },
    footprint: shape.map((point) => ({ x: x + point.x, y: y + point.y })),
    ...(isTiedToGate(placed.frame) && { onRight: isRightOfGate(map, placed.position) }),
  }
}

/** Whether the gate goes on to the left of this spot of it. */
export function isRightOfGate(map: GameMap, spot: Vec2): boolean {
  return map.pieces.some(
    ({ piece, position }) => piece === FARM_PIECE.gate && position.y === spot.y && position.x < spot.x,
  )
}

/** The map's pieces as the layout has them: moved ones at their new foot, and the placed ones of this map after them. */
export function laidOutPieces(map: GameMap, layout: FarmLayout, mapId: MapId = MAP_ID.farm): MapPiece[] {
  const hidden = layout.hiddenScenery
  const standing = hidden?.length
    ? map.pieces.filter((piece) => !piece.scenery || !hidden.includes(piece.id))
    : map.pieces
  const pieces = standing.map((piece) => {
    const at = layout.moved[piece.id]
    return at ? pieceAt(piece, { u: at.x, v: at.y }) : piece
  })
  for (const placed of layout.placed) if (placed.map === mapId) pieces.push(placedMapPiece(map, placed))
  const field = mapId === MAP_ID.farm && layout.secondGarden && fieldZoneOrigin(map)
  if (field && layout.secondGarden) {
    const bica = gardenBica(map, field, layout.secondGarden, 0, 'second')
    if (bica) pieces.push(bica)
  }
  return pieces
}

/**
 * The map as the farm's layout makes it: the same map with its pieces where the owner put them. Everything that
 * reads where a piece stands (collision, reach checks, the screen) takes this map. `collision` replaces the map's grid
 * (a room's own, blocked again from the doc); the map's when missing.
 */
export function withLayout(map: GameMap, layout: FarmLayout, collision = map.collision, mapId?: MapId): GameMap {
  if (isLayoutEmpty(layout) && collision === map.collision) return map
  const laid = { ...map, collision, pieces: laidOutPieces(map, layout, mapId) }
  const house = map.pieces.find((piece) => piece.piece === 'casa-pedra')
  if (house && layout.moved[house.id]) {
    const to = layout.moved[house.id]!
    moveHouseDoor(laid, house.position, to)
    const index = laid.pieces.findIndex((piece) => piece.piece === 'termometro')
    const thermometer = laid.pieces[index]
    if (thermometer)
      laid.pieces[index] = pieceAt(thermometer, {
        u: thermometer.position.x + to.x - house.position.x,
        v: thermometer.position.y + to.y - house.position.y,
      })
  }
  const field = fieldZoneOrigin(map)
  if (field) moveFieldZone(laid, gardenOrigin(layout, field))
  const second = layout.secondGarden
  if (field && second && !second.building)
    laid.zones = [
      ...laid.zones,
      {
        kind: ZONE_KIND.plot,
        name: BUILD_ID.secondGarden,
        area: gardenPiece(second, second.size ?? GARDEN_START).footprint,
      },
    ]
  return laid
}

/** A move carries both passage points. Never modify the shared Tiled map or another farm's entrances. */
export function moveHouseDoor(map: GameMap, from: Vec2, to: Vec2): void {
  const shift = (at: Vec2) => ({ x: at.x + to.x - from.x, y: at.y + to.y - from.y })
  map.doors = map.doors.map((door) =>
    door.targetMap === INTERIOR_MAP.house ? { ...door, area: door.area.map(shift) } : door,
  )
  const spawn = map.spawns.get(MAP_SPAWN.farmFromHouse)
  if (spawn) map.spawns = new Map(map.spawns).set(MAP_SPAWN.farmFromHouse, shift(spawn))
}

/** The piece a ref names, as the layout has it now; undefined when there is none. */
export function pieceOf(
  map: GameMap,
  layout: FarmLayout,
  ref: PieceRef,
  mapId: MapId = MAP_ID.farm,
): MapPiece | undefined {
  if ('placed' in ref) {
    const placed = layout.placed.find((each) => each.id === ref.placed && each.map === mapId)
    return placed && placedMapPiece(map, placed)
  }
  const piece = map.pieces.find((each) => each.id === ref.map)
  if (!piece) return undefined
  const at = layout.moved[piece.id]
  return at ? pieceAt(piece, { u: at.x, v: at.y }) : piece
}

/** A copy of the layout with one piece standing at `position`. */
export function layoutWith(layout: FarmLayout, ref: PieceRef, position: Vec2): FarmLayout {
  const at = { x: position.x, y: position.y }
  if ('map' in ref) return { ...layout, moved: { ...layout.moved, [ref.map]: at } }
  return { ...layout, placed: layout.placed.map((each) => (each.id === ref.placed ? { ...each, position: at } : each)) }
}

/** A drag uses the same lattice as a new placement. The original Tiled slot and any saved position
 * remain exact, even if the old foot was off that lattice. Loading never re-snaps existing pieces. */
export function snappedPosition(piece: MapPiece, wanted: Vec2, map?: GameMap): Vec2 {
  const drawn = map?.pieces.find((p) => p.id === piece.id)?.position
  const shape = piece.footprint.length
    ? (map?.footprints?.get(piece.piece) ??
      piece.footprint.map((p) => ({ x: p.x - piece.position.x, y: p.y - piece.position.y })))
    : undefined
  const original = drawn ?? (piece.id < PLACED_PIECE_FIRST_ID ? piece.position : undefined)
  const step = placeStep(piece.piece)
  const at = footAnchor(shape, wanted, original, step)
  const slot = (position: Vec2) => {
    const snapped = footAnchor(shape, position, original, step)
    return snapped.x === at.x && snapped.y === at.y
  }
  if (slot(piece.position)) return { ...piece.position }
  if (drawn && slot(drawn)) return { ...drawn }
  return at
}

/** Reads a layout sent as JSON (a visitor's room state); an empty one for anything malformed. */
export function parseFarmLayout(json: string | undefined): FarmLayout {
  if (!json) return emptyLayout()
  try {
    const value = JSON.parse(json) as Partial<FarmLayout>
    if (typeof value !== 'object' || value === null || !value.moved || !Array.isArray(value.placed))
      return emptyLayout()
    return {
      moved: value.moved,
      ...(value.secondGarden && { secondGarden: value.secondGarden }),
      ...(Array.isArray(value.fence) && { fence: value.fence }),
      placed: value.placed,
      nextPlacedId: value.nextPlacedId ?? PLACED_PIECE_FIRST_ID,
      ...(Array.isArray(value.hiddenScenery) && { hiddenScenery: value.hiddenScenery }),
    }
  } catch {
    return emptyLayout()
  }
}
