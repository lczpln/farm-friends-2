import { GARDEN_START } from '../farming/garden'
import { BUILD_ID } from '../constants/builds'
import { gardenPiece, originForMove } from './gardenLayout'
import { PREVIOUS_BUILD, BUILD_FRAME, type PlacedBuildId, type PlannedBuildId } from '../constants/construction'
import { orderPlacedBuild } from '../coop/construction'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import { footAnchor, placedShape } from './footAnchor'
import { REPAIR_ID } from '../constants/repairs'
import { MAP_ID } from '../maps/mapIds'
import type { PlacedPiece } from '../player/PlayerDoc'
import { checkGardenPlacement, checkPlacement, PLACEMENT_REFUSAL, type PlacementFarm } from './placement'
import { confirmStation } from './stationSite'

/** An upgrade replaces its own footprint in the placement check. Its anchor may never move. */
export function buildCandidate(farm: PlacementFarm, what: PlacedBuildId, wanted: Vec2) {
  const layout = farm.doc.layout
  if (what === BUILD_ID.secondGarden) {
    const { id, position } = gardenPiece(originForMove(wanted), GARDEN_START, 'second')
    const piece: PlacedPiece = { id, position, frame: BUILD_FRAME[what], map: MAP_ID.farm }
    const refusal = layout.secondGarden
      ? PLACEMENT_REFUSAL.occupied
      : checkGardenPlacement(farm, position, GARDEN_START, 'second')
    return { piece, refusal, upgrade: false }
  }
  const previous = PREVIOUS_BUILD[what]
  const old = previous && layout.placed.find((p) => p.map === MAP_ID.farm && p.frame === BUILD_FRAME[previous])
  const frame = BUILD_FRAME[what]
  const position = old?.position ?? footAnchor(placedShape(farm.wilds.map, frame), wanted)
  const piece: PlacedPiece = { id: old?.id ?? layout.nextPlacedId, position, frame, map: MAP_ID.farm }
  const placed = old ? layout.placed.map((p) => (p.id === old.id ? piece : p)) : [...layout.placed, piece]
  const doc = { ...farm.doc, layout: { ...layout, placed } }
  const invalid =
    !farm.wilds.map?.footprints?.get(frame)?.length ||
    (previous && !old) ||
    layout.placed.some((p) => p.map === MAP_ID.farm && p.frame === frame)
  const refusal = invalid
    ? PLACEMENT_REFUSAL.occupied
    : checkPlacement({ ...farm, doc }, { placed: piece.id }, position)
  return { piece, refusal, upgrade: !!previous }
}

/** Reserve the full footprint immediately. The work clock alone unlocks the new capacity. */
export function confirmBuild(ctx: FarmContext, what: PlannedBuildId, wanted: Vec2 | null): FarmRefusal | null {
  const { doc, wilds } = ctx
  if (doc.location.mapId !== MAP_ID.farm || doc.buildPlan !== what) return FARM_REFUSAL.locked
  if (!wanted) {
    doc.buildPlan = null
    return null
  }
  if (!wilds?.map) return FARM_REFUSAL.notMovable
  if (what === REPAIR_ID.estacao) {
    const refusal = confirmStation({ ...ctx, wilds }, wanted, ctx.now)
    if (!refusal) doc.buildPlan = null
    return refusal
  }
  const { piece, refusal, upgrade } = buildCandidate({ ...ctx, wilds }, what, wanted)
  if (refusal) return refusal
  if (upgrade && (wanted.x !== piece.position.x || wanted.y !== piece.position.y)) return FARM_REFUSAL.notMovable
  const denied = orderPlacedBuild(doc, what, piece.position, ctx.now)
  if (denied) return denied
  if (what === BUILD_ID.secondGarden)
    doc.layout.secondGarden = { ...originForMove(piece.position), size: { ...GARDEN_START }, bica: 0, building: true }
  else if (upgrade) doc.layout.placed.find((p) => p.id === piece.id)!.frame = piece.frame
  else {
    doc.layout.placed.push(piece)
    doc.layout.nextPlacedId++
  }
  doc.buildPlan = null
  return null
}
