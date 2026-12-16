import { maxEnergyForLevel } from '../energy/energy'
import { GARDEN_STEPS } from '../farming/garden'
import { CROPS } from '../items/crops'

/**
 * One thing a new Nível opens: a seed the shop now sells, more room in the energy bar, or a bigger garden (#140: the
 * gate's sign may now sell the fence's next step; `steps` counts the steps opened at once).
 */
export type LevelUnlock =
  { kind: 'seed'; seedId: string } | { kind: 'energy'; amount: number } | { kind: 'plot'; steps: number }

/**
 * What climbing from Nível `from` to `to` opened, in the order the level-up shows it: the seeds first (by the crop
 * ladder), then the energy bar's growth, then the garden's. Several levels at once add up.
 */
export function levelUnlocks(from: number, to: number): LevelUnlock[] {
  const unlocks: LevelUnlock[] = CROPS.filter((crop) => crop.unlockLevel > from && crop.unlockLevel <= to).map(
    (crop) => ({ kind: 'seed', seedId: crop.seedId }),
  )
  const energy = maxEnergyForLevel(to) - maxEnergyForLevel(from)
  if (energy > 0) unlocks.push({ kind: 'energy', amount: energy })
  const steps = GARDEN_STEPS.filter((step) => step.level > from && step.level <= to).length
  if (steps > 0) unlocks.push({ kind: 'plot', steps })
  return unlocks
}
