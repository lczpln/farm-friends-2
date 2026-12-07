import { atDensity, ZONE_KIND } from '@ff2/shared'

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
  harvest: 'harvest',
  drawWater: 'draw-water',
  ship: 'ship',
  talk: 'talk',
  /** Go through a door to another map (the farm gate leads to the village and back). */
  travel: 'travel',
} as const
export type ActionId = (typeof ACTION)[keyof typeof ACTION]

/** Zone kinds the client acts on (shared: the server checks them too). */
export { ZONE_KIND }

/**
 * Actions by target: `zone:<zone kind>` or `piece:<atelier piece id>`. Every bubble list starts with "walk there"
 * (Lucas: a tap never walks by itself; on empty ground "walk" is the only bubble).
 */
export const ACTIONS_BY_TARGET: Readonly<Record<string, readonly ActionId[]>> = {
  [`zone:${ZONE_KIND.plot}`]: [ACTION.harvest, ACTION.till, ACTION.plant, ACTION.water],
  'piece:poco': [ACTION.drawWater],
  /** The shipping box (Lucas, 2026-12-06): harvests left here are collected and paid at midnight. */
  'piece:caixote': [ACTION.ship],
}
/** Action names shown to the player (pt-BR). */
export const ACTION_LABELS: Readonly<Record<ActionId, string>> = {
  walk: 'Andar',
  till: 'Arar',
  plant: 'Plantar',
  water: 'Regar',
  harvest: 'Colher',
  'draw-water': 'Tirar água',
  ship: 'Vender',
  talk: 'Conversar',
  travel: 'Ir',
}

/**
 * Actions that paint tiles (way 3): drag from their bubble over tiles, or tap the bubble to hold the tool until
 * "Pronto". Planting paints too, from a seed of its arc.
 */
export const PAINT_ACTIONS: ReadonlySet<ActionId> = new Set([ACTION.till, ACTION.water, ACTION.harvest, ACTION.plant])

/** Atelier icons (icones/icones.json) drawn on each action's bubble. */
export const ACTION_ICONS: Readonly<Record<ActionId, string>> = {
  walk: 'andar',
  till: 'enxada',
  plant: 'semente',
  water: 'regador',
  harvest: 'cesta',
  'draw-water': 'balde-agua',
  ship: 'moeda',
  talk: 'carta',
  travel: 'mapa',
}
/** The seed arc shows at most this many seeds (the newest the bag holds). */
export const MAX_SEED_BUBBLES = 5
/** Two taps on the same ripe plot within this long harvest it (interface doc). */
export const DOUBLE_TAP_MS = 350

/** The farmer works a marked tile from this close (shared: the server checks the reach), then takes this long. */
export { WORK_REACH_TILES } from '@ff2/shared'
export const WORK_DURATION_MS = 400
/** Marked tiles waiting for the farmer, at most (a fixed pool of markers). */
export const MAX_WORK_MARKS = 64
export const WORK_MARKER_KEY = 'work-marker'
/** Marker: a paper-coloured diamond over the tile, half see-through. */
export const WORK_MARKER_COLOUR = 0xead9b0
export const WORK_MARKER_ALPHA = 0.45

/** The target of a tap inside a door's area: `door:<door name>`. */
export const DOOR_TARGET_PREFIX = 'door:'

/** The target of a tap on ground with nothing to act on. */
export const GROUND_TARGET = 'ground'

/** Bubble layout, in art px (designed at density 1). A bubble is about 2 cm across on a phone at the default zoom. */
export const BUBBLE_RADIUS = atDensity(11)
/** Distance from the thing's anchor to the bubbles' centres. */
export const BUBBLE_ARC_RADIUS = atDensity(36)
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
export const BUBBLE_PAPER_FIBRE_SPACING = atDensity(7)
/** Angle between neighbouring bubbles of an arc (radians); the arc is centred straight above the anchor. */
export const BUBBLE_ARC_STEP = Math.PI / 5
/** Bubbles keep this far inside the screen's edge (art px); the HUD bar takes the top. */
export const BUBBLE_SCREEN_MARGIN_PX = atDensity(2)
/** A seed bubble's count sits at its lower right, this far from the centre. */
export const BUBBLE_COUNT_OFFSET_PX = atDensity(5)
/** Ground and zone bubbles open this far above the tapped point, so they clear a character standing there. */
export const GROUND_BUBBLE_LIFT_PX = atDensity(18)
/** The keyboard action key opens the bubbles of the nearest thing within this many tiles. */
export const KEYBOARD_REACH_TILES = 1.5
