import {
  BUILD_ID,
  buildCandidate,
  cellsOfPiece,
  FARM_PIECE,
  GARDEN_START,
  gardenBica,
  gardenFencePieces,
  gardenPiece,
  GROUND_TERRAIN,
  originForMove,
  placedMapPiece,
  REPAIR_ID,
  stationCandidate,
  tileToWorld,
  vec2,
  type FieldOrigin,
  type MapPiece,
  type PlacedBuildId,
  type PlacementCheck,
  type PlacementFarm,
  type PlacementRefusal,
  type PlannedBuildId,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { buildingCentre, SCAFFOLD, scaffoldFoot } from '../constants/carpentry'
import { repairScaffold } from '../farm/repairFinish'
import type { MapStage } from '../mapViewer/viewedPlace'
import { addPieceImage } from '../world/PieceLayer'
import { gardenMiddle } from './gardenMiddle'

/** A work standing at a place: the ground it takes there, and why it may not stand there. */
export interface WorkSpot {
  piece: MapPiece
  refusal: PlacementRefusal | null
}

/** Judged by the whole rule, or by the half of it that a drag has time for. */
export type SpotAt = (at: Vec2, judge?: PlacementCheck) => WorkSpot

/** How far round the farmhouse a new work looks for free ground to start on (tiles): the whole farm. */
const START_SEARCH_TILES = 30
/** A work starts looking this far from the farmhouse (tiles): across the yard from its door, where it hides none of it. */
const ACROSS_THE_YARD = vec2(-4, 6)

/** Where a work would stand if it was set down at a ground point, judged by the server's own rules. */
export function spotsOf(farm: () => PlacementFarm, map: MapStage['map'], what: PlannedBuildId): SpotAt {
  if (what === REPAIR_ID.estacao)
    return (at, judge) => {
      const site = stationCandidate(farm(), at, judge)
      if (!site) throw new Error('the farm map has no weather station')
      return { piece: site.piece, refusal: site.refusal }
    }
  return (at, judge) => {
    const { piece, refusal } = buildCandidate(farm(), what, at, judge)
    const isGarden = what === BUILD_ID.secondGarden
    return {
      piece: isGarden ? gardenPiece(originForMove(piece.position), GARDEN_START, 'second') : placedMapPiece(map, piece),
      refusal,
    }
  }
}

/**
 * The free spot nearest the far side of the yard, all on grass: a building on the path reads as a mistake and hides
 * the door (critic 2026-12-31). Any free spot when no grass is; the yard itself when nothing is free.
 */
export function startingSpot({ map, ground }: Pick<MapStage, 'map' | 'ground'>, spotAt: SpotAt): WorkSpot {
  const isOnGrass = ({ piece }: WorkSpot) =>
    cellsOfPiece(piece).every(({ u, v }) => ground.terrainOf(u, v) === GROUND_TERRAIN.grass)
  const house = map.pieces.find(({ piece }) => piece === FARM_PIECE.house)?.position ?? vec2()
  const from = vec2(Math.round(house.x + ACROSS_THE_YARD.x), Math.round(house.y + ACROSS_THE_YARD.y))
  const first = spotAt(from)
  let free = first.refusal ? undefined : first
  if (free && isOnGrass(free)) return free
  for (let ring = 1; ring <= START_SEARCH_TILES; ring++)
    for (let x = -ring; x <= ring; x++)
      for (let y = -ring; y <= ring; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== ring) continue
        const next = spotAt(vec2(from.x + x, from.y + y))
        if (next.refusal) continue
        if (isOnGrass(next)) return next
        free ??= next
      }
  return free ?? first
}

/** Where the view rests for the whole work to be seen (world px). */
export function middleOf(what: PlannedBuildId, piece: MapPiece): Vec2 {
  return what === BUILD_ID.secondGarden ? gardenMiddle(piece, piece.position) : buildingCentre(what, piece.position)
}

/** The picture of the work in hand, and what comes along with it. */
export interface WorkImage {
  image: Phaser.GameObjects.Image | Phaser.GameObjects.Container
  attachment?: MapPiece
}

export function drawWork(scene: Phaser.Scene, farm: PlacementFarm, what: PlannedBuildId, piece: MapPiece): WorkImage {
  if (what !== BUILD_ID.secondGarden) return { image: addPieceImage(scene, piece) }
  const { wilds, fieldOrigin } = farm
  const origin = originForMove(piece.position)
  const bica = wilds.map && fieldOrigin && gardenBica(wilds.map, fieldOrigin, origin, 0, 'second')
  return { image: drawGarden(scene, origin, piece, bica), ...(bica && { attachment: bica }) }
}

/** The fence, the sign and the broken bica as one picture. */
function drawGarden(scene: Phaser.Scene, origin: FieldOrigin, { id, position }: MapPiece, bica?: MapPiece) {
  const foot = tileToWorld(position.x, position.y, vec2())
  const runs: MapPiece[] = gardenFencePieces(origin, GARDEN_START).map(({ frame, u, v, footprint }) => ({
    id,
    piece: frame,
    position: vec2(u, v),
    footprint,
  }))
  const images = [...runs, ...(bica ? [bica] : [])].map((run) => addPieceImage(scene, run))
  images.sort((a, b) => a.depth - b.depth)
  for (const image of images) image.setPosition(image.x - foot.x, image.y - foot.y)
  return scene.add.container(foot.x, foot.y, images)
}

/** The scaffold that stands there from the moment it is ordered. */
export function raiseScaffold(scene: Phaser.Scene, what: PlannedBuildId, piece: MapPiece): Phaser.GameObjects.Image {
  if (what === REPAIR_ID.estacao) return addPieceImage(scene, piece, repairScaffold({ repair: what, level: 1 }))
  const { x, y } = scaffoldFoot(piece.position, what satisfies PlacedBuildId)
  return addPieceImage(scene, piece, SCAFFOLD[what]).setPosition(x, y)
}
