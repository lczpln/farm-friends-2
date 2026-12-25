import { closestPointOfPolygon, type GroundPolygon } from '../collision/polygon'
import { FOOTPRINT_HALF_SIZE_TILES, STAND_BESIDE_GAP_TILES, STAND_REACH_MARGIN_TILES } from '../constants/movement'
import { PIECE_REACH_TILES } from '../constants/reach'
import { PIECE_SIDE, USE_SIDE_FACE_SHARE, USE_SIDES, type PieceSide } from '../constants/useSides'
import { vec2, type Vec2 } from '../iso/vector'

/** Something the farmer walks up to and uses: a map piece as it is, a person or a spot. */
export interface UsePlace {
  /** The point its reach is measured from, in tiles. */
  position: Vec2
  /** The ground it covers; none for a person or a spot. */
  footprint?: GroundPolygon
  /** Its atlas frame, for the sides it is used from (USE_SIDES); any side when not given or not listed. */
  piece?: string
  /** From how far the action works, in tiles from `position` (PIECE_REACH_TILES when not given). */
  reach?: number
  /** How close the farmer comes, in tiles from its edge (STAND_BESIDE_GAP_TILES when not given). */
  gap?: number
  /** The one spot it is used from (a stall is milked at its open end), instead of the nearest place beside it. */
  spot?: Vec2
}

/** How many tiles too far a ground point is to stand beside the place: 0 beside it, undefined out of its reach. */
export function tilesFromBeside(place: UsePlace): (u: number, v: number) => number | undefined {
  const { position, footprint = [], reach = PIECE_REACH_TILES, gap = STAND_BESIDE_GAP_TILES } = place
  const closest = vec2()
  return (u, v) => {
    const toPosition = Math.hypot(u - position.x, v - position.y)
    if (toPosition > reach - STAND_REACH_MARGIN_TILES) return undefined
    const away = footprint.length ? closestPointOfPolygon(u, v, footprint, closest) : toPosition
    return Math.max(0, away - gap)
  }
}

/**
 * Whether a ground point is straight out of the middle of a side the place is used from, before its face and not off its
 * corner; undefined when every side will do.
 */
export function onUseSide({ position, footprint, piece }: UsePlace): ((u: number, v: number) => boolean) | undefined {
  const sides = piece === undefined ? undefined : USE_SIDES[piece]
  if (!sides) return undefined
  const corners = footprint?.length ? footprint : [position]
  const alongU = faceOf(corners.map((corner) => corner.x))
  const alongV = faceOf(corners.map((corner) => corner.y))
  const outOf: Record<PieceSide, (u: number, v: number) => boolean> = {
    [PIECE_SIDE.downRight]: (u, v) => u > alongU.end && alongV.isBefore(v),
    [PIECE_SIDE.downLeft]: (u, v) => v > alongV.end && alongU.isBefore(u),
    [PIECE_SIDE.upLeft]: (u, v) => u < alongU.start && alongV.isBefore(v),
    [PIECE_SIDE.upRight]: (u, v) => v < alongV.start && alongU.isBefore(u),
  }
  return (u, v) => sides.some((side) => outOf[side](u, v))
}

/** A piece's extent along one ground axis, and whether a point along it is before the middle of the face it spans. */
function faceOf(along: readonly number[]) {
  const start = Math.min(...along)
  const end = Math.max(...along)
  const reach = Math.max(((end - start) / 2) * USE_SIDE_FACE_SHARE, FOOTPRINT_HALF_SIZE_TILES)
  return { start, end, isBefore: (at: number) => Math.abs(at - (start + end) / 2) <= reach }
}
