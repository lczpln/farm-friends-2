/** Numbers every farm animal shares (#204): hens (#228) and the barn's cows and goats (#241). Rules live in `animals/`. */

/** Portions an animal eats at each night meal. */
export const PORTIONS_PER_MEAL = 1

/**
 * Days in a row an animal was fed that reach each product tier (Comum, Bom, Ótimo, Perfeito); a lower tier holds
 * between steps. Eggs and milk use the same steps (owner approved 2026-12-15).
 */
export const PRODUCT_STREAK_STEPS = [1, 2, 4, 7] as const

/** Night meals a long absence settles at most (a streak and the silo cannot change after this many). */
export const MAX_CATCHUP_NIGHTS = 60
