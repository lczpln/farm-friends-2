/**
 * Draw order. Ground and shadows sit under everything; world sprites are y-sorted by their foot's world y,
 * offset by WORLD_SPRITES so they always stay above the shadows.
 */
export const DEPTH = {
  ground: 0,
  shadows: 1,
  groundMarkers: 2,
  worldSprites: 10,
  /** Above any y-sorted sprite (world y stays far below these). */
  bubbles: 900_000,
  debugOverlay: 1_000_000,
} as const
