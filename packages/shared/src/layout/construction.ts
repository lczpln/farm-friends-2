import { GARDEN_START } from '../farming/garden'
import { BUILD_ID } from '../constants/builds'
import { gardenPiece, originForMove } from './gardenLayout'
import { PREVIOUS_BUILD, BUILD_FRAME, type PlacedBuildId, type PlannedBuildId } from '../constants/construction'
import { orderPlacedBuild } from '../coop/construction'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { vec2, type Vec2 } from '../iso/vector'
import { footAnchor, placedShape } from './footAnchor'
import { REPAIR_ID } from '../constants/repairs'
import { MAP_ID } from '../maps/mapIds'
import type { PlacedPiece } from '../player/PlayerDoc'
import { checkPlacement } from './placement'
import type { PlacementFarm } from './placementFarm'
import { PLACEMENT_REFUSAL } from './placementRefusal'
import { checkPlannedBuild, confirmStation } from './stationSite'

/** An upgrade replaces its own footprint in the placement check. Its anchor may never move. */
export function buildCandidate(
  farm: PlacementFarm,
  what: PlacedBuildId,
  wanted: Vec2 = vec2(),
  check = checkPlacement,
) {
  const layout = farm.doc.layout
  if (what === BUILD_ID.secondGarden) {
    const { id, position } = gardenPiece(originForMove(wanted), GARDEN_START, 'second')
    const piece: PlacedPiece = { id, position, frame: BUILD_FRAME[what], map: MAP_ID.farm }
    const refusal = layout.secondGarden ? PLACEMENT_REFUSAL.occupied : check(farm, { garden: 'second' }, position)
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
  const refusal = invalid ? PLACEMENT_REFUSAL.occupied : check({ ...farm, doc }, { placed: piece.id }, position)
  return { piece, refusal, upgrade: !!previous }
}

/** Whether the owner shows Tio a place for this work; a bigger coop or barn grows where it stands. */
export function hasPlaceToChoose(what: PlannedBuildId): boolean {
  return what === REPAIR_ID.estacao || !PREVIOUS_BUILD[what]
}

/**
 * Orders a work at the `wanted` place, none for one that grows where it stands: it is paid now, and its whole
 * footprint is taken at once. The work clock alone unlocks what it brings.
 */
export function confirmBuild(farm: PlacementFarm, what: PlannedBuildId, wanted: Vec2 | null): FarmRefusal | null {
  const { doc, wilds, now } = farm
  if (!wilds.map || hasPlaceToChoose(what) !== !!wanted) return FARM_REFUSAL.notMovable
  if (what === REPAIR_ID.estacao) return confirmStation(farm, wanted!, now)
  const denied = checkPlannedBuild(doc, what)
  if (denied) return denied
  const { piece, refusal, upgrade } = buildCandidate(farm, what, wanted ?? undefined)
  if (refusal) return refusal
  orderPlacedBuild(doc, what, piece.position, now)
  if (what === BUILD_ID.secondGarden)
    doc.layout.secondGarden = { ...originForMove(piece.position), size: { ...GARDEN_START }, bica: 0, building: true }
  else if (upgrade) doc.layout.placed.find((p) => p.id === piece.id)!.frame = piece.frame
  else {
    doc.layout.placed.push(piece)
    doc.layout.nextPlacedId++
  }
  return null
}
