/** Ground geometry shared by the client (drawing) and the server (movement checks). */

/**
 * Art pixels per art pixel of the density-1 design (Lucas, 2026-12-06: the art is drawn at density 2, twice the art
 * pixels on the same screen size; art/projeto.json `settings.density`). Sizes designed in density-1 art px are
 * written `atDensity(n)` so the whole game follows this one number.
 */
export const ART_DENSITY = 2

/** A length designed in density-1 art px, in the game's art px. */
export const atDensity = (designPx: number): number => designPx * ART_DENSITY

/** An iso tile is a 2:1 diamond, in art pixels. */
export const TILE_WIDTH = atDensity(32)
export const TILE_HEIGHT = atDensity(16)
export const TILE_HALF_WIDTH = TILE_WIDTH / 2
export const TILE_HALF_HEIGHT = TILE_HEIGHT / 2

/** Collision is rasterised on a finer grid than the tiles: this many cells per tile side. */
export const COLLISION_CELLS_PER_TILE = 4
/** What the owner sets down on the farm or in a room goes from place to place by this much: a collision cell (Lucas 2027-01-01). */
export const PLACE_STEP_TILES = 1 / COLLISION_CELLS_PER_TILE
