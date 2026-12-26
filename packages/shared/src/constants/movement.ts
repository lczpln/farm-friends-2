/** Walking rules shared by the client (prediction) and the server (speed checks, from M3). */

/** Walking speed in tiles per second along the ground. */
export const WALK_SPEED_TILES_PER_SECOND = 3.2

/** Half the side of the character's square footprint on the ground, in tiles. */
export const FOOTPRINT_HALF_SIZE_TILES = 0.18

/** A path step is reached when the character is this close to it, in tiles. */
export const PATH_ARRIVAL_DISTANCE_TILES = 0.06

/**
 * Room a path's straight lines keep from every corner, beyond the footprint, in tiles: more than how far off a waypoint
 * the walker may turn (`PATH_ARRIVAL_DISTANCE_TILES`), so the next line never runs into the corner it goes round.
 */
export const PATH_CORNER_CLEARANCE_TILES = 0.065

/** Upper bound of cells A* may expand, so a tap on an unreachable spot cannot stall a frame. */
export const PATHFINDING_MAX_EXPANDED_CELLS = 20_000

/** How close the farmer comes to something to use it, in tiles from the edge of the ground it covers. */
export const STAND_BESIDE_GAP_TILES = 0.75

/** How far inside an action's reach the farmer stops, in tiles: never on its very limit. */
export const STAND_REACH_MARGIN_TILES = 0.25

/** This near the one spot a thing is used from, the farmer stands on it, in tiles. */
export const STAND_ON_SPOT_TILES = 0.15

/** Tiles worth walking to stand one tile closer to a thing already in reach. */
export const STAND_BESIDE_FARTHER_COST = 3
