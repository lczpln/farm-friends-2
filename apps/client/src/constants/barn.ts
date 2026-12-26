export const ANIMAL_DAY_START_HOUR = 6
export const ANIMAL_DAY_END_HOUR = 18
export const ANIMAL_CALL_EVERY_MS = [30000, 60000] as const
export const ANIMAL_CALL_MIN_GAP_MS = 6000
export const MILK_MS = 1200
export const MILK_JETS_MS = [400, 1000] as const
/** One for each jet. */
export const MILK_JET_SOUNDS = ['ordenhar_1', 'ordenhar_2'] as const
export const BARN_SOUNDS = ['vaca', 'cabra', ...MILK_JET_SOUNDS]
