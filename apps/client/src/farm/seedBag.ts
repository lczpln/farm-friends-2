import { CROPS, type ItemStack } from '@ff2/shared'

/** A kind of seed the bag holds, and how many. */
export interface BagSeed {
  seedId: string
  count: number
}

/**
 * The seeds the planting arc offers: plain seeds (quality 0) of every crop the bag holds, newest crop first. The
 * Plantar bubble shows how many kinds there are (#312), the arc the first few of them.
 */
export function bagSeeds(inventory: readonly ItemStack[]): BagSeed[] {
  const seeds: BagSeed[] = []
  for (let i = CROPS.length - 1; i >= 0; i--) {
    const { seedId } = CROPS[i]!
    const count = inventory.find((stack) => stack.itemId === seedId && stack.quality === 0)?.qty ?? 0
    if (count > 0) seeds.push({ seedId, count })
  }
  return seeds
}
