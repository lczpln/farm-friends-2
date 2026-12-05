/**
 * What the player can do with things on the map. Tapping a thing that has actions opens action bubbles beside it:
 * one bubble for one action, an arc for several. Provisional set until M2 gives actions their rules; bubble art
 * will come from asset-atelier's UI kit.
 */
export const ACTION = {
  till: 'till',
  plant: 'plant',
  water: 'water',
  drawWater: 'draw-water',
  talk: 'talk',
} as const
export type ActionId = (typeof ACTION)[keyof typeof ACTION]

/** Actions by target: `zone:<zone kind>` or `piece:<atelier piece id>`. */
export const ACTIONS_BY_TARGET: Readonly<Record<string, readonly ActionId[]>> = {
  'zone:plot': [ACTION.till, ACTION.plant, ACTION.water],
  'piece:poco': [ACTION.drawWater],
}

/** Provisional bubble colours per action, so they can be told apart before the icons exist. */
export const ACTION_BUBBLE_COLOURS: Readonly<Record<ActionId, number>> = {
  till: 0x7a5538,
  plant: 0x587040,
  water: 0x3a6a8a,
  'draw-water': 0x3a6a8a,
  talk: 0xb88cc0,
}

/** Bubble look and layout, in art px. */
export const BUBBLE_RADIUS = 7
export const BUBBLE_OUTLINE_COLOUR = 0x30140f
export const BUBBLE_ICON_COLOUR = 0xf8d2aa
/** Distance from the thing's anchor to the bubbles' centres. */
export const BUBBLE_ARC_RADIUS = 22
/** Angle between neighbouring bubbles of an arc (radians); the arc is centred straight above the anchor. */
export const BUBBLE_ARC_STEP = Math.PI / 5
/** A zone's bubbles open this far above the tapped tile's centre, so they clear the character standing there. */
export const ZONE_BUBBLE_LIFT_PX = 18
/** The keyboard action key opens the bubbles of the nearest thing within this many tiles. */
export const KEYBOARD_REACH_TILES = 1.5
