import { CollisionGrid } from '../collision/CollisionGrid'
import { polygonAt, rectPolygon, type GroundPolygon } from '../collision/polygon'
import { HOUSE_DOORSTEP } from '../constants/pieceGround'
import { FARM_PIECE, ZONE_KIND } from '../constants/reach'
import { GARDEN_START, type FieldOrigin } from '../farming/garden'
import { fenceLines, gardenDoorstep, gardenFencePieces } from '../farming/gardenFence'
import { GROUND_TERRAIN } from '../ground/constants'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { MAP_ID } from '../maps/mapIds'
import type { FarmLayout, FenceRun, GardenId, GardenSize, PlayerDoc } from '../player/PlayerDoc'
import { bicaAtLevel, isEmptySite, stationAsBuilt } from '../repairs/repairPieces'
import { cellsOfPiece, cellsUnder, GATE_CLEAR_TILES } from '../wilds/growthGround'
import { isWildFrame } from '../wilds/wildSheets'
import { grownPieces, placeOfWild, standingPieceOf, wildNow } from '../wilds/wildSpots'
import { guardDogBy } from './doghouse'
import { cutsThrough } from './fences'
import { gardenOrigin, SECOND_BICA_ID } from './gardenLayout'
import { withLayout } from './layout'
import type { FarmGroundSource } from './layoutGround'
import { PLACEMENT_REFUSAL, type PlacementRefusal } from './placementRefusal'

/**
 * Where there is room to put something (Lucas 2027-01-01: by quarters of a square). One rule for the farm and for its
 * rooms: each thing takes the ground its base covers, in the same quarter squares that stop whoever walks, so two
 * things may stand side by side with nothing between them.
 */

/** A place things are put in, as the one in hand finds it. */
export interface PlacingGround {
  /** What is there already, with everything off the map. */
  taken: CollisionGrid
  /** The way in, always left open: near the farm's gate, a room's door. */
  wayIn: CollisionGrid
  /** The decoration fence: nothing stands across it. */
  fence?: readonly FenceRun[]
}

/** Why something that takes this ground may not stand there; null when it may. */
export function refusalOn(place: PlacingGround, ground: readonly GroundPolygon[]): PlacementRefusal | null {
  if (ground.some((polygon) => place.taken.isPolygonBlocked(polygon))) return PLACEMENT_REFUSAL.occupied
  if (place.fence?.some((run) => cutsThrough(run, ground))) return PLACEMENT_REFUSAL.occupied
  return ground.some((polygon) => place.wayIn.isPolygonBlocked(polygon)) ? PLACEMENT_REFUSAL.gate : null
}

/** The ground a piece of the farm keeps for itself: its base, the step before the house's door, the dog by his house. */
export function groundKeptBy(doc: PlayerDoc, piece: MapPiece): GroundPolygon[] {
  const kept = [piece.footprint]
  if (piece.piece === FARM_PIECE.house) kept.push(polygonAt(HOUSE_DOORSTEP, piece.position))
  const dog = guardDogBy(doc, piece)
  if (dog) kept.push(dog.footprint)
  return kept
}

/** Something that stands on the farm. */
interface Standing {
  ground: readonly GroundPolygon[]
  /** A wild thing: it comes and goes by whole squares, so it keeps the whole of those it touches. */
  wild?: MapPiece
}

/** What is in hand, and so takes no ground where it stood. */
export interface InHand {
  /** The piece, or the pipe a garden takes along. */
  pieceId?: number
  /** A garden, with its soil and its fence. */
  garden?: GardenId
  /** The starter garden where the map has it: the weeds inside are its own, to be cleared (#314). */
  hasItsWeeds?: boolean
}

/** Everything that stands on the farm but the gardens and the fences. */
function standingOn(farm: FarmGroundSource, map: GameMap, layout: FarmLayout, hand: InHand = {}): Standing[] {
  const { doc, ground, wilds, now } = farm
  const standing: Standing[] = []
  for (const piece of withLayout(map, layout).pieces) {
    if (piece.id === hand.pieceId || isEmptySite(piece, doc)) continue
    if (!piece.scenery && isWildFrame(piece.piece)) {
      const spot = wilds.get(piece.id)
      const at = placeOfWild(doc, piece.id)
      if (!spot || (hand.hasItsWeeds && !at)) continue
      const { stage } = wildNow(doc, ground, spot, now)
      if (stage === null) continue
      const wild = standingPieceOf(wilds, piece, at, stage)
      standing.push({ ground: [wild.footprint], wild })
      continue
    }
    // Ground details (tufts, pebbles, flowers) have no footprint and never block: they hide while covered.
    if (piece.footprint.length === 0) continue
    standing.push({ ground: pipeLevels(doc, layout, piece).flatMap((level) => kept(farm, map, piece, level)) })
  }
  for (const wild of grownPieces(doc, wilds, now)) standing.push({ ground: [wild.footprint], wild })
  const water = map.zones.filter((zone) => zone.kind === ZONE_KIND.water).map((zone) => zone.area)
  standing.push({ ground: [...map.blockers, ...water] })
  return standing
}

