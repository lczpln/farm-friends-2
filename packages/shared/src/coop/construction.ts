import { hasJobRunning, startBuild } from '../builds/builds'
import { COOP_BUILDS, type CoopBuildId } from '../constants/coop'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import type { Build, EpochMs, PlayerDoc } from '../player/PlayerDoc'

export function isCoopBuildId(value: unknown): value is CoopBuildId {
  return typeof value === 'string' && Object.hasOwn(COOP_BUILDS, value)
}

/** The silo is independent of the size upgrades and shares Tio's single work queue. */
export function checkCoopBuild(doc: PlayerDoc, what: CoopBuildId): FarmRefusal | null {
  const row = COOP_BUILDS[what]
  if (doc.progress.level < row.nivel) return FARM_REFUSAL.locked
  if (hasJobRunning(doc)) return FARM_REFUSAL.workBusy
  if (row.from === null ? doc.coop.silo.built : doc.coop.size !== row.from) return FARM_REFUSAL.locked
  if (doc.wallet.reis < row.reis) return FARM_REFUSAL.notEnoughMoney
  for (const [id, qty] of Object.entries(row.materials)) {
    if (countOf(doc.inventory, id) < qty) return FARM_REFUSAL.notEnoughItems
  }
  return null
}

/** Caller validates the site before confirmation. Only the clock's settlement changes the size or turns on the silo. */
export function orderCoopBuild(
  doc: PlayerDoc,
  what: CoopBuildId,
  place: NonNullable<Build['place']>,
  now: EpochMs,
): FarmRefusal | null {
  const refusal = checkCoopBuild(doc, what)
  if (refusal) return refusal
  const row = COOP_BUILDS[what]
  doc.wallet.reis -= row.reis
  for (const [id, qty] of Object.entries(row.materials)) removeItem(doc.inventory, id, qty)
  return startBuild(doc, what, place, now)
}
