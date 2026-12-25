import { atDensity } from '@ff2/shared'

/** The two sides of the chest (#410), including the shortcut for matching stacks. */
export const CHEST = {
  /** The piece's frames: lid shut, and lid swung back while the sheet is open. */
  frames: { closed: 'bau', open: 'bau_aberto' },
  tabIcon: 'bau',
  /** The Baú's place among the sheet's tabs, after the Bolsa. */
  chestTab: 1,
  sounds: { open: 'bau_abrir', close: 'bau_fechar' },
  text: {
    bag: 'Bolsa',
    chest: 'Baú',
    emptyChest: 'Baú vazio',
    chestFull: 'Baú cheio',
    bagFull: 'Bolsa cheia',
    nothingToStore: 'Nada igual no Baú',
    freeSlots: 'Espaços livres',
    slots: (used: number, slots: number) => `${used}/${slots} espaços`,
    stored: (stacks: number) => (stacks === 1 ? '1 item guardado' : `${stacks} itens guardados`),
  },
} as const

/** "Guardar iguais" (#409): its small key's icon, and the stacks' flight to the Baú's tab, one after another. */
export const STORE_MATCHING = {
  icon: 'guardar-iguais',
  /** One after another, closer together when they are many: nobody waits longer for a full Bolsa. */
  everyMs: 40,
  spreadMs: 330,
  flight: { ms: 270, arc: atDensity(18), endScale: 0.4 },
  /** The knocks climb the scale up to this many stacks. */
  risingStacks: 6,
} as const

/** The Baú growing on the map (#409): the coins, then a knock per slot, then the lid. */
export const CHEST_GROWTH = {
  coins: 3,
  pillBlinks: 2,
  firstKnockMs: 780,
  knockEveryMs: 115,
  /** A step of more slots than this knocks faster, so the show stays about as long. */
  manyKnocks: 5,
  manyKnocksEveryMs: 80,
  lidAfterMs: 260,
  noteMs: 1_000,
  lastNoteMs: 1_500,
  /** Over the farmer's head, who stands beside it. */
  noteLift: atDensity(50),
  mouthLift: atDensity(12),
  chipsScale: 1,
  /** How deep each beat presses the chest, and how much of that it widens. */
  squash: { coin: 0.12, knock: 0.16, lid: 0.24, widen: 0.6, ms: 65 },
} as const

export const CHEST_GROWTH_TEXT = {
  gain: (slots: number) => `+${slots} espaços`,
  slots: (slots: number) => `${slots} espaços`,
  level: (level: number) => `Nível ${level}`,
  locked: (level: number) => `Libera no nível ${level}`,
  missing: (reis: string) => `Faltam ${reis} réis`,
} as const
