/**
 * Draw order. Ground and shadows sit under everything; world sprites are y-sorted by their foot's world y,
 * offset by WORLD_SPRITES so they always stay above the shadows.
 */
export const DEPTH = {
  ground: 0,
  shadows: 1,
  /** The stream's glints and fish rings: on the water, under everything standing. */
  waterLife: 1.6,
  groundMarkers: 2,
  worldSprites: 10,
  /** Above any y-sorted sprite (world y stays far below these). */
  /** The farmer's see-through copy while a piece in front of them is faded. */
  farmerGhost: 700_000,
  /** Other players' names, over everything on the ground. */
  names: 800_000,
  bubbles: 900_000,
  /** Over the world and bubbles, under the screen UI (UI_DEPTH), so proofs read the notices. */
  debugOverlay: 940_000,
} as const
