/**
 * Harvest quality (design 6f, decided): 4 tiers, prices x1 / 1.25 / 1.75 / 2.5 as in the old game.
 * Index = stars (0 plain, 1-3 stars).
 */
export const QUALITY_PRICE_MULTIPLIERS: readonly number[] = [1, 1.25, 1.75, 2.5]
export const QUALITY_NAMES: readonly string[] = ['Comum', 'Bom', 'Ótimo', 'Perfeito']
export const MAX_QUALITY = QUALITY_PRICE_MULTIPLIERS.length - 1

/** The shop price of one unit at a quality, rounded down to whole réis. */
export function priceAtQuality(basePrice: number, quality: number): number {
  return Math.floor(basePrice * (QUALITY_PRICE_MULTIPLIERS[quality] ?? 1))
}