const kept = ({ doc }: FarmGroundSource, map: GameMap, piece: MapPiece, pipeLevel: number) =>
  groundKeptBy(doc, bicaAtLevel(map, stationAsBuilt(map, piece, doc), pipeLevel))

/** How far a garden's pipe reaches: as it is, and as Tio is making it, whose room is its own already. */
function pipeLevels(doc: PlayerDoc, layout: FarmLayout, piece: MapPiece): number[] {
  if (piece.piece !== 'bica_quebrada') return [0]
  const isSecond = piece.id === SECOND_BICA_ID
  const level = (isSecond ? layout.secondGarden?.bica : doc.repairs.bica) ?? 0
  const ordered = doc.builds.find(
    ({ what }) => typeof what === 'object' && what.repair === 'bica' && (what.garden === 'second') === isSecond,
  )?.what
  return typeof ordered === 'object' ? [level, ordered.level] : [level]
}

/** The ground of each thing that stands on the farm, which no fence may run through. The gardens are not among them. */
export function standingGround(farm: FarmGroundSource, map: GameMap, layout: FarmLayout): (readonly GroundPolygon[])[] {
  return standingOn(farm, map, layout).map(({ ground }) => ground)
}

/** The farm's ground as what is in hand finds it: everything that stands, the gardens in their fences and tilled soil. */
export function takenGround(
  farm: FarmGroundSource,
  map: GameMap,
  layout: FarmLayout,
  hand: InHand = {},
): CollisionGrid {
  const taken = new CollisionGrid(map.widthTiles, map.heightTiles)
  // A garden in hand takes its soil along.
  if (!hand.garden) {
    for (let v = 0; v < map.heightTiles; v++) {
      for (let u = 0; u < map.widthTiles; u++) {
        if (farm.ground.terrainOf(u, v) === GROUND_TERRAIN.tilled) taken.blockTiles(u, v, u + 1, v + 1)
      }
    }
  }
  if (farm.fieldOrigin && hand.garden !== 'first')
    takeGarden(taken, gardenOrigin(layout, farm.fieldOrigin), farm.doc.garden ?? GARDEN_START)
  if (layout.secondGarden && hand.garden !== 'second')
    takeGarden(taken, layout.secondGarden, layout.secondGarden.size ?? GARDEN_START)
  for (const { ground, wild } of standingOn(farm, map, layout, hand)) {
    if (wild) for (const { u, v } of cellsOfPiece(wild)) taken.blockTiles(u, v, u + 1, v + 1)
    else for (const polygon of ground) taken.blockPolygon(polygon)
  }
  return taken
}

/** A garden takes the squares inside its fence and, outside, the boards, the sign and its doorstep: things stand against it. */
function takeGarden(taken: CollisionGrid, origin: FieldOrigin, size: GardenSize): void {
  const { u0, v0, u1, v1 } = fenceLines(origin, size)
  taken.blockTiles(u0, v0, u1, v1)
  for (const { footprint } of gardenFencePieces(origin, size)) taken.blockPolygon(footprint)
  taken.blockPolygon(gardenDoorstep(origin, size))
}

/** The ground within GATE_CLEAR_TILES squares of the farm's gate, out to the trail (#337). */
export function gateWay(map: GameMap): CollisionGrid {
  const way = new CollisionGrid(map.widthTiles, map.heightTiles)
  for (const door of map.doors) {
    if (door.targetMap !== MAP_ID.trail) continue
    for (const { u, v } of cellsUnder(door.area))
      way.blockTiles(u - GATE_CLEAR_TILES, v - GATE_CLEAR_TILES, u + GATE_CLEAR_TILES + 1, v + GATE_CLEAR_TILES + 1)
  }
  return way
}

/** The ground of one square. */
export const squareOf = (u: number, v: number): GroundPolygon => rectPolygon(u, v, u + 1, v + 1)
