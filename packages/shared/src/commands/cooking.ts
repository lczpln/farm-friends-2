import type { CookingSpot } from '../constants/cookingQueue'
import { dishOf, type DishId } from '../constants/dishes'
import { OVEN } from '../constants/oven'
import { QUALITY_TIERS } from '../constants/player'
import { itemsServingAs, type Ingredient, type Recipe } from '../constants/recipe'
import { MINUTE_MS } from '../constants/time'
import { FARM_REFUSAL, type FarmRefusal } from '../farming/plots'
import { fitsInBag } from '../inventory/bag'
import { addItem, countOf, removeItem } from '../inventory/inventory'
import { itemInfo } from '../items/catalogue'
import type { CookingDish, EpochMs, ItemStack, PlayerDoc, Quality } from '../player/PlayerDoc'
import { awardXp } from '../progress/awardXp'
import { cookingXp } from '../progress/cookingXp'
import { priceAtQuality } from '../quality/quality'
import { hasFreePlace, nextStartAt, queueAt } from './cookingQueue'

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

/** A dish made now: its lenha and ingredients leave the Bolsa. Null, with nothing taken, when something is missing. */
export function putOnFire<Product extends DishId>(
  doc: PlayerDoc,
  { product, ingredients, minutes, lenha }: Recipe<Product>,
  startedAt: EpochMs,
): CookingDish<Product> | null {
  const load = panLoadOf(doc.inventory, ingredients)
  if (!load || countOf(doc.inventory, OVEN.fuel) < lenha) return null
  if (lenha > 0) removeItem(doc.inventory, OVEN.fuel, lenha)
  for (const { itemId, qty, quality } of load.taken) removeItem(doc.inventory, itemId, qty, quality)
  return { product, quality: load.quality, startedAt, readyAt: startedAt + minutes * MINUTE_MS }
}

/** Puts a dish in a place's queue. It is paid for now, and starts by itself once those before it are done. */
export function queueDish<Product extends DishId>(
  doc: PlayerDoc,
  spot: CookingSpot,
  recipe: Recipe<Product> | undefined,
  now: EpochMs,
): FarmRefusal | null {
  if (!hasFreePlace(doc, spot)) return FARM_REFUSAL.workBusy
  if (!recipe || doc.progress.level < recipe.level) return FARM_REFUSAL.locked
  const dishes: CookingDish<DishId>[] = doc.cooking[spot].dishes
  const dish = putOnFire(doc, recipe, nextStartAt(dishes, now))
  if (!dish) return FARM_REFUSAL.notEnoughItems
  dishes.push(dish)
  return null
}

/**
 * Takes finished dishes out of the oven or off the stove, with the XP for making them: the one that started at
 * `startedAt`, or all of them, the oldest first, as far as the Bolsa has room. The rest keep their places.
 */
export function takeDishes(doc: PlayerDoc, spot: CookingSpot, now: EpochMs, startedAt?: EpochMs): FarmRefusal | null {
  const { dishes } = doc.cooking[spot]
  const asked = startedAt === undefined ? dishes : dishes.filter((dish) => dish.startedAt === startedAt)
  if (asked.length === 0) return FARM_REFUSAL.locked
  const { ready } = queueAt<CookingDish<DishId>>(asked, now)
  if (ready.length === 0) return FARM_REFUSAL.tooSoon
  const taken = ready.filter((dish) => takeDish(doc, dish, now))
  if (taken.length === 0) return FARM_REFUSAL.bagFull
  for (const dish of taken) dishes.splice((dishes as CookingDish<DishId>[]).indexOf(dish), 1)
  return null
}

function takeDish(doc: PlayerDoc, { product, quality }: CookingDish<DishId>, now: EpochMs): boolean {
  if (!fitsInBag(doc, [{ itemId: product, qty: 1, quality }])) return false
  addItem(doc.inventory, product, 1, quality)
  awardXp(doc, cookingXp(doc.progress.level, dishOf(product)!.work), now)
  return true
}
