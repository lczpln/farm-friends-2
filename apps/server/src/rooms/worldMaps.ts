import { readFile } from 'node:fs/promises'
import {
  GroundTileset,
  readGround,
  Ground,
  GROUND_TERRAIN,
  placeClinic,
  connectRiver,
  brejoMap,
  clinicMap,
  type GroundTilesetData,
  isTrailSpawnName,
  loadTiledMap,
  MAP_ID,
  ESTUFA_FILES,
  type EstufaSide,
  COOP_FILES,
  BARN_FILES,
  type BuiltBarn,
  HOUSE_FILES,
  type HouseFile,
  INTERIOR_MAP,
  type BuiltCoop,
  MINE_MAP_FILES,
  MINE_ENTRANCE_FLOOR,
  mineMapFileOfFloor,
  type GameMap,
  type MapId,
  type MineMapFile,
  type TiledMap,
  type Vec2,
  withoutWayOut,
} from '@ff2/shared'
import { SERVER_PATHS } from '../paths'

/** Every map the server plays, read once at boot: doors between them are checked against both ends. */
export interface WorldMaps {
  estufas: Record<EstufaSide, GameMap>
  barns: Record<BuiltBarn, GameMap>
  coops: Record<BuiltCoop, GameMap>
  /** The inside of the farmhouse, as renovated (#201). */
  houses: Record<HouseFile, GameMap>
  farm: GameMap
  village: GameMap
  morro: GameMap
  morroGround: Ground
  /** The Rio da estrada (#275) and its ground (water and grass, never changed by anyone). */
  river: GameMap
  riverGround: Ground
  brejo: GameMap
  brejoGround: Ground
  clinic: GameMap
  /** The mine's first floor, where its mouth leads and the only one with a way out (its spawns are every band's). */
  mine: GameMap
  /** The map a mine floor (1 to 30) is played on: one per band (#180), with no way out below the first. */
  mineFloor: (floor: number) => GameMap
  /**
   * A named spawn of a map (where a door puts the player). The trail is each player's own, built at run time: its
   * known spawn names answer the origin, and the trip keeps the name for the trail room (`Location.spawn`).
   */
  spawnOf: (mapId: MapId, spawn: string) => Vec2 | undefined
}

async function readTiled(url: URL): Promise<TiledMap> {
  return JSON.parse(await readFile(url, 'utf8')) as TiledMap
}

async function readMap(url: URL): Promise<GameMap> {
  return loadTiledMap(await readTiled(url))
}

/** A map whose ground the server reads too (the shared outdoor maps). */
async function readMapWithGround(file: string, tileset: GroundTileset): Promise<{ map: GameMap; ground: Ground }> {
  const tiled = JSON.parse(await readFile(SERVER_PATHS.farmMapFile(file), 'utf8')) as TiledMap
  const problems: string[] = []
  const ground = readGround(tiled, tileset, problems)
  if (problems.length) throw new Error(problems.join('\n'))
  return { map: loadTiledMap(tiled), ground }
}

export async function loadWorldMaps(farm: GameMap): Promise<WorldMaps> {
  const estufa = (size: EstufaSide) => readMap(SERVER_PATHS.farmMapFile(ESTUFA_FILES[size]))
  const estufas = { 3: await estufa(3), 4: await estufa(4), 5: await estufa(5) }
  const [bedroom, kitchen] = HOUSE_FILES
  const house = (file: HouseFile) => readMap(SERVER_PATHS.farmMapFile(file))
  const houses = { [bedroom]: await house(bedroom), [kitchen]: await house(kitchen) }
  const barn = (size: BuiltBarn) => readMap(SERVER_PATHS.farmMapFile(BARN_FILES[size]))
  const barns = { 4: await barn(4), 8: await barn(8), 12: await barn(12) }
  const coop = (size: BuiltCoop) => readMap(SERVER_PATHS.farmMapFile(COOP_FILES[size]))
  const coops = { 4: await coop(4), 8: await coop(8), 12: await coop(12) }
  const village = await readMap(SERVER_PATHS.villageMap)
  const groundTileset = new GroundTileset(
    JSON.parse(await readFile(SERVER_PATHS.groundTileset, 'utf8')) as GroundTilesetData,
  )
  const { map: morro, ground: morroGround } = await readMapWithGround(MAP_ID.morro, groundTileset)
  const { map: river, ground: riverGround } = await readMapWithGround(MAP_ID.river, groundTileset)
  placeClinic(village)
  connectRiver(river)
  const clinic = clinicMap()
  // Low water is the permanent geometry. Each room overlays its own live waterline.
  const brejo = brejoMap({ phase: 'low', canEnter: true, dryFraction: 1, closesAtMs: Infinity })
  const brejoGround = new Ground(groundTileset, brejo.widthTiles, brejo.heightTiles, GROUND_TERRAIN.water)
  const bands = new Map<MineMapFile, GameMap>()
  for (const file of MINE_MAP_FILES) {
    bands.set(file, loadTiledMap(withoutWayOut(await readTiled(SERVER_PATHS.mineMapFile(file)))))
  }
  const mine = await readMap(SERVER_PATHS.mineMapFile(mineMapFileOfFloor(MINE_ENTRANCE_FLOOR)))
  const mineFloor = (floor: number) => (floor === MINE_ENTRANCE_FLOOR ? mine : bands.get(mineMapFileOfFloor(floor))!)
  const byId: Readonly<Record<Exclude<MapId, typeof MAP_ID.trail>, GameMap>> = {
    [MAP_ID.farm]: farm,
    [INTERIOR_MAP.estufa]: estufas[3],
    [INTERIOR_MAP.house]: houses[INTERIOR_MAP.house],
    [INTERIOR_MAP.barn]: barns[4],
    [INTERIOR_MAP.coop]: coops[4],
    [MAP_ID.village]: village,
    [MAP_ID.morro]: morro,
    [MAP_ID.river]: river,
    [MAP_ID.brejo]: brejo,
    [MAP_ID.clinic]: clinic,
    [MAP_ID.mine]: mine,
  }
  return {
    estufas,
    coops,
    barns,
    houses,
    farm,
    village,
    morro,
    morroGround,
    river,
    riverGround,
    brejo,
    brejoGround,
    clinic,
    mine,
    mineFloor,
    spawnOf: (mapId, spawn) => {
      if (mapId !== MAP_ID.trail) return byId[mapId].spawns.get(spawn)
      return isTrailSpawnName(spawn) ? { x: 0, y: 0 } : undefined
    },
  }
}
