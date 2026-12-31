export const ANIMAL_DAY_START_HOUR = 6
export const ANIMAL_DAY_END_HOUR = 18
export const ANIMAL_CALL_EVERY_MS = [30000, 60000] as const
export const ANIMAL_CALL_MIN_GAP_MS = 6000
/** A stall as it is drawn (art px off its foot): the animal lies to one side of it, its trough to the other. */
export const STALL_LOOK = {
  animal: { x: 11, y: 7, size: 0.61 },
  trough: { x: 20, y: -22 },
  /** The pail of milk that waits, on its round badge. */
  milk: { y: -44, iconPx: 19, badgeRadius: 12, badgeColour: 0xffedc9, rimColour: 0x572c20, rimPx: 1.5, layer: 500 },
} as const
export const MILK_MS = 1200
export const MILK_JETS_MS = [400, 1000] as const
/** One for each jet. */
export const MILK_JET_SOUNDS = ['ordenhar_1', 'ordenhar_2'] as const
export const BARN_SOUNDS = ['vaca', 'cabra', ...MILK_JET_SOUNDS]
