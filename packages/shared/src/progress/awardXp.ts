import { fitEnergyBar } from '../energy/energy'
import { queueUnlockLetters } from '../mail/unlockLetters'
import type { EpochMs, PlayerDoc } from '../player/PlayerDoc'
import { addFarmXp } from './level'
import { addHarvestXp } from './rested'

/** XP earned in play, wherever the player is. Save migrations use the raw XP function without back mail. */
export function awardXp(doc: PlayerDoc, xp: number, now: EpochMs, source: 'harvest' | 'work' = 'work'): number {
  const before = doc.progress.level
  const gained = source === 'harvest' ? addHarvestXp(doc.progress, xp) : addFarmXp(doc.progress, xp)
  fitEnergyBar(doc.energy, doc.progress.level, now)
  if (gained > 0) queueUnlockLetters(doc, before, now)
  return gained
}
