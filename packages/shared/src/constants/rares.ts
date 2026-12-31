/**
 * The rare gate decorations nobody sells, and how each comes to the player (every number approved by Lucas 2026-12-29).
 * The ones a landed fish brings are in the prize table (`fishing/catchPrizes`), the one Dona Cida makes in her crafts
 * (`village/forgeCraft`).
 */
export const RARE_ID = {
  chime: 'porteira-sino',
  figurehead: 'porteira-carranca',
  lantern: 'porteira-lampiao',
  horseshoe: 'porteira-ferradura',
  nest: 'porteira-ninho',
} as const
export type RareId = (typeof RARE_ID)[keyof typeof RARE_ID]

/** The most of each a player ever has: one for each side of the gate, and a single nest. */
export const RARE_MOST: Readonly<Record<RareId, number>> = {
  [RARE_ID.chime]: 2,
  [RARE_ID.figurehead]: 2,
  [RARE_ID.lantern]: 2,
  [RARE_ID.horseshoe]: 2,
  [RARE_ID.nest]: 1,
}

/** What Dona Cida asks in réis for the crystal lantern, besides its materials. */
export const LANTERN_REIS = 20_000

/** Guilherme swaps a horseshoe for these, with whoever already has a horse of his. */
export const HORSESHOE_SWAP = { itemId: 'cenoura', quality: 3, qty: 40 } as const

/** The ovenbird builds on the gate's middle post at dawn, once in so many mornings after a day of rain on the farm. */
export const NEST = { dawnHour: 5, rainHours: 24, oneIn: 20 } as const
