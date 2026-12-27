import { newestSeedXpPerEnergy } from './sideWork'

/**
 * Farm XP for taking a dish off the fire (Lucas 2026-12-27): its `work` counts as that much energy spent planting the
 * newest seed of the player's Nível. A whole number, as it shows alone. No rested bonus: only harvests double.
 */
export function cookingXp(level: number, work: number): number {
  return Math.round(work * newestSeedXpPerEnergy(level))
}
