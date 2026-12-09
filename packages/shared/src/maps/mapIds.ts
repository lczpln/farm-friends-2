import type { Biome } from '../account/biomes'

/** The game's maps (file names in maps/ without .tmj) and the spawns their doors lead to. */
export const MAP_ID = { farm: 'farm', village: 'vila' } as const
export type MapId = (typeof MAP_ID)[keyof typeof MAP_ID]

/**
 * The farm map is drawn per biome (Lucas, 2026-12-09): rio farms have a stream crossing the yard (their home fishing
 * spot); the others have no water until their own is drawn (the serra's rapids, the mata's pond). Every variant keeps
 * the same spawns, doors and field, so the rules and travel read any of them alike. File names in maps/ without .tmj.
 */
export const FARM_MAP_FILE = { plain: 'farm', river: 'farm-rio' } as const
export type FarmMapFile = (typeof FARM_MAP_FILE)[keyof typeof FARM_MAP_FILE]
export const FARM_MAP_FILES: readonly FarmMapFile[] = Object.values(FARM_MAP_FILE)
const FARM_MAP_BY_BIOME: Readonly<Record<Biome, FarmMapFile>> = {
  rio: FARM_MAP_FILE.river,
  mata: FARM_MAP_FILE.plain,
  serra: FARM_MAP_FILE.plain,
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
  /** On the farm: at its gate, coming back from the village. */
  farmFromVillage: 'da-vila',
  /** In the village: inside its gate, coming from a farm. */
  villageFromFarm: 'da-fazenda',
} as const

/**
 * Zones the client draws as plain boxes until a building's art exists (Lucas, 2026-12-07: art and map in
 * parallel, boxes first). The zone's name is the label; the box stands on the zone's cells and blocks them.
 */
export const PLACEHOLDER_ZONE_KIND = 'predio-provisorio'

const MAP_IDS: ReadonlySet<string> = new Set(Object.values(MAP_ID))

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && MAP_IDS.has(value)
}

/** What a placeholder box stands for (tinted per kind so the layout reads before the art). */
export const PLACEHOLDER_TYPE = { shop: 'loja', home: 'casa', ruin: 'ruina', prop: 'objeto' } as const
export type PlaceholderType = (typeof PLACEHOLDER_TYPE)[keyof typeof PLACEHOLDER_TYPE]
const PLACEHOLDER_TYPES: ReadonlySet<string> = new Set(Object.values(PLACEHOLDER_TYPE))

/** A placeholder zone's kind: `predio-provisorio/<type>`. */
export const placeholderKind = (type: PlaceholderType): string => `${PLACEHOLDER_ZONE_KIND}/${type}`

/** The type of a placeholder zone kind, or undefined for any other zone. */
export function placeholderTypeOf(kind: string): PlaceholderType | undefined {
  const [base, type] = kind.split('/')
  return base === PLACEHOLDER_ZONE_KIND && type && PLACEHOLDER_TYPES.has(type) ? (type as PlaceholderType) : undefined
}

/** A zone round a signpost piece: its name is what the sign reads ("Vila do Sino", "Fazenda"). */
export const SIGN_ZONE_KIND = 'placa'
