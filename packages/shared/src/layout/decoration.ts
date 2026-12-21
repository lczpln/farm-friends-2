import { isMachineId, type MachineId } from '../constants/machines'
import { isDecorationId, type DecorationId } from '../decoration/catalogue'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import type { Vec2 } from '../iso/vector'
import { footAnchor, placedShape } from './footAnchor'
import { MAP_ID } from '../maps/mapIds'
import type { PlacedPiece } from '../player/PlayerDoc'
import { checkPlacement, type PlacementFarm } from './placement'

export type PlaceableId = DecorationId | MachineId
export function isPlaceableId(value: unknown): value is PlaceableId {
  return isMachineId(value) || isDecorationId(value)
}

/** Preview a new piece against the same layout used by Mover without reserving a bag item. */
export function decorationCandidate(farm: PlacementFarm, frame: PlaceableId, wanted: Vec2) {
  const layout = farm.doc.layout
  const position = footAnchor(placedShape(farm.wilds.map, frame), wanted)
  const piece: PlacedPiece = { id: layout.nextPlacedId, frame, map: MAP_ID.farm, position }
  const doc = { ...farm.doc, layout: { ...layout, placed: [...layout.placed, piece] } }
  const refusal = checkPlacement({ ...farm, doc }, { placed: piece.id }, position)
  return { piece, refusal }
}

export function placeDecoration(ctx: FarmContext, id: PlaceableId, wanted: Vec2): FarmRefusal | null {
  const { doc, wilds } = ctx
  if (doc.location.mapId !== MAP_ID.farm || !wilds?.map || !isPlaceableId(id)) return FARM_REFUSAL.notMovable
  const { piece, refusal } = decorationCandidate({ ...ctx, wilds }, id, wanted)
  if (refusal) return refusal
  if (!removeItem(doc.inventory, id, 1)) return FARM_REFUSAL.notEnoughItems
  doc.layout.placed.push(piece)
  doc.layout.nextPlacedId++
  return null
}

export function storeDecoration({ doc }: FarmContext, id: number): FarmRefusal | null {
  const piece = doc.layout.placed.find((p) => p.id === id)
  if (doc.location.mapId !== MAP_ID.farm || piece?.map !== MAP_ID.farm || !isPlaceableId(piece.frame))
    return FARM_REFUSAL.notMovable
  if (!fitsInBag(doc, [{ itemId: piece.frame, qty: 1 }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, piece.frame, 1)
  doc.layout.placed.splice(doc.layout.placed.indexOf(piece), 1)
  return null
}
