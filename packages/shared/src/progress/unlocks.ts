import { THEFT } from '../constants/theft'
import { DECORATION, isDecorationAtCarpentry, isMadeByCedinho, type DecorationId } from '../decoration'
import type { EpochMs } from '../player/PlayerDoc'
import { maxEnergyForLevel } from '../energy/energy'
import { GARDEN_STEPS } from '../farming/garden'
import { BAITS, RODS, SPOTS, type RodId, type SpotId } from '../fishing/catalogue'
import { CROPS } from '../items/crops'

/**
 * One thing a new Nível opens: a seed, fishing gear or water, decoration, more room in the energy bar, or a bigger garden (#140: the
 * gate's sign may now sell the fence's next step; `steps` counts the steps opened at once).
 */
export type LevelUnlock =
  | { kind: 'theft' }
  | { kind: 'seed'; seedId: string }
  | { kind: 'rod'; rodId: RodId }
  | { kind: 'bait'; baitId: string }
  | { kind: 'spot'; spotId: SpotId }
  | { kind: 'decoration'; pieceIds: DecorationId[] }
  | { kind: 'energy'; amount: number }
  | { kind: 'plot'; steps: number }

/**
 * What climbing from Nível `from` to `to` opened, in the order the level-up shows it: the seeds first (by the crop
 * ladder), then rods, baits, spots, Tio's decoration, the energy bar's growth, then the garden's. Several levels at once add up.
 */
export function levelUnlocks(from: number, to: number, now?: EpochMs | ((level: number) => EpochMs)): LevelUnlock[] {
  const unlocks: LevelUnlock[] = CROPS.filter((crop) => crop.unlockLevel > from && crop.unlockLevel <= to).map(
    (crop) => ({ kind: 'seed', seedId: crop.seedId }),
  )
  const opens = (level: number) => level > 1 && level > from && level <= to
  if (opens(THEFT.minLevel)) unlocks.push({ kind: 'theft' })
  for (const rod of RODS) {
    if (!rod.afterBeta && opens(rod.nivel)) unlocks.push({ kind: 'rod', rodId: rod.id })
  }
  for (const bait of BAITS) {
    if (bait.nivel !== undefined && opens(bait.nivel)) unlocks.push({ kind: 'bait', baitId: bait.id })
  }
  for (const spot of SPOTS) {
    if (!spot.byLetter && opens(spot.level)) unlocks.push({ kind: 'spot', spotId: spot.id })
  }
  // Undated lists (the wiki) only have permanent stock. Keep catalogue order for ties at the same Nível.
  const pieceIds = DECORATION.filter(
    (piece) =>
      opens(piece.nivel) &&
      (now === undefined
        ? isMadeByCedinho(piece) && !piece.season
        : isDecorationAtCarpentry(piece, typeof now === 'function' ? now(piece.nivel) : now)),
  )
    .sort((a, b) => a.nivel - b.nivel)
    .map((piece) => piece.id)
  if (pieceIds.length) unlocks.push({ kind: 'decoration', pieceIds })
  const energy = maxEnergyForLevel(to) - maxEnergyForLevel(from)
  if (energy > 0) unlocks.push({ kind: 'energy', amount: energy })
  const steps = GARDEN_STEPS.filter((step) => step.level > from && step.level <= to).length
  if (steps > 0) unlocks.push({ kind: 'plot', steps })
  return unlocks
}
