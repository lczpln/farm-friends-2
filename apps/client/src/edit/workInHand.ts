import {
  BUILD_ID,
  buildCandidate,
  FARM_PIECE,
  GARDEN_START,
  gardenBica,
  gardenFencePieces,
  gardenPiece,
  originForMove,
  placedMapPiece,
  REPAIR_ID,
  stationCandidate,
  tileToWorld,
  vec2,
  type FieldOrigin,
  type MapPiece,
  type PlacedBuildId,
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

type SpotAt = (at: Vec2) => WorkSpot

/** How far round the farmhouse a new work looks for free ground to start on (tiles): the whole farm. */
const START_SEARCH_TILES = 30
/** A work starts looking this far before the farmhouse (tiles), where the yard is open. */
const BEFORE_HOUSE = vec2(0, 5)

/** Where a work would stand if it was set down at a ground point, judged by the server's own rules. */
export function spotsOf(farm: () => PlacementFarm, map: MapStage['map'], what: PlannedBuildId): SpotAt {
  if (what === REPAIR_ID.estacao)
    return (at) => {
      const site = stationCandidate(farm(), at)
      if (!site) throw new Error('the farm map has no weather station')
      return { piece: site.piece, refusal: site.refusal }
    }
  return (at) => {
    const { piece, refusal } = buildCandidate(farm(), what, at)
    const isGarden = what === BUILD_ID.secondGarden
    return {
      piece: isGarden ? gardenPiece(originForMove(piece.position), GARDEN_START, 'second') : placedMapPiece(map, piece),
      refusal,
    }
  }
}

/** The first free spot in rings around the yard before the house; the yard itself when none is free. */
export function startingSpot(map: MapStage['map'], spotAt: SpotAt): WorkSpot {
  const house = map.pieces.find(({ piece }) => piece === FARM_PIECE.house)?.position ?? vec2()
  const from = vec2(Math.round(house.x + BEFORE_HOUSE.x), Math.round(house.y + BEFORE_HOUSE.y))
  const first = spotAt(from)
  if (!first.refusal) return first
  for (let ring = 1; ring <= START_SEARCH_TILES; ring++)
    for (let x = -ring; x <= ring; x++)
      for (let y = -ring; y <= ring; y++) {
        if (Math.max(Math.abs(x), Math.abs(y)) !== ring) continue
        const next = spotAt(vec2(from.x + x, from.y + y))
        if (!next.refusal) return next
      }
  return first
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
