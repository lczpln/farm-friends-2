/** The two sides of the chest (#410), including the shortcut for matching stacks. */
export const CHEST = {
  /** The piece's frames: lid shut, and lid swung back while the sheet is open. */
  frames: { closed: 'bau', open: 'bau_aberto' },
  tabIcon: 'bau',
  sounds: { open: 'bau_abrir', close: 'bau_fechar' },
  text: {
    bag: 'Bolsa',
    chest: 'Baú',
    emptyChest: 'Baú vazio',
    chestFull: 'Baú cheio',
    bagFull: 'Bolsa cheia',
    storeMatching: 'Guardar iguais',
    nothingToStore: 'Nada igual no Baú',
  },
} as const
