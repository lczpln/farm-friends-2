import type { Biome } from '@ff2/shared'

/** The farm a debug run (?debug skips the entry screens) plays on. */
export const DEFAULT_FARM: { name: string; biome: Biome } = { name: 'Sítio do Teste', biome: 'mata' }

/** Crop stage frames in the pieces atlas are `<crop>_<stage>` (atelier preset names). */
export const CROP_FRAME_SEPARATOR = '_'
/** Crops, wetness and the HUD are brought up to date this often (growth is derived from timestamps). */
export const FARM_REFRESH_MS = 1000
