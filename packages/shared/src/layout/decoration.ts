import { facingOfTileDelta, type Facing } from '../iso/facing'
import { isMachineId, type MachineId } from '../constants/machines'
import { isProcessorId } from '../constants/processors'
import { INDOOR_DECORATIONS, isDecorationId, type DecorationId } from '../decoration/catalogue'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import type { Vec2 } from '../iso/vector'
import type { FenceItemId } from '../constants/fence'
import { isFenceItem } from './fences'
import { footAnchor, placedShape, placeStep } from './footAnchor'
import { isInteriorMap, INTERIOR_MAP, MAP_ID } from '../maps/mapIds'
import type { PlacedPiece } from '../player/PlayerDoc'
import { checkPlacement, gatePieces } from './placement'
import type { PlacementFarm } from './placementFarm'

/** What is placed one by one. The decoration fence is laid in lines (`fenceRules`). */
export type PlaceableId = Exclude<DecorationId, FenceItemId> | MachineId
export function isPlaceableId(value: unknown): value is PlaceableId {
  return isMachineId(value) || (isDecorationId(value) && !isFenceItem(value))
}

export function canPlaceHere(area: string, frame: string) {
  if (area === MAP_ID.farm) return true
  const indoors = isMachineId(frame) || (INDOOR_DECORATIONS as ReadonlySet<string>).has(frame)
  return isInteriorMap(area) && area !== INTERIOR_MAP.estufa && indoors
}

/** A finished batch still needs collecting before its placement can disappear. */
export function machineJob(piece?: PlacedPiece) {
  return piece?.frame === 'moedor' ? piece.grind : isProcessorId(piece?.frame) ? piece?.batch : null
}

/** Preview a new piece against the same layout used by Mover without reserving a bag item. */
export function decorationCandidate(farm: PlacementFarm, frame: PlaceableId, wanted: Vec2, check = checkPlacement) {
  const layout = farm.doc.layout
  const position = footAnchor(placedShape(farm.wilds.map, frame), wanted, undefined, placeStep(frame))
  const piece: PlacedPiece = {
    id: layout.nextPlacedId,
    frame,
    map: isInteriorMap(farm.doc.location.mapId) ? farm.doc.location.mapId : MAP_ID.farm,
    position,
  }
  const doc = { ...farm.doc, layout: { ...layout, placed: [...layout.placed, piece] } }
  const refusal = check({ ...farm, doc }, { placed: piece.id }, position)
  return { piece, refusal }
}

/** Try the adjacent tile ahead first, then the nearest usable floor by distance to the farmer. */
export function placementStart(farm: PlacementFarm, frame: PlaceableId, farmer: Vec2, facing: Facing) {
  const room = isInteriorMap(farm.doc.location.mapId) ? farm.interior : farm.wilds.map
  if (!room) return farmer
  const u = Math.floor(farmer.x),
    v = Math.floor(farmer.y)
  const candidates: { x: number; y: number; rank: number }[] = []
  for (let y = 0; y < room.heightTiles; y++)
    for (let x = 0; x < room.widthTiles; x++) {
      if (x === u && y === v) continue
      const ahead = Math.abs(x - u) <= 1 && Math.abs(y - v) <= 1 && facingOfTileDelta(x - u, y - v, facing) === facing
      const rank = ahead ? -1 : Math.hypot(x + 0.5 - farmer.x, y + 0.5 - farmer.y)
      candidates.push({ x: x + 0.5, y: y + 0.5, rank })
    }
  candidates.sort((a, b) => a.rank - b.rank)
  return candidates.find((p) => !decorationCandidate(farm, frame, p).refusal) ?? candidates[0] ?? farmer
}

/** Where what is tied to the gate starts: the free gate piece nearest to the farmer; undefined when all are taken. */
export function freeGateSpot(farm: PlacementFarm, frame: PlaceableId, farmer: Vec2): Vec2 | undefined {
  const { map } = farm.wilds
  if (!map) return undefined
  const distance = ({ x, y }: Vec2) => Math.hypot(x - farmer.x, y - farmer.y)
  return gatePieces(map)
    .map((gate) => gate.position)
    .filter((position) => !decorationCandidate(farm, frame, position).refusal)
    .sort((a, b) => distance(a) - distance(b))[0]
}

export function placeDecoration(ctx: FarmContext, id: PlaceableId, wanted: Vec2): FarmRefusal | null {
  const { doc, wilds } = ctx
  if (!canPlaceHere(doc.location.mapId, id) || !wilds?.map || !isPlaceableId(id)) return FARM_REFUSAL.notMovable
  const { piece, refusal } = decorationCandidate({ ...ctx, wilds }, id, wanted)
  if (refusal) return refusal
  if (!removeItem(doc.inventory, id, 1)) return FARM_REFUSAL.notEnoughItems
  doc.layout.placed.push(piece)
  doc.layout.nextPlacedId++
  return null
}

export function storeDecoration({ doc }: FarmContext, id: number): FarmRefusal | null {
  const piece = doc.layout.placed.find((p) => p.id === id)
  if (piece?.map !== doc.location.mapId || !canPlaceHere(piece.map, piece.frame) || !isPlaceableId(piece.frame))
    return FARM_REFUSAL.notMovable
  if (machineJob(piece)) return FARM_REFUSAL.machineBusy
  if (!fitsInBag(doc, [{ itemId: piece.frame, qty: 1 }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, piece.frame, 1)
  doc.layout.placed.splice(doc.layout.placed.indexOf(piece), 1)
  return null
}
