import { readFile } from 'node:fs/promises'
import {
  applyTilesToGround,
  FARM_MAP_FILE,
  FARM_MAP_FILES,
  farmMapFileOf,
  fieldZoneOrigin,
  GroundTileset,
  loadTiledMap,
  readGround,
  removeStarterSoil,
  type Biome,
  type EpochMs,
  type FarmMapFile,
  type FieldOrigin,
  type GameMap,
  type Ground,
  type GroundTilesetData,
  type PlayerDoc,
  type TiledMap,
  type WildSpots,
  wildSpotsOf,
} from '@ff2/shared'
import { SERVER_PATHS } from '../paths'

/**
 * A farm map variant (one per biome kind, @ff2/shared FARM_MAP_FILE): every farm starts from its biome's map; each
 * farm's own changes live in its owner's doc. Read once at boot: rooms get the map and a fresh copy of its ground.
 */
export interface FarmWorld {
  file: FarmMapFile
  map: GameMap
  /** The map's wild pieces (weeds, trees, stumps) a farm's owner can cut. */
  wilds: WildSpots
  /** Back-left corner of the field zone, for fenced garden bounds. */
  fieldOrigin: FieldOrigin | undefined
  /** A fresh copy of the map's ground, for one farm. */
  newGround: () => Ground
}

/** Every farm map variant, read once at boot. */
export interface FarmWorlds {
  /** The map a farm of this biome is played on. */
  of: (biome: Biome) => FarmWorld
  /** The map read from this file (a seat reply names it). */
  byFile: (file: FarmMapFile) => FarmWorld
  /** The farm without water: every variant shares its spawns, doors and field. */
  plain: FarmWorld
}

/** A farm as the rules see it on its map: its owner's doc and the ground under it now. */
export function farmStateOf(world: FarmWorld, doc: PlayerDoc, now: EpochMs) {
  const ground = world.newGround()
  removeStarterSoil(ground, doc.layout)
  applyTilesToGround(ground, doc, now)
  return { doc, ground, wilds: world.wilds, fieldOrigin: world.fieldOrigin }
}

export async function loadFarmWorlds(): Promise<FarmWorlds> {
  const tileset = new GroundTileset(JSON.parse(await readFile(SERVER_PATHS.groundTileset, 'utf8')) as GroundTilesetData)
  const worlds = new Map<FarmMapFile, FarmWorld>()
  for (const file of FARM_MAP_FILES) worlds.set(file, await loadFarmWorld(file, tileset))
  const worldOf = (file: FarmMapFile) => worlds.get(file)!
  return { of: (biome) => worldOf(farmMapFileOf(biome)), byFile: worldOf, plain: worldOf(FARM_MAP_FILE.plain) }
}

async function loadFarmWorld(file: FarmMapFile, tileset: GroundTileset): Promise<FarmWorld> {
  const tiled = JSON.parse(await readFile(SERVER_PATHS.farmMapFile(file), 'utf8')) as TiledMap
  const problems: string[] = []
  const ground = readGround(tiled, tileset, problems)
  if (problems.length > 0) throw new Error(`farm ground (${file}):\n- ${problems.join('\n- ')}`)
  const map = loadTiledMap(tiled)
  return { file, map, wilds: wildSpotsOf(map), fieldOrigin: fieldZoneOrigin(map), newGround: () => ground.clone() }
}
