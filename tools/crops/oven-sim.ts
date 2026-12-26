/** Compare a single oven with selling the same goods and fuel, before the repair's one-time cost. */
import { itemInfo, MAX_QUALITY, priceAtQuality } from '@ff2/shared'
import { MONJOLO } from '../../packages/shared/src/constants/monjolo'
import { OVEN } from '../../packages/shared/src/constants/oven'
import { GAME_CROPS } from './game-crops'

const fuel = itemInfo(OVEN.fuel)!.sellPrice
const corn = GAME_CROPS.find((crop) => crop.name === 'Milho')!
const pumpkin = GAME_CROPS.find((crop) => crop.name === 'Abóbora')!
for (let stars = 0; stars <= MAX_QUALITY; stars++) {
  const mill = priceAtQuality(MONJOLO.price, stars) - priceAtQuality(corn.price, stars) * MONJOLO.units
  for (const recipe of OVEN.recipes) {
    const raw = priceAtQuality(itemInfo(recipe.input)!.sellPrice, stars) * recipe.units + fuel
    const sale = priceAtQuality(recipe.price, stars)
    const gain = sale - raw
    const daily = gain * Math.floor(24 / OVEN.hours)
    const dailyMill = mill * Math.floor(24 / MONJOLO.hours)
    const harvest = priceAtQuality(pumpkin.price, stars) * pumpkin.units - pumpkin.seed
    console.log({
      stars,
      recipe: recipe.product,
      raw,
      sale,
      gain,
      daily,
      dailyMill,
      extraPumpkinPlotsPerDay: daily / harvest,
    })
  }
}
