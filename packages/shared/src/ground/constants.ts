/** Names of atelier's ground tileset (art/tilesets/chao.json) that the rules and the client rely on. */

/** The tileset's id: the Tiled tileset name in maps and the file name of its export (tiles/chao.*). */
export const GROUND_TILESET_NAME = 'chao'

/** Terrains of the ground tileset, lowest first (an upper terrain's border lies over a lower one). */
export const GROUND_TERRAIN = {
  path: 'terra',
  tilled: 'terra-arada',
  grass: 'grama',
} as const
export type GroundTerrain = (typeof GROUND_TERRAIN)[keyof typeof GROUND_TERRAIN]

/** States: the same ground in another look, with the same borders. */
export const GROUND_STATE = {
  wet: 'molhada',
} as const
export type GroundState = (typeof GROUND_STATE)[keyof typeof GROUND_STATE]

/** A tile meets at most this many terrains at its corners (atelier draws pairs, never three). */
export const MAX_TERRAINS_PER_TILE = 2
