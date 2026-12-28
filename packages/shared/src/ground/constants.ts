/** Names of atelier's ground tileset (art/tilesets/chao.json) that the rules and the client rely on. */

/** The tileset's id: the Tiled tileset name in maps and the file name of its export (tiles/chao.*). */
export const GROUND_TILESET_NAME = 'chao'

/** Terrains of the ground tileset, lowest first (an upper terrain's border lies over a lower one). */
export const GROUND_TERRAIN = {
  path: 'terra',
  tilled: 'terra-arada',
  grass: 'grama',
  /** Water (a stream): meets only grass, so the atlas stays under a phone's texture limit (atelier `meets`). */
  water: 'agua',
  /** The mine's dark stone floor (#185): meets no other terrain, so a mine floor is laid all in it. */
  mineStone: 'pedra-mina',
} as const
export type GroundTerrain = (typeof GROUND_TERRAIN)[keyof typeof GROUND_TERRAIN]

/**
 * Terrains that border only some others (atelier's `meets`: the tileset has no tiles for the other pairs). A map keeps
 * them apart from the rest by a cell of a terrain they meet.
 */
const ONLY_MEETS: Readonly<Partial<Record<GroundTerrain, readonly GroundTerrain[]>>> = {
  [GROUND_TERRAIN.water]: [GROUND_TERRAIN.grass],
  [GROUND_TERRAIN.mineStone]: [],
}

/** Whether two terrains may share a cell (the ground tileset has their border tiles). */
export function terrainsMeet(a: GroundTerrain, b: GroundTerrain): boolean {
  const meets = (x: GroundTerrain, y: GroundTerrain) => x === y || (ONLY_MEETS[x]?.includes(y) ?? true)
  return meets(a, b) && meets(b, a)
}

/** States: the same ground in another look, with the same borders. */
export const GROUND_STATE = {
  wet: 'molhada',
  /** Wet with dry patches: the water is at most 40%, so the plot may be watered again (#152, #153). */
  drying: 'secando',
} as const
export type GroundState = (typeof GROUND_STATE)[keyof typeof GROUND_STATE]

/** How much water a tilled cell holds, as it shows: dry, drying (may be watered again) or wet. Higher is wetter. */
export const SOIL_WATER = {
  dry: 0,
  drying: 1,
  wet: 2,
} as const
export type SoilWater = (typeof SOIL_WATER)[keyof typeof SOIL_WATER]

/** A tile meets at most this many terrains at its corners (atelier draws pairs, never three). */
export const MAX_TERRAINS_PER_TILE = 2
