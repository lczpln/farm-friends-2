import { QUALITY_TIERS } from '../constants/player'
import {
  cookingEnergyOf,
  itemsServingAs,
  KITCHEN_TIER,
  stoveRecipeFor,
  type Ingredient,
  type StoveProduct,
} from '../constants/stove'
import { MINUTE_MS } from '../constants/time'
import { spendEnergy } from '../energy/energy'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { countOf, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { EpochMs, ItemStack, PlayerDoc, Quality } from '../player/PlayerDoc'
import { priceAtQuality } from '../quality/quality'
import { houseTierOf } from '../repairs/houseWork'
import { takeDish } from './takeDish'

/** Every unit in the Bolsa that serves as an ingredient, cheapest first. */
function stocksOf(inventory: readonly ItemStack[], { itemId }: Ingredient) {
  return itemsServingAs(itemId)
    .flatMap((id) =>
      Array.from({ length: QUALITY_TIERS }, (_, quality) => ({
        itemId: id,
        quality,
        qty: countOf(inventory, id, quality),
        price: priceAtQuality(itemInfo(id)!.sellPrice, quality),
      })),
    )
    .filter(({ qty }) => qty > 0)
    .sort((a, b) => a.price - b.price || a.quality - b.quality)
}

/** How many units of an ingredient the Bolsa holds, of any quality. */
export function ingredientsHeld(inventory: readonly ItemStack[], ingredient: Ingredient): number {
  return stocksOf(inventory, ingredient).reduce((sum, { qty }) => sum + qty, 0)
}

export interface PanLoad {
  /** What leaves the Bolsa. */
  taken: ItemStack[]
  /** The dish's stars: those of the worst unit that went in. */
  quality: Quality
}

/**
 * What goes in the pan (Lucas 2026-12-26): the cheapest units the farmer has, so good fish and stars are kept for last,
 * and the dish is as good as the worst of them. Null when something is missing.
 */
export function panLoadOf(inventory: readonly ItemStack[], ingredients: readonly Ingredient[]): PanLoad | null {
  const taken: ItemStack[] = []
  for (const ingredient of ingredients) {
    let missing = ingredient.units
    for (const { itemId, quality, qty } of stocksOf(inventory, ingredient)) {
      if (!missing) break
      const used = Math.min(missing, qty)
      taken.push({ itemId, quality, qty: used })
      missing -= used
    }
    if (missing) return null
  }
  return { taken, quality: Math.min(...taken.map(({ quality }) => quality)) }
}

const hasKitchen = (doc: PlayerDoc) => houseTierOf(doc) >= KITCHEN_TIER

export function cook(doc: PlayerDoc, product: StoveProduct, now: EpochMs): FarmRefusal | null {
  if (!hasKitchen(doc)) return FARM_REFUSAL.locked
  if (doc.stove) return FARM_REFUSAL.workBusy
  const recipe = stoveRecipeFor(product)
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  const load = panLoadOf(doc.inventory, recipe.ingredients)
  if (!load) return FARM_REFUSAL.notEnoughItems
  if (!spendEnergy(doc.energy, cookingEnergyOf(recipe), now)) return FARM_REFUSAL.noEnergy
  for (const { itemId, qty, quality } of load.taken) removeItem(doc.inventory, itemId, qty, quality)
  doc.stove = { product, quality: load.quality, startedAt: now, readyAt: now + recipe.minutes * MINUTE_MS }
  return null
}

export function takeFromStove(doc: PlayerDoc, now: EpochMs): FarmRefusal | null {
  return hasKitchen(doc) ? takeDish(doc, 'stove', now) : FARM_REFUSAL.locked
}
