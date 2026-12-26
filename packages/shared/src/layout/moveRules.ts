import { SECOND_GARDEN_SIZE } from '../constants/construction'
import { machineJob, canPlaceHere } from './decoration'
import { isInteriorMap, MAP_ID } from '../maps/mapIds'
import { gardenBica, gardenOrigin, originForMove, recordFence } from './gardenLayout'
import { GARDEN_START } from '../farming/garden'
import { fenceLines } from '../farming/gardenFence'
import { tileKey, type FarmTile } from '../player/PlayerDoc'
import { cropById } from '../items/catalogue'
import { settleGrowth } from '../farming/growth'
import { GROUND_TERRAIN } from '../ground/constants'
import { applyTilesToGround, tileOf, FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import { canMovePiece } from './doghouse'
import { pieceOf, snappedPosition, type MoveRef } from './layout'
import { checkPlacement } from './placement'

/**
 * "Mover" (#257): puts a piece of the owner's farm at `wanted` (its foot, tiles), snapped to its footprint grid,
 * if it may stand there. No energy or réis cost (owner default). The server then blocks the ground again.
 */
export function movePiece(ctx: FarmContext, ref: MoveRef, wanted: Vec2): FarmRefusal | null {
  const wilds = ctx.wilds
  const map = wilds?.map
  if (!wilds || !map) return FARM_REFUSAL.notMovable
  const area = ctx.doc.location.mapId
  if (area !== MAP_ID.farm && !isInteriorMap(area)) return FARM_REFUSAL.notMovable
  if ('placed' in ref) {
    const placed = ctx.doc.layout.placed.find((p) => p.id === ref.placed)
    if (!placed || placed.map !== area || !canPlaceHere(area, placed.frame)) return FARM_REFUSAL.notMovable
    if (machineJob(placed)) return FARM_REFUSAL.machineBusy
  } else if (area !== MAP_ID.farm) return FARM_REFUSAL.notMovable
  if ('garden' in ref) {
    const second = ref.garden === 'second'
    if (second && !ctx.doc.layout.secondGarden) return FARM_REFUSAL.notMovable
    const refusal = checkPlacement({ ...ctx, wilds }, ref, wanted)
    if (refusal) return refusal
    return shiftGarden(ctx, wanted, second)
  }
  const layout = ctx.doc.layout
  const piece = pieceOf(map, layout, ref, area)
  if (!piece || !canMovePiece(ctx.doc, piece)) return FARM_REFUSAL.notMovable
  const job = ctx.doc.builds[0]
  if (area === MAP_ID.farm && job?.place && job.place.x === piece.position.x && job.place.y === piece.position.y)
    return FARM_REFUSAL.workBusy
  const position = snappedPosition(piece, wanted, map)
  const refusal = checkPlacement({ ...ctx, wilds }, ref, position)
  if (refusal) return refusal
  if ('placed' in ref) {
    const placed = layout.placed.find((each) => each.id === ref.placed)!
    placed.position = position
    return null
  }
  const drawn = map.pieces.find((each) => each.id === ref.map)!.position
  // Back on the map's own spot: no entry, as if it never moved.
  if (drawn.x === position.x && drawn.y === position.y) delete layout.moved[ref.map]
  else layout.moved[ref.map] = position
  return null
}

/** Snapshot first: an overlapping shift must never read a cell that was just moved. */
function shiftGarden(ctx: FarmContext, position: Vec2, second: boolean): FarmRefusal | null {
  const { fieldOrigin, doc, ground } = ctx
  if (!fieldOrigin) return FARM_REFUSAL.notMovable
  const from = second ? doc.layout.secondGarden! : gardenOrigin(doc.layout, fieldOrigin)
  const to = originForMove(position)
  const du = to.u - from.u,
    dv = to.v - from.v
  const size = second ? SECOND_GARDEN_SIZE : (doc.garden ?? GARDEN_START)
  const { u0, v0, u1, v1 } = fenceLines(from, size)
  const carried = new Map<string, FarmTile>()
  for (let v = v0; v < v1; v++)
    for (let u = u0; u < u1; u++) {
      const tile = tileOf(ctx, u, v)
      if (!tile.tilled && !doc.tiles[tileKey(u, v)]) continue
      const sheet = tile.crop && cropById(tile.crop.cropId)
      if (sheet) settleGrowth(tile, sheet, ctx.now, ctx.growth)
      carried.set(tileKey(u + du, v + dv), tile)
    }
  for (let v = v0; v < v1; v++)
    for (let u = u0; u < u1; u++) {
      delete doc.tiles[tileKey(u, v)]
      if (carried.get(tileKey(u + du, v + dv))?.tilled) ground.setCell(u, v, GROUND_TERRAIN.grass)
    }
  for (const [key, tile] of carried) doc.tiles[key] = tile
  if (second) Object.assign(doc.layout.secondGarden!, to)
  else recordFence(doc.layout, fieldOrigin, to, size, gardenBica(ctx.wilds!.map!, fieldOrigin, to))
  applyTilesToGround(ground, doc, ctx.now)
  return null
}
