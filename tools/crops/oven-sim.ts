/**
 * Compare cooking, in the yard's oven and on the kitchen's stove, with selling the food and its fuel raw: réis at every
 * quality, and the XP of each dish at the Nível it opens. One batch at a time in each place, loaded again at once. The
 * price of the repair and of the renovation is left out.
 */
import {
  cookingXp,
  DAY_MS,
  HOUR_MS,
  itemInfo,
  itemsServingAs,
  levelSpan,
  MAX_QUALITY,
  MINUTE_MS,
  MONJOLO,
  OVEN,
  priceAtQuality,
  STOVE,
  type Ingredient,
} from '@ff2/shared'
import { percent } from '../lib/pyFormat'
import { GAME_CROPS } from './game-crops'

interface Dish {
  product: string
  level: number
  minutes: number
  price: number
  work: number
  ingredients: readonly Ingredient[]
}

const PLACES: Readonly<Record<string, { fuel: string; dishes: readonly Dish[] }>> = {
  oven: {
    fuel: OVEN.fuel,
    dishes: OVEN.recipes.map(({ input, units, ...dish }) => ({ ...dish, ingredients: [{ itemId: input, units }] })),
  },
  stove: { fuel: STOVE.fuel, dishes: STOVE.recipes },
}

const corn = itemInfo(MONJOLO.input)!.sellPrice
const hour = HOUR_MS / MINUTE_MS
const day = DAY_MS / MINUTE_MS
const grinding = MONJOLO.hours * hour

/** What a unit sells for as it is. The cook takes the cheapest common fish first. */
function rawPrice(itemId: string): number {
  return Math.min(...itemsServingAs(itemId).map((id) => itemInfo(id)!.sellPrice))
}

/** What keeps the fire busy: with perfect timing a crop plot supplies its harvest in its growth time, flour needs mills. */
function supplyOf({ itemId, units }: Ingredient, minutes: number): string {
  const crop = GAME_CROPS.find((c) => c.name === itemInfo(itemId)?.name)
  if (crop) return `${Math.ceil((crop.minutes * units) / (minutes * crop.units))} plots of ${itemId}`
  if (itemId === MONJOLO.product) return `${Math.ceil((grinding * units) / minutes)} mills`
  return `${Math.floor(day / minutes) * units} ${itemId} a day`
}

for (let stars = 0; stars <= MAX_QUALITY; stars++) {
  const mill = priceAtQuality(MONJOLO.price, stars) - priceAtQuality(corn, stars) * MONJOLO.units
  console.log({ stars, mill, dailyMill: mill * Math.floor(day / grinding) })
  for (const [place, { fuel, dishes }] of Object.entries(PLACES)) {
    for (const { product, level, minutes, price, work, ingredients } of dishes) {
      const food = ingredients.reduce(
        (sum, { itemId, units }) => sum + priceAtQuality(rawPrice(itemId), stars) * units,
        0,
      )
      const raw = food + itemInfo(fuel)!.sellPrice
      const sale = priceAtQuality(price, stars)
      const gain = sale - raw
      const hourlyBatches = Math.floor(hour / minutes)
      const dailyBatches = Math.floor(day / minutes)
      const xp = cookingXp(level, work)
      console.log({
        stars,
        place,
        recipe: product,
        level,
        minutes,
        raw,
        sale,
        gain,
        hourlyBatches,
        hourly: gain * hourlyBatches,
        dailyBatches,
        daily: gain * dailyBatches,
        xp,
        xpOfLevel: percent(xp / levelSpan(level), 1),
        supply: ingredients.map((ingredient) => supplyOf(ingredient, minutes)).join(', '),
      })
    }
  }
}
