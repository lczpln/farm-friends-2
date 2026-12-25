/**
 * The Bolsa and the Baú (#410, owner 2026-12-17): 20 slots each, a slot holds one item at one quality up to 99 units.
 * The Baú grows by paid steps (`CHEST_STEPS`, #409); the Bolsa does not grow. Tools are not items: they take no slot.
 */
export const INVENTORY = {
  /** Slots in the Bolsa. */
  bagSlots: 20,
  /** Slots of a new farm's Baú, beside the farmhouse door (`chestSlotsOf` for a player's own). */
  chestSlots: 20,
  /** Units of one item at one quality a slot holds. */
  stackMax: 99,
} as const

export interface ChestStep {
  /** The Nível that opens it. */
  level: number
  /** Slots of the Baú once it is paid. */
  slots: number
  /** Price in réis, paid once. */
  price: number
}

/**
 * The Baú's steps (#409, Lucas 2026-12-25): bought at the Baú itself, in réis only, and it grows at once.
 * Each costs about one DAY at its Nível (docs/design/economy-balance.md).
 */
export const CHEST_STEPS: readonly ChestStep[] = [
  { level: 9, slots: 25, price: 3_500 },
  { level: 14, slots: 30, price: 15_000 },
  { level: 20, slots: 35, price: 45_000 },
  { level: 23, slots: 40, price: 75_000 },
  { level: 32, slots: 50, price: 150_000 },
  { level: 39, slots: 60, price: 220_000 },
]
