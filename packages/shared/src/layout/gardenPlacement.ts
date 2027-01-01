import { rectPolygon, someCellUnder, CollisionGrid, type GroundPolygon } from '../collision'
import { GARDEN_START, gardenBounds, type FieldOrigin } from '../farming/garden'
import { fenceLines, gardenDoorstep, gardenSign } from '../farming/gardenFence'
import { isFenceLineBlocked } from '../farming/fenceClearance'
import { GROUND_TERRAIN } from '../ground/constants'
import type { Vec2 } from '../iso/vector'
import type { GameMap, MapPiece } from '../maps/GameMap'
import type { FenceRun, GardenId, GardenSize, PlayerDoc } from '../player/PlayerDoc'
import { bicaAtLevel, isEmptySite, stationAsBuilt } from '../repairs/repairPieces'
import { cutsThrough, touchesGarden } from './fences'
import { gardenBica, gardenOrigin, originForMove, recordFence, SECOND_BICA_ID } from './gardenLayout'
import { keepsEveryPath, keepsUseSides, walksFromGate } from './gateWalks'
import { isMovablePiece, laidOutPieces, withLayout } from './layout'
import { watchGround, type PlacementFarm } from './placementFarm'
import { PLACEMENT_REFUSAL, type PlacementRefusal } from './placementRefusal'
import { gateWay, groundKeptBy, refusalOn, takenGround } from './takenGround'

/** A garden laid somewhere else, or the next paid size of it: its fence, its sign and the pipe that comes along. */
interface GardenSite {
  map: GameMap
  /** The map's own field. */
  field: FieldOrigin
  origin: FieldOrigin
  size: GardenSize
  garden: GardenId
  bica?: MapPiece
}

function gardenSite(farm: PlacementFarm, at: Vec2, size: GardenSize, garden: GardenId): GardenSite | undefined {
  const { doc, wilds, fieldOrigin } = farm
  const map = wilds.map
  if (!map || !fieldOrigin) return undefined
  const origin = originForMove(at)
  const level = garden === 'second' ? doc.layout.secondGarden?.bica : doc.repairs.bica
  const bica = gardenBica(map, fieldOrigin, origin, level, garden)
  if (garden === 'second' && !bica) return undefined
  return { map, field: fieldOrigin, origin, size, garden, ...(bica && { bica }) }
}

/** Check a move or the next paid size against the whole enclosed rectangle, gate and sign. */
export function checkGardenPlacement(
  farm: PlacementFarm,
  at: Vec2,
  size: GardenSize = farm.doc.garden ?? GARDEN_START,
  garden: GardenId = 'first',
): PlacementRefusal | null {
  return checkGardenSpot(farm, at, size, garden) ?? checkGardenWays(farm, at, size, garden)
}

/** Whether there is room for it there. */
export function checkGardenSpot(
  farm: PlacementFarm,
  at: Vec2,
  size: GardenSize,
  garden: GardenId,
): PlacementRefusal | null {
  const site = gardenSite(farm, at, size, garden)
  if (!site) return PLACEMENT_REFUSAL.occupied
  const { map, origin, bica, field } = site
  const { doc, occupants } = farm
  const { layout } = doc
  if (garden === 'second' && layout.secondGarden?.building) return PLACEMENT_REFUSAL.busy
  if (bica && isPipeUnderWork(doc, garden) && !staysPut(farm, site, bica)) return PLACEMENT_REFUSAL.busy
  if (bica && occupants && watchGround(map, bica.footprint)(occupants)) return PLACEMENT_REFUSAL.occupied
  const lines = fenceLines(origin, size)
  if (layout.fence?.some((run) => touchesGarden(run, lines))) return PLACEMENT_REFUSAL.occupied
  if (isFenceLineBlocked(farm, origin, size)) return PLACEMENT_REFUSAL.occupied
  const hasItsWeeds = garden === 'first' && origin.u === field.u && origin.v === field.v
  const taken = takenGround(farm, map, layout, { garden, hasItsWeeds, ...(bica && { pieceId: bica.id }) })
  const refusal = refusalOn({ taken, wayIn: gateWay(map), fence: layout.fence }, gardenGround(site))
  return refusal ?? (isSoilByPathOrWater(farm, site) ? PLACEMENT_REFUSAL.occupied : null)
}

/** The ground a garden needs: all inside its fence, its sign, its doorstep and its pipe. The rest may touch its boards. */
function gardenGround({ origin, size, bica }: GardenSite): GroundPolygon[] {
  const { u0, v0, u1, v1 } = fenceLines(origin, size)
  const ground = [rectPolygon(u0, v0, u1, v1), gardenSign(origin, size).footprint, gardenDoorstep(origin, size)]
  return bica ? [...ground, bica.footprint] : ground
}

const isPipeUnderWork = (doc: PlayerDoc, garden: GardenId): boolean =>
  doc.builds.some(
    ({ what }) => typeof what === 'object' && what.repair === 'bica' && (what.garden ?? 'first') === garden,
  )

