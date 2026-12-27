/** Asset keys and urls. Atelier files keep the names its pack.json gives them. */

export const ATELIER_PATH = 'assets/atelier/'
export const ATELIER_PACK_KEY = 'atelier'
export const ATELIER_PACK_URL = 'phaser/pack.json'
/** The pack read as plain JSON first (the character sheets are taken out of it before it is queued). */
export const ATELIER_PACK_JSON_KEY = 'atelier-pack-json'
/** The atlas of every atelier piece; `<piece>_sombra` frames are their ground shadows. */
export const PIECES_ATLAS_KEY = 'pecas'
/**
 * Atelier's pack entry for the pieces atlas lit at runtime (export.delit): the de-lit colour with its normal map, in the
 * pieces atlas's layout. The game loads it under PIECES_ATLAS_KEY in place of the painted atlas (world/litPiecesPack).
 */
export const PIECES_LIT_PACK_KEY = 'pecas_luz'
export const SHADOW_FRAME_SUFFIX = '_sombra'

export const MAPS_PATH = 'maps/'
/** The farm map variants (@ff2/shared FARM_MAP_FILE), all loaded at boot: the server says which one a farm uses. */
export const farmMapKey = (file: string): string => `farm-map:${file}`
export const farmMapUrl = (file: string): string => `${file}.tmj`
export const VILLAGE_MAP_KEY = 'vila'
export const VILLAGE_MAP_URL = 'vila.tmj'
/** A Lavra's floor maps, one per band (@ff2/shared MINE_MAP_FILES), all loaded at boot: the room says the floor. */
export const mineMapKey = (file: string): string => `mine-map:${file}`
/** A band's map with no way out, for its floors below the entrance (shared withoutWayOut). */
export const closedMineMapKey = (file: string): string => `mine-map-closed:${file}`
export const mineMapUrl = (file: string): string => `${file}.tmj`
/**
 * The trail's map is built at run time from the player's gates (#337): it needs atelier's two Tiled tilesets (under
 * maps/), as the map files embed them.
 */
export const TRAIL_TILESETS = {
  ground: { key: 'trail-tileset:chao', url: 'tilesets/atelier/chao.tsj' },
  pieces: { key: 'trail-tileset:pecas', url: 'tilesets/atelier/pecas.tsj' },
} as const
/** The cache key the built trail map is put under for the ground layer (one trail at a time). */
export const TRAIL_MAP_KEY = 'trilha'
/** Atelier's iso ground tileset (pack keys): its image and its tile table (corners, period, states). */
export const GROUND_TILESET_TEXTURE_KEY = 'tiles_chao'
export const GROUND_TILESET_INFO_KEY = 'tiles_chao_info'
/** The tileset's banks under a map's front edges (pack keys): their frames and the table of what each frame is. */
export const GROUND_BANKS_TEXTURE_KEY = 'tiles_chao_lados'
export const GROUND_BANKS_INFO_KEY = 'tiles_chao_lados_info'

/** Textures generated at boot for things atelier does not export yet. */
export const FOOT_SHADOW_KEY = 'foot-shadow'
export const WALK_TARGET_KEY = 'walk-target'
/** The walk target's diamond outline (palha, from art/projeto.json). */
export const WALK_TARGET_COLOUR = 0xc89a4a
export const BUBBLE_PAPER_KEY = 'bubble-paper'
