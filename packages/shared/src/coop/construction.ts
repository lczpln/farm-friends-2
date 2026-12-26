import { BUILD_ID } from '../constants/builds'
import { WORKBENCH_FRAME } from '../constants/machines'
import { hasJobRunning, startBuild } from '../builds/builds'
import { isBarnBuildId } from '../constants/barn'
import { PLACED_BUILDS, type PlacedBuildId } from '../constants/construction'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import type { Build, EpochMs, PlayerDoc } from '../player/PlayerDoc'

// Older village-room callers use these names for the planning request.
export { isPlacedBuildId as isCoopBuildId } from '../constants/construction'
export { checkPlacedBuild as checkCoopBuild }

/** The silo is independent of the size upgrades and shares Tio's single work queue. */
export function checkPlacedBuild(doc: PlayerDoc, what: PlacedBuildId): FarmRefusal | null {
  const row = PLACED_BUILDS[what]
  if (doc.progress.level < row.nivel) return FARM_REFUSAL.locked
  if (hasJobRunning(doc)) return FARM_REFUSAL.workBusy
  const current = isBarnBuildId(what) ? doc.barn.size : doc.coop.size
  if (
    what === BUILD_ID.secondGarden
      ? !!doc.layout.secondGarden
      : what === BUILD_ID.workbench
        ? doc.layout.placed.some((p) => p.frame === WORKBENCH_FRAME)
        : row.from === null
          ? doc.coop.silo.built
          : current !== row.from
  )
    return FARM_REFUSAL.locked
  if (doc.wallet.reis < row.reis) return FARM_REFUSAL.notEnoughMoney
  for (const [id, qty] of Object.entries(row.materials)) {
    if (countOf(doc.inventory, id) < qty) return FARM_REFUSAL.notEnoughItems
  }
  return null
}

/** Caller validates the site before confirmation. Only the clock's settlement changes the size or turns on the silo. */
export function orderPlacedBuild(
  doc: PlayerDoc,
  what: PlacedBuildId,
  place: NonNullable<Build['place']>,
  now: EpochMs,
): FarmRefusal | null {
  const refusal = checkPlacedBuild(doc, what)
  if (refusal) return refusal
  const row = PLACED_BUILDS[what]
  doc.wallet.reis -= row.reis
  for (const [id, qty] of Object.entries(row.materials)) removeItem(doc.inventory, id, qty)
  return startBuild(doc, what, place, now)
}
