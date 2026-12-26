/** Compare a single oven with selling its food and fuel, before the one-time repair cost. */
import { DAY_MS, HOUR_MS, itemInfo, MAX_QUALITY, MINUTE_MS, MONJOLO, OVEN, priceAtQuality } from '@ff2/shared'
import { GAME_CROPS } from './game-crops'

const fuel = itemInfo(OVEN.fuel)!.sellPrice
const corn = itemInfo(MONJOLO.input)!.sellPrice
const hour = HOUR_MS / MINUTE_MS
const day = DAY_MS / MINUTE_MS
const grinding = MONJOLO.hours * hour
for (let stars = 0; stars <= MAX_QUALITY; stars++) {
  const mill = priceAtQuality(MONJOLO.price, stars) - priceAtQuality(corn, stars) * MONJOLO.units
  console.log({ stars, mill, dailyMill: mill * Math.floor(day / grinding) })
  for (const recipe of OVEN.recipes) {
    const input = itemInfo(recipe.input)!
    const raw = priceAtQuality(input.sellPrice, stars) * recipe.units + fuel
    const sale = priceAtQuality(recipe.price, stars)
    const gain = sale - raw
    const hourlyBatches = Math.floor(hour / recipe.minutes)
    const dailyBatches = Math.floor(day / recipe.minutes)
    // With perfect timing, a crop plot supplies its harvest in its growth time. Flour needs the mill instead.
    const crop = GAME_CROPS.find((c) => c.name === input.name)
    const supply = crop
      ? { plots: Math.ceil((crop.minutes * recipe.units) / (recipe.minutes * crop.units)) }
      : recipe.input === MONJOLO.product
        ? { mills: Math.ceil((grinding * recipe.units) / recipe.minutes) }
        : { fishPerDay: dailyBatches * recipe.units }
    console.log({
      stars,
      recipe: recipe.product,
      minutes: recipe.minutes,
      raw,
      sale,
      gain,
      hourlyBatches,
      hourly: gain * hourlyBatches,
      dailyBatches,
      daily: gain * dailyBatches,
      ...supply,
    })
  }
}
