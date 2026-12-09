import { ENERGY_COST } from '../energy/energy'
import { CROPS } from '../items/crops'
import type { CraftProgress } from '../player/PlayerDoc'

/**
 * Crafts (ofícios, levels.md): pesca and cozinha share one curve, level L needs CRAFT_XP_BASE x (L - 1)^2 craft XP in
 * total, 1-10. `CraftProgress.xp` is the total craft XP; the level follows it.
 */
export const CRAFT_XP_BASE = 20
export const CRAFT_MAX_LEVEL = 10

/** The craft level a total of craft XP reaches. */
export function craftLevel(xp: number): number {
  let level = 1
  while (level < CRAFT_MAX_LEVEL && CRAFT_XP_BASE * level ** 2 <= xp) level += 1
  return level
}

/** Adds craft XP. Returns how many craft levels were gained. */
export function addCraftXp(craft: CraftProgress, amount: number): number {
  if (amount <= 0) return 0
  const before = craft.level
  craft.xp += amount
  craft.level = Math.max(before, craftLevel(craft.xp))
  return craft.level - before
}

/**
 * Work outside farming (cut, break, cast) gives farm XP (levels.md, decided): this share of the XP per energy of the
 * newest seed unlocked at the player's Nível, per energy of the action. No rested bonus.
 */
export const SIDE_XP_SHARE = 0.1

/** XP per energy of the newest seed unlocked at a Nível (the first of its level in the ladder): its XP over planting plus one watering. */
export function newestSeedXpPerEnergy(level: number): number {
  let newest = CROPS[0]!
  for (const crop of CROPS) if (crop.unlockLevel <= level && crop.unlockLevel > newest.unlockLevel) newest = crop
  return newest.xp / (ENERGY_COST.plant + ENERGY_COST.water)
}

/** Farm XP for work outside farming that cost `energy`. */
export function sideWorkXp(level: number, energy: number): number {
  return SIDE_XP_SHARE * energy * newestSeedXpPerEnergy(level)
}
