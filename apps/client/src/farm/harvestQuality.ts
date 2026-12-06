/**
 * PROVISIONAL quality rule for the offline M2 (pending Lucas's choice): the old game's odds without fertiliser,
 * 60 % plain, 25 % one star, 12 % two, 3 % three. The server rolls it from M3.
 */
const QUALITY_WEIGHTS: readonly number[] = [60, 25, 12, 3]
const WEIGHT_TOTAL = QUALITY_WEIGHTS.reduce((sum, w) => sum + w, 0)

export function rollHarvestQuality(random: () => number = Math.random): number {
  let roll = random() * WEIGHT_TOTAL
  for (let quality = 0; quality < QUALITY_WEIGHTS.length; quality++) {
    roll -= QUALITY_WEIGHTS[quality]!
    if (roll < 0) return quality
  }
  return 0
}
