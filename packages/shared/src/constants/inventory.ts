/**
 * The Bolsa and the Baú (#410, owner 2026-12-17): 20 slots each, a slot holds one item at one quality up to 99 units.
 * Neither grows in the beta (growth is post-beta, #409). Tools are not items: they take no slot.
 */
export const INVENTORY = {
  /** Slots in the Bolsa. */
  bagSlots: 20,
  /** Slots in the Baú beside the farmhouse door. */
  chestSlots: 20,
  /** Units of one item at one quality a slot holds. */
  stackMax: 99,
} as const
