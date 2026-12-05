/**
 * What the player can do with things on the map. Tapping a thing that has actions opens action bubbles beside it:
 * one bubble for one action, an arc for several. Provisional set until M2 gives actions their rules; bubble art
 * will come from asset-atelier's UI kit.
 */
export const ACTION = {
  walk: 'walk',
  till: 'till',
  plant: 'plant',
  water: 'water',
  drawWater: 'draw-water',
  talk: 'talk',
} as const
export type ActionId = (typeof ACTION)[keyof typeof ACTION]

/**
 * Actions by target: `zone:<zone kind>` or `piece:<atelier piece id>`. Every bubble list starts with "walk there"
 * (Lucas: a tap never walks by itself; on empty ground "walk" is the only bubble).
 */
export const ACTIONS_BY_TARGET: Readonly<Record<string, readonly ActionId[]>> = {
  'zone:plot': [ACTION.till, ACTION.plant, ACTION.water],
  'piece:poco': [ACTION.drawWater],
}
/** The target of a tap on ground with nothing to act on. */
export const GROUND_TARGET = 'ground'

/** Provisional icon colours per action, so they can be told apart before the icons exist. */
export const ACTION_ICON_COLOURS: Readonly<Record<ActionId, number>> = {
  walk: 0xc89a4a,
  till: 0x7a5538,
  plant: 0x587040,
  water: 0x3a6a8a,
  'draw-water': 0x3a6a8a,
  talk: 0xb88cc0,
}

/** Bubble layout, in art px. A bubble is about 2 cm across on a phone at the default zoom. */
export const BUBBLE_RADIUS = 9
export const BUBBLE_ICON_SIZE = 6
/** Distance from the thing's anchor to the bubbles' centres. */
export const BUBBLE_ARC_RADIUS = 26
/**
 * Provisional paper look drawn in code (Lucas: bubbles are paper), until the paper texture comes from atelier:
 * cream paper lit from the upper left, a tone outline and a few fibres.
 */
export const BUBBLE_PAPER_COLOURS = {
  outline: 0x30140f,
  paper: 0xead9b0,
  light: 0xf6ead0,
  shade: 0xcdb68a,
  fibre: 0xc4a97c,
} as const
/** Fibre specks on the paper: one every this many pixels, placed by a fixed hash so every bubble matches. */
export const BUBBLE_PAPER_FIBRE_SPACING = 7
/** Angle between neighbouring bubbles of an arc (radians); the arc is centred straight above the anchor. */
export const BUBBLE_ARC_STEP = Math.PI / 5
/** Ground and zone bubbles open this far above the tapped point, so they clear a character standing there. */
export const GROUND_BUBBLE_LIFT_PX = 18
/** The keyboard action key opens the bubbles of the nearest thing within this many tiles. */
export const KEYBOARD_REACH_TILES = 1.5
