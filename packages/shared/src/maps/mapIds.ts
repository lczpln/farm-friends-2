import type { Biome } from '../account/biomes'

/** The game's maps (file names in maps/ without .tmj) and the spawns their doors lead to. */
export const MAP_ID = {
  farm: 'farm',
  village: 'vila',
  mine: 'mina',
  morro: 'morro',
  trail: 'trilha',
  /** The public river past the farm's bridge (#275). */
  river: 'rio-estrada',
  brejo: 'brejo',
  clinic: 'clinica-wilso',
} as const
export const INTERIOR_MAP = { house: 'casa-quarto', coop: 'galinheiro', barn: 'celeiro', estufa: 'estufa' } as const
export const ESTUFA_SIDES = [3, 4, 5] as const
export type EstufaSide = (typeof ESTUFA_SIDES)[number]
export const ESTUFA_FILES = { 3: 'estufa-3', 4: 'estufa-4', 5: 'estufa-5' } as const
/** The inside of the farmhouse by renovation (#201): the bedroom, then the bedroom with the kitchen beside it (#803). */
export const HOUSE_FILES = [INTERIOR_MAP.house, 'casa-cozinha'] as const
export type HouseFile = (typeof HOUSE_FILES)[number]
export function houseFileOf(tier: number): HouseFile {
  return HOUSE_FILES[Math.min(tier, HOUSE_FILES.length - 1)]!
}
export type InteriorId = (typeof INTERIOR_MAP)[keyof typeof INTERIOR_MAP]
const INTERIOR_IDS: ReadonlySet<string> = new Set(Object.values(INTERIOR_MAP))
export function isInteriorMap(id: unknown): id is InteriorId {
  return typeof id === 'string' && INTERIOR_IDS.has(id)
}
export type MapId = InteriorId | (typeof MAP_ID)[keyof typeof MAP_ID]

/**
 * The farm map is drawn per biome (Lucas, 2026-12-09): rio farms have a stream crossing the yard (their home fishing
 * spot); Campo and Serra stay dry, and Mata reserves space for a pond. Every variant keeps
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
  farmFromEstufa: 'da-estufa',
  farmFromBarn: 'do-celeiro',
  farmFromCoop: 'do-galinheiro',
  farmFromHouse: 'da-casa',
  houseFromFarm: 'da-porta',
  /** On the farm: at its gate, coming back from the village. */
  farmFromVillage: 'da-vila',
  /** In the village: inside its gate, coming from a farm. */
  villageFromFarm: 'da-fazenda',
  villageFromMorro:'do-morro',
  morroFromVillage:'da-vila',
  /** On the Morro: before the mine's mouth, coming up from the mine. */
  morroFromMine: 'da-mina',
  /** In the mine: at the foot of the way down, coming in through the mouth (named when it stood in the village). */
  mineFromMouth: 'da-vila',
  /** In the mine: beside the cart, coming by cart from another floor (#184). */
  mineFromCart: 'da-cacamba',
} as const

const MAP_IDS: ReadonlySet<string> = new Set([...Object.values(MAP_ID), ...INTERIOR_IDS])

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && MAP_IDS.has(value)
}