/** Whether the garden's pipe stays where it is now. */
function staysPut({ doc }: PlacementFarm, { map, field, garden }: GardenSite, bica: MapPiece): boolean {
  const { layout } = doc
  const now =
    garden === 'second'
      ? layout.secondGarden && gardenBica(map, field, layout.secondGarden)?.position
      : (layout.moved[bica.id] ?? map.pieces.find((piece) => piece.id === bica.id)?.position)
  return now?.x === bica.position.x && now.y === bica.position.y
}

/** A path or river corner in the first ring means less than two full grass cells separate the soils. */
function isSoilByPathOrWater({ ground }: PlacementFarm, { origin, size }: GardenSite): boolean {
  const soil = gardenBounds(origin, size)
  for (let v = soil.v0 - 1; v <= soil.v1; v++)
    for (let u = soil.u0 - 1; u <= soil.u1; u++)
      if (ground.touches(u, v, GROUND_TERRAIN.path) || ground.touches(u, v, GROUND_TERRAIN.water)) return true
  return false
}

/** Whether everything on the farm, the garden itself too, is still reached with it there. */
export function checkGardenWays(
  farm: PlacementFarm,
  at: Vec2,
  size: GardenSize,
  garden: GardenId,
): PlacementRefusal | null {
  const site = gardenSite(farm, at, size, garden)
  if (!site) return PLACEMENT_REFUSAL.occupied
  const { map, field, origin, bica } = site
  const { doc } = farm
  const second = garden === 'second'
  const layout = { ...doc.layout, moved: { ...doc.layout.moved } }
  if (second) layout.secondGarden = { ...layout.secondGarden, ...origin, size, bica: layout.secondGarden?.bica ?? 0 }
  else recordFence(layout, field, origin, size, bica)
  const grown = { ...farm, doc: { ...doc, layout, garden: second ? doc.garden : size } }
  const walks = walksFromGate(grown, map, layout)
  const previous = () => walksFromGate(farm, map, doc.layout)
  if (!keepsEveryPath(grown, walks, previous)) return PLACEMENT_REFUSAL.path
  return keepsUseSides(walks, previous) ? null : PLACEMENT_REFUSAL.front
}

/** What the owner has to move for a garden to fit, by piece id and by run of the decoration fence. */
export interface InGardensWay {
  pieces: number[]
  fence: FenceRun[]
}

/** What stands on the ground a garden would take. */
export function inGardensWay(farm: PlacementFarm, at: Vec2, size: GardenSize, garden: GardenId): InGardensWay {
  const site = gardenSite(farm, at, size, garden)
  if (!site) return { pieces: [], fence: [] }
  const { map, origin } = site
  const { doc } = farm
  const lines = fenceLines(origin, size)
  const wanted = new CollisionGrid(map.widthTiles, map.heightTiles)
  for (const ground of gardenGround(site)) wanted.blockPolygon(ground)
  const stands = (piece: MapPiece) =>
    isMovablePiece(piece) &&
    !isEmptySite(piece, doc) &&
    groundKeptBy(doc, stationAsBuilt(map, piece, doc)).some((ground) => wanted.isPolygonBlocked(ground))
  return {
    pieces: laidOutPieces(map, doc.layout)
      .filter(stands)
      .map(({ id }) => id),
    fence: (doc.layout.fence ?? []).filter((run) => touchesGarden(run, lines)),
  }
}

/** The first repair fits inside the broken base. Later pipes need clear ground beyond the existing tip. */
export function canExtendBica(farm: PlacementFarm, level: number, garden: GardenId = 'first'): boolean {
  const { doc, wilds } = farm
  const { layout } = doc
  const map = wilds.map
  if (!map) return false
  const second = garden === 'second'
  const bica = withLayout(map, layout).pieces.find(
    ({ piece, id }) => piece === 'bica_quebrada' && (id === SECOND_BICA_ID) === second,
  )
  if (!bica) return false
  const pipeAt = (reached?: number) => bicaAtLevel(map, bica, reached).footprint
  const longer = pipeAt(level)
  if (layout.fence?.some((run) => cutsThrough(run, [longer]))) return false
  const standing = new CollisionGrid(map.widthTiles, map.heightTiles)
  standing.blockPolygon(pipeAt(second ? layout.secondGarden?.bica : doc.repairs.bica))
  const taken = takenGround(farm, map, layout, { garden, pieceId: bica.id })
  const wayIn = gateWay(map)
  return !someCellUnder(
    longer,
    (column, row) =>
      !standing.isCellBlocked(column, row) && (taken.isCellBlocked(column, row) || wayIn.isCellBlocked(column, row)),
  )
}

// Pre-#277 saves can have an independent garden right against a map edge or another building.
// Leave the old bica alone there until the player moves the garden to a safe spot.
export function attachGardenBica(farm: PlacementFarm) {
  const { fieldOrigin, wilds, doc } = farm
  if (!fieldOrigin || !wilds.map) return
  const origin = gardenOrigin(doc.layout, fieldOrigin)
  if (origin === fieldOrigin) return
  const bica = gardenBica(wilds.map, fieldOrigin, origin)
  if (!bica || doc.layout.moved[bica.id]) return
  const { u0, v0 } = gardenBounds(origin, doc.garden)
  if (!checkGardenPlacement({ ...farm, occupants: [{ ...doc.location, area: doc.location.mapId }] }, { x: u0, y: v0 }))
    doc.layout.moved[bica.id] = bica.position
}
