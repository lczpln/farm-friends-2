import { ENERGY_COST } from '../energy/energy'
import { STEADY_CROPS } from '../items/crops'
import type { CropSheet } from '../items/types'

/**
 * One Nível for everything (#404, owner 2026-12-17: no crafts): work outside the garden (cut, break, mine, cast)
 * gives this share of the XP per energy of the newest seed unlocked at the player's Nível, per energy of the action.
 * An hour of side work gives about a third of an hour planting, so the garden stays the heart. No rested bonus.
 */
export const SIDE_XP_SHARE = 0.35

/**
 * The newest of the ladder's own seeds unlocked at a Nível (the first of its level). The crops with a role are left out
 * (#324): the measure of side work, cooking and ore prices must not jump with one made for réis or XP.
 */
export function newestSeedAt(level: number): CropSheet {
  let newest = STEADY_CROPS[0]!
  for (const crop of STEADY_CROPS) if (crop.unlockLevel <= level && crop.unlockLevel > newest.unlockLevel) newest = crop
  return newest
}

/** Energy one plot of a crop costs a cycle: planting plus one watering (a watering keeps soil wet a whole day, #302). */
const PLOT_CYCLE_ENERGY = ENERGY_COST.plant + ENERGY_COST.water

/** XP per energy of the newest seed unlocked at a Nível: its XP over planting plus one watering. */
export function newestSeedXpPerEnergy(level: number): number {
  return newestSeedAt(level).xp / PLOT_CYCLE_ENERGY
}

/**
 * Réis per energy of a plain (one star) harvest of the newest seed at a Nível: its units at Danilo's price, less the
 * seed, over planting plus one watering. The garden's income measure other incomes are kept under (#181 gold ore).
 */
export function newestSeedReisPerEnergy(level: number): number {
  const crop = newestSeedAt(level)
  return (crop.sellPrice * crop.units - crop.seedPrice) / PLOT_CYCLE_ENERGY
}

/** Farm XP for work outside farming that cost `energy` (or is worth that much energy, like a first catch). */
export function sideWorkXp(level: number, energy: number): number {
  return SIDE_XP_SHARE * energy * newestSeedXpPerEnergy(level)
}
