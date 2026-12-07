/**
 * The game's crops (@ff2/shared items/crops.ts) as rows the simulations read. ladder.ts is where the ladder is
 * designed; the game copies its numbers, and balance.test.ts checks the two still match.
 */
import { CROPS, MINUTE_MS, WATER_NEED, type WaterNeed as GameWaterNeed } from '@ff2/shared'
import { type CropRow, type WaterNeed } from './ladder'

const WATER_CODE: Readonly<Record<GameWaterNeed, WaterNeed>> = {
  [WATER_NEED.low]: 'L',
  [WATER_NEED.medium]: 'M',
  [WATER_NEED.high]: 'H',
}

export const GAME_CROPS: readonly CropRow[] = CROPS.map((c) => ({
  name: c.name,
  minutes: c.growMs / MINUTE_MS,
  units: c.units,
  water: WATER_CODE[c.water],
  level: c.unlockLevel,
  seed: c.seedPrice,
  price: c.sellPrice,
  profit: c.sellPrice * c.units - c.seedPrice,
  xp: c.xp,
}))
