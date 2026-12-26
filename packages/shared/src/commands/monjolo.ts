import { MONJOLO } from '../constants/monjolo'
import { REPAIRS } from '../constants/repairs'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, removeItem } from '../inventory/inventory'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'

function usable(doc: PlayerDoc) {
  return repairLevelOf(doc, 'monjolo') > 0 && doc.progress.level >= REPAIRS.monjolo[0]!.nivel
}

export function grindCorn(doc: PlayerDoc, quality: number, now: EpochMs): FarmRefusal | null {
  if (!usable(doc)) return FARM_REFUSAL.locked
  if (doc.mill) return FARM_REFUSAL.workBusy
  const { input, units, hours } = MONJOLO
  if (!removeItem(doc.inventory, input, units, quality)) return FARM_REFUSAL.notEnoughItems
  doc.mill = { quality, startedAt: now, readyAt: now + hours * HOUR_MS }
  return null
}

export function collectFlour(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  if (!doc.mill || !usable(doc)) return FARM_REFUSAL.locked
  if (now < doc.mill.readyAt) return FARM_REFUSAL.tooSoon
  const { quality } = doc.mill
  if (!fitsInBag(doc, [{ itemId: MONJOLO.product, qty: 1, quality }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, MONJOLO.product, 1, quality)
  delete doc.mill
  return null
}
