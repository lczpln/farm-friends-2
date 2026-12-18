import type { EpochMs } from '../player/PlayerDoc'
import { brazilDay } from '../time/brazilTime'

/**
 * A storm shakes the ripe fruit off a fruit-bearing tree (#305): it lies on the grass around the tree, to pick up until
 * the end of that Brasília day, and then it is gone. The beta has no fruit tree yet (its storms leave twigs), so this
 * is the rule the fruit trees will follow: the fruit each tree frame drops, none so far.
 */
export const FRUIT_OF_TREE: Readonly<Record<string, string>> = {}

/** Fruit lying on the grass since a storm. */
export interface FallenFruit {
  itemId: string
  droppedAt: EpochMs
}

/** The fruit a tree standing as `frame` drops in a storm, or null (not a fruit tree). */
export function fruitOfTree(frame: string): string | null {
  return FRUIT_OF_TREE[frame] ?? null
}

/** Whether fallen fruit has gone (rotten, eaten by the birds): its Brasília day is over. */
export function isFallenFruitGone(fruit: FallenFruit, now: EpochMs): boolean {
  return brazilDay(now) !== brazilDay(fruit.droppedAt)
}
