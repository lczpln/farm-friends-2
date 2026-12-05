/** Ground geometry shared by the client (drawing) and the server (movement checks). */

/** An iso tile is a 2:1 diamond, in art pixels. */
export const TILE_WIDTH = 32
export const TILE_HEIGHT = 16
export const TILE_HALF_WIDTH = TILE_WIDTH / 2
export const TILE_HALF_HEIGHT = TILE_HEIGHT / 2

/** Collision is rasterised on a finer grid than the tiles: this many cells per tile side. */
export const COLLISION_CELLS_PER_TILE = 4
