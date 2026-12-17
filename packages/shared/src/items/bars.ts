/**
 * Bars smelted from the mine's ore (#172 art, #173 smelting): what Dona Cida's forge asks for each tool tier (#170).
 * They stack in the Bolsa, can be gifted and never sell at Danilo.
 */
export const BAR_ITEM_ID = {
  copper: 'barra-cobre',
  silver: 'barra-prata',
  gold: 'barra-ouro',
} as const

export const BAR_ITEM_IDS: readonly string[] = Object.values(BAR_ITEM_ID)

/** pt-BR names shown to the player. */
export const BAR_ITEM_NAMES: Readonly<Record<string, string>> = {
  [BAR_ITEM_ID.copper]: 'Barra de cobre',
  [BAR_ITEM_ID.silver]: 'Barra de prata',
  [BAR_ITEM_ID.gold]: 'Barra de ouro',
}
