import { ENERGY_COST } from '../energy/energy'
import { CROPS } from '../items/crops'

/**
 * One Nível for everything (#404, owner 2026-12-17: no crafts): work outside the garden (cut, break, mine, cast)
 * gives this share of the XP per energy of the newest seed unlocked at the player's Nível, per energy of the action.
 * An hour of side work gives about a third of an hour planting, so the garden stays the heart. No rested bonus.
 */
export const SIDE_XP_SHARE = 0.35

/** XP per energy of the newest seed unlocked at a Nível (the first of its level in the ladder): its XP over planting plus one watering. */
export function newestSeedXpPerEnergy(level: number): number {
  let newest = CROPS[0]!
  for (const crop of CROPS) if (crop.unlockLevel <= level && crop.unlockLevel > newest.unlockLevel) newest = crop
  return newest.xp / (ENERGY_COST.plant + ENERGY_COST.water)
}

/** Farm XP for work outside farming that cost `energy` (or is worth that much energy, like a first catch). */
export function sideWorkXp(level: number, energy: number): number {
  return SIDE_XP_SHARE * energy * newestSeedXpPerEnergy(level)
}
