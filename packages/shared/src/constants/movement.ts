/** Walking rules shared by the client (prediction) and the server (speed checks, from M3). */

/** Walking speed in tiles per second along the ground (Lucas, 2026-12-11: 3.2 felt a bit slow on the phone). */
export const WALK_SPEED_TILES_PER_SECOND = 4

/** Half the side of the character's square footprint on the ground, in tiles. */
export const FOOTPRINT_HALF_SIZE_TILES = 0.18

/** A path step is reached when the character is this close to it, in tiles. */
export const PATH_ARRIVAL_DISTANCE_TILES = 0.06

/** Upper bound of cells A* may expand, so a tap on an unreachable spot cannot stall a frame. */
export const PATHFINDING_MAX_EXPANDED_CELLS = 20_000
