import { countOf, CROPS, cropOfSeed, type ItemStack } from '@ff2/shared'
import { ACTION, MAX_SEED_BUBBLES } from '../constants/interaction'
import type { BubbleOption } from '../interaction/Interactable'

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
    const count = countOf(inventory, seedId)
    if (count > 0) seeds.push({ seedId, count })
  }
  return seeds
}

/** The seed Plantar takes at once: the bag holds a single kind. */
export function onlySeed(inventory: readonly ItemStack[]): BagSeed | undefined {
  const seeds = bagSeeds(inventory)
  return seeds.length === 1 ? seeds[0] : undefined
}

/** Seed bubbles for the plot's Plantar picker: seeds above the player's level stay visible with a padlock. */
export function seedBubbleOptions(inventory: readonly ItemStack[], level: number): BubbleOption[] {
  return bagSeeds(inventory)
    .slice(0, MAX_SEED_BUBBLES)
    .map(({ seedId, count }) => {
      const unlockLevel = cropOfSeed(seedId)?.unlockLevel ?? 1
      const locked = level < unlockLevel
      return {
        action: ACTION.plant,
        iconId: seedId,
        seedId,
        count,
        ...(locked && {
          locked: true,
          empty: true,
        }),
      }
    })
}
