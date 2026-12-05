/** Feel of the player's character on the client (rules shared with the server live in @ff2/shared). */

/** Size of the provisional farmer in art px (atelier figure will be ~23 px tall beside the house door). */
export const FARMER_PLACEHOLDER_WIDTH = 10
export const FARMER_PLACEHOLDER_HEIGHT = 22
/** Walking bob: art px up and down, and how many bobs per tile walked. */
export const WALK_BOB_HEIGHT_PX = 1
export const WALK_BOBS_PER_TILE = 2
/** Placeholder palette (from art/projeto.json). */
export const FARMER_COLOURS = {
  outline: 0x30140f,
  hat: 0xc89a4a,
  hatBand: 0x7f4430,
  skin: 0xe0a878,
  shirt: 0xb84a3a,
  overalls: 0x3a5a7a,
  boots: 0x5a3a2a,
} as const
