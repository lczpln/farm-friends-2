import { rectPolygon } from '../collision/polygon'
import { REPAIR_ID } from '../constants/repairs'
import { atDensity } from '../constants/world'
import { worldToTile } from '../iso/projection'
import { vec2 } from '../iso/vector'
import type { MapPiece } from '../maps/GameMap'
import type { PlayerDoc } from '../player/PlayerDoc'
import { repairOfFrame } from '../repairs/repairPieces'
import { repairLevelOf } from '../repairs/repairs'
import { isMovablePiece } from './layout'

/** Where the guard dog sits, from the doghouse's foot (world px): before its corner, clear of the door and the bowl. */
export const GUARD_DOG_SPOT = { x: atDensity(-6), y: atDensity(18) } as const
/** The guard dog as a piece that goes along with his house. */
const GUARD_DOG_PIECE = 'cachorro'
/** Half the side of the ground he sits on (tiles). */
const GUARD_DOG_HALF_SIZE_TILES = 0.2

const isDoghouse = (piece: MapPiece): boolean => repairOfFrame(piece.piece) === REPAIR_ID.casinha

/** The dog lives on the farm once his house is mended. */
export const hasGuardDog = (doc: PlayerDoc): boolean => repairLevelOf(doc, REPAIR_ID.casinha) > 0

/** Whether the owner may move this piece now: what Tio Cedinho repairs or builds (doghouse, weather station) only once done. */
export function canMovePiece(doc: PlayerDoc, piece: MapPiece): boolean {
  const repair = repairOfFrame(piece.piece)
  return isMovablePiece(piece) && (!repair || repairLevelOf(doc, repair) > 0)
}

/** The dog sitting by his house, when `piece` is that house: he moves with it and his ground must be free too. */
export function guardDogBy(doc: PlayerDoc, piece: MapPiece): MapPiece | undefined {
  if (!isDoghouse(piece) || !hasGuardDog(doc)) return undefined
  const offset = worldToTile(GUARD_DOG_SPOT.x, GUARD_DOG_SPOT.y, vec2())
  const x = piece.position.x + offset.x
  const y = piece.position.y + offset.y
  const half = GUARD_DOG_HALF_SIZE_TILES
  return {
    id: piece.id,
    piece: GUARD_DOG_PIECE,
    position: { x, y },
    footprint: rectPolygon(x - half, y - half, x + half, y + half),
  }
}
