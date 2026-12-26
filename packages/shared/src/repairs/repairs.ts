import { ESTUFA_SIDES, type EstufaSide } from '../maps/mapIds'
import { REPAIR_ID, REPAIR_IDS, REPAIRS, REPAIRS_SOON, type RepairId, type RepairLevel } from '../constants/repairs'
import { HOUR_MS } from '../constants/time'
import { addWorkingTime } from '../builds/workClock'
import { hasJobRunning } from '../builds/builds'
import { countOf, removeItem } from '../inventory/inventory'
import { BAR_ITEM_ID } from '../items/bars'
import { MATERIAL_ID } from '../items/materials'
import { SECOND_GARDEN_SIZE } from '../constants/construction'
import { GARDEN_START } from '../farming/garden'
import type { GardenId, EpochMs, PlayerDoc } from '../player/PlayerDoc'

/** Why Tio Cedinho does not take a repair order (#271); the client turns each into his line (#273). */
export const REPAIR_REFUSAL = {
  /** The farmer is not at the village carpentry. */
  away: 'longe-da-carpintaria',
  /** Shown as "Em breve" in the beta (`REPAIRS_SOON`). */
  soon: 'em-breve',
  /** Already at the top level. */
  done: 'ja-feito',
  level: 'nivel',
  /** Tio has a job running: one at a time ("Uma obra de cada vez!"). */
  busy: 'obra-em-andamento',
  blocked: 'cano-bloqueado',
  coins: 'faltam-reis',
  wood: 'falta-lenha',
  stone: 'falta-pedra',
  bars: 'faltam-barras',
} as const
export type RepairRefusal = (typeof REPAIR_REFUSAL)[keyof typeof REPAIR_REFUSAL]

export function isRepairId(value: unknown): value is RepairId {
  return typeof value === 'string' && (REPAIR_IDS as readonly string[]).includes(value)
}

/** The level a farm has reached for a repair (0 = still broken). */
export function repairLevelOf(doc: PlayerDoc, repair: RepairId, garden: GardenId = 'first'): number {
  if (repair === 'bica' && garden === 'second') return doc.layout.secondGarden?.bica ?? 0
  return doc.repairs[repair] ?? 0
}

/** The next level's table row, or undefined at the top. */
export function nextRepairLevel(doc: PlayerDoc, repair: RepairId, garden: GardenId = 'first'): RepairLevel | undefined {
  const level = repairLevelOf(doc, repair, garden)
  if (repair === 'bica') {
    const second = doc.layout.secondGarden
    if (garden === 'second' && (!second || second.building)) return
    const size = garden === 'second' ? SECOND_GARDEN_SIZE : (doc.garden ?? GARDEN_START)
    if (level * 2 >= size.rows) return
  }
  return REPAIRS[repair][level]
}

/** Why the repair cannot be ordered now, or null. `atSite`: the farmer stands at the carpentry or the selected bica. */
export function checkOrderRepair(
  doc: PlayerDoc,
  repair: RepairId,
  atSite: boolean,
  garden: GardenId = 'first',
): RepairRefusal | null {
  if (!atSite) return REPAIR_REFUSAL.away
  if (REPAIRS_SOON.has(repair)) return REPAIR_REFUSAL.soon
  const next = nextRepairLevel(doc, repair, garden)
  if (!next) return REPAIR_REFUSAL.done
  if (doc.progress.level < next.nivel) return REPAIR_REFUSAL.level
  if (hasJobRunning(doc)) return REPAIR_REFUSAL.busy
  if (doc.wallet.reis < next.reis) return REPAIR_REFUSAL.coins
  if (countOf(doc.inventory, MATERIAL_ID.lenha) < next.wood) return REPAIR_REFUSAL.wood
  if (countOf(doc.inventory, MATERIAL_ID.pedra) < next.stone) return REPAIR_REFUSAL.stone
  if (next.copperBars && countOf(doc.inventory, BAR_ITEM_ID.copper) < next.copperBars) return REPAIR_REFUSAL.bars
  return null
}

/**
 * Orders the repair's next level: pays the réis, wood and stone at once and starts Tio's job, which is done when its
 * working hours have passed (`settleBuilds` sets the level). There is no way to cancel a paid repair.
 */
export function orderRepair(
  doc: PlayerDoc,
  repair: RepairId,
  now: EpochMs,
  atSite: boolean,
  fitsBica?: (level: number) => boolean,
  garden?: GardenId,
): RepairRefusal | null {
  const refusal = checkOrderRepair(doc, repair, atSite, garden)
  if (refusal) return refusal
  const level = repairLevelOf(doc, repair, garden) + 1
  if (repair === 'bica' && level > 1 && fitsBica && !fitsBica(level)) return REPAIR_REFUSAL.blocked
  const next = REPAIRS[repair][level - 1]!
  doc.wallet.reis -= next.reis
  removeItem(doc.inventory, MATERIAL_ID.lenha, next.wood)
  removeItem(doc.inventory, MATERIAL_ID.pedra, next.stone)
  if (next.copperBars) removeItem(doc.inventory, BAR_ITEM_ID.copper, next.copperBars)
  doc.builds.push({
    id: doc.builds.reduce((top, build) => Math.max(top, build.id), 0) + 1,
    what: { repair, level, ...(garden && { garden }) },
    place: null,
    startedAt: now,
    readyAt: addWorkingTime(now, next.hours * HOUR_MS),
    helpers: [],
  })
  return null
}

/**
 * The number a refusal is about, for Tio's line (#273): how much wood, stone or how many bars are missing, or the
 * Nível the repair waits for; undefined for the others.
 */
export function repairRefusalNumber(
  doc: PlayerDoc,
  repair: RepairId,
  refusal: RepairRefusal,
  garden: GardenId = 'first',
): number | undefined {
  const next = nextRepairLevel(doc, repair, garden)
  if (!next) return undefined
  switch (refusal) {
    case REPAIR_REFUSAL.level:
      return next.nivel
    case REPAIR_REFUSAL.wood:
      return next.wood - countOf(doc.inventory, MATERIAL_ID.lenha)
    case REPAIR_REFUSAL.stone:
      return next.stone - countOf(doc.inventory, MATERIAL_ID.pedra)
    case REPAIR_REFUSAL.bars:
      return (next.copperBars ?? 0) - countOf(doc.inventory, BAR_ITEM_ID.copper)
    default:
      return undefined
  }
}

/** The estufa's side as repaired so far; 0 while it is a ruin. Only completed repairs count. */
export function estufaSideOf(doc: PlayerDoc): EstufaSide | 0 {
  return ESTUFA_SIDES[repairLevelOf(doc, REPAIR_ID.estufa) - 1] ?? 0
}
