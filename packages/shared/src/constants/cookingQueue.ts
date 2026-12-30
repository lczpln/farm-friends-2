/** Where dishes cook by themselves: the yard's oven (#263) and the kitchen's stove (#803). Also their keys in `PlayerDoc.cooking`. */
export const COOKING_SPOTS = ['oven', 'stove'] as const
export type CookingSpot = (typeof COOKING_SPOTS)[number]

/** Dishes each place holds before any step is paid: the one on the fire. */
export const COOKING_START_PLACES = 1

export interface CookingStep {
  /** The Nível that opens it. */
  level: number
  /** Dishes the place holds once it is paid, the finished ones not taken yet included. */
  places: number
  /** Price in réis, paid once. */
  price: number
}

/**
 * The queue's steps, each place its own (Lucas 2026-12-30): bought in its recipe book, in réis only, and the places are
 * there at once. What they do to a day's income is in docs/design/cozinha.md.
 */
export const COOKING_STEPS: Readonly<Record<CookingSpot, readonly CookingStep[]>> = {
  oven: [
    { level: 27, places: 3, price: 75_000 },
    { level: 33, places: 5, price: 120_000 },
  ],
  stove: [
    { level: 24, places: 3, price: 90_000 },
    { level: 29, places: 5, price: 130_000 },
  ],
}
