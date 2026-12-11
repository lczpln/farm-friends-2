import { maxEnergyForLevel } from '../energy/energy'
import { CROPS } from '../items/crops'

/** One thing a new Nível opens: a seed the shop now sells, or more room in the energy bar. */
export type LevelUnlock = { kind: 'seed'; seedId: string } | { kind: 'energy'; amount: number }

/**
 * What climbing from Nível `from` to `to` opened, in the order the level-up shows it: the seeds first (by the crop
 * ladder), then the energy bar's growth. Several levels at once add up.
 */
export function levelUnlocks(from: number, to: number): LevelUnlock[] {
  const seeds: LevelUnlock[] = CROPS.filter((crop) => crop.unlockLevel > from && crop.unlockLevel <= to).map(
    (crop) => ({ kind: 'seed', seedId: crop.seedId }),
  )
  const energy = maxEnergyForLevel(to) - maxEnergyForLevel(from)
  return energy > 0 ? [...seeds, { kind: 'energy', amount: energy }] : seeds
}
