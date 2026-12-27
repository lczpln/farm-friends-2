import { countOf, CROPS, cropOfSeed, TREE_SEEDS, type ItemStack, type TreeSeedId } from '@ff2/shared'
import { ACTION, ACTION_ICONS, ACTION_LABELS, SEED_ARC_PLACES } from '../constants/interaction'
import type { BubbleOption } from '../interaction/Interactable'

/** A kind of seed the bag holds, and how many. */
export interface BagSeed {
  seedId: string
  count: number
}

/**
 * The seeds one can plant: plain seeds (quality 0) of every crop the bag holds, newest crop first.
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

/**
 * The number on the Plantar bubble, always how many seeds there are (Lucas 2026-12-25): of the only kind, 0 when the bag
 * has none (which greys it out, #312), and none with several kinds, as the arc shows each one's own.
 */
export function plantCount(inventory: readonly ItemStack[]): number | undefined {
  const kinds = bagSeeds(inventory)
  return kinds.length > 1 ? undefined : (kinds[0]?.count ?? 0)
}

/** The kinds of tree seed the bag holds, the common one first. */
export function bagTreeSeeds(inventory: readonly ItemStack[]): { seedId: TreeSeedId; count: number }[] {
  return TREE_SEEDS.map(({ id }) => ({ seedId: id, count: countOf(inventory, id) })).filter(({ count }) => count > 0)
}

/** A bubble for each kind of tree seed in the bag, for the Morro's Plantar. */
export function treeSeedOptions(inventory: readonly ItemStack[]): BubbleOption[] {
  return bagTreeSeeds(inventory).map((seed) => ({ action: ACTION.plantTree, iconId: seed.seedId, ...seed }))
}

/**
 * Seed bubbles for the plot's Plantar picker: the ones planted last (`lastPlanted`, last one first), then the newest
 * crops. Seeds above the player's level stay visible with a padlock.
 */
export function seedBubbleOptions(
  inventory: readonly ItemStack[],
  level: number,
  lastPlanted: readonly string[] = [],
): BubbleOption[] {
  const held = bagSeeds(inventory)
  const again = lastPlanted.flatMap((seedId) => held.find((seed) => seed.seedId === seedId) ?? [])
  return [...again, ...held.filter((seed) => !again.includes(seed))].map(({ seedId, count }) => {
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

/** Turns the planting arc to its next page; it keeps the last place of every page, under the same finger. */
const TURN: BubbleOption = {
  action: ACTION.moreSeeds,
  iconId: ACTION_ICONS[ACTION.moreSeeds],
  label: ACTION_LABELS[ACTION.moreSeeds],
  opensList: true,
}
const NO_SEED: BubbleOption = { action: ACTION.plant, iconId: '', blank: true }

/**
 * The seeds as pages of the planting arc: one page while they all fit, else pages of one seed less, each ending in the
 * bubble that turns to the next.
 */
export function seedArcPages(seeds: readonly BubbleOption[]): BubbleOption[][] {
  if (seeds.length <= SEED_ARC_PLACES) return [[...seeds]]
  const perPage = SEED_ARC_PLACES - 1
  return Array.from({ length: Math.ceil(seeds.length / perPage) }, (_, page) => {
    const shown = seeds.slice(page * perPage, (page + 1) * perPage)
    const gaps = Array.from({ length: perPage - shown.length }, () => NO_SEED)
    return [...shown, ...gaps, TURN]
  })
}
