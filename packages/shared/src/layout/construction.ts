import { BUILD_ID } from '../constants/builds'
import { COOP_FRAME, type CoopBuildId } from '../constants/coop'
import { orderCoopBuild } from '../coop/construction'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import { MAP_ID } from '../maps/mapIds'
import type { PlacedPiece } from '../player/PlayerDoc'
import { checkPlacement, PLACEMENT_REFUSAL, type PlacementFarm } from './placement'

export function isCoopFrame(frame: string) {
  return Object.values<string>(COOP_FRAME).includes(frame)
}

/** An upgrade replaces its own footprint in the placement check. Its anchor may never move. */
export function buildCandidate(farm: PlacementFarm, what: CoopBuildId, wanted: Vec2) {
  const layout = farm.doc.layout
  const previous = what === BUILD_ID.coop8 ? BUILD_ID.coop4 : what === BUILD_ID.coop12 ? BUILD_ID.coop8 : null
  const old = previous && layout.placed.find((p) => p.map === MAP_ID.farm && p.frame === COOP_FRAME[previous])
  const frame = COOP_FRAME[what]
  const position = old?.position ?? { x: Math.floor(wanted.x) + 0.5, y: Math.floor(wanted.y) + 0.5 }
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
  return { piece, refusal, upgrade: previous !== null }
}

/** Reserve the full footprint immediately. The work clock alone unlocks the new capacity. */
export function confirmBuild(ctx: FarmContext, what: CoopBuildId, wanted: Vec2 | null): FarmRefusal | null {
  const { doc, wilds } = ctx
  if (doc.location.mapId !== MAP_ID.farm || doc.buildPlan !== what) return FARM_REFUSAL.locked
  if (!wanted) {
    doc.buildPlan = null
    return null
  }
  if (!wilds?.map) return FARM_REFUSAL.notMovable
  const { piece, refusal, upgrade } = buildCandidate({ ...ctx, wilds }, what, wanted)
  if (refusal) return refusal
  if (upgrade && (wanted.x !== piece.position.x || wanted.y !== piece.position.y)) return FARM_REFUSAL.notMovable
  const denied = orderCoopBuild(doc, what, piece.position, ctx.now)
  if (denied) return denied
  if (upgrade) doc.layout.placed.find((p) => p.id === piece.id)!.frame = piece.frame
  else {
    doc.layout.placed.push(piece)
    doc.layout.nextPlacedId++
  }
  doc.buildPlan = null
  return null
}
