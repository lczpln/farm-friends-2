import { dishOf, type DishId } from '../constants/dishes'
import { OVEN } from '../constants/oven'
import { QUALITY_TIERS } from '../constants/player'
import { fuelUnitsOf, itemsServingAs, type Ingredient, type Recipe } from '../constants/recipe'
import { MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { CookingDish, EpochMs, ItemStack, PlayerDoc, Quality } from '../player/PlayerDoc'
import { awardXp } from '../progress/awardXp'
import { cookingXp } from '../progress/cookingXp'
import { priceAtQuality } from '../quality/quality'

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
 * What goes in the pan or the oven (Lucas 2026-12-26): the cheapest units the farmer has, so good fish and stars are kept
 * for last, and the dish is as good as the worst of them. Null when something is missing.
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

/** A dish that gets going: its lenha, unless it is served raw, and its ingredients leave the Bolsa. Null, with nothing taken, when something is missing. */
export function putOnFire<Product extends DishId>(
  doc: PlayerDoc,
  recipe: Recipe<Product>,
  now: EpochMs,
): CookingDish<Product> | null {
  const { product, ingredients, minutes } = recipe
  const load = panLoadOf(doc.inventory, ingredients)
  const logs = fuelUnitsOf(recipe)
  if (!load || countOf(doc.inventory, OVEN.fuel) < logs) return null
  if (logs) removeItem(doc.inventory, OVEN.fuel, logs)
  for (const { itemId, qty, quality } of load.taken) removeItem(doc.inventory, itemId, qty, quality)
  return { product, quality: load.quality, startedAt: now, readyAt: now + minutes * MINUTE_MS }
}

/** Takes the finished dish out of the oven or off the stove, with the XP for making it. A full Bolsa leaves it there. */
export function takeDish(doc: PlayerDoc, from: 'oven' | 'stove', now: EpochMs): FarmRefusal | null {
  const cooking = doc[from]
  if (!cooking) return FARM_REFUSAL.locked
  if (now < cooking.readyAt) return FARM_REFUSAL.tooSoon
  const { product, quality } = cooking
  if (!fitsInBag(doc, [{ itemId: product, qty: 1, quality }])) return FARM_REFUSAL.bagFull
  addItem(doc.inventory, product, 1, quality)
  delete doc[from]
  awardXp(doc, cookingXp(doc.progress.level, dishOf(product)!.work), now)
  return null
}
