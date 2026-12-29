/**
 * The horses Guilherme sells in Vila do Sino (#888, Lucas 2026-12-29): each comes ready to ride and already named by him,
 * is bought once and never sold back. Prices, Níveis and speeds were checked against the economy (tools/crops).
 */
export const HORSE_ID = {
  pony: 'ponei',
  colt: 'potro',
  mangalarga: 'mangalarga',
  quarterHorse: 'quarto-de-milha',
} as const
export type HorseId = (typeof HORSE_ID)[keyof typeof HORSE_ID]

export interface HorseSheet {
  id: HorseId
  /** What it is, as players read it. */
  kind: string
  /** The name Guilherme gave it. */
  name: string
  /** Its head, in the icons. */
  icon: string
  nivel: number
  reis: number
  /** How many times faster than on foot. */
  speed: number
}

/** In the order they unlock. */
export const HORSES: readonly HorseSheet[] = [
  { id: HORSE_ID.pony, kind: 'Pônei', name: 'Robson', icon: 'cavalo', nivel: 15, reis: 33_500, speed: 1.3 },
  { id: HORSE_ID.colt, kind: 'Potro', name: 'Cleiton', icon: 'potro', nivel: 21, reis: 100_000, speed: 1.5 },
  {
    id: HORSE_ID.mangalarga,
    kind: 'Mangalarga',
    name: 'Jurandir',
    icon: 'mangalarga',
    nivel: 27,
    reis: 220_000,
    speed: 1.7,
  },
  {
    id: HORSE_ID.quarterHorse,
    kind: 'Quarto de Milha',
    name: 'Wanderlei',
    icon: 'quarto-de-milha',
    nivel: 32,
    reis: 320_000,
    speed: 2,
  },
]

/** The whistle that brings the horse from wherever it is; one is enough for all of them. */
export const HORSE_WHISTLE = { itemId: 'apito', name: 'Apito', nivel: 17, reis: 25_000 } as const

/** Half the side of the ground a waiting horse needs, in tiles. */
export const HORSE_HALF_SIZE_TILES = 0.35
/** Two horses wait at least this far from each other, in tiles. */
export const HORSES_APART_TILES = 1
/** How far a horse goes by itself for a place where it can wait, in tiles. */
export const HORSE_WALK_OFF_TILES = 8
/** A horse comes this near whoever called it, in tiles. */
export const CALLED_HORSE_TILES = 1.3
/** Getting off, the farmer lands this far from the horse, in tiles. */
export const STEP_DOWN_TILES = 0.9
/** A horse whose owner has not come in for this long goes back to the stable by itself, in days (Lucas 2026-12-29). */
export const HORSE_GOES_HOME_DAYS = 7
/** The most horses a map shows waiting at once: those of whoever is there, then of who played last. */
export const HORSES_SHOWN_MAX = 30
