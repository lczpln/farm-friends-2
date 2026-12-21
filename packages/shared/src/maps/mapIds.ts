import type { Biome } from '../account/biomes'

/** The game's maps (file names in maps/ without .tmj) and the spawns their doors lead to. */
export const MAP_ID = { farm: 'farm', village: 'vila', mine: 'mina', trail: 'trilha' } as const
export const INTERIOR_MAP = { house: 'casa-quarto',coop:'galinheiro',barn:'celeiro' } as const
export type InteriorId = (typeof INTERIOR_MAP)[keyof typeof INTERIOR_MAP]
export function isInteriorMap(id:unknown):id is InteriorId{return id===INTERIOR_MAP.house||id===INTERIOR_MAP.coop||id===INTERIOR_MAP.barn}
export type MapId = InteriorId | (typeof MAP_ID)[keyof typeof MAP_ID]

/**
 * The farm map is drawn per biome (Lucas, 2026-12-09): rio farms have a stream crossing the yard (their home fishing
 * spot); the others have no water until their own is drawn (the serra's rapids, the mata's pond). Every variant keeps
 * the same spawns, doors and field, so the rules and travel read any of them alike. File names in maps/ without .tmj.
 */
export const FARM_MAP_FILE = { plain: 'farm', river: 'farm-rio', mountain: 'farm-serra', forest: 'farm-mata' } as const
export type FarmMapFile = (typeof FARM_MAP_FILE)[keyof typeof FARM_MAP_FILE]
export const FARM_MAP_FILES: readonly FarmMapFile[] = Object.values(FARM_MAP_FILE)
const FARM_MAP_BY_BIOME: Readonly<Record<Biome, FarmMapFile>> = {
  rio: FARM_MAP_FILE.river,
  mata: FARM_MAP_FILE.forest,
  serra: FARM_MAP_FILE.mountain,
  campo: FARM_MAP_FILE.plain,
}

export function farmMapFileOf(biome: Biome): FarmMapFile {
  return FARM_MAP_BY_BIOME[biome]
}

export function isFarmMapFile(value: unknown): value is FarmMapFile {
  return typeof value === 'string' && (FARM_MAP_FILES as readonly string[]).includes(value)
}

/** Named spawns: where a door between the farm and the village puts the player. */
export const MAP_SPAWN = {
  farmFromBarn:'do-celeiro',farmFromCoop:'do-galinheiro',farmFromHouse: 'da-casa',
  houseFromFarm: 'da-porta',
  /** On the farm: at its gate, coming back from the village. */
  farmFromVillage: 'da-vila',
  /** In the village: inside its gate, coming from a farm. */
  villageFromFarm: 'da-fazenda',
  /** In the village: at the mine's mouth, coming up from the mine. */
  villageFromMine: 'da-mina',
  /** In the mine: at the foot of the way down, coming from the village. */
  mineFromVillage: 'da-vila',
  /** In the mine: beside the cart, coming by cart from another floor (#184). */
  mineFromCart: 'da-cacamba',
} as const

const MAP_IDS: ReadonlySet<string> = new Set([...Object.values(MAP_ID), ...Object.values(INTERIOR_MAP)])

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && MAP_IDS.has(value)
}
