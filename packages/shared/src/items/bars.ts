/**
 * Bars smelted from the mine's ore (#172 art, #173 smelting): what Dona Cida's forge asks for each tool tier (#170).
 * They stack in the Bolsa, can be gifted and sell (Lucas 2026-12-27).
 */
export const BAR_ITEM_ID = {
  copper: 'barra-cobre',
  silver: 'barra-prata',
  gold: 'barra-ouro',
} as const

export const BAR_ITEM_IDS: readonly string[] = Object.values(BAR_ITEM_ID)

/**
 * Danilo's price of each bar (Lucas 2026-12-27): the ore it takes at its own price, Dona Cida's fee and a small gain for
 * the night's wait, so smelting never loses réis (orePrice.test.ts).
 */
export const BAR_SELL_PRICE: Readonly<Record<string, number>> = {
  [BAR_ITEM_ID.copper]: 55,
  [BAR_ITEM_ID.silver]: 220,
  [BAR_ITEM_ID.gold]: 4_700,
}

/** pt-BR names shown to the player. */
export const BAR_ITEM_NAMES: Readonly<Record<string, string>> = {
  [BAR_ITEM_ID.copper]: 'Barra de cobre',
  [BAR_ITEM_ID.silver]: 'Barra de prata',
  [BAR_ITEM_ID.gold]: 'Barra de ouro',
}
