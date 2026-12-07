/** Asset keys and urls. Atelier files keep the names its pack.json gives them. */

export const ATELIER_PATH = 'assets/atelier/'
export const ATELIER_PACK_KEY = 'atelier'
export const ATELIER_PACK_URL = 'phaser/pack.json'
/** The pack read as plain JSON first (the character sheets are taken out of it before it is queued). */
export const ATELIER_PACK_JSON_KEY = 'atelier-pack-json'
/** The atlas of every atelier piece; `<piece>_sombra` frames are their ground shadows. */
export const PIECES_ATLAS_KEY = 'pecas'
export const SHADOW_FRAME_SUFFIX = '_sombra'

export const MAPS_PATH = 'maps/'
export const FARM_MAP_KEY = 'farm'
export const FARM_MAP_URL = 'farm.tmj'
export const VILLAGE_MAP_KEY = 'vila'
export const VILLAGE_MAP_URL = 'vila.tmj'
/** Atelier's iso ground tileset (pack keys): its image and its tile table (corners, period, states). */
export const GROUND_TILESET_TEXTURE_KEY = 'tiles_chao'
export const GROUND_TILESET_INFO_KEY = 'tiles_chao_info'

/** Textures generated at boot for things atelier does not export yet. */
export const FOOT_SHADOW_KEY = 'foot-shadow'
export const WALK_TARGET_KEY = 'walk-target'
/** The walk target's diamond outline (palha, from art/projeto.json). */
export const WALK_TARGET_COLOUR = 0xc89a4a
export const BUBBLE_PAPER_KEY = 'bubble-paper'
