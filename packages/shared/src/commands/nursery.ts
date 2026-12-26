import { REPAIRS } from '../constants/repairs'
import { HOUR_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { treeForFruit, treeForSapling } from '../items/treeSapling'
import { isStallOpenAt } from '../village/stall'
import { shopPriceFor } from '../social/reputation'
import { MAX_QUALITY } from '../quality/quality'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { repairLevelOf } from '../repairs/repairs'

export const NURSERY_BATCH_MS = 6 * HOUR_MS

type NurseryContext = { doc: PlayerDoc; now: EpochMs }

// Room permissions and checkPlace guard ownership and distance before dispatch.
function canUseNursery({ doc }: NurseryContext): boolean {
  return doc.progress.level >= REPAIRS.viveiro[0]!.nivel && repairLevelOf(doc, 'viveiro') > 0
}

export function buySapling(doc: PlayerDoc, id: string, now: number, near: boolean): FarmRefusal | null {
  const t = treeForSapling(id)
  if (!near || !isStallOpenAt(now) || !t || doc.progress.level < t.level) return FARM_REFUSAL.locked
  const cost = shopPriceFor(doc, t.fair, now)
  if (doc.wallet.reis < cost) return FARM_REFUSAL.notEnoughMoney
  if (!fitsInBag(doc, [{ itemId: id, qty: 1 }])) return FARM_REFUSAL.bagFull
  doc.wallet.reis -= cost
  addItem(doc.inventory, id, 1)
  return null
}

export function checkNursery(ctx: NurseryContext, fruit: string, quality: number): FarmRefusal | null {
  const { doc } = ctx
  const tree = treeForFruit(fruit)
  if (!canUseNursery(ctx) || !tree || !Number.isInteger(quality) || quality < 0 || quality > MAX_QUALITY)
    return FARM_REFUSAL.locked
  if (doc.nursery) return FARM_REFUSAL.workBusy
  if (!countOf(doc.inventory, fruit, quality)) return FARM_REFUSAL.notEnoughItems
  return null
}
export function startNursery(ctx: NurseryContext, fruit: string, quality: number): FarmRefusal | null {
  const refusal = checkNursery(ctx, fruit, quality)
  if (refusal) return refusal
  const { doc, now } = ctx
  const t = treeForFruit(fruit)!
  removeItem(doc.inventory, fruit, 1, quality)
  doc.nursery = { sapling: t.sapling, startedAt: now, readyAt: now + NURSERY_BATCH_MS }
  return null
}

export function collectSapling(ctx: NurseryContext, sapling: string): FarmRefusal | null {
  const { doc, now } = ctx
  if (!canUseNursery(ctx) || !doc.nursery || doc.nursery.sapling !== sapling || !treeForSapling(sapling))
    return FARM_REFUSAL.locked
  if (now < doc.nursery.readyAt) return FARM_REFUSAL.tooSoon
  if (!fitsInBag(doc, [{ itemId: sapling, qty: 1 }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, sapling, 1)
  delete doc.nursery
  return null
}
