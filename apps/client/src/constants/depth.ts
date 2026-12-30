import { FORAGE_FRAMES } from '@ff2/shared'

/**
 * Draw order. Ground and shadows sit under everything; world sprites are y-sorted by their foot's world y,
 * offset by WORLD_SPRITES so they always stay above the shadows.
 */
export const DEPTH = {
  /** The bank of earth under the map's front edges (world/GroundBanks), behind the ground. */
  groundBanks: -1,
  ground: 0,
  /** A cell's old ground tile fading out over its new one (world/GroundFade). */
  groundFade: 0.5,
  /** The painted water (world/water) over its tiles, under the rime and the shadows. */
  water: 0.6,
  shadows: 1,
  /** The stream's fish rings: on the water, under everything standing. */
  waterLife: 1.6,
  /** Pieces lying flat on the ground (FLAT_PIECES): under everyone standing, never y-sorted over the farmer. */
  flatPieces: 1.8,
  /** The outlines on plots that take water while the can is in hand (#154): under the work marks. */
  waterOutlines: 1.9,
  groundMarkers: 2,
  worldSprites: 10,
  /** Above any y-sorted sprite (world y stays far below these). */
  /** The places a tree seed can go on the Morro, over the crowns that would hide them and over
   *  the hour's light (LIGHT_MAP_DEPTH), so the night never dims them (forest/ForestPlanting). */
  forestPlaces: 760_000,
  /** The seeds waiting to be planted there. */
  forestMarks: 760_001,
  /** The farmer's see-through copy while a piece in front of them is faded. */
  farmerGhost: 700_000,
  /** What goes between somebody's hands and a thing: over all that stands there, under the light map. */
  handedItems: 745_000,
  /** What flies over everything standing (the mine's bats), under the light map: the dark and the torches fall on it. */
  flyers: 746_000,
  /** The stickers of the reactions, over the hour's light and under the names. */
  stickers: 770_000,
  /** Other players' names, over everything on the ground. */
  names: 800_000,
  /** The mask over a thief, but on the owner's screen, where it is a button (farm/TheftChase). */
  thiefMask: 805_000,
  /** The numbers over what the farmer was told to do: over the bars and the mask, so each can be read (chores/ChorePins). */
  chorePins: 810_000,
  bubbles: 900_000,
  actionArc: 900_001,
  /** Over the world and bubbles, under the screen UI (UI_DEPTH), so proofs read the notices. */
  debugOverlay: 940_000,
} as const

/**
 * The halves of the footbridge to the river (#275), by the piece name their map carries, broken or mended: one walks on
 * their deck, so they too draw under everyone. Unlike FLAT_PIECES a tap must hit their drawing.
 */
export const BRIDGE_PIECES: ReadonlySet<string> = new Set(['ponte_ruina', 'ponte_chegada'])

/**
 * Map pieces that lie flat on the ground, drawn at DEPTH.flatPieces instead of y-sorted (Lucas 2026-12-10: the twigs
 * drew over the farmer standing on them).
 */
export const FLAT_PIECES: ReadonlySet<string> = new Set([
  // The Morro's own bridge, both ends in view; the farm's and the river's halves are BRIDGE_PIECES.
  'ponte_inteira',
  'gravetos',
  ...FORAGE_FRAMES,
  'pedrinhas_p',
  'pedrinhas_m',
  'pedra-chata_laje',
  'pedra-chata_dupla',
  'pedra-chata_trio',
  'mina-trilho',
  'zona-mina-trilhos',
  'zona-mina-agulhas',
  'zona-mina-agulhas-baixas',
])
