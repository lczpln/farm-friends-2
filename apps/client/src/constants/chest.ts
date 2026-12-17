import { atDensity } from '@ff2/shared'

/**
 * The Baú beside the farmhouse door (#410): it opens the Bolsa's sheet with two tabs, the Bolsa (a tap stores the stack)
 * and the Baú (a tap takes it back), and a "Guardar iguais" plank over the sheet. Sizes in screen px at density 2.
 */
export const CHEST = {
  /** The piece's frames: lid shut, and lid swung back while the sheet is open. */
  frames: { closed: 'bau', open: 'bau_aberto' },
  tabIcon: 'bau',
  sounds: { open: 'porta_abrir', close: 'porta_fechar' },
  text: {
    bag: 'Bolsa',
    chest: 'Baú',
    emptyChest: 'Baú vazio',
    chestFull: 'Baú cheio',
    bagFull: 'Bolsa cheia',
    storeMatching: 'Guardar iguais',
    nothingToStore: 'Nada igual no Baú',
  },
  /** The "Guardar iguais" plank: its size and the gap between it and the sheet's top. */
  plank: { w: atDensity(100), h: atDensity(18), gap: atDensity(4) },
} as const

/** A tab's title with its slots in use: "Baú 5/20". */
export const slotsTitle = (word: string, used: number, slots: number): string => `${word} ${used}/${slots}`
